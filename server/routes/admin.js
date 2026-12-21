import { Router } from 'express';
import { db, rowToOrder, tx } from '../db.js';
import { requireAdmin } from '../auth.js';
import { loadProducts } from './catalog.js';

const r = Router();
r.use(requireAdmin);

const STATUSES = ['placed', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled'];

r.get('/stats', (_req, res) => {
  const live = "status != 'cancelled'";
  const one = (sql) => db.prepare(sql).get();
  const orders = db.prepare(`SELECT totals, items, created_at FROM orders WHERE ${live}`).all();
  const revenue = orders.reduce((s, o) => s + JSON.parse(o.totals).total, 0);
  const bySegment = {};
  const skuSeg = Object.fromEntries(db.prepare('SELECT v.sku, p.segment_id FROM variants v JOIN products p ON p.id = v.product_id').all().map((x) => [x.sku, x.segment_id]));
  for (const o of orders) for (const l of JSON.parse(o.items)) {
    const seg = skuSeg[l.sku] || 'other';
    bySegment[seg] = (bySegment[seg] || 0) + l.price * l.qty;
  }
  res.json({
    revenue,
    orders: orders.length,
    avgOrder: orders.length ? Math.round(revenue / orders.length) : 0,
    customers: one("SELECT COUNT(*) n FROM users WHERE role = 'customer'").n,
    subscribers: one('SELECT COUNT(*) n FROM subscribers').n,
    pending: one("SELECT COUNT(*) n FROM orders WHERE status IN ('placed','confirmed','packed')").n,
    lowStock: db.prepare('SELECT v.sku, v.label, v.stock, p.name FROM variants v JOIN products p ON p.id = v.product_id WHERE v.stock < 25 ORDER BY v.stock').all(),
    bySegment,
  });
});

r.get('/orders', (req, res) => {
  const status = STATUSES.includes(req.query.status) ? req.query.status : null;
  const rows = status
    ? db.prepare('SELECT * FROM orders WHERE status = ? ORDER BY id DESC LIMIT 200').all(status)
    : db.prepare('SELECT * FROM orders ORDER BY id DESC LIMIT 200').all();
  res.json(rows.map(rowToOrder));
});

r.patch('/orders/:number', (req, res) => {
  const status = req.body?.status;
  if (!STATUSES.includes(status)) return res.status(400).json({ error: 'Invalid status' });
  const o = db.prepare('SELECT * FROM orders WHERE number = ?').get(req.params.number);
  if (!o) return res.status(404).json({ error: 'Order not found' });
  if (o.status === 'cancelled') return res.status(400).json({ error: 'Order is already cancelled' });
  tx(() => {
    if (status === 'cancelled') {
      const inc = db.prepare('UPDATE variants SET stock = stock + ? WHERE sku = ?');
      for (const l of JSON.parse(o.items)) inc.run(l.qty, l.sku);
    }
    const h = JSON.parse(o.history);
    h.push({ status, note: String(req.body?.note || '').slice(0, 200) || `Marked ${status}`, at: new Date().toISOString() });
    db.prepare("UPDATE orders SET status = ?, history = ?, updated_at = datetime('now') WHERE id = ?").run(status, JSON.stringify(h), o.id);
  });
  res.json(rowToOrder(db.prepare('SELECT * FROM orders WHERE id = ?').get(o.id)));
});

r.get('/products', (_req, res) => res.json(loadProducts({ includeInactive: true })));

r.patch('/variants/:sku', (req, res) => {
  const v = db.prepare('SELECT * FROM variants WHERE sku = ?').get(req.params.sku);
  if (!v) return res.status(404).json({ error: 'Variant not found' });
  const num = (x, d) => (Number.isInteger(Number(x)) && Number(x) >= 0 ? Number(x) : d);
  const price = num(req.body?.price, v.price);
  const mrp = num(req.body?.mrp, v.mrp);
  const stock = num(req.body?.stock, v.stock);
  if (price > mrp) return res.status(400).json({ error: 'Price cannot be higher than MRP' });
  db.prepare('UPDATE variants SET price = ?, mrp = ?, stock = ? WHERE sku = ?').run(price, mrp, stock, v.sku);
  res.json(db.prepare('SELECT sku, label, price, mrp, stock FROM variants WHERE sku = ?').get(v.sku));
});

r.patch('/products/:slug', (req, res) => {
  const p = db.prepare('SELECT * FROM products WHERE slug = ?').get(req.params.slug);
  if (!p) return res.status(404).json({ error: 'Product not found' });
  const active = req.body?.active === undefined ? p.active : (req.body.active ? 1 : 0);
  db.prepare('UPDATE products SET active = ? WHERE id = ?').run(active, p.id);
  res.json({ slug: p.slug, active: !!active });
});

r.get('/customers', (_req, res) => {
  res.json(db.prepare(`SELECT u.id, u.name, u.email, u.phone, u.created_at,
    (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) AS orders
    FROM users u WHERE role = 'customer' ORDER BY u.id DESC LIMIT 500`).all());
});

r.get('/batches', (_req, res) => res.json(db.prepare('SELECT data FROM batches').all().map((b) => JSON.parse(b.data))));

r.put('/batches/:code', (req, res) => {
  const code = String(req.params.code).toUpperCase();
  if (!/^[A-Z0-9-]{4,30}$/.test(code)) return res.status(400).json({ error: 'Invalid batch code' });
  const data = { ...req.body, code };
  db.prepare('INSERT INTO batches (code, data) VALUES (?, ?) ON CONFLICT(code) DO UPDATE SET data = excluded.data').run(code, JSON.stringify(data));
  res.json(data);
});

export default r;
