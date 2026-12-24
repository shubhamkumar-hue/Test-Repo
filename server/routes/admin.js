import { Router } from 'express';
import { all, get, query, tx, rowToOrder } from '../db.js';
import { requireAdmin } from '../auth.js';
import { loadProducts } from './catalog.js';
import { releaseExpired } from './orders.js';
import { orderStatusEmail } from '../mail.js';

const r = Router();
r.use(requireAdmin);
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);

const STATUSES = ['placed', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled'];

r.get('/stats', wrap(async (_req, res) => {
  await releaseExpired();
  // Revenue counts COD orders and paid online orders, not unpaid or cancelled ones.
  const orders = await all(`SELECT totals, items FROM orders WHERE status <> 'cancelled' AND payment_status IN ('paid', 'cod')`);
  const revenue = orders.reduce((s, o) => s + Number(o.totals.total || 0), 0);
  const skuSeg = Object.fromEntries((await all('SELECT v.sku, p.segment_id FROM variants v JOIN products p ON p.id = v.product_id')).map((x) => [x.sku, x.segment_id]));
  const bySegment = {};
  for (const o of orders) for (const l of o.items) {
    const seg = skuSeg[l.sku] || 'other';
    bySegment[seg] = (bySegment[seg] || 0) + l.price * l.qty;
  }
  const n = async (sql) => (await get(sql)).n;
  res.json({
    revenue,
    orders: orders.length,
    avgOrder: orders.length ? Math.round(revenue / orders.length) : 0,
    customers: await n("SELECT COUNT(*)::int n FROM users WHERE role = 'customer'"),
    subscribers: await n('SELECT COUNT(*)::int n FROM subscribers'),
    pending: await n("SELECT COUNT(*)::int n FROM orders WHERE status IN ('placed','confirmed','packed') AND payment_status IN ('paid','cod')"),
    awaitingPayment: await n("SELECT COUNT(*)::int n FROM orders WHERE status = 'placed' AND payment_status IN ('pending','failed')"),
    lowStock: await all('SELECT v.sku, v.label, v.stock, p.name FROM variants v JOIN products p ON p.id = v.product_id WHERE v.stock < 25 ORDER BY v.stock'),
    bySegment,
  });
}));

r.get('/orders', wrap(async (req, res) => {
  await releaseExpired();
  const status = STATUSES.includes(req.query.status) ? req.query.status : null;
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 60) : '';
  const args = [];
  let sql = 'SELECT * FROM orders WHERE TRUE';
  if (status) { args.push(status); sql += ` AND status = $${args.length}`; }
  if (q) { args.push(`%${q.replace(/[%_\\]/g, '')}%`); sql += ` AND (number ILIKE $${args.length} OR email ILIKE $${args.length} OR phone ILIKE $${args.length})`; }
  res.json((await all(`${sql} ORDER BY id DESC LIMIT 200`, args)).map(rowToOrder));
}));

