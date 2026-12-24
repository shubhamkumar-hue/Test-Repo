// Talks to the Express backend. If the backend is not reachable (for example when the
// storefront is opened as a static preview), it falls back to a local mode that uses the
// same catalog and pricing rules and keeps orders in localStorage.
import { SEGMENTS, PRODUCTS, BATCHES, COUPONS, SHIPPING } from '../shared/catalog.js';
import { computeTotals, pincodeInfo } from '../shared/pricing.js';

const TOKEN_KEY = 'kskt.token';
let mode = null; // 'server' | 'local'

export const auth = {
  get token() { return localStorage.getItem(TOKEN_KEY); },
  set token(t) { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); },
};

async function detect() {
  if (mode) return mode;
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 8000);
    const r = await fetch('api/health', { signal: ctl.signal });
    clearTimeout(t);
    const j = r.ok && (await r.json());
    mode = j && j.ok ? 'server' : 'local';
    if (j) { api.paymentsMode = j.payments; api.emailEnabled = Boolean(j.email); }
  } catch {
    mode = 'local';
  }
  return mode;
}

async function http(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (auth.token) headers.Authorization = `Bearer ${auth.token}`;
  const r = await fetch(`api/${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const err = new Error(j.error || `Request failed (${r.status})`);
    err.status = r.status; err.data = j;
    throw err;
  }
  return j;
}

// ---------------- local fallback ----------------
const L = {
  read: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  write: (k, v) => localStorage.setItem(k, JSON.stringify(v)),
};
const findVariant = (sku) => {
  for (const p of PRODUCTS) for (const v of p.variants) if (v.sku === sku) return { p, v };
  return null;
};
function localQuote(body) {
  const lines = [];
  const problems = [];
  for (const it of body.items || []) {
    const f = findVariant(it.sku);
    if (!f) { problems.push({ sku: it.sku, error: 'No longer available' }); continue; }
    lines.push({ sku: f.v.sku, slug: f.p.slug, name: f.p.name, label: f.v.label, price: f.v.price, mrp: f.v.mrp, qty: Math.max(1, Math.min(20, it.qty | 0)), image: f.p.image });
  }
  const code = (body.coupon || '').trim().toUpperCase();
  const c = COUPONS.find((x) => x.code === code);
  const payment = body.payment === 'cod' ? 'cod' : 'online';
  const totals = computeTotals(lines, { coupon: c || null, payment, shipping: SHIPPING });
  if (code && !c) totals.couponError = 'That coupon code is not valid.';
  return { lines, totals, problems, payment };
}
function localUser() { return L.read('kskt.localUser', null); }

const local = {
  segments: async () => SEGMENTS,
  products: async ({ segment, q } = {}) => PRODUCTS.filter((p) => (!segment || p.segment === segment) && (!q || (p.name + p.short + p.description).toLowerCase().includes(q.toLowerCase()))),
  product: async (slug) => { const p = PRODUCTS.find((x) => x.slug === slug); if (!p) throw Object.assign(new Error('Product not found'), { status: 404 }); return p; },
  pincode: async (pin) => pincodeInfo(pin),
  trace: async (code) => { const b = BATCHES.find((x) => x.code === code.toUpperCase()); if (!b) throw new Error('We could not find that batch code. Check the tag on your seed potli.'); return b; },
  quote: async (body) => localQuote(body),
  placeOrder: async (body) => {
    const q = localQuote(body);
    if (!q.lines.length) throw new Error('Your cart is empty.');
    const a = body.address || {};
    if (!/^[6-9]\d{9}$/.test(String(a.phone || '').replace(/\D/g, '').slice(-10))) throw new Error('Please enter a valid 10-digit Indian mobile number.');
    if (!pincodeInfo(a.pincode).serviceable) throw new Error('We do not deliver to that PIN code yet.');
    const number = `KSKT${new Date().toISOString().slice(2, 10).replace(/-/g, '')}${Math.floor(1000 + Math.random() * 9000)}`;
    const order = {
      number, email: a.email, phone: String(a.phone).replace(/\D/g, '').slice(-10), address: a, items: q.lines, totals: q.totals,
      paymentMethod: q.payment, paymentStatus: q.payment === 'cod' ? 'cod' : 'pending', status: 'placed',
      history: [{ status: 'placed', note: q.payment === 'cod' ? 'Cash on delivery' : 'Awaiting payment', at: new Date().toISOString() }],
      createdAt: new Date().toISOString(), userEmail: localUser()?.email,
    };
    L.write('kskt.orders', [order, ...L.read('kskt.orders', [])]);
    return { order, payment: q.payment === 'online' ? { provider: 'demo' } : null };
  },
  confirmDemo: async (number) => {
    const orders = L.read('kskt.orders', []);
    const o = orders.find((x) => x.number === number);
    if (o) { o.paymentStatus = 'paid'; o.status = 'confirmed'; o.history.push({ status: 'confirmed', note: 'Demo payment', at: new Date().toISOString() }); }
    L.write('kskt.orders', orders);
    return { order: o };
  },
  myOrders: async () => { const u = localUser(); return L.read('kskt.orders', []).filter((o) => u && o.userEmail === u.email); },
  track: async (number, phone) => {
    const o = L.read('kskt.orders', []).find((x) => x.number === number.toUpperCase() && x.phone === String(phone).replace(/\D/g, '').slice(-10));
    if (!o) throw new Error('No order found with that number and phone.');
    return o;
  },
  login: async ({ email }) => { const users = L.read('kskt.localUsers', {}); const u = users[email?.toLowerCase()]; if (!u) throw new Error('Email or password is incorrect.'); L.write('kskt.localUser', u); auth.token = 'local'; return { user: u }; },
  register: async ({ name, email, phone, password }) => {
    if (!name || !email || (password || '').length < 8) throw new Error('Please fill in your name, email and an 8+ character password.');
    const u = { id: Date.now(), name, email: email.toLowerCase(), phone, role: 'customer' };
    const users = L.read('kskt.localUsers', {}); users[u.email] = u; L.write('kskt.localUsers', users); L.write('kskt.localUser', u); auth.token = 'local';
    return { user: u };
  },
  me: async () => { const u = localUser(); if (!u || !auth.token) throw new Error('Not logged in'); return { user: u }; },
  newsletter: async () => ({ ok: true, coupon: 'FIRSTHARVEST' }),
  retryPayment: async (number) => ({ order: L.read('kskt.orders', []).find((x) => x.number === number), payment: { provider: 'demo' } }),
  cancelOrder: async (number) => {
    const orders = L.read('kskt.orders', []);
    const o = orders.find((x) => x.number === number);
    if (!o) throw new Error('Order not found');
    o.status = 'cancelled';
    o.history.push({ status: 'cancelled', note: 'Cancelled by customer.', at: new Date().toISOString() });
    L.write('kskt.orders', orders);
    return o;
  },
  addresses: async () => [],
};

const server = {
  segments: () => http('segments'),
  products: ({ segment, q } = {}) => http(`products?${new URLSearchParams(Object.entries({ segment, q }).filter(([, v]) => v))}`),
  product: (slug) => http(`products/${encodeURIComponent(slug)}`),
  pincode: (pin) => http(`pincode/${encodeURIComponent(pin)}`),
  trace: (code) => http(`trace/${encodeURIComponent(code)}`),
  quote: (body) => http('cart/quote', { method: 'POST', body }),
  placeOrder: (body) => http('orders', { method: 'POST', body }),
  confirmDemo: (orderNumber) => http('payments/demo/confirm', { method: 'POST', body: { orderNumber } }),
  verifyRazorpay: (body) => http('payments/razorpay/verify', { method: 'POST', body }),
  myOrders: () => http('orders'),
  track: (order, phone) => http(`track?${new URLSearchParams({ order, phone })}`),
  login: async (body) => { const r = await http('auth/login', { method: 'POST', body }); auth.token = r.token; return r; },
  register: async (body) => { const r = await http('auth/register', { method: 'POST', body }); auth.token = r.token; return r; },
  me: () => http('auth/me'),
  newsletter: (email) => http('newsletter', { method: 'POST', body: { email } }),
  retryPayment: (orderNumber, phone) => http('payments/retry', { method: 'POST', body: { orderNumber, phone } }),
  cancelOrder: (number, phone) => http(`orders/${encodeURIComponent(number)}/cancel`, { method: 'POST', body: { phone } }),
  updateProfile: (body) => http('auth/me', { method: 'PATCH', body }),
  changePassword: async (body) => { const r = await http('auth/password', { method: 'POST', body }); auth.token = r.token; return r; },
  forgotPassword: (email) => http('auth/forgot', { method: 'POST', body: { email } }),
  resetPassword: async (token, password) => { const r = await http('auth/reset', { method: 'POST', body: { token, password } }); auth.token = r.token; return r; },
  addresses: () => http('auth/addresses'),
  deleteAddress: (id) => http(`auth/addresses/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};

export const api = new Proxy({ paymentsMode: 'demo', emailEnabled: false }, {
  get(target, prop) {
    if (prop in target) return target[prop];
    return async (...args) => {
      const m = await detect();
      const impl = (m === 'server' ? server : local)[prop];
      if (!impl) throw new Error(`Unsupported: ${String(prop)}`);
      return impl(...args);
    };
  },
  set(target, prop, value) { target[prop] = value; return true; },
});

export const getMode = detect;
export function logout() { auth.token = null; localStorage.removeItem('kskt.localUser'); }
