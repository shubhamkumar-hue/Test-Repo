import { Router } from 'express';
import crypto from 'node:crypto';
import express from 'express';
import { all, get, query, tx, rowToOrder } from '../db.js';
import { computeTotals, pincodeInfo } from '../../shared/pricing.js';
import { SHIPPING } from '../../shared/catalog.js';
import { requireUser } from '../auth.js';
import { config, razorpayEnabled, demoPaymentsEnabled } from '../config.js';
import { createRazorpayOrder, verifyPaymentSignature, verifyWebhookSignature } from '../payments.js';
import { orderPlacedEmail, orderStatusEmail } from '../mail.js';

const r = Router();
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

const entry = (status, note) => JSON.stringify([{ status, note, at: new Date().toISOString() }]);
const digits10 = (s) => String(s || '').replace(/\D/g, '').slice(-10);

async function findCoupon(code) {
  if (!code) return null;
  const c = await get('SELECT * FROM coupons WHERE code = $1 AND active', [String(code).trim().toUpperCase()]);
  return c ? { code: c.code, type: c.type, value: c.value, minSubtotal: c.min_subtotal } : undefined;
}

// Resolves client cart items against the database. Never trusts client prices.
async function buildQuote(body) {
  const raw = Array.isArray(body?.items) ? body.items.slice(0, 50) : [];
  const skus = raw.map((it) => String(it?.sku || ''));
  const rows = skus.length ? await all(`SELECT v.*, p.name, p.slug, p.image, p.active FROM variants v
    JOIN products p ON p.id = v.product_id WHERE v.sku = ANY($1::text[])`, [skus]) : [];
  const bySku = new Map(rows.map((v) => [v.sku, v]));
  const lines = [];
  const problems = [];
  const seen = new Set();
  for (const it of raw) {
    const sku = String(it?.sku || '');
    if (seen.has(sku)) continue;
    seen.add(sku);
    const qty = Math.max(1, Math.min(20, parseInt(it.qty, 10) || 1));
    const v = bySku.get(sku);
    if (!v || !v.active) { problems.push({ sku, error: 'No longer available' }); continue; }
    if (v.stock < qty) problems.push({ sku: v.sku, error: v.stock ? `Only ${v.stock} left` : 'Out of stock' });
    lines.push({ sku: v.sku, slug: v.slug, name: v.name, label: v.label, price: v.price, mrp: v.mrp, qty, image: v.image });
  }
  const couponCode = body?.coupon ? String(body.coupon) : '';
  const coupon = await findCoupon(couponCode);
  const payment = body?.payment === 'cod' ? 'cod' : 'online';
  const totals = computeTotals(lines, { coupon, payment, shipping: SHIPPING });
  if (couponCode && coupon === undefined) totals.couponError = 'That coupon code is not valid.';
  return { lines, totals, problems, payment };
}

r.post('/cart/quote', wrap(async (req, res) => res.json(await buildQuote(req.body))));

function validateAddress(a = {}) {
  const clean = {
    name: String(a.name || '').trim().slice(0, 80),
    phone: digits10(a.phone),
    email: String(a.email || '').trim().toLowerCase().slice(0, 120),
    line1: String(a.line1 || '').trim().slice(0, 160),
    line2: String(a.line2 || '').trim().slice(0, 160),
    city: String(a.city || '').trim().slice(0, 60),
    state: String(a.state || '').trim().slice(0, 60),
    pincode: String(a.pincode || '').trim(),
  };
  if (clean.name.length < 2) throw new HttpError(400, 'Please enter the recipient name.');
  if (!/^[6-9]\d{9}$/.test(clean.phone)) throw new HttpError(400, 'Please enter a valid 10-digit Indian mobile number.');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(clean.email)) throw new HttpError(400, 'Please enter a valid email for order updates.');
  if (clean.line1.length < 5) throw new HttpError(400, 'Please enter your house and street address.');
  if (!clean.city || !clean.state) throw new HttpError(400, 'Please enter city and state.');
  const pin = pincodeInfo(clean.pincode);
  if (!pin.serviceable) throw new HttpError(400, 'We do not deliver to that PIN code yet.');
  return { clean, pin };
}

