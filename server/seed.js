import { db, tx } from './db.js';
import { SEGMENTS, PRODUCTS, BATCHES, COUPONS } from '../shared/catalog.js';
import { hashPassword } from './auth.js';
import { config } from './config.js';
import { pathToFileURL } from 'node:url';

// Brings an existing database up to date with shared/catalog.js without touching anything
// the admin manages: new segments, products, variants, batches and coupons are added, and
// each existing product's display data (photo, art, flavours, highlights...) is refreshed.
// Prices, MRP, stock and the active flag of existing items are left alone.
function syncCatalog() {
  tx(() => {
    const seg = db.prepare('INSERT OR IGNORE INTO segments (id, name, tagline, blurb, color, icon, sort) VALUES (?,?,?,?,?,?,?)');
    SEGMENTS.forEach((s, i) => seg.run(s.id, s.name, s.tagline, s.blurb, s.color, s.icon, i));
    const find = db.prepare('SELECT id FROM products WHERE slug = ?');
    const ins = db.prepare(`INSERT INTO products (slug, segment_id, name, short, description, data, image, rating, reviews, trace_code, sort)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`);
    const upd = db.prepare('UPDATE products SET data = ?, image = ? WHERE id = ?');
    const vari = db.prepare('INSERT OR IGNORE INTO variants (sku, product_id, label, price, mrp, stock, sort) VALUES (?,?,?,?,?,?,?)');
    PRODUCTS.forEach((p, i) => {
      const { slug, segment, name, short, description, image, rating, reviews, traceCode, variants, ...rest } = p;
      const row = find.get(slug);
      const id = row ? row.id : ins.run(slug, segment, name, short, description, JSON.stringify(rest), image || null, rating || 0, reviews || 0, traceCode || null, i).lastInsertRowid;
      if (row) upd.run(JSON.stringify(rest), image || null, id);
      variants.forEach((v, j) => vari.run(v.sku, id, v.label, v.price, v.mrp, v.stock, j));
    });
    const bat = db.prepare('INSERT OR IGNORE INTO batches (code, data) VALUES (?, ?)');
    BATCHES.forEach((b) => bat.run(b.code, JSON.stringify(b)));
    const cou = db.prepare('INSERT OR IGNORE INTO coupons (code, type, value, min_subtotal, description) VALUES (?,?,?,?,?)');
    COUPONS.forEach((c) => cou.run(c.code, c.type, c.value, c.minSubtotal, c.description));
  });
}

export function seed({ reset = false } = {}) {
  const count = db.prepare('SELECT COUNT(*) AS n FROM products').get().n;
  if (count > 0 && !reset) { syncCatalog(); return false; }

  tx(() => {
    if (reset) {
      db.exec('DELETE FROM variants; DELETE FROM products; DELETE FROM segments; DELETE FROM batches; DELETE FROM coupons;');
    }
    const seg = db.prepare('INSERT INTO segments (id, name, tagline, blurb, color, icon, sort) VALUES (?,?,?,?,?,?,?)');
    SEGMENTS.forEach((s, i) => seg.run(s.id, s.name, s.tagline, s.blurb, s.color, s.icon, i));

    const prod = db.prepare(`INSERT INTO products (slug, segment_id, name, short, description, data, image, rating, reviews, trace_code, sort)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`);
    const vari = db.prepare('INSERT INTO variants (sku, product_id, label, price, mrp, stock, sort) VALUES (?,?,?,?,?,?,?)');
    PRODUCTS.forEach((p, i) => {
      const { slug, segment, name, short, description, image, rating, reviews, traceCode, variants, ...rest } = p;
      const r = prod.run(slug, segment, name, short, description, JSON.stringify(rest), image || null, rating || 0, reviews || 0, traceCode || null, i);
      variants.forEach((v, j) => vari.run(v.sku, r.lastInsertRowid, v.label, v.price, v.mrp, v.stock, j));
    });

    const bat = db.prepare('INSERT INTO batches (code, data) VALUES (?, ?)');
    BATCHES.forEach((b) => bat.run(b.code, JSON.stringify(b)));

    const cou = db.prepare('INSERT INTO coupons (code, type, value, min_subtotal, description) VALUES (?,?,?,?,?)');
    COUPONS.forEach((c) => cou.run(c.code, c.type, c.value, c.minSubtotal, c.description));
  });

  const admin = db.prepare('SELECT id FROM users WHERE email = ?').get(config.admin.email);
  if (!admin) {
    db.prepare("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'admin')")
      .run('Store Admin', config.admin.email, hashPassword(config.admin.password));
  }
  return true;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  seed({ reset: process.argv.includes('--reset') });
  console.log('Seeded catalog, batches, coupons and admin user.');
}
