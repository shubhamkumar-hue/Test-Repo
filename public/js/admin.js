import { esc } from './art.js';

const TOKEN_KEY = 'kskt.token';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const view = $('#view');
const inr = (n) => `₹${Number(n).toLocaleString('en-IN')}`;
const STATUSES = ['placed', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled'];
const SEG_COLORS = { khet: '#E3B505', makhana: '#C98B4B', cookies: '#8A5A2B', 'mom-son': '#6E9F5C' };
const SEG_NAMES = { khet: 'Farm oils', makhana: 'Makhana', cookies: 'Cookies', 'mom-son': 'Mom & Kids' };

async function http(path, opts = {}) {
  const r = await fetch(`api/${path}`, {
    method: opts.method || 'GET',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem(TOKEN_KEY) || ''}` },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || `Request failed (${r.status})`), { status: r.status });
  return j;
}

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2500);
}

function loginView(err = '') {
  $('#tabs').hidden = true; $('#logout').hidden = true;
  view.innerHTML = `
    <div class="auth-box panel">
      <h2>Admin login</h2>
      ${err ? `<div class="alert">${esc(err)}</div>` : ''}
      <form id="lf" class="form-grid" style="grid-template-columns:1fr">
        <div class="field"><label for="e">Email</label><input id="e" type="email" required autocomplete="username"></div>
        <div class="field"><label for="p">Password</label><input id="p" type="password" required autocomplete="current-password"></div>
        <button class="btn btn-primary btn-block">Log in</button>
      </form>
    </div>`;
  $('#lf').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const r = await http('auth/login', { method: 'POST', body: { email: $('#e').value, password: $('#p').value } });
      if (r.user.role !== 'admin') return loginView('This account does not have admin access.');
      localStorage.setItem(TOKEN_KEY, r.token);
      start();
    } catch (er) { loginView(er.message); }
  });
}

async function overview() {
  const s = await http('admin/stats');
  const max = Math.max(1, ...Object.values(s.bySegment));
  view.innerHTML = `
    <div class="kpis">
      <div class="kpi"><small>Revenue</small><b>${inr(s.revenue)}</b></div>
      <div class="kpi"><small>Orders</small><b>${s.orders}</b></div>
      <div class="kpi"><small>Avg order value</small><b>${inr(s.avgOrder)}</b></div>
      <div class="kpi"><small>To fulfil</small><b>${s.pending}</b></div>
      <div class="kpi"><small>Awaiting payment</small><b>${s.awaitingPayment ?? 0}</b></div>
      <div class="kpi"><small>Customers</small><b>${s.customers}</b></div>
      <div class="kpi"><small>Newsletter</small><b>${s.subscribers}</b></div>
    </div>
    <div class="two-col">
      <div class="panel"><h3>Sales by segment</h3>
        ${Object.keys(SEG_NAMES).map((k) => `<div class="bar-row"><span>${SEG_NAMES[k]}</span><span class="track"><i style="width:${((s.bySegment[k] || 0) / max) * 100}%;background:${SEG_COLORS[k]}"></i></span><b style="text-align:right">${inr(s.bySegment[k] || 0)}</b></div>`).join('')}
      </div>
      <div class="panel"><h3>Low stock</h3>
        ${s.lowStock.length ? `<table class="table"><tr><th>Product</th><th>Size</th><th>Stock</th></tr>${s.lowStock.map((v) => `<tr><td>${esc(v.name)}</td><td>${esc(v.label)}</td><td class="low">${v.stock}</td></tr>`).join('')}</table>` : '<p class="muted">All products are well stocked.</p>'}
      </div>
    </div>`;
}

const when = (d) => new Date(/Z$|[+-]\d\d:?\d\d$/.test(String(d)) ? d : `${d}Z`).toLocaleString('en-IN');
const PAY_CLASS = { paid: 'delivered', pending: 'placed', failed: 'cancelled', expired: 'cancelled', unpaid: 'cancelled' };

async function orders(filter = '', q = '') {
  const qs = new URLSearchParams(Object.entries({ status: filter, q }).filter(([, v]) => v));
  const list = await http(`admin/orders?${qs}`);
  view.innerHTML = `
    <div class="filters">
      <button class="chip ${!filter ? 'active' : ''}" data-f="">All</button>
      ${STATUSES.map((s) => `<button class="chip ${filter === s ? 'active' : ''}" data-f="${s}">${s[0].toUpperCase() + s.slice(1)}</button>`).join('')}
      <form id="orderSearch" style="margin-left:auto;display:flex;gap:6px"><input name="q" placeholder="Order no., phone or email" value="${esc(q)}" style="min-width:220px"><button class="btn btn-sm">Search</button></form>
    </div>
    <div class="scroll"><table class="table">
      <tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Payment</th><th>Status &amp; shipment</th></tr>
      ${list.map((o) => {
        const s = o.shipment || {};
        const off = o.status === 'cancelled' ? 'disabled' : '';
        const last = o.history[o.history.length - 1];
        return `<tr>
        <td><b>${esc(o.number)}</b><br><span class="muted">${esc(when(o.createdAt))}</span></td>
        <td>${esc(o.address.name)}<br><span class="muted">${esc(o.phone)} · ${esc(o.email)}<br>${esc(o.address.line1)}, ${esc(o.address.city)} ${esc(o.address.pincode)}</span></td>
        <td>${o.items.map((l) => `${esc(l.name)} (${esc(l.label)}) × ${l.qty}`).join('<br>')}</td>
        <td><b>${inr(o.totals.total)}</b></td>
        <td>${o.paymentMethod === 'cod' ? 'COD' : 'Online'}<br><span class="status ${PAY_CLASS[o.paymentStatus] || ''}">${esc(o.paymentStatus)}</span></td>
        <td data-row="${esc(o.number)}">
          <select data-status ${off}>${STATUSES.map((x) => `<option ${x === o.status ? 'selected' : ''}>${x}</option>`).join('')}</select>
          <details style="margin-top:6px"><summary class="muted" style="cursor:pointer">${s.awb ? `${esc(s.courier)} · ${esc(s.awb)}` : 'Add courier / AWB'}</summary>
            <div style="display:grid;gap:4px;margin-top:6px;min-width:200px">
              <input data-courier placeholder="Courier (e.g. Delhivery)" value="${esc(s.courier || '')}" ${off}>
              <input data-awb placeholder="AWB / tracking number" value="${esc(s.awb || '')}" ${off}>
              <input data-url placeholder="https:// tracking link (optional)" value="${esc(s.trackingUrl || '')}" ${off}>
              <button class="btn btn-sm" data-ship ${off}>Save shipment</button>
            </div>
          </details>
          ${last ? `<div class="muted" style="font-size:.75rem;margin-top:4px">${esc(last.note)}</div>` : ''}
        </td>
      </tr>`; }).join('') || '<tr><td colspan="6" class="muted">No orders found.</td></tr>'}
    </table></div>`;
  $$('[data-f]').forEach((b) => b.onclick = () => orders(b.dataset.f, q));
  $('#orderSearch').onsubmit = (e) => { e.preventDefault(); orders(filter, String(new FormData(e.target).get('q') || '').trim()); };
  const save = async (cell, body) => {
    const n = cell.dataset.row;
    try { await http(`admin/orders/${n}`, { method: 'PATCH', body }); toast(`Order ${n} updated`); orders(filter, q); }
    catch (e) { toast(e.message); }
  };
  const shipment = (cell) => ({ courier: $('[data-courier]', cell).value, awb: $('[data-awb]', cell).value, trackingUrl: $('[data-url]', cell).value });
  $$('[data-row]').forEach((cell) => {
    const sel = $('[data-status]', cell);
    sel.onchange = () => {
      if (sel.value === 'cancelled' && !confirm('Cancel this order and put its items back in stock?')) { orders(filter, q); return; }
      if (sel.value === 'shipped' && !$('[data-awb]', cell).value.trim()) {
        $('details', cell).open = true;
        $('[data-courier]', cell).focus();
        toast('Add the courier and AWB number, then press Save shipment.');
        return;
      }
      save(cell, { status: sel.value, shipment: shipment(cell) });
    };
    $('[data-ship]', cell).onclick = () => save(cell, { status: sel.value, shipment: shipment(cell) });
  });
}

async function products() {
  const list = await http('admin/products');
  view.innerHTML = `<div class="scroll"><table class="table">
    <tr><th>Product</th><th>Segment</th><th>SKU / size</th><th>Price ₹</th><th>MRP ₹</th><th>Stock</th><th></th><th>Live</th></tr>
    ${list.map((p) => p.variants.map((v, i) => `<tr>
      ${i === 0 ? `<td rowspan="${p.variants.length}"><b>${esc(p.name)}</b></td><td rowspan="${p.variants.length}">${SEG_NAMES[p.segment]}</td>` : ''}
      <td>${esc(v.sku)}<br><span class="muted">${esc(v.label)}</span></td>
      <td><input type="number" min="0" value="${v.price}" data-k="price"></td>
      <td><input type="number" min="0" value="${v.mrp}" data-k="mrp"></td>
      <td><input type="number" min="0" value="${v.stock}" data-k="stock" class="${v.stock < 25 ? 'low' : ''}"></td>
      <td><button class="btn btn-primary btn-sm" data-save="${esc(v.sku)}">Save</button></td>
      ${i === 0 ? `<td rowspan="${p.variants.length}"><input type="checkbox" data-active="${esc(p.slug)}" ${p.active ? 'checked' : ''} style="width:auto"></td>` : ''}
    </tr>`).join('')).join('')}
  </table></div>`;
  $$('[data-save]').forEach((b) => b.onclick = async () => {
    const tr = b.closest('tr');
    const body = Object.fromEntries($$('[data-k]', tr).map((i) => [i.dataset.k, Number(i.value)]));
    try { await http(`admin/variants/${b.dataset.save}`, { method: 'PATCH', body }); toast(`${b.dataset.save} updated`); }
    catch (e) { toast(e.message); }
  });
  $$('[data-active]').forEach((c) => c.onchange = async () => {
    await http(`admin/products/${c.dataset.active}`, { method: 'PATCH', body: { active: c.checked } });
    toast(c.checked ? 'Product is live' : 'Product hidden from store');
  });
}

async function customers() {
  const list = await http('admin/customers');
  view.innerHTML = `<table class="table"><tr><th>Name</th><th>Email</th><th>Phone</th><th>Orders</th><th>Joined</th></tr>
    ${list.map((c) => `<tr><td>${esc(c.name)}</td><td>${esc(c.email)}</td><td>${esc(c.phone || '')}</td><td>${c.orders}</td><td>${esc(new Date(c.created_at).toLocaleDateString('en-IN'))}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">No customers yet.</td></tr>'}
  </table>`;
}

async function batches() {
  const list = await http('admin/batches');
  const fields = ['code', 'product', 'crop', 'farm', 'region', 'farmers', 'harvested', 'pressed', 'bottled'];
  view.innerHTML = `
    <div class="panel"><h3>Add or update a batch</h3>
      <p class="muted">The batch code is printed on the seed potli tag and QR code. Customers can look it up on the Trace page.</p>
      <form id="bf" class="form-grid">
        ${fields.map((f) => `<div class="field"><label for="b-${f}">${f[0].toUpperCase() + f.slice(1)}</label><input id="b-${f}" name="${f}" ${['harvested', 'pressed', 'bottled'].includes(f) ? 'type="date"' : ''} ${f === 'code' ? 'required placeholder="KSKT-MO-2501"' : ''}></div>`).join('')}
        <div class="field full"><label for="b-lab">Lab results (one per line, "Test: result")</label><textarea id="b-lab" name="lab" rows="3"></textarea></div>
        <div class="full"><button class="btn btn-primary">Save batch</button></div>
      </form>
    </div>
    <table class="table"><tr><th>Code</th><th>Product</th><th>Region</th><th>Harvested</th><th>Pressed</th><th></th></tr>
      ${list.map((b) => `<tr><td><b>${esc(b.code)}</b></td><td>${esc(b.product)}</td><td>${esc(b.region)}</td><td>${esc(b.harvested)}</td><td>${esc(b.pressed)}</td><td><button class="link" data-edit="${esc(b.code)}">Edit</button></td></tr>`).join('')}
    </table>`;
  $$('[data-edit]').forEach((btn) => btn.onclick = () => {
    const b = list.find((x) => x.code === btn.dataset.edit);
    fields.forEach((f) => { $(`#b-${f}`).value = b[f] ?? ''; });
    $('#b-lab').value = Object.entries(b.lab || {}).map(([k, v]) => `${k}: ${v}`).join('\n');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  $('#bf').addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    data.farmers = Number(data.farmers) || 0;
    data.lab = Object.fromEntries(String(data.lab || '').split('\n').map((l) => l.split(':')).filter((x) => x.length > 1).map(([k, ...v]) => [k.trim(), v.join(':').trim()]));
    try { await http(`admin/batches/${encodeURIComponent(data.code)}`, { method: 'PUT', body: data }); toast('Batch saved'); batches(); }
    catch (er) { toast(er.message); }
  });
}

const TABS = { overview, orders, products, customers, batches };

async function show(tab) {
  $$('#tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  view.innerHTML = '<div class="skeleton"></div>';
  try { await TABS[tab](); } catch (e) { if (e.status === 401 || e.status === 403) loginView('Please log in with an admin account.'); else view.innerHTML = `<div class="alert">${esc(e.message)}</div>`; }
}

async function start() {
  if (!localStorage.getItem(TOKEN_KEY)) return loginView();
  try {
    const { user } = await http('auth/me');
    if (user.role !== 'admin') return loginView('This account does not have admin access.');
  } catch { return loginView(); }
  $('#tabs').hidden = false; $('#logout').hidden = false;
  show('overview');
}

$$('#tabs button').forEach((b) => b.onclick = () => show(b.dataset.tab));
$('#logout').onclick = () => { localStorage.removeItem(TOKEN_KEY); loginView(); };
start();
