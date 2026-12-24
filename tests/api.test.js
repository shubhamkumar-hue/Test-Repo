import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

// In-memory Postgres (PGlite): same SQL as Neon in production, nothing written to disk.
process.env.PGLITE_DIR = 'memory://';
delete process.env.DATABASE_URL;
delete process.env.POSTGRES_URL;
process.env.JWT_SECRET = 'test-secret';
process.env.ORDER_HOLD_MINUTES = '60';
const { app } = await import('../server/app.js');
const { ensureSeeded } = await import('../server/seed.js');
const db = await import('../server/db.js');
const { releaseExpired } = await import('../server/routes/orders.js');
const { computeTotals, pincodeInfo } = await import('../shared/pricing.js');

let server, base;
before(async () => {
  await ensureSeeded();
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://localhost:${server.address().port}/api`;
});
after(async () => { await new Promise((r) => server.close(r)); await db.closeDb(); });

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

const stockOf = async (slug, sku) => (await j(`/products/${slug}`)).body.variants.find((v) => v.sku === sku).stock;
const adminAuth = async () => {
  const login = await j('/auth/login', { method: 'POST', body: { email: 'admin@khetsekitchentak.in', password: 'ChangeMe@123' } });
  return { Authorization: `Bearer ${login.body.token}` };
};

test('health answers and reports demo payments locally', async () => {
  const h = await j('/health');
  assert.equal(h.body.ok, true);
  assert.equal(h.body.payments, 'demo');
  assert.equal(h.body.db, 'pglite');
});

test('unpaid online order: retry payment, then expiry returns stock', async () => {
  const before = await stockOf('kachi-ghani-mustard-oil', 'MO-1L');
  const o = await j('/orders', { method: 'POST', body: { items: [{ sku: 'MO-1L', qty: 2 }], payment: 'online', address } });
  assert.equal(o.status, 201);
  assert.equal(await stockOf('kachi-ghani-mustard-oil', 'MO-1L'), before - 2);
  const number = o.body.order.number;
  // wrong phone cannot retry; right phone can
  assert.equal((await j('/payments/retry', { method: 'POST', body: { orderNumber: number, phone: '9000000000' } })).status, 404);
  const retry = await j('/payments/retry', { method: 'POST', body: { orderNumber: number, phone: address.phone } });
  assert.equal(retry.body.payment.provider, 'demo');
  // pretend the hold window passed
  await db.query("UPDATE orders SET created_at = now() - interval '2 hours' WHERE number = $1", [number]);
  assert.equal(await releaseExpired({ force: true }), 1);
  assert.equal(await stockOf('kachi-ghani-mustard-oil', 'MO-1L'), before);
  const t = await j(`/track?order=${number}&phone=${address.phone}`);
  assert.equal(t.body.status, 'cancelled');
  assert.equal(t.body.paymentStatus, 'expired');
  assert.match((await j('/payments/retry', { method: 'POST', body: { orderNumber: number, phone: address.phone } })).body.error, /expired/);
});

test('customer can cancel a COD order before packing; stock comes back', async () => {
  const before = await stockOf('kachi-ghani-mustard-oil', 'MO-1L');
  const o = await j('/orders', { method: 'POST', body: { items: [{ sku: 'MO-1L', qty: 1 }], payment: 'cod', address } });
  const c = await j(`/orders/${o.body.order.number}/cancel`, { method: 'POST', body: { phone: address.phone } });
  assert.equal(c.body.status, 'cancelled');
  assert.equal(await stockOf('kachi-ghani-mustard-oil', 'MO-1L'), before);
});

test('admin ships with courier + AWB, customer sees it; COD delivered counts as paid', async () => {
  const auth = await adminAuth();
  const o = await j('/orders', { method: 'POST', body: { items: [{ sku: 'MO-1L', qty: 1 }], payment: 'cod', address } });
  const n = o.body.order.number;
  assert.equal((await j(`/admin/orders/${n}`, { method: 'PATCH', headers: auth, body: { status: 'shipped' } })).status, 400);
  assert.equal((await j(`/admin/orders/${n}`, { method: 'PATCH', headers: auth, body: { shipment: { courier: 'X', awb: '1', trackingUrl: 'javascript:alert(1)' } } })).status, 400);
  const s = await j(`/admin/orders/${n}`, { method: 'PATCH', headers: auth, body: { status: 'shipped', shipment: { courier: 'Delhivery', awb: 'DL123456', trackingUrl: 'https://www.delhivery.com/track/package/DL123456' } } });
  assert.equal(s.body.status, 'shipped');
  const t = await j(`/track?order=${n}&phone=${address.phone}`);
  assert.equal(t.body.shipment.awb, 'DL123456');
  assert.equal((await j(`/orders/${n}/cancel`, { method: 'POST', body: { phone: address.phone } })).status, 400);
  const d = await j(`/admin/orders/${n}`, { method: 'PATCH', headers: auth, body: { status: 'delivered' } });
  assert.equal(d.body.paymentStatus, 'paid');
});