const cleanUrl = (u) => {
  const s = String(u || '').trim().slice(0, 300);
  return /^https:\/\/[^\s"'<>]+$/i.test(s) ? s : '';
};

// Change status and/or shipment details. Cancelling returns stock; delivering a COD order
// marks it paid (cash collected). Customers get an email for each status change.
r.patch('/orders/:number', wrap(async (req, res) => {
  const status = req.body?.status;
  if (status !== undefined && !STATUSES.includes(status)) return res.status(400).json({ error: 'Invalid status' });
  const ship = req.body?.shipment;
  if (ship && ship.trackingUrl && !cleanUrl(ship.trackingUrl)) return res.status(400).json({ error: 'Tracking link must start with https://' });

  const { row, changed } = await tx(async (c) => {
    const o = await c.get('SELECT * FROM orders WHERE number = $1 FOR UPDATE', [req.params.number]);
    if (!o) throw Object.assign(new Error('Order not found'), { status: 404 });
    if (o.status === 'cancelled') throw Object.assign(new Error('Order is already cancelled'), { status: 400 });
    let shipment = o.shipment;
    if (ship) {
      shipment = {
        courier: String(ship.courier || '').trim().slice(0, 60),
        awb: String(ship.awb || '').trim().slice(0, 60),
        trackingUrl: cleanUrl(ship.trackingUrl),
      };
      if (!shipment.courier && !shipment.awb) shipment = null;
    }
    const next = status || o.status;
    if (next === 'shipped' && !shipment?.awb) throw Object.assign(new Error('Add the courier and AWB / tracking number before marking it shipped.'), { status: 400 });
    if (next === 'cancelled') {
      for (const l of o.items) await c.query('UPDATE variants SET stock = stock + $1 WHERE sku = $2', [l.qty, l.sku]);
    }
    const note = String(req.body?.note || '').trim().slice(0, 200)
      || (next !== o.status ? `Marked ${next}` : 'Shipment details updated')
      + (next === 'shipped' && shipment ? ` via ${shipment.courier} (${shipment.awb})` : '');
    const payStatus = next === 'delivered' && o.payment_method === 'cod' ? 'paid' : o.payment_status;
    const updated = await c.get(`UPDATE orders SET status = $1, shipment = $2, payment_status = $3, history = history || $4::jsonb, updated_at = now()
      WHERE id = $5 RETURNING *`, [next, shipment ? JSON.stringify(shipment) : null, payStatus,
      JSON.stringify([{ status: next, note, at: new Date().toISOString() }]), o.id]);
    return { row: updated, changed: next !== o.status };
  });
  const order = rowToOrder(row);
  if (changed) await orderStatusEmail(order);
  res.json(order);
}));

r.get('/products', wrap(async (_req, res) => res.json(await loadProducts({ includeInactive: true }))));

r.patch('/variants/:sku', wrap(async (req, res) => {
  const v = await get('SELECT * FROM variants WHERE sku = $1', [req.params.sku]);
  if (!v) return res.status(404).json({ error: 'Variant not found' });
  const num = (x, d) => (x !== undefined && x !== '' && Number.isInteger(Number(x)) && Number(x) >= 0 ? Number(x) : d);
  const price = num(req.body?.price, v.price);
  const mrp = num(req.body?.mrp, v.mrp);
  const stock = num(req.body?.stock, v.stock);
  if (price > mrp) return res.status(400).json({ error: 'Price cannot be higher than MRP' });
  res.json(await get('UPDATE variants SET price = $1, mrp = $2, stock = $3 WHERE sku = $4 RETURNING sku, label, price, mrp, stock', [price, mrp, stock, v.sku]));
}));

r.patch('/products/:slug', wrap(async (req, res) => {
  const p = await get('SELECT * FROM products WHERE slug = $1', [req.params.slug]);
  if (!p) return res.status(404).json({ error: 'Product not found' });
  const active = req.body?.active === undefined ? p.active : Boolean(req.body.active);
  await query('UPDATE products SET active = $1 WHERE id = $2', [active, p.id]);
  res.json({ slug: p.slug, active });
}));

r.get('/customers', wrap(async (_req, res) => {
  const rows = await all(`SELECT u.id, u.name, u.email, u.phone, u.created_at,
    (SELECT COUNT(*)::int FROM orders o WHERE o.user_id = u.id) AS orders
    FROM users u WHERE role = 'customer' ORDER BY u.id DESC LIMIT 500`);
  res.json(rows.map((u) => ({ ...u, created_at: u.created_at instanceof Date ? u.created_at.toISOString() : u.created_at })));
}));

r.get('/batches', wrap(async (_req, res) => res.json((await all('SELECT data FROM batches ORDER BY code')).map((b) => b.data))));

r.put('/batches/:code', wrap(async (req, res) => {
  const code = String(req.params.code).toUpperCase();
  if (!/^[A-Z0-9-]{4,30}$/.test(code)) return res.status(400).json({ error: 'Invalid batch code' });
  const data = { ...req.body, code };
  await query('INSERT INTO batches (code, data) VALUES ($1, $2) ON CONFLICT (code) DO UPDATE SET data = EXCLUDED.data', [code, JSON.stringify(data)]);
  res.json(data);
}));

export default r;
