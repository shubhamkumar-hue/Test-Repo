import { Router } from 'express';
import crypto from 'node:crypto';
import express from 'express';
import { db, tx, rowToOrder } from '../db.js';
import { computeTotals, pincodeInfo } from '../../shared/pricing.js';
import { SHIPPING } from '../../shared/catalog.js';
import { requireUser } from '../auth.js';
import { config, razorpayEnabled } from '../config.js';
import { createRazorpayOrder, verifyPaymentSignature, verifyWebhookSignature } from '../payments.js';

const r = Router();

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function findCoupon(code) {
  if (!code) return null;
  const c = db.prepare('SELECT * FROM coupons WHERE code = ? AND active = 1').get(String(code).trim().toUpperCase());
  return c ? { code: c.code, type: c.type, value: c.value, minSubtotal: c.min_subtotal } : undefined;
}

// Resolves client cart items against the database. Never trusts client prices.
function buildQuote(body) {
  const raw = Array.isArray(body?.items) ? body.items.slice(0, 50) : [];
  const vstmt = db.prepare(`SELECT v.*, p.name, p.slug, p.image, p.active FROM variants v JOIN products p ON p.id = v.product_id WHERE v.sku = ?`);
  const lines = [];
  const problems = [];
  for (const it of raw) {
    const qty = Math.max(1, Math.min(20, parseInt(it.qty, 10) || 1));
    const v = vstmt.get(String(it.sku));
    if (!v || !v.active) { problems.push({ sku: it.sku, error: 'No longer available' }); continue; }
    if (v.stock < qty) problems.push({ sku: v.sku, error: v.stock ? `Only ${v.stock} left` : 'Out of stock' });
    lines.push({ sku: v.sku, slug: v.slug, name: v.name, label: v.label, price: v.price, mrp: v.mrp, qty, image: v.image });
  }
  const couponCode = body?.coupon ? String(body.coupon) : '';
  const coupon = findCoupon(couponCode);
  const payment = body?.payment === 'cod' ? 'cod' : 'online';
  const totals = computeTotals(lines, { coupon, payment, shipping: SHIPPING });
  if (couponCode && coupon === undefined) totals.couponError = 'That coupon code is not valid.';
  return { lines, totals, problems, payment };
}

r.post('/cart/quote', (req, res) => res.json(buildQuote(req.body)));