test('account: logged-in orders, profile, password change signs out old tokens, reset link', async () => {
  const reg = await j('/auth/register', { method: 'POST', body: { name: 'Meera', email: 'meera@example.com', password: 'password123' } });
  const auth = { Authorization: `Bearer ${reg.body.token}` };
  await j('/orders', { method: 'POST', headers: auth, body: { items: [{ sku: 'MO-1L', qty: 1 }], payment: 'cod', address, saveAddress: true } });
  const mine = await j('/orders', { headers: auth });
  assert.equal(mine.body.length, 1);
  assert.equal((await j('/auth/addresses', { headers: auth })).body.length, 1);
  const p = await j('/auth/me', { method: 'PATCH', headers: auth, body: { name: 'Meera Rao', phone: '9123456789' } });
  assert.equal(p.body.user.name, 'Meera Rao');

  assert.equal((await j('/auth/password', { method: 'POST', headers: auth, body: { current: 'wrong-pass', password: 'newpassword1' } })).status, 400);
  const ch = await j('/auth/password', { method: 'POST', headers: auth, body: { current: 'password123', password: 'newpassword1' } });
  assert.ok(ch.body.token);
  assert.equal((await j('/auth/me', { headers: auth })).status, 401);
  assert.equal((await j('/auth/me', { headers: { Authorization: `Bearer ${ch.body.token}` } })).status, 200);

  // forgot always answers ok; reset works once with a valid token
  assert.equal((await j('/auth/forgot', { method: 'POST', body: { email: 'nobody@example.com' } })).body.ok, true);
  const token = 'test-reset-token';
  const user = await db.get('SELECT id FROM users WHERE email = $1', ['meera@example.com']);
  await db.query("INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES ($1, $2, now() + interval '30 minutes')",
    [crypto.createHash('sha256').update(token).digest('hex'), user.id]);
  const rs = await j('/auth/reset', { method: 'POST', body: { token, password: 'resetpass99' } });
  assert.equal(rs.status, 200);
  assert.equal((await j('/auth/reset', { method: 'POST', body: { token, password: 'again12345' } })).status, 400);
  assert.equal((await j('/auth/login', { method: 'POST', body: { email: 'meera@example.com', password: 'resetpass99' } })).status, 200);
});

test('catalog sync is skipped when nothing changed', async () => {
  const { seed } = await import('../server/seed.js');
  assert.equal(await seed(), false);
});

test('Razorpay: order, forged signature rejected, real signature and webhook accepted', async () => {
  const { config } = await import('../server/config.js');
  const saved = { ...config.razorpay };
  Object.assign(config.razorpay, { keyId: 'rzp_test_x', keySecret: 'secret_x', webhookSecret: 'hook_x' });
  const realFetch = globalThis.fetch;
  let n = 0;
  globalThis.fetch = async (url, opts) => {
    if (String(url).startsWith('https://api.razorpay.com/v1/orders')) {
      const body = JSON.parse(opts.body);
      return new Response(JSON.stringify({ id: `order_test_${++n}`, amount: body.amount, currency: 'INR' }), { status: 200 });
    }
    return realFetch(url, opts);
  };
  try {
    const hmac = (key, data) => crypto.createHmac('sha256', key).update(data).digest('hex');
    const o = await j('/orders', { method: 'POST', body: { items: [{ sku: 'MK-SP-80', qty: 1 }], payment: 'online', address } });
    assert.equal(o.body.payment.provider, 'razorpay');
    const rid = o.body.payment.razorpayOrderId;
    assert.equal(o.body.payment.amount, o.body.order.totals.total * 100);
    assert.equal((await j('/payments/demo/confirm', { method: 'POST', body: { orderNumber: o.body.order.number } })).status, 404);

    const forged = await j('/payments/razorpay/verify', { method: 'POST', body: { orderNumber: o.body.order.number, razorpay_order_id: rid, razorpay_payment_id: 'pay_1', razorpay_signature: 'f'.repeat(64) } });
    assert.equal(forged.status, 400);
    const ok = await j('/payments/razorpay/verify', { method: 'POST', body: { orderNumber: o.body.order.number, razorpay_order_id: rid, razorpay_payment_id: 'pay_1', razorpay_signature: hmac('secret_x', `${rid}|pay_1`) } });
    assert.equal(ok.body.order.paymentStatus, 'paid');
    assert.equal(ok.body.order.status, 'confirmed');

    // webhook for a second order (customer closed the browser after paying)
    const o2 = await j('/orders', { method: 'POST', body: { items: [{ sku: 'MK-SP-80', qty: 1 }], payment: 'online', address } });
    const payload = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_2', order_id: o2.body.payment.razorpayOrderId } } } });
    const post = (sig) => fetch(`${base}/webhooks/razorpay`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-razorpay-signature': sig }, body: payload });
    assert.equal((await post('bad')).status, 400);
    assert.equal((await post(hmac('hook_x', payload))).status, 200);
    const t = await j(`/track?order=${o2.body.order.number}&phone=${address.phone}`);
    assert.equal(t.body.paymentStatus, 'paid');
  } finally {
    globalThis.fetch = realFetch;
    Object.assign(config.razorpay, saved);
  }
});