const orderNumber = () => `KSKT${new Date().toISOString().slice(2, 10).replace(/-/g, '')}${crypto.randomInt(100000, 999999)}`;

// Puts an order's items back on the shelf and cancels it. Call inside a transaction.
async function cancelAndRestock(c, order, paymentStatus, note) {
  for (const l of order.items) await c.query('UPDATE variants SET stock = stock + $1 WHERE sku = $2', [l.qty, l.sku]);
  return c.get(`UPDATE orders SET status = 'cancelled', payment_status = $1, history = history || $2::jsonb, updated_at = now()
    WHERE id = $3 RETURNING *`, [paymentStatus, entry('cancelled', note), order.id]);
}

// Online orders that stay unpaid give their stock back after config.holdMinutes.
// Serverless has no background jobs, so this runs (at most once a minute per instance)
// on the requests that care about stock.
let lastSweep = 0;
export async function releaseExpired({ force = false } = {}) {
  if (!force && Date.now() - lastSweep < 60_000) return 0;
  lastSweep = Date.now();
  return tx(async (c) => {
    const rows = await c.all(`SELECT * FROM orders WHERE payment_method = 'online' AND payment_status IN ('pending', 'failed')
      AND status = 'placed' AND created_at < now() - make_interval(mins => $1::int) FOR UPDATE SKIP LOCKED`, [config.holdMinutes]);
    for (const o of rows) await cancelAndRestock(c, o, 'expired', 'Payment not received in time. Items returned to stock.');
    return rows.length;
  });
}

// What the browser needs to take payment for an order.
async function paymentFor(order) {
  if (razorpayEnabled()) {
    let rzpId = order.razorpay_order_id;
    let amount = order.totals.total * 100;
    if (!rzpId) {
      const rzp = await createRazorpayOrder({ amount: order.totals.total, receipt: order.number, notes: { order: order.number } });
      rzpId = rzp.id;
      amount = rzp.amount;
      await query('UPDATE orders SET razorpay_order_id = $1 WHERE id = $2', [rzpId, order.id]);
    }
    return { provider: 'razorpay', keyId: config.razorpay.keyId, razorpayOrderId: rzpId, amount, currency: 'INR', name: config.storeName };
  }
  if (demoPaymentsEnabled()) return { provider: 'demo' };
  throw new HttpError(503, 'Online payment is not available right now. Please choose cash on delivery.');
}

