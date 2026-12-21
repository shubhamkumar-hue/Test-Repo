import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kskt-'));
process.env.DB_PATH = path.join(dir, 'test.db');
process.env.JWT_SECRET = 'test-secret';
const { app } = await import('../server/index.js');
const { db } = await import('../server/db.js');
const { computeTotals, pincodeInfo } = await import('../shared/pricing.js');

let server, base;
before(async () => { server = app.listen(0); await new Promise((r) => server.once('listening', r)); base = `http://localhost:${server.address().port}/api`; });
// Close the SQLite handle first: Windows will not delete a file that is still open.
after(async () => { await new Promise((r) => server.close(r)); db.close(); fs.rmSync(dir, { recursive: true, force: true }); });

const j = async (p, opts = {}) => {
  const r = await fetch(base + p, { ...opts, headers: { 'content-type': 'application/json', ...(opts.headers || {}) }, body: opts.body && JSON.stringify(opts.body) });
  return { status: r.status, body: await r.json() };
};
const address = { name: 'Asha Verma', phone: '9876543210', email: 'asha@example.com', line1: '12 Civil Lines', city: 'Jaipur', state: 'Rajasthan', pincode: '302001' };

test('pricing: free shipping, coupon and COD fee', () => {
  const ship = { freeAbove: 499, fee: 49, codFee: 30, codMax: 5000 };
  const lines = [{ price: 200, mrp: 250, qty: 2 }];
  const t = computeTotals(lines, { shipping: ship });
  assert.equal(t.shippingFee, 49);
  assert.equal(t.total, 449);
  const c = computeTotals(lines, { coupon: { code: 'X', type: 'percent', value: 10, minSubtotal: 0 }, payment: 'cod', shipping: ship });
  assert.equal(c.discount, 40);
  assert.equal(c.total, 360 + 49 + 30);
  assert.equal(computeTotals([{ price: 500, qty: 1 }], { shipping: ship }).shippingFee, 0);
});

test('pincode validation', () => {
  assert.equal(pincodeInfo('110016').serviceable, true);
  assert.equal(pincodeInfo('012345').valid, false);
  assert.equal(pincodeInfo('abc').valid, false);
});

test('catalog lists four segments and filters products', async () => {
  const segs = await j('/segments');
  assert.deepEqual(segs.body.map((s) => s.id), ['khet', 'makhana', 'cookies', 'mom-son']);
  const kids = await j('/products?segment=mom-son');
  assert.ok(kids.body.length >= 4);
  assert.ok(kids.body.every((p) => p.segment === 'mom-son'));
  const oil = await j('/products/kachi-ghani-mustard-oil');
  assert.equal(oil.body.proof.label, '20 g mustard seed potli');
});

test('quote ignores client prices and applies coupon', async () => {
  const q = await j('/cart/quote', { method: 'POST', body: { items: [{ sku: 'MO-1L', qty: 2, price: 1 }], coupon: 'firstharvest' } });
  assert.equal(q.body.totals.subtotal, 698);
  assert.equal(q.body.totals.discount, 70);
  const bad = await j('/cart/quote', { method: 'POST', body: { items: [{ sku: 'MO-1L', qty: 1 }], coupon: 'NOPE' } });
  assert.match(bad.body.totals.couponError, /not valid/);
});

test('COD order decrements stock, is trackable, and admin can update it', async () => {
  const before = (await j('/products/kachi-ghani-mustard-oil')).body.variants.find((v) => v.sku === 'MO-1L').stock;
  const o = await j('/orders', { method: 'POST', body: { items: [{ sku: 'MO-1L', qty: 3 }], payment: 'cod', address } });
  assert.equal(o.status, 201);
  assert.equal(o.body.order.paymentStatus, 'cod');
  const afterStock = (await j('/products/kachi-ghani-mustard-oil')).body.variants.find((v) => v.sku === 'MO-1L').stock;
  assert.equal(afterStock, before - 3);

  const t = await j(`/track?order=${o.body.order.number}&phone=9876543210`);
  assert.equal(t.body.status, 'placed');
  assert.equal((await j(`/track?order=${o.body.order.number}&phone=9000000000`)).status, 404);

  const login = await j('/auth/login', { method: 'POST', body: { email: 'admin@khetsekitchentak.in', password: 'ChangeMe@123' } });
  const auth = { Authorization: `Bearer ${login.body.token}` };
  const upd = await j(`/admin/orders/${o.body.order.number}`, { method: 'PATCH', headers: auth, body: { status: 'cancelled' } });
  assert.equal(upd.body.status, 'cancelled');
  const restocked = (await j('/products/kachi-ghani-mustard-oil')).body.variants.find((v) => v.sku === 'MO-1L').stock;
  assert.equal(restocked, before);
});

test('online order in demo mode can be confirmed', async () => {
  const o = await j('/orders', { method: 'POST', body: { items: [{ sku: 'MK-SP-80', qty: 1 }], payment: 'online', address } });
  assert.equal(o.body.payment.provider, 'demo');
  const c = await j('/payments/demo/confirm', { method: 'POST', body: { orderNumber: o.body.order.number } });
  assert.equal(c.body.order.paymentStatus, 'paid');
  assert.equal(c.body.order.status, 'confirmed');
});

test('order validation rejects bad phone and empty cart', async () => {
  assert.equal((await j('/orders', { method: 'POST', body: { items: [], address } })).status, 400);
  const r = await j('/orders', { method: 'POST', body: { items: [{ sku: 'MO-1L', qty: 1 }], address: { ...address, phone: '12345' } } });
  assert.equal(r.status, 400);
});

test('auth: register, me, and admin routes are protected', async () => {
  const reg = await j('/auth/register', { method: 'POST', body: { name: 'Ravi', email: 'ravi@example.com', password: 'password123' } });
  assert.equal(reg.status, 201);
  const me = await j('/auth/me', { headers: { Authorization: `Bearer ${reg.body.token}` } });
  assert.equal(me.body.user.email, 'ravi@example.com');
  assert.equal((await j('/admin/stats', { headers: { Authorization: `Bearer ${reg.body.token}` } })).status, 403);
  assert.equal((await j('/auth/register', { method: 'POST', body: { name: 'Ravi', email: 'ravi@example.com', password: 'password123' } })).status, 409);
});

test('batch tracing', async () => {
  const b = await j('/trace/kskt-mo-2412');
  assert.equal(b.body.region, 'Bharatpur, Rajasthan');
  assert.equal((await j('/trace/NOPE')).status, 404);
});
