import { Router } from 'express';
import { db, rowToProduct } from '../db.js';
import { pincodeInfo } from '../../shared/pricing.js';
import { SHIPPING } from '../../shared/catalog.js';

const r = Router();

export function loadProducts({ segment, q, includeInactive = false } = {}) {
  let sql = 'SELECT * FROM products WHERE 1=1';
  const args = [];
  if (!includeInactive) sql += ' AND active = 1';
  if (segment) { sql += ' AND segment_id = ?'; args.push(segment); }
  if (q) { sql += ' AND (name LIKE ? OR short LIKE ? OR description LIKE ?)'; const like = `%${q}%`; args.push(like, like, like); }
  sql += ' ORDER BY sort, id';
  const rows = db.prepare(sql).all(...args);
  const vstmt = db.prepare('SELECT * FROM variants WHERE product_id = ? ORDER BY sort');
  return rows.map((p) => rowToProduct(p, vstmt.all(p.id)));
}

r.get('/segments', (_req, res) => {
  res.json(db.prepare('SELECT id, name, tagline, blurb, color, icon FROM segments ORDER BY sort').all());
});

r.get('/products', (req, res) => {
  const segment = typeof req.query.segment === 'string' ? req.query.segment : undefined;
  const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 60) : undefined;
  res.json(loadProducts({ segment, q }));
});

r.get('/products/:slug', (req, res) => {
  const p = db.prepare('SELECT * FROM products WHERE slug = ? AND active = 1').get(req.params.slug);
  if (!p) return res.status(404).json({ error: 'Product not found' });
  const variants = db.prepare('SELECT * FROM variants WHERE product_id = ? ORDER BY sort').all(p.id);
  res.json(rowToProduct(p, variants));
});

r.get('/pincode/:pin', (req, res) => res.json(pincodeInfo(req.params.pin)));

r.get('/trace/:code', (req, res) => {
  const b = db.prepare('SELECT data FROM batches WHERE code = ?').get(String(req.params.code).toUpperCase());
  if (!b) return res.status(404).json({ error: 'We could not find that batch code. Check the tag on your seed potli.' });
  res.json(JSON.parse(b.data));
});

r.get('/config', (_req, res) => res.json({ shipping: SHIPPING }));

r.post('/newsletter', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return res.status(400).json({ error: 'Please enter a valid email.' });
  db.prepare('INSERT OR IGNORE INTO subscribers (email) VALUES (?)').run(email);
  res.json({ ok: true, coupon: 'FIRSTHARVEST' });
});

export default r;