function validateAddress(a = {}) {
  const clean = {
    name: String(a.name || '').trim().slice(0, 80),
    phone: String(a.phone || '').replace(/\D/g, '').slice(-10),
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

const orderNumber = () => `KSKT${new Date().toISOString().slice(2, 10).replace(/-/g, '')}${crypto.randomInt(1000, 9999)}`;

function pushHistory(order, status, note) {
  const h = JSON.parse(order.history || '[]');
  h.push({ status, note, at: new Date().toISOString() });
  return JSON.stringify(h);
}

r.post('/orders', async (req, res, next) => {
  try {
    const { lines, totals, problems, payment } = buildQuote(req.body);
    if (!lines.length) throw new HttpError(400, 'Your cart is empty.');
    if (problems.length) return res.status(409).json({ error: 'Some items in your cart changed. Please review.', problems });
    if (totals.couponError && req.body?.coupon) throw new HttpError(400, totals.couponError);
    const { clean, pin } = validateAddress(req.body?.address);
    if (payment === 'cod' && (!totals.codAllowed || !pin.cod)) throw new HttpError(400, 'Cash on delivery is not available for this order. Please pay online.');

    const number = orderNumber();
    const order = tx(() => {
      const dec = db.prepare('UPDATE variants SET stock = stock - ? WHERE sku = ? AND stock >= ?');
      for (const l of lines) {
        if (dec.run(l.qty, l.sku, l.qty).changes !== 1) throw new HttpError(409, `${l.name} (${l.label}) just went out of stock.`);
      }
      const history = JSON.stringify([{ status: 'placed', note: payment === 'cod' ? 'Cash on delivery' : 'Awaiting payment', at: new Date().toISOString() }]);
      const info = db.prepare(`INSERT INTO orders (number, user_id, email, phone, address, items, totals, coupon, payment_method, payment_status, history)
        VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(
        number, req.user?.id ?? null, clean.email, clean.phone, JSON.stringify(clean), JSON.stringify(lines), JSON.stringify(totals),
        totals.couponApplied, payment, payment === 'cod' ? 'cod' : 'pending', history,
      );
      if (req.user && req.body?.saveAddress) {
        db.prepare('INSERT INTO addresses (user_id, data) VALUES (?, ?)').run(req.user.id, JSON.stringify(clean));
      }
      return db.prepare('SELECT * FROM orders WHERE id = ?').get(info.lastInsertRowid);
    });

    let payment_ = null;
    if (payment === 'online') {
      if (razorpayEnabled()) {
        const rzp = await createRazorpayOrder({ amount: totals.total, receipt: number, notes: { order: number } });
        db.prepare('UPDATE orders SET razorpay_order_id = ? WHERE id = ?').run(rzp.id, order.id);
        payment_ = { provider: 'razorpay', keyId: config.razorpay.keyId, razorpayOrderId: rzp.id, amount: rzp.amount, currency: 'INR', name: config.storeName };
      } else {
        payment_ = { provider: 'demo' };
      }
    }
    res.status(201).json({ order: rowToOrder(db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id)), payment: payment_ });
  } catch (e) { next(e); }
});

function markPaid(order, paymentId, note) {
  if (order.payment_status === 'paid') return;
  db.prepare(`UPDATE orders SET payment_status = 'paid', razorpay_payment_id = ?, status = 'confirmed', history = ?, updated_at = datetime('now') WHERE id = ?`)
    .run(paymentId, pushHistory(order, 'confirmed', note), order.id);
}

r.post('/payments/razorpay/verify', (req, res) => {
  const { orderNumber: num, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
  const order = db.prepare('SELECT * FROM orders WHERE number = ?').get(String(num));
  if (!order || order.razorpay_order_id !== razorpay_order_id) return res.status(404).json({ error: 'Order not found' });
  if (!verifyPaymentSignature({ razorpayOrderId: razorpay_order_id, razorpayPaymentId: razorpay_payment_id, signature: razorpay_signature })) {
    db.prepare(`UPDATE orders SET payment_status = 'failed' WHERE id = ?`).run(order.id);
    return res.status(400).json({ error: 'Payment verification failed.' });
  }
  markPaid(order, razorpay_payment_id, 'Payment received via Razorpay');
  res.json({ order: rowToOrder(db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id)) });
});

// Only active while Razorpay keys are not configured, so the full flow can be tried locally.
r.post('/payments/demo/confirm', (req, res) => {
  if (razorpayEnabled()) return res.status(404).json({ error: 'Not available' });
  const order = db.prepare('SELECT * FROM orders WHERE number = ?').get(String(req.body?.orderNumber));
  if (!order || order.payment_method !== 'online') return res.status(404).json({ error: 'Order not found' });
  markPaid(order, `demo_${Date.now()}`, 'Demo payment (Razorpay keys not configured)');
  res.json({ order: rowToOrder(db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id)) });
});

// Razorpay webhook: needs the raw body for signature checks.
export const webhookRouter = Router();
webhookRouter.post('/razorpay', express.raw({ type: 'application/json' }), (req, res) => {
  if (!verifyWebhookSignature(req.body, req.headers['x-razorpay-signature'])) return res.status(400).end();
  const evt = JSON.parse(req.body.toString());
  const pay = evt?.payload?.payment?.entity;
  if (evt.event === 'payment.captured' && pay?.order_id) {
    const order = db.prepare('SELECT * FROM orders WHERE razorpay_order_id = ?').get(pay.order_id);
    if (order) markPaid(order, pay.id, 'Payment captured (webhook)');
  }
  res.json({ ok: true });
});

r.get('/orders', requireUser, (req, res) => {
  const rows = db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 100').all(req.user.id);
  res.json(rows.map(rowToOrder));
});

// Guest-friendly order tracking: order number + phone.
r.get('/track', (req, res) => {
  const number = String(req.query.order || '').trim().toUpperCase();
  const phone = String(req.query.phone || '').replace(/\D/g, '').slice(-10);
  const o = db.prepare('SELECT * FROM orders WHERE number = ? AND phone = ?').get(number, phone);
  if (!o) return res.status(404).json({ error: 'No order found with that number and phone.' });
  res.json(rowToOrder(o));
});

export { HttpError };
export default r;
