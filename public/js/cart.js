// Cart state lives in localStorage; prices are always re-quoted by the backend.
const KEY = 'kskt.cart';
const listeners = new Set();

function read() {
  try { return JSON.parse(localStorage.getItem(KEY)) || { items: [], coupon: '' }; } catch { return { items: [], coupon: '' }; }
}
let state = read();

function save() {
  localStorage.setItem(KEY, JSON.stringify(state));
  listeners.forEach((fn) => fn(state));
}

export const cart = {
  get items() { return state.items; },
  get coupon() { return state.coupon; },
  get count() { return state.items.reduce((s, i) => s + i.qty, 0); },
  add(sku, qty = 1) {
    const it = state.items.find((i) => i.sku === sku);
    if (it) it.qty = Math.min(20, it.qty + qty); else state.items.push({ sku, qty: Math.min(20, qty) });
    save();
  },
  set(sku, qty) {
    if (qty <= 0) state.items = state.items.filter((i) => i.sku !== sku);
    else { const it = state.items.find((i) => i.sku === sku); if (it) it.qty = Math.min(20, qty); }
    save();
  },
  remove(sku) { state.items = state.items.filter((i) => i.sku !== sku); save(); },
  setCoupon(code) { state.coupon = (code || '').trim().toUpperCase(); save(); },
  clear() { state = { items: [], coupon: '' }; save(); },
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
};

window.addEventListener('storage', (e) => { if (e.key === KEY) { state = read(); listeners.forEach((fn) => fn(state)); } });