r.post('/orders', wrap(async (req, res) => {
  await releaseExpired();
  const { lines, totals, problems, payment } = await buildQuote(req.body);
  if (!lines.length) throw new HttpError(400, 'Your cart is empty.');
  if (problems.length) return res.status(409).json({ error: 'Some items in your cart changed. Please review.', problems });
  if (totals.couponError && req.body?.coupon) throw new HttpError(400, totals.couponError);
  const { clean, pin } = validateAddress(req.body?.address);
  if (payment === 'cod' && (!totals.codAllowed || !pin.cod)) throw new HttpError(400, 'Cash on delivery is not available for this order. Please pay online.');
  if (payment === 'online' && !razorpayEnabled() && !demoPaymentsEnabled()) {
    throw new HttpError(400, 'Online payment is not available right now. Please choose cash on delivery.');
  }

  const order = await tx(async (c) => {
    for (const l of lines) {
      const ok = await c.query('UPDATE variants SET stock = stock - $1 WHERE sku = $2 AND stock >= $1', [l.qty, l.sku]);
      if (ok.rowCount !== 1) throw new HttpError(409, `${l.name} (${l.label}) just went out of stock.`);
    }
    const o = await c.get(`INSERT INTO orders (number, user_id, email, phone, address, items, totals, coupon, payment_method, payment_status, history)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`, [
      orderNumber(), req.user?.id ?? null, clean.email, clean.phone, JSON.stringify(clean), JSON.stringify(lines), JSON.stringify(totals),
      totals.couponApplied || null, payment, payment === 'cod' ? 'cod' : 'pending',
      entry('placed', payment === 'cod' ? 'Order placed. Cash on delivery.' : 'Order placed. Awaiting payment.'),
    ]);
    if (req.user && req.body?.saveAddress) {
      const dup = await c.get('SELECT 1 FROM addresses WHERE user_id = $1 AND data = $2::jsonb', [req.user.id, JSON.stringify(clean)]);
      if (!dup) await c.query('INSERT INTO addresses (user_id, data) VALUES ($1, $2)', [req.user.id, JSON.stringify(clean)]);
    }
    return o;
  });

  if (payment === 'cod') {
    await orderPlacedEmail(rowToOrder(order));
    return res.status(201).json({ order: rowToOrder(order), payment: null });
  }
  let pay;
  try {
    pay = await paymentFor(order);
  } catch (e) {
    // Could not open a payment with the gateway: undo the order so nothing stays reserved.
    await tx((c) => cancelAndRestock(c, order, 'failed', 'Payment could not be started.'));
    console.error(e);
    throw new HttpError(502, 'We could not reach the payment gateway. Nothing was charged. Please try again in a minute.');
  }
  const fresh = await get('SELECT * FROM orders WHERE id = $1', [order.id]);
  res.status(201).json({ order: rowToOrder(fresh), payment: pay });
}));

async function markPaid(order, paymentId, note) {
  const late = order.status === 'cancelled';
  const row = await get(`UPDATE orders SET payment_status = 'paid', razorpay_payment_id = $1,
      status = CASE WHEN status = 'placed' THEN 'confirmed' ELSE status END,
      history = history || $2::jsonb, updated_at = now()
    WHERE id = $3 AND payment_status <> 'paid' RETURNING *`, [
    paymentId,
    late ? entry('cancelled', `${note} after the order had expired. Refund this payment or call the customer.`) : entry('confirmed', note),
    order.id,
  ]);
  if (row && !late) await orderPlacedEmail(rowToOrder(row));
  return row || get('SELECT * FROM orders WHERE id = $1', [order.id]);
}

