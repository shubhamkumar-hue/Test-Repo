import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { ready, tx, get, query, closeDb } from './db.js';
import { SEGMENTS, PRODUCTS, BATCHES, COUPONS } from '../shared/catalog.js';
import { hashPassword } from './auth.js';
import { config } from './config.js';

const CATALOG_HASH = crypto.createHash('sha256')
  .update(JSON.stringify({ v: 2, SEGMENTS, PRODUCTS, BATCHES, COUPONS }))
  .digest('hex');

// Brings the database up to date with shared/catalog.js without touching anything the admin
// manages: new segments, products, variants, batches and coupons are added, and segment text and each
// product's name, descriptions and display data (photos, art, flavours, highlights...) are refreshed. Prices, MRP, stock and the
// active flag of existing items are left alone. Skipped entirely when the catalog is unchanged.
export async function seed({ reset = false } = {}) {
  await ready();
  const synced = await tx(async (c) => {
    // One instance at a time: Vercel may cold-start several functions together.
    await c.query('SELECT pg_advisory_xact_lock(4242001)');
    const done = await c.get("SELECT value FROM meta WHERE key = 'catalog_hash'");
    if (!reset && done?.value === CATALOG_HASH) return false;
    if (reset) {
      await c.query('DELETE FROM variants');
      await c.query('DELETE FROM products');
      await c.query('DELETE FROM segments');
      await c.query('DELETE FROM batches');
      await c.query('DELETE FROM coupons');
    }
    for (const [i, s] of SEGMENTS.entries()) {
      await c.query(`INSERT INTO segments (id, name, tagline, blurb, color, icon, sort) VALUES ($1,$2,$3,$4,$5,$6,$7)
        ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, tagline = EXCLUDED.tagline, blurb = EXCLUDED.blurb`, [s.id, s.name, s.tagline, s.blurb, s.color, s.icon, i]);
    }
    for (const [i, p] of PRODUCTS.entries()) {
      const { slug, segment, name, short, description, image, rating, reviews, traceCode, variants, ...rest } = p;
      const row = await c.get(`INSERT INTO products (slug, segment_id, name, short, description, data, image, rating, reviews, trace_code, sort)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
        ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, short = EXCLUDED.short, description = EXCLUDED.description,
          data = EXCLUDED.data, image = EXCLUDED.image
        RETURNING id`, [slug, segment, name, short, description, JSON.stringify(rest), image || null, rating || 0, reviews || 0, traceCode || null, i]);
      for (const [j, v] of variants.entries()) {
        await c.query(`INSERT INTO variants (sku, product_id, label, price, mrp, stock, sort) VALUES ($1,$2,$3,$4,$5,$6,$7)
          ON CONFLICT (sku) DO NOTHING`, [v.sku, row.id, v.label, v.price, v.mrp, v.stock, j]);
      }
    }
    for (const b of BATCHES) {
      await c.query('INSERT INTO batches (code, data) VALUES ($1, $2) ON CONFLICT (code) DO NOTHING', [b.code, JSON.stringify(b)]);
    }
    for (const cp of COUPONS) {
      await c.query(`INSERT INTO coupons (code, type, value, min_subtotal, description) VALUES ($1,$2,$3,$4,$5)
        ON CONFLICT (code) DO NOTHING`, [cp.code, cp.type, cp.value, cp.minSubtotal, cp.description]);
    }
    await c.query(`INSERT INTO meta (key, value) VALUES ('catalog_hash', $1)
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, [CATALOG_HASH]);
    return true;
  });

  if (config.admin.password && !(await get('SELECT id FROM users WHERE email = $1', [config.admin.email]))) {
    await query(`INSERT INTO users (name, email, password_hash, role) VALUES ('Store Admin', $1, $2, 'admin')
      ON CONFLICT (email) DO NOTHING`, [config.admin.email, hashPassword(config.admin.password)]);
  }
  return synced;
}

// Memoised for request handlers: the first request on a fresh instance waits for it.
let seeding = null;
export function ensureSeeded() {
  seeding ??= seed().catch((e) => { seeding = null; throw e; });
  return seeding;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const reset = process.argv.includes('--reset');
  await seed({ reset });
  console.log(`${reset ? 'Reset and seeded' : 'Synced'} catalog, batches, coupons and admin user.`);
  await closeDb();
}
