import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';

fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });
export const db = new DatabaseSync(config.dbPath);
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

db.exec(`
CREATE TABLE IF NOT EXISTS segments (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  tagline TEXT,
  blurb TEXT,
  color TEXT,
  icon TEXT,
  sort INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  segment_id TEXT NOT NULL REFERENCES segments(id),
  name TEXT NOT NULL,
  short TEXT,
  description TEXT,
  data TEXT NOT NULL DEFAULT '{}',      -- highlights, ingredients, nutrition, proof, art, badges, gallery
  image TEXT,
  rating REAL DEFAULT 0,
  reviews INTEGER DEFAULT 0,
  trace_code TEXT,
  active INTEGER DEFAULT 1,
  sort INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS variants (
  sku TEXT PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  price INTEGER NOT NULL,
  mrp INTEGER NOT NULL,
  stock INTEGER NOT NULL DEFAULT 0,
  sort INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  phone TEXT,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'customer',
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS addresses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  data TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  number TEXT UNIQUE NOT NULL,
  user_id INTEGER REFERENCES users(id),
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  address TEXT NOT NULL,
  items TEXT NOT NULL,
  totals TEXT NOT NULL,
  coupon TEXT,
  payment_method TEXT NOT NULL,          -- cod | online
  payment_status TEXT NOT NULL DEFAULT 'pending',  -- pending | paid | failed | cod
  razorpay_order_id TEXT,
  razorpay_payment_id TEXT,
  status TEXT NOT NULL DEFAULT 'placed', -- placed | confirmed | packed | shipped | delivered | cancelled
  history TEXT NOT NULL DEFAULT '[]',
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);

CREATE TABLE IF NOT EXISTS coupons (
  code TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  value INTEGER NOT NULL,
  min_subtotal INTEGER DEFAULT 0,
  description TEXT,
  active INTEGER DEFAULT 1
);

CREATE TABLE IF NOT EXISTS batches (
  code TEXT PRIMARY KEY,
  data TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS subscribers (
  email TEXT PRIMARY KEY,
  created_at TEXT DEFAULT (datetime('now'))
);
`);

export function tx(fn) {
  db.exec('BEGIN');
  try {
    const r = fn();
    db.exec('COMMIT');
    return r;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

const parse = (s, d) => {
  try { return JSON.parse(s); } catch { return d; }
};

export function rowToProduct(p, variants) {
  const data = parse(p.data, {});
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
    active: !!p.active,
    ...data,
    variants: variants.map((v) => ({ sku: v.sku, label: v.label, price: v.price, mrp: v.mrp, stock: v.stock })),
  };
}

export function rowToOrder(o) {
  return {
    id: o.id,
    number: o.number,
    email: o.email,
    phone: o.phone,
    address: parse(o.address, {}),
    items: parse(o.items, []),
    totals: parse(o.totals, {}),
    coupon: o.coupon,
    paymentMethod: o.payment_method,
    paymentStatus: o.payment_status,
    status: o.status,
    history: parse(o.history, []),
    createdAt: o.created_at,
    updatedAt: o.updated_at,
  };
}
