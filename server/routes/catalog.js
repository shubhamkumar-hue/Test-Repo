import { Router } from 'express';
import { all, get, query, rowToProduct } from '../db.js';
import { pincodeInfo } from '../../shared/pricing.js';
import { SHIPPING } from '../../shared/catalog.js';

const r = Router();
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);

export async function loadProducts({ segment, q, includeInactive = false } = {}) {
  let sql = 'SELECT * FROM products WHERE TRUE';
  const args = [];
  if (!includeInactive) sql += ' AND active';
  if (segment) { args.push(segment); sql += ` AND segment_id = $${args.length}`; }
  if (q) { args.push(`%${q}%`); sql += ` AND (name ILIKE $${args.length} OR short ILIKE $${args.length} OR description ILIKE $${args.length})`; }
  sql += ' ORDER BY sort, id';
  const rows = await all(sql, args);
  if (!rows.length) return [];
  const variants = await all('SELECT * FROM variants WHERE product_id = ANY($1::int[]) ORDER BY sort', [rows.map((p) => p.id)]);
  return rows.map((p) => rowToProduct(p, variants.filter((v) => v.product_id === p.id)));
}

r.get('/segments', wrap(async (_req, res) => {
  res.json(await all('SELECT id, name, tagline, blurb, color, icon FROM segments ORDER BY sort'));
}));

r.get('/products', wrap(async (req, res) => {
  const segment = typeof req.query.segment === 'string' ? req.query.segment : undefined;
  const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 60).replace(/[%_\\]/g, '') : undefined;
  res.set('Cache-Control', 'public, max-age=0, s-maxage=30, stale-while-revalidate=300');
  res.json(await loadProducts({ segment, q }));
}));

r.get('/products/:slug', wrap(async (req, res) => {
  const p = await get('SELECT * FROM products WHERE slug = $1 AND active', [req.params.slug]);
  if (!p) return res.status(404).json({ error: 'Product not found' });
  const variants = await all('SELECT * FROM variants WHERE product_id = $1 ORDER BY sort', [p.id]);
  res.json(rowToProduct(p, variants));
}));

r.get('/pincode/:pin', (req, res) => res.json(pincodeInfo(req.params.pin)));

r.get('/trace/:code', wrap(async (req, res) => {
  const b = await get('SELECT data FROM batches WHERE code = $1', [String(req.params.code).toUpperCase()]);
  if (!b) return res.status(404).json({ error: 'We could not find that batch code. Check the tag on your seed potli.' });
  res.json(b.data);
}));

r.get('/config', (_req, res) => res.json({ shipping: SHIPPING }));

r.post('/newsletter', wrap(async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase().slice(0, 120);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return res.status(400).json({ error: 'Please enter a valid email.' });
  await query('INSERT INTO subscribers (email) VALUES ($1) ON CONFLICT (email) DO NOTHING', [email]);
  res.json({ ok: true, coupon: 'FIRSTHARVEST' });
}));

export default r;