r.post('/payments/razorpay/verify', wrap(async (req, res) => {
  const { orderNumber: num, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
  const order = await get('SELECT * FROM orders WHERE number = $1', [String(num)]);
  if (!order || !razorpay_order_id || order.razorpay_order_id !== razorpay_order_id) return res.status(404).json({ error: 'Order not found' });
  if (!razorpayEnabled() || !verifyPaymentSignature({ razorpayOrderId: razorpay_order_id, razorpayPaymentId: razorpay_payment_id, signature: razorpay_signature })) {
    await query("UPDATE orders SET payment_status = 'failed' WHERE id = $1 AND payment_status = 'pending'", [order.id]);
    return res.status(400).json({ error: 'Payment verification failed. If money was deducted, it will be refunded automatically.' });
  }
  res.json({ order: rowToOrder(await markPaid(order, String(razorpay_payment_id), 'Payment received via Razorpay')) });
}));

// Pay again for an unpaid online order (closed the payment window, payment failed...).
r.post('/payments/retry', wrap(async (req, res) => {
  await releaseExpired();
  const o = await get('SELECT * FROM orders WHERE number = $1', [String(req.body?.orderNumber || '').trim().toUpperCase()]);
  const owner = o && ((req.user && o.user_id === req.user.id) || o.phone === digits10(req.body?.phone));
  if (!owner) return res.status(404).json({ error: 'Order not found' });
  if (o.payment_status === 'expired') throw new HttpError(400, 'This order expired because payment was not received in time. Please place it again.');
  if (o.payment_method !== 'online' || o.payment_status === 'paid' || o.status !== 'placed') throw new HttpError(400, 'This order does not need a payment.');
  res.json({ order: rowToOrder(o), payment: await paymentFor(o) });
}));

// Only while Razorpay keys are not set and not in production, so the flow can be tried locally.
r.post('/payments/demo/confirm', wrap(async (req, res) => {
  if (!demoPaymentsEnabled()) return res.status(404).json({ error: 'Not available' });
  const order = await get('SELECT * FROM orders WHERE number = $1', [String(req.body?.orderNumber)]);
  if (!order || order.payment_method !== 'online') return res.status(404).json({ error: 'Order not found' });
  res.json({ order: rowToOrder(await markPaid(order, `demo_${Date.now()}`, 'Demo payment (Razorpay keys not configured)')) });
}));

// Razorpay webhook (Dashboard → Webhooks → https://<site>/api/webhooks/razorpay,
// events: payment.captured, order.paid, payment.failed). Needs the raw body for the signature.
export const webhookRouter = Router();
webhookRouter.post('/razorpay', express.raw({ type: '*/*', limit: '200kb' }), wrap(async (req, res) => {
  const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.from(typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {}));
  if (!verifyWebhookSignature(raw, req.headers['x-razorpay-signature'])) return res.status(400).json({ error: 'Bad signature' });
  const evt = JSON.parse(raw.toString());
  const pay = evt?.payload?.payment?.entity;
  const rzpOrderId = pay?.order_id || evt?.payload?.order?.entity?.id;
  const order = rzpOrderId && await get('SELECT * FROM orders WHERE razorpay_order_id = $1', [rzpOrderId]);
  if (order && (evt.event === 'payment.captured' || evt.event === 'order.paid')) {
    await markPaid(order, pay?.id || 'webhook', 'Payment captured (Razorpay webhook)');
  } else if (order && evt.event === 'payment.failed') {
    await query(`UPDATE orders SET payment_status = 'failed', history = history || $1::jsonb, updated_at = now()
      WHERE id = $2 AND payment_status = 'pending'`, [entry(order.status, `Payment attempt failed: ${String(pay?.error_description || 'declined').slice(0, 120)}`), order.id]);
  }
  res.json({ ok: true });
}));

r.get('/orders', requireUser, wrap(async (req, res) => {
  await releaseExpired();
  const rows = await all('SELECT * FROM orders WHERE user_id = $1 ORDER BY id DESC LIMIT 100', [req.user.id]);
  res.json(rows.map(rowToOrder));
}));

// Guest-friendly order tracking: order number + phone (or the logged-in owner).
r.get('/track', wrap(async (req, res) => {
  await releaseExpired();
  const o = await get('SELECT * FROM orders WHERE number = $1', [String(req.query.order || '').trim().toUpperCase()]);
  const owner = o && ((req.user && o.user_id === req.user.id) || o.phone === digits10(req.query.phone));
  if (!owner) return res.status(404).json({ error: 'No order found with that number and phone.' });
  res.json(rowToOrder(o));
}));

// Customers can cancel before packing, as long as no online payment has gone through
// (paid orders are refunded by the store, so those go through support).
r.post('/orders/:number/cancel', wrap(async (req, res) => {
  const result = await tx(async (c) => {
    const o = await c.get('SELECT * FROM orders WHERE number = $1 FOR UPDATE', [String(req.params.number).toUpperCase()]);
    const owner = o && ((req.user && o.user_id === req.user.id) || o.phone === digits10(req.body?.phone));
    if (!owner) throw new HttpError(404, 'Order not found');
    if (!['placed', 'confirmed'].includes(o.status)) throw new HttpError(400, 'This order is already being packed or shipped, so it cannot be cancelled here. Please contact us.');
    if (o.payment_status === 'paid') throw new HttpError(400, 'This order is paid. Please contact us to cancel it and we will refund you.');
    return cancelAndRestock(c, o, o.payment_method === 'cod' ? 'cod' : 'unpaid', 'Cancelled by customer.');
  });
  await orderStatusEmail(rowToOrder(result));
  res.json(rowToOrder(result));
}));

export default r;
