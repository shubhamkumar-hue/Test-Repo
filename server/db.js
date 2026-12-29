// Postgres data layer.
// - DATABASE_URL set (Neon on Vercel, or any Postgres): node-postgres connection pool.
// - Not set (local dev, tests): PGlite, the real Postgres engine compiled to WebAssembly,
//   storing data in PGLITE_DIR ("memory://" keeps it in memory).
// Both run the same SQL, so what passes locally behaves the same in production.
import fs from 'node:fs';
import { config } from './config.js';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS segments (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  tagline TEXT,
  blurb TEXT,
  color TEXT,
  icon TEXT,
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS products (
  id SERIAL PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  segment_id TEXT NOT NULL REFERENCES segments(id),
  name TEXT NOT NULL,
  short TEXT,
  description TEXT,
  data JSONB NOT NULL DEFAULT '{}',      -- highlights, ingredients, nutrition, art, badges, gallery...
  image TEXT,
  rating REAL NOT NULL DEFAULT 0,
  reviews INTEGER NOT NULL DEFAULT 0,
  trace_code TEXT,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  sort INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS variants (
  sku TEXT PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  price INTEGER NOT NULL,
  mrp INTEGER NOT NULL,
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  sort INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_variants_product ON variants(product_id);

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  phone TEXT,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'customer',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS password_resets (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  used BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS addresses (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  data JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_addresses_user ON addresses(user_id);

CREATE TABLE IF NOT EXISTS orders (
  id SERIAL PRIMARY KEY,
  number TEXT UNIQUE NOT NULL,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  address JSONB NOT NULL,
  items JSONB NOT NULL,
  totals JSONB NOT NULL,
  coupon TEXT,
  payment_method TEXT NOT NULL,                     -- cod | online
  payment_status TEXT NOT NULL DEFAULT 'pending',   -- pending | paid | failed | expired | unpaid | cod
  razorpay_order_id TEXT,
  razorpay_payment_id TEXT,
  status TEXT NOT NULL DEFAULT 'placed',            -- placed | confirmed | packed | shipped | delivered | cancelled
  history JSONB NOT NULL DEFAULT '[]',
  shipment JSONB,                                   -- { courier, awb, trackingUrl }
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_rzp ON orders(razorpay_order_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status, created_at);

CREATE TABLE IF NOT EXISTS coupons (
  code TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  value INTEGER NOT NULL,
  min_subtotal INTEGER NOT NULL DEFAULT 0,
  description TEXT,
  active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS batches (
  code TEXT PRIMARY KEY,
  data JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS subscribers (
  email TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;

// Uniform helpers over either driver: query → { rows, rowCount }, all → rows, get → first row.
function helpers(run) {
  const query = async (text, params = []) => {
    const r = await run(text, params);
    return { rows: r.rows, rowCount: r.rowCount ?? r.affectedRows ?? 0 };
  };
  return {
    query,
    all: async (text, params) => (await query(text, params)).rows,
    get: async (text, params) => (await query(text, params)).rows[0],
  };
}

async function connect() {
  if (config.databaseUrl) {
    const { default: pg } = await import('pg');
    pg.types.setTypeParser(20, Number);   // int8 (COUNT, SUM) as numbers
    pg.types.setTypeParser(1700, Number); // numeric
    const pool = new pg.Pool({
      connectionString: config.databaseUrl,
      max: Number(process.env.PG_POOL_MAX || 5),
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 10_000,
    });
    pool.on('error', (e) => console.error('Postgres pool error', e.message));
    return {
      kind: 'postgres',
      run: (t, p) => pool.query(t, p),
      exec: (t) => pool.query(t), // no params: simple protocol, allows several statements
      async tx(fn) {
        const c = await pool.connect();
        try {
          await c.query('BEGIN');
          const r = await fn(helpers((t, p) => c.query(t, p)));
          await c.query('COMMIT');
          return r;
        } catch (e) {
          await c.query('ROLLBACK').catch(() => {});
          throw e;
        } finally {
          c.release();
        }
      },
      close: () => pool.end(),
    };
  }
  if (process.env.VERCEL) {
    throw new Error('No database address found. Connect Neon (Storage tab) so DATABASE_URL is set for this environment, then redeploy.');
  }
  const { PGlite } = await import('@electric-sql/pglite');
  if (!config.pgliteDir.startsWith('memory://')) fs.mkdirSync(config.pgliteDir, { recursive: true });
  const lite = new PGlite(config.pgliteDir);
  await lite.waitReady;
  return {
    kind: 'pglite',
    run: (t, p) => lite.query(t, p),
    exec: (t) => lite.exec(t),
    tx: (fn) => lite.transaction((t) => fn(helpers((x, p) => t.query(x, p)))),
    close: () => lite.close(),
  };
}

let driver = null;
let connecting = null;
let lastError = '';

// Connects once and makes sure the schema exists. Safe to call from every request.
export function ready() {
  connecting ??= (async () => {
    const d = await connect();
    await d.exec(SCHEMA);
    driver = d;
    lastError = '';
    return d;
  })().catch((e) => {
    connecting = null;
    // Kept for /api/health, with any connection string taken out.
    lastError = String(e.message || e).replace(/postgres(ql)?:\/\/\S+/gi, '[database url]').slice(0, 200);
    throw e;
  });
  return connecting;
}

const use = () => {
  if (!driver) throw new Error('Database not ready: await ready() first');
  return driver;
};
const base = helpers((t, p) => use().run(t, p));
export const { query, all, get } = base;

// Runs fn(c) inside a transaction; c has the same query/all/get helpers.
export const tx = (fn) => use().tx(fn);
export const dbKind = () => driver?.kind;
export const dbError = () => lastError;
export async function closeDb() {
  const d = driver;
  driver = null;
  connecting = null;
  if (d) await d.close();
}

const iso = (d) => (d instanceof Date ? d.toISOString() : d);

export function rowToProduct(p, variants) {
  return {
    id: p.id,
    slug: p.slug,
    segment: p.segment_id,
    name: p.name,
    short: p.short,
    description: p.description,
    image: p.image,
    rating: p.rating,
    reviews: p.reviews,
    traceCode: p.trace_code,
    active: Boolean(p.active),
    ...(p.data || {}),
    variants: variants.map((v) => ({ sku: v.sku, label: v.label, price: v.price, mrp: v.mrp, stock: v.stock })),
  };
}

export function rowToOrder(o) {
  return {
    id: o.id,
    number: o.number,
    email: o.email,
    phone: o.phone,
    address: o.address || {},
    items: o.items || [],
    totals: o.totals || {},
    coupon: o.coupon,
    paymentMethod: o.payment_method,
    paymentStatus: o.payment_status,
    status: o.status,
    history: o.history || [],
    shipment: o.shipment || null,
    createdAt: iso(o.created_at),
    updatedAt: iso(o.updated_at),
  };
}
