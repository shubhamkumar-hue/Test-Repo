import { api, auth, logout, getMode } from './api.js';
import { cart } from './cart.js';
import { productArt, segmentIcon, esc } from './art.js';
import { cookieSVG, bowlSVG } from './foodart.js';
import { cookiesExperience, makhanaExperience } from './experiences.js';
import { reveal, flyToCart, recent } from './fx.js';

const THEMED = ['cookies', 'makhana'];
const setTheme = (id) => { document.body.dataset.theme = THEMED.includes(id) ? id : ''; };

// Close-up food illustration for a product, when it has a flavour to draw.
function closeUp(p) {
  const fl = p.art?.flavor;
  if (!fl) return '';
  return p.art.kind === 'jar' ? cookieSVG(fl, { seed: p.slug, cls: 'closeup', label: `${p.name}, up close` }) : bowlSVG(fl, { seed: p.slug, cls: 'closeup', label: `${p.name}, up close` });
}

function recentStrip(exclude) {
  const list = recent.list().filter((s) => s !== exclude).map((s) => PRODUCTS.find((p) => p.slug === s)).filter(Boolean).slice(0, 6);
  if (!list.length) return '';
  return `<section class="wrap recent-wrap"><h2 class="recent-title">Recently viewed</h2><div class="recent-row">${list.map((p) => {
    const v = p.variants.find((x) => x.stock > 0) || p.variants[0];
    return `<a class="recent-tile" href="#/p/${esc(p.slug)}"><span class="recent-media">${media(p, 'sm')}</span><span class="recent-name">${esc(p.name)}</span><span class="recent-price">${inr(v.price)}</span></a>`;
  }).join('')}</div></section>`;
}

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const app = $('#app');
const inr = (n) => `₹${Number(n).toLocaleString('en-IN')}`;
const pctOff = (p, m) => (m > p ? Math.round(((m - p) / m) * 100) : 0);

let SEGMENTS = [];
let PRODUCTS = [];
const segName = (id) => SEGMENTS.find((s) => s.id === id)?.name || '';

// ---------- icons ----------
const ic = {
  check: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg>',
  leaf: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19c0-8 5-14 15-14 0 10-6 15-14 15"/><path d="M5 19 13 11"/></svg>',
  seeds: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="8" cy="8" r="2.5"/><circle cx="16" cy="8" r="2.5"/><circle cx="12" cy="14" r="2.5"/><circle cx="6" cy="16" r="2"/><circle cx="18" cy="16" r="2"/></svg>',
  flask: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M9 3h6M10 3v6L5 19a1.5 1.5 0 0 0 1.3 2h11.4A1.5 1.5 0 0 0 19 19l-5-10V3"/><path d="M4 4l16 16"/></svg>',
  truck: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 6h11v10H3zM14 9h4l3 3v4h-7z"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/></svg>',
  home: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 11 12 4l8 7v9H4z"/><path d="M10 20v-5h4v5"/></svg>',
  pin: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>',
  recycle: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 19H4.5a1.5 1.5 0 0 1-1.3-2.2L6 12M12 4.5l1.5-2.5 3 5M17 19h2.5a1.5 1.5 0 0 0 1.3-2.2L18 12"/><path d="m9 7 3-5M4 14l2-2 2 3M15 19l-2 2-2-2"/></svg>',
  box: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="m3 7 9-4 9 4v10l-9 4-9-4z"/><path d="m3 7 9 4 9-4M12 11v10"/></svg>',
  bag: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M8 7c0-2 2-4 4-4s4 2 4 4"/><path d="M5 8h14l-1 12H6z"/><path d="M9 4.5 12 7l3-2.5"/></svg>',
  arrow: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  sun: '<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  hand: '<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14c2 0 3 1 5 1h3a1.5 1.5 0 0 0 0-3H9"/><path d="M4 20h10l6-5a1.5 1.5 0 0 0-2-2l-4 3"/><circle cx="14" cy="6" r="1.2"/><circle cx="17" cy="8" r="1.2"/><circle cx="12" cy="9" r="1.2"/></svg>',
  press: '<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v8M8 6h8"/><path d="M6 10h12l-2 6H8z"/><path d="M12 16v2c0 1 .8 2 1.5 2.5"/></svg>',
  bottle: '<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M10 2h4v3h-4zM10 5c-3 1.5-4 3-4 6v9a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-9c0-3-1-4.5-4-6"/><path d="M7 13h10v5H7z"/></svg>',
  pan: '<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M3 12h14a0 0 0 0 1 0 0 7 7 0 0 1-14 0z"/><path d="M17 13h4"/><path d="M8 5c0 1.5 1 1.5 1 3M12 4c0 1.5 1 1.5 1 3"/></svg>',
  heart: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>',
};

const stars = (r) => '★★★★★'.slice(0, Math.round(r)) + '☆☆☆☆☆'.slice(0, 5 - Math.round(r));
const media = (p, size = 'md') => (p.image ? `<img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy">` : productArt(p, { size }));

// ---------- toast ----------
let toastTimer;
function toast(msg, action) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(msg)}</span>${action ? `<button type="button">${esc(action.label)}</button>` : ''}`;
  if (action) t.querySelector('button').onclick = () => { action.fn(); t.classList.remove('show'); };
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 3800);
}

// ---------- product card ----------
function productCard(p) {
  const v = p.variants.find((x) => x.stock > 0) || p.variants[0];
  const off = pctOff(v.price, v.mrp);
  const badges = (p.badges || []).slice(0, 2).map((b, i) => `<span class="pill ${i ? 'soft' : 'mustard'}">${esc(b)}</span>`).join('');
  return `
  <article class="card fade-in" data-slug="${esc(p.slug)}">
    <a class="card-media" href="#/p/${esc(p.slug)}" aria-label="${esc(p.name)}">${media(p)}<div class="card-badges">${badges}</div></a>
    <div class="card-body">
      <div class="card-seg">${esc(segName(p.segment))}</div>
      <a class="card-title" href="#/p/${esc(p.slug)}">${esc(p.name)}</a>
      <div class="card-short">${esc(p.short)}</div>
      <div class="rating"><span class="stars" aria-hidden="true">${stars(p.rating)}</span> ${p.rating} <span>(${p.reviews.toLocaleString('en-IN')})</span></div>
      <div class="price-row"><span class="price" data-price>${inr(v.price)}</span>${off ? `<span class="mrp" data-mrp>${inr(v.mrp)}</span><span class="off" data-off>${off}% off</span>` : ''}</div>
      <div class="card-actions">
        ${p.variants.length > 1
          ? `<select aria-label="Choose size" data-variant>${p.variants.map((x) => `<option value="${esc(x.sku)}" ${x.sku === v.sku ? 'selected' : ''} ${x.stock ? '' : 'disabled'}>${esc(x.label)} · ${inr(x.price)}</option>`).join('')}</select>`
          : `<input type="hidden" data-variant value="${esc(v.sku)}"><span class="muted" style="font-size:.85rem;flex:1">${esc(v.label)}</span>`}
        <button class="btn btn-primary btn-sm" data-add ${v.stock ? '' : 'disabled'}>${v.stock ? 'Add' : 'Sold out'}</button>
      </div>
    </div>
  </article>`;
}

function bindCards(root) {
  $$('.card', root).forEach((card) => {
    const p = PRODUCTS.find((x) => x.slug === card.dataset.slug);
    const sel = $('[data-variant]', card);
    if (sel && sel.tagName === 'SELECT') {
      sel.addEventListener('change', () => {
        const v = p.variants.find((x) => x.sku === sel.value);
        $('[data-price]', card).textContent = inr(v.price);
        const m = $('[data-mrp]', card); if (m) m.textContent = inr(v.mrp);
        const o = $('[data-off]', card); if (o) o.textContent = `${pctOff(v.price, v.mrp)}% off`;
      });
    }
    $('[data-add]', card)?.addEventListener('click', () => {
      const v = p.variants.find((x) => x.sku === sel.value);
      cart.add(v.sku, 1);
      flyToCart($('.card-media > img, .card-media > .art', card));
      toast(`${p.name} (${v.label}) added`, { label: 'View basket', fn: openCart });
    });
  });
}

// ---------- hero scene ----------
function heroScene() {
  const stems = [];
  for (let i = 0; i < 38; i++) {
    const x = (i * 61) % 1440 + ((i * 11) % 24);
    const h = 80 + ((i * 29) % 80);
    const y = 400;
    const top = y - h;
    const flowers = Array.from({ length: 9 }, (_, k) => {
      const row = Math.floor(k / 3);
      const fx = x + ((k % 3) - 1) * (7 - row * 2) + Math.sin(i + k) * 2;
      const fy = top + row * 9 + (k % 2) * 3;
      const r = 5.2 - row * 0.9;
      return `<circle cx="${fx.toFixed(1)}" cy="${fy.toFixed(1)}" r="${r.toFixed(1)}" fill="${(k + i) % 3 ? '#F2C511' : '#FFD83A'}"/>`;
    }).join('');
    const leaf = `<path d="M${x} ${top + h * 0.55} q 14 -6 18 -18 q -14 2 -18 18z" fill="#6E9A45"/>`;
    stems.push(`<g class="sway" style="animation-delay:${-(i % 7) * 0.6}s;transform-box:fill-box"><path d="M${x} ${y} Q ${x + 6} ${y - h / 2} ${x} ${top + 4}" stroke="#5F8A3E" stroke-width="2.4" fill="none"/>${i % 2 ? leaf : ''}${flowers}</g>`);
  }
  const dots = Array.from({ length: 260 }, (_, i) => {
    const x = (i * 97) % 1440;
    const y = 230 + ((i * 31) % 170);
    return `<circle cx="${x}" cy="${y}" r="${(1.5 + (i % 4) * .7) * (y / 320)}" fill="${i % 3 ? '#F2C511' : '#E3B505'}" opacity="${0.6 + (i % 4) * 0.1}"/>`;
  }).join('');
  return `
  <svg viewBox="0 0 1440 400" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <path d="M0 170 Q 240 110 520 150 T 1040 130 T 1440 140 V400 H0Z" fill="#9DBB72" opacity=".55"/>
    <g fill="#55803F" opacity=".7">
      <circle cx="160" cy="138" r="26"/><rect x="157" y="150" width="5" height="24" fill="#5B3A21"/>
      <circle cx="1240" cy="122" r="30"/><rect x="1237" y="136" width="6" height="26" fill="#5B3A21"/>
      <circle cx="1290" cy="134" r="20"/>
    </g>
    <g transform="translate(1110 120)"><rect width="56" height="34" fill="#F4EBD9" stroke="#8A5A2B"/><path d="M-6 2 28 -20 62 2Z" fill="#B5432B"/><rect x="22" y="14" width="12" height="20" fill="#8A5A2B"/></g>
    <path d="M0 210 Q 360 170 720 200 T 1440 190 V400 H0Z" fill="#E8C326"/>
    <path d="M0 260 Q 400 230 760 255 T 1440 250 V400 H0Z" fill="#E3B505"/>
    ${dots}
    ${stems.join('')}
  </svg>`;
}

// ---------- views ----------
async function viewHome() {
  const best = ['kachi-ghani-mustard-oil', 'wood-pressed-groundnut-oil', 'himalayan-salt-pepper-makhana', 'ragi-jaggery-cookies', 'little-ones-ghee-makhana', 'gud-caramel-makhana', 'little-bites-ragi-banana-cookies', 'farm-kitchen-gift-box']
    .map((s) => PRODUCTS.find((p) => p.slug === s)).filter(Boolean);
  const segHero = {
    khet: PRODUCTS.find((p) => p.slug === 'kachi-ghani-mustard-oil'),
    makhana: PRODUCTS.find((p) => p.slug === 'himalayan-salt-pepper-makhana'),
    cookies: PRODUCTS.find((p) => p.slug === 'ragi-jaggery-cookies'),
    'mom-son': PRODUCTS.find((p) => p.slug === 'little-ones-ghee-makhana'),
  };
  const kids = PRODUCTS.filter((p) => p.segment === 'mom-son').slice(0, 4);

  app.innerHTML = `
  <section class="hero">
    <div class="hero-scene">${heroScene()}</div>
    <div class="wrap">
      <div class="hero-copy fade-in">
        <div class="eyebrow">Direct from Indian farmers</div>
        <h1>Khet se<br>Kitchen Tak</h1>
        <p class="lede">From our fields to your kitchen. Same seeds. Same oil. <span class="underline-swash">Nothing in between.</span></p>
        <p class="sub">Kachi ghani mustard and wood-pressed groundnut oil, pressed in small batches from seeds we buy straight from the farm. Every bottle comes with a 20 g potli of the very seeds it was pressed from.</p>
        <div class="hero-cta">
          <a class="btn btn-primary" href="#/shop/khet">Shop farm oils ${ic.arrow}</a>
          <a class="btn btn-ghost" href="#/shop">Explore all</a>
        </div>
        <div class="hero-proof">
          <span>${ic.check} No additives, no blending</span>
          <span>${ic.check} Single farm source</span>
          <span>${ic.check} Delivered across India</span>
        </div>
      </div>
      <div class="hero-visual">
        <img class="hero-bottle" src="img/bottle-crop.jpg" alt="Khet se Kitchen Tak 1 litre mustard oil in a kraft box with a jute seed potli" width="280" height="870">
        <div class="hero-note n1"><b>The proof is in the potli</b>20 g of the same mustard seeds, in a reusable jute bag.</div>
        <div class="hero-note n2"><b>Pressed below 45 °C</b>Slow wooden-ghani pressing keeps the natural jhaans, colour and nutrients.</div>
      </div>
    </div>
  </section>

  <section class="trust" aria-label="Our promises">
    <div class="wrap">
      <div class="trust-item">${ic.leaf}<span><b>Our own farms</b>Bought direct from farmer groups</span></div>
      <div class="trust-item">${ic.seeds}<span><b>Same seeds, same oil</b>Seed potli in every bottle</span></div>
      <div class="trust-item">${ic.flask}<span><b>No additives</b>No preservatives, no refining</span></div>
      <div class="trust-item">${ic.truck}<span><b>Pan-India delivery</b>Free above ₹499, COD available</span></div>
    </div>
  </section>

  <section class="section">
    <div class="wrap">
      <div class="section-head">
        <div class="eyebrow">Four ways to eat better</div>
        <h2>One farm-first kitchen, <span class="underline-swash">four little shops</span></h2>
        <p>Start with the oil your family cooks with every day, then fill the snack dabba with things you'll be happy to see them eat.</p>
      </div>
      <div class="segments">
        ${SEGMENTS.map((s) => `
          <a class="seg-card" href="#/shop/${s.id}" style="--seg-color:${s.color}">
            <span class="seg-tag" style="color:${s.color === '#E3B505' ? '#8A6B00' : s.color}">${segmentIcon(s.icon)} ${PRODUCTS.filter((p) => p.segment === s.id).length} products</span>
            <div class="seg-art">${segHero[s.id] ? (segHero[s.id].image ? `<img src="${esc(segHero[s.id].image)}" alt="" loading="lazy">` : productArt(segHero[s.id])) : ''}</div>
            <h3>${esc(s.name)}</h3>
            <p>${esc(s.tagline)}</p>
            <span class="seg-link">Shop now ${ic.arrow}</span>
          </a>`).join('')}
      </div>
    </div>
  </section>

  <section class="section proof">
    <div class="wrap">
      <div class="proof-visual">
        <img class="main" src="img/potli.jpg" alt="Jute potli holding 20 grams of mustard seeds from the same harvest" loading="lazy">
        <div class="tag">The same seeds<br>from our farm · 20 g</div>
      </div>
      <div>
        <div class="eyebrow">Proof, not promises</div>
        <h2>Every bottle comes with the <span class="script" style="color:var(--mustard-deep);font-size:1.25em">seeds it was born from</span></h2>
        <p class="muted">Most brands ask you to trust the label. We'd rather you see, touch and smell it yourself. Tucked into the top of every oil box is a little jute potli with 20 grams of seeds from the very batch we pressed.</p>
        <ul>
          <li><span class="ic">${ic.seeds}</span><span><b>Same harvest, same batch</b>Mustard seeds for mustard oil, raw peanuts for groundnut oil, til for til oil.</span></li>
          <li><span class="ic">${ic.pin}</span><span><b>Scan to see the farm</b>The tag carries a batch code. Enter it below to see where and when your oil was grown and pressed.</span></li>
          <li><span class="ic">${ic.recycle}</span><span><b>Reuse the potli</b>100% natural jute. Keep it for spices, seeds or little things.</span></li>
        </ul>
        <form class="trace-form" id="homeTrace"><label class="sr-only" for="homeTraceInput">Batch code</label><input id="homeTraceInput" placeholder="Batch code e.g. KSKT-MO-2412" required><button class="btn btn-mustard btn-sm">Trace my oil</button></form>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="wrap">
      <div class="section-head">
        <div class="eyebrow">The journey</div>
        <h2>From our fields <span class="underline-swash">to your kitchen</span></h2>
        <p>No middlemen, no warehouses full of old stock. Just five honest steps.</p>
      </div>
      <div class="journey">
        <div class="journey-step"><div class="bubble">${ic.sun}</div><h4>Our fields</h4><p>Farmer groups grow mustard and groundnut the traditional way.</p></div>
        <div class="journey-step"><div class="bubble">${ic.hand}</div><h4>Our harvest</h4><p>We buy directly, at a fair price, right after harvest.</p></div>
        <div class="journey-step"><div class="bubble">${ic.seeds.replace(/22/g, '40')}</div><h4>Our seeds</h4><p>Sun-dried, cleaned and hand-sorted in small lots.</p></div>
        <div class="journey-step"><div class="bubble">${ic.press}</div><h4>Our pressing</h4><p>Pressed slowly in a wooden ghani, below 45 °C.</p></div>
        <div class="journey-step"><div class="bubble">${ic.pan}</div><h4>Your kitchen</h4><p>Bottled and shipped fresh, straight to your door.</p></div>
      </div>
      <div class="journey-photo"><img src="img/journey-strip.jpg" alt="Photos of the mustard field, harvest, seeds, pressing and bottles" loading="lazy"></div>
    </div>
  </section>

  <section class="section" style="background:#fff">
    <div class="wrap">
      <div class="section-head">
        <div class="eyebrow">Loved in kitchens across India</div>
        <h2>Bestsellers</h2>
      </div>
      <div class="grid" id="bestGrid">${best.map(productCard).join('')}</div>
      <div class="center" style="margin-top:36px"><a class="btn btn-ghost" href="#/shop">See all products ${ic.arrow}</a></div>
    </div>
  </section>

  <section class="section momson">
    <div class="wrap">
      <div>
        <div class="eyebrow">Mom &amp; Kids</div>
        <h2>Healthy comes first, <span class="script">always</span></h2>
        <p class="muted">A range we built for our own families. Snacks for little ones with no or minimal masala, cookies without refined sugar or maida, and a nourishing mix for the moms who run the show.</p>
        <div class="promise-grid">
          <div class="promise"><span class="ic">${ic.check}</span>No maida</div>
          <div class="promise"><span class="ic">${ic.check}</span>No refined sugar</div>
          <div class="promise"><span class="ic">${ic.check}</span>Zero or minimal masala</div>
          <div class="promise"><span class="ic">${ic.check}</span>Very low salt</div>
          <div class="promise"><span class="ic">${ic.check}</span>A2 desi ghee and cold-pressed oils</div>
          <div class="promise"><span class="ic">${ic.check}</span>No preservatives or colours</div>
        </div>
        <a class="btn btn-primary" href="#/shop/mom-kids">Shop Mom &amp; Kids ${ic.arrow}</a>
      </div>
      <div class="momson-art">
        ${kids.map((p) => `<a class="tile" href="#/p/${esc(p.slug)}">${media(p)}<span>${esc(p.name)}</span></a>`).join('')}
      </div>
    </div>
  </section>

  <section class="section pack">
    <div class="wrap">
      <div class="pack-visual"><img src="img/packaging-box.jpg" alt="Kraft paper box with see-through window, mustard oil bottle and jute seed potli" loading="lazy"></div>
      <div>
        <div class="eyebrow">Pure by nature, kinder by choice</div>
        <h2>Good food should be good for the planet too</h2>
        <p class="muted">Minimal, thoughtfully chosen packaging. Small choices, a healthier tomorrow.</p>
        <div class="pack-points">
          <div class="pack-point"><span class="ic">${ic.bottle.replace(/40/g, '26')}</span><div><b>Less plastic, stronger tomorrow</b>A recyclable bottle that keeps your oil safe and travels lighter.</div></div>
          <div class="pack-point"><span class="ic">${ic.box}</span><div><b>Paper packaging, a cleaner planet</b>Kraft boxes made from recyclable cardboard, with a window so you can see what you're buying.</div></div>
          <div class="pack-point"><span class="ic">${ic.bag}</span><div><b>Seed potli, more life</b>100% natural jute. Reuse it for spices, seeds or little things.</div></div>
        </div>
        <a class="btn btn-ghost" href="#/story">Read our story</a>
      </div>
    </div>
  </section>

  <section class="section reviews">
    <div class="wrap">
      <div class="section-head"><div class="eyebrow" style="color:var(--mustard)">Kind words</div><h2>From kitchens like yours</h2><p>What we hope every customer will say</p></div>
      <div class="review-grid">
        <div class="review"><div class="stars">★★★★★</div><p>“The jhaans of this mustard oil took me straight back to my village in Bihar. And the little seed potli is such a lovely touch.”</p><div class="who"><b>Anjali S.</b>Patna · Kachi Ghani Mustard Oil</div></div>
        <div class="review"><div class="stars">★★★★★</div><p>“My 2-year-old is obsessed with the ghee makhana. Finally a snack where I've read the label and there's nothing to worry about.”</p><div class="who"><b>Megha R.</b>Bengaluru · Little Ones Ghee Makhana</div></div>
        <div class="review"><div class="stars">★★★★★</div><p>“Switched our whole family to their groundnut oil for frying. Pakode taste like they used to. Delivery was quick too.”</p><div class="who"><b>Vikram P.</b>Ahmedabad · Wood-Pressed Groundnut Oil</div></div>
      </div>
      <p class="center" style="font-size:.8rem;color:#A9A28A;margin-top:20px">Sample reviews for layout. Replace with real customer reviews before launch.</p>
    </div>
  </section>

  <section class="newsletter">
    <div class="wrap">
      <div><h2>Join the harvest list</h2><p style="margin:0">Harvest updates, recipes from our kitchen and 10% off your first order.</p></div>
      <div>
        <form id="newsForm"><label class="sr-only" for="newsEmail">Email</label><input id="newsEmail" type="email" placeholder="you@example.com" required><button class="btn btn-primary btn-sm">Subscribe</button></form>
        <p class="msg" id="newsMsg"></p>
      </div>
    </div>
  </section>`;

  bindCards($('#bestGrid'));
  $('#homeTrace').addEventListener('submit', (e) => { e.preventDefault(); location.hash = `#/trace/${encodeURIComponent($('#homeTraceInput').value.trim())}`; });
  $('#newsForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const r = await api.newsletter($('#newsEmail').value);
      $('#newsMsg').textContent = `You're in! Use ${r.coupon} at checkout for 10% off.`;
      $('#newsMsg').className = 'msg ok';
      e.target.reset();
    } catch (err) { $('#newsMsg').textContent = err.message; $('#newsMsg').className = 'msg err'; }
  });
}

async function viewShop(segment, q) {
  const seg = SEGMENTS.find((s) => s.id === segment);
  const items = await api.products({ segment, q });
  setTheme(seg?.id);
  const xp = !q && seg?.id === 'cookies' ? cookiesExperience(items) : !q && seg?.id === 'makhana' ? makhanaExperience(items) : null;
  const title = q ? `Results for “${esc(q)}”` : seg ? `<span class="script">${esc(seg.name)}</span>` : 'All products';
  app.innerHTML = `
  ${xp ? xp.html : `<section class="page-hero">
    <div class="wrap">
      <div class="crumbs"><a href="#/">Home</a> / ${seg ? `<a href="#/shop">Shop</a> / ${esc(seg.name)}` : 'Shop'}</div>
      <h1>${title}</h1>
      ${seg ? `<p class="muted" style="max-width:640px">${esc(seg.tagline)}</p>` : '<p class="muted">Cold-pressed oils, makhana, cookies and the Mom &amp; Kids range.</p>'}
    </div>
  </section>`}
  <section class="wrap" style="padding-bottom:80px" id="shopSection">
    ${xp ? `<div class="section-head" style="margin-top:72px"><div class="eyebrow">The full range</div><h2>All ${esc(seg.name.toLowerCase())}</h2><p id="gridNote">Every size and pack, in one place.</p></div>` : ''}
    <div class="filters">
      <a class="chip ${!segment ? 'active' : ''}" href="#/shop">All</a>
      ${SEGMENTS.map((s) => `<a class="chip ${segment === s.id ? 'active' : ''}" href="#/shop/${s.id}">${segmentIcon(s.icon)} ${esc(s.name)}</a>`).join('')}
      <select class="sort" id="sort" aria-label="Sort products">
        <option value="featured">Featured</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option><option value="rating">Top rated</option>
      </select>
    </div>
    ${seg && !xp ? `<div class="seg-banner" style="--seg-color:${seg.color}"><p>${esc(seg.blurb)}</p>${seg.id === 'khet' ? '<a class="btn btn-mustard btn-sm" href="#/trace">Trace your batch</a>' : ''}</div>` : ''}
    <div class="grid" id="shopGrid"></div>
  </section>
  ${recentStrip()}`;
  let shown = items;
  const render = (list) => {
    $('#shopGrid').innerHTML = list.length ? list.map(productCard).join('') : '<div class="empty" style="grid-column:1/-1">No products found. Try another search.</div>';
    bindCards($('#shopGrid'));
    reveal($('#shopGrid'));
  };
  render(items);
  if (xp) {
    xp.bind(app, {
      inr,
      add: (p, v, el) => { cart.add(v.sku, 1); flyToCart(el); toast(`${p.name} (${v.label}) added`, { label: 'View basket', fn: openCart }); },
      // The explorer's group chips also filter the full grid below it.
      onGroup: (g) => {
        shown = g === 'all' ? items : items.filter((p) => p.group === g);
        $('#sort').value = 'featured';
        $('#gridNote').textContent = g === 'all' ? 'Every size and pack, in one place.' : `Showing ${shown.length} of ${items.length}. Pick “All” above to see everything.`;
        render(shown);
      },
    });
  }
  $('#sort').addEventListener('change', (e) => {
    const s = [...shown];
    const pv = (p) => p.variants[0].price;
    if (e.target.value === 'low') s.sort((a, b) => pv(a) - pv(b));
    if (e.target.value === 'high') s.sort((a, b) => pv(b) - pv(a));
    if (e.target.value === 'rating') s.sort((a, b) => b.rating - a.rating);
    render(s);
  });
}

async function viewProduct(slug) {
  let p;
  try { p = await api.product(slug); } catch { return viewNotFound(); }
  const seg = SEGMENTS.find((s) => s.id === p.segment);
  let v = p.variants.find((x) => x.stock > 0) || p.variants[0];
  if (p.variants.length > 1 && p.variants[1].stock > 0 && p.segment === 'khet') v = p.variants[1];
  let qty = 1;
  const gallery = p.gallery?.length ? p.gallery : p.image ? [p.image] : [];
  const proofImg = p.segment === 'khet' ? 'img/potli.jpg' : null;
  const related = PRODUCTS.filter((x) => x.segment === p.segment && x.slug !== p.slug).slice(0, 4);
  document.title = `${p.name} | Khet se Kitchen Tak`;
  setTheme(p.segment);
  const recentHtml = recentStrip(p.slug);
  recent.push(p.slug);
  const close = gallery.length ? '' : closeUp(p);

  app.innerHTML = `
  <div class="wrap">
    <div class="crumbs" style="padding-top:24px"><a href="#/">Home</a> / <a href="#/shop/${esc(p.segment)}">${esc(seg?.name || 'Shop')}</a> / ${esc(p.name)}</div>
    <div class="pdp">
      <div class="pdp-gallery">
        <div class="pdp-main" id="pdpMain">${gallery.length ? `<img src="${esc(gallery[0])}" alt="${esc(p.name)}">` : productArt(p, { size: 'lg' })}</div>
        ${gallery.length > 1 ? `<div class="thumbs">${gallery.map((g, i) => `<button class="${i ? '' : 'active'}" data-img="${esc(g)}" aria-label="View image ${i + 1}"><img src="${esc(g)}" alt=""></button>`).join('')}</div>` : ''}
        ${close ? `<div class="thumbs art-thumbs"><button class="active" data-view="pack" aria-label="View the pack">${productArt(p, { size: 'sm' })}<span>Pack</span></button><button data-view="close" aria-label="View the food up close">${closeUp(p)}<span>Up close</span></button></div>` : ''}
      </div>
      <div class="pdp-info fade-in">
        <div class="card-seg">${esc(seg?.name || '')}</div>
        <h1>${esc(p.name)}</h1>
        <div class="rating"><span class="stars">${stars(p.rating)}</span> <b>${p.rating}</b> · ${p.reviews.toLocaleString('en-IN')} reviews</div>
        <p class="short" style="margin-top:.8rem">${esc(p.short)}</p>
        <div class="pdp-price"><span class="price" id="pPrice"></span><span class="mrp" id="pMrp"></span><span class="off" id="pOff"></span></div>
        <div class="tax-note">MRP inclusive of all taxes · Free delivery above ₹499</div>
        ${p.variants.length > 1 ? `<b style="font-size:.9rem">Size</b><div class="variant-row" id="variants">${p.variants.map((x) => `<button class="variant ${x.sku === v.sku ? 'active' : ''}" data-sku="${esc(x.sku)}" ${x.stock ? '' : 'disabled'}>${esc(x.label)}<small>${inr(x.price)}${x.stock ? '' : ' · sold out'}</small></button>`).join('')}</div>` : `<div class="variant-row"><span class="variant active">${esc(v.label)}</span></div>`}
        <div class="buy-row">
          <div class="qty"><button type="button" id="qMinus" aria-label="Decrease quantity">−</button><input id="qInput" type="number" value="1" min="1" max="20" aria-label="Quantity"><button type="button" id="qPlus" aria-label="Increase quantity">+</button></div>
          <button class="btn btn-primary" id="addBtn">Add to basket</button>
          <button class="btn btn-mustard" id="buyBtn">Buy now</button>
        </div>
        ${p.proof ? `<div class="proof-box">${proofImg ? `<img src="${proofImg}" alt="Seed potli">` : `<div class="line-media" style="width:96px;height:96px">${ic.seeds}</div>`}<div><b>Inside the box: ${esc(p.proof.label)}</b><p>${esc(p.proof.note)}</p>${p.traceCode ? `<a class="trace-chip" href="#/trace/${esc(p.traceCode)}">${ic.pin} Trace current batch ${esc(p.traceCode)}</a>` : ''}</div></div>` : ''}
        <ul class="highlights">${(p.highlights || []).map((h) => `<li>${ic.check}${esc(h)}</li>`).join('')}</ul>
        <div style="margin:1.2rem 0 1.6rem">
          <b style="font-size:.9rem">Check delivery</b>
          <form class="pin-check" id="pinForm"><label class="sr-only" for="pinInput">PIN code</label><input id="pinInput" inputmode="numeric" maxlength="6" placeholder="Enter 6-digit PIN code"><button class="btn btn-ghost btn-sm">Check</button></form>
          <div class="pin-result" id="pinResult"></div>
        </div>
        <details class="acc" open><summary>About this product</summary><div class="acc-body">${esc(p.description)}</div></details>
        <details class="acc"><summary>Ingredients</summary><div class="acc-body">${esc(p.ingredients || '')}</div></details>
        ${p.nutrition ? `<details class="acc"><summary>Nutrition (per 100 ${p.segment === 'khet' ? 'ml' : 'g'})</summary><div class="acc-body"><table class="nutri">${Object.entries(p.nutrition).map(([k, val]) => `<tr><td>${esc(k)}</td><td>${esc(val)}</td></tr>`).join('')}</table></div></details>` : ''}
        <details class="acc"><summary>Shipping &amp; returns</summary><div class="acc-body">Dispatched within 24 hours from our farm unit. Delivered in 3 to 7 days across India. Damaged or leaking on arrival? Send us a photo within 48 hours and we'll replace it, no questions asked.</div></details>
      </div>
    </div>
    ${related.length ? `<section style="padding-bottom:80px"><h2 style="font-size:1.8rem">You may also like</h2><div class="grid" id="relGrid">${related.map(productCard).join('')}</div></section>` : ''}
  </div>
  ${recentHtml}`;

  const paint = () => {
    $('#pPrice').textContent = inr(v.price);
    $('#pMrp').textContent = v.mrp > v.price ? inr(v.mrp) : '';
    $('#pOff').textContent = v.mrp > v.price ? `${pctOff(v.price, v.mrp)}% off` : '';
    $('#addBtn').disabled = $('#buyBtn').disabled = !v.stock;
  };
  paint();
  $$('#variants .variant').forEach((b) => b.addEventListener('click', () => {
    v = p.variants.find((x) => x.sku === b.dataset.sku);
    $$('#variants .variant').forEach((x) => x.classList.toggle('active', x === b));
    paint();
  }));
  $$('.thumbs button[data-img]').forEach((b) => b.addEventListener('click', () => {
    $('#pdpMain').innerHTML = `<img src="${esc(b.dataset.img)}" alt="${esc(p.name)}">`;
    $$('.thumbs button').forEach((x) => x.classList.toggle('active', x === b));
  }));
  $$('.art-thumbs button').forEach((b) => b.addEventListener('click', () => {
    $('#pdpMain').innerHTML = b.dataset.view === 'close' ? close : productArt(p, { size: 'lg' });
    $('#pdpMain').classList.toggle('is-close', b.dataset.view === 'close');
    $$('.art-thumbs button').forEach((x) => x.classList.toggle('active', x === b));
  }));
  const setQty = (n) => { qty = Math.max(1, Math.min(20, n || 1)); $('#qInput').value = qty; };
  $('#qMinus').onclick = () => setQty(qty - 1);
  $('#qPlus').onclick = () => setQty(qty + 1);
  $('#qInput').onchange = (e) => setQty(parseInt(e.target.value, 10));
  $('#addBtn').onclick = () => { cart.add(v.sku, qty); flyToCart($('#pdpMain > img, #pdpMain > svg')); toast(`${p.name} (${v.label}) × ${qty} added`, { label: 'View basket', fn: openCart }); };
  $('#buyBtn').onclick = () => { cart.add(v.sku, qty); location.hash = '#/checkout'; };
  $('#pinForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const r = await api.pincode($('#pinInput').value.trim());
    const el = $('#pinResult');
    if (!r.serviceable) { el.className = 'pin-result bad'; el.textContent = 'Please enter a valid 6-digit PIN code.'; return; }
    const d = new Date(); d.setDate(d.getDate() + r.maxDays);
    el.className = 'pin-result ok';
    el.textContent = `Delivers to ${r.region} in ${r.minDays} to ${r.maxDays} days (by ${d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}).${r.cod ? ' Cash on delivery available.' : ''}`;
  });
  if (related.length) bindCards($('#relGrid'));
}

// ---------- cart drawer ----------
function openCart() {
  $('#drawer').classList.add('open'); $('#overlay').classList.add('open');
  $('#drawer').setAttribute('aria-hidden', 'false');
  renderDrawer();
}
function closeCart() {
  $('#drawer').classList.remove('open'); $('#overlay').classList.remove('open');
  $('#drawer').setAttribute('aria-hidden', 'true');
}

function lineMedia(l) {
  const p = PRODUCTS.find((x) => x.slug === l.slug);
  return p ? (p.image ? `<img src="${esc(p.image)}" alt="">` : productArt(p, { size: 'sm' })) : '';
}

async function renderDrawer() {
  const body = $('#drawerBody');
  const foot = $('#drawerFoot');
  if (!cart.items.length) {
    body.innerHTML = `<div class="empty">${ic.bag}<p style="margin-top:1rem">Your basket is empty.</p><a class="btn btn-primary btn-sm" href="#/shop" data-close>Start shopping</a></div>`;
    foot.innerHTML = '';
    $('[data-close]', body).onclick = closeCart;
    return;
  }
  const q = await api.quote({ items: cart.items, coupon: cart.coupon });
  const t = q.totals;
  const pct = Math.min(100, Math.round(((499 - t.freeShippingGap) / 499) * 100));
  body.innerHTML = `
    <div class="ship-meter">${t.freeShippingGap > 0 ? `Add <b>${inr(t.freeShippingGap)}</b> more for free delivery` : '<b>You get free delivery!</b>'}<div class="bar"><i style="width:${pct}%"></i></div></div>
    ${q.lines.map((l) => `
      <div class="line">
        <div class="line-media">${lineMedia(l)}</div>
        <div><a class="line-name" href="#/p/${esc(l.slug)}" data-close>${esc(l.name)}</a><div class="line-meta">${esc(l.label)} · ${inr(l.price)}</div>
          <div class="qty" style="margin-top:6px"><button data-dec="${esc(l.sku)}" aria-label="Decrease">−</button><input value="${l.qty}" readonly aria-label="Quantity"><button data-inc="${esc(l.sku)}" aria-label="Increase">+</button></div></div>
        <div class="line-right"><b>${inr(l.price * l.qty)}</b><button class="remove" data-rm="${esc(l.sku)}">Remove</button></div>
      </div>`).join('')}
    ${q.problems.map((pr) => `<p class="msg err">${esc(pr.error)}</p>`).join('')}`;
  foot.innerHTML = `
    <div class="sum-row"><span>Subtotal</span><span>${inr(t.subtotal)}</span></div>
    ${t.discount ? `<div class="sum-row save"><span>Coupon ${esc(t.couponApplied)}</span><span>−${inr(t.discount)}</span></div>` : ''}
    <div class="sum-row"><span>Delivery</span><span>${t.shippingFee ? inr(t.shippingFee) : 'FREE'}</span></div>
    <div class="sum-row total"><span>Total</span><span>${inr(t.total)}</span></div>
    ${t.savings ? `<p class="msg ok" style="text-align:right">You save ${inr(t.savings)} on this order</p>` : ''}
    <a class="btn btn-primary btn-block" href="#/checkout" data-close style="margin-top:10px">Checkout securely</a>`;
  $$('[data-close]', $('#drawer')).forEach((a) => a.addEventListener('click', closeCart));
  $$('[data-inc]', body).forEach((b) => b.onclick = () => { const it = cart.items.find((i) => i.sku === b.dataset.inc); cart.set(it.sku, it.qty + 1); });
  $$('[data-dec]', body).forEach((b) => b.onclick = () => { const it = cart.items.find((i) => i.sku === b.dataset.dec); cart.set(it.sku, it.qty - 1); });
  $$('[data-rm]', body).forEach((b) => b.onclick = () => cart.remove(b.dataset.rm));
}

// ---------- checkout ----------
const STATES = ['Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal'];

let currentUser = null;

async function viewCheckout() {
  if (!cart.items.length) {
    app.innerHTML = `<div class="wrap empty" style="padding:120px 0">${ic.bag}<h2 style="margin-top:1rem">Your basket is empty</h2><a class="btn btn-primary" href="#/shop">Browse products</a></div>`;
    return;
  }
  const saved = JSON.parse(localStorage.getItem('kskt.address') || '{}');
  const book = currentUser ? await api.addresses().catch(() => []) : [];
  const a = { name: currentUser?.name || '', email: currentUser?.email || '', phone: currentUser?.phone || '', ...(book[0] || saved) };
  const onlineOff = api.paymentsMode === 'off';
  let payment = onlineOff ? 'cod' : 'online';

  app.innerHTML = `
  <div class="wrap">
    <div class="crumbs" style="padding-top:24px"><a href="#/">Home</a> / Checkout</div>
    <h1 style="font-size:2.4rem">Checkout</h1>
    <form class="checkout" id="coForm" novalidate>
      <div>
        <div id="coAlert"></div>
        ${currentUser ? '' : '<div class="notice">Have an account? <a class="link" href="#/account">Log in</a> for faster checkout and order history. Or continue as a guest.</div>'}
        <div class="panel">
          <h3><span class="num">1</span> Contact</h3>
          <div class="form-grid">
            <div class="field"><label for="f-email">Email</label><input id="f-email" name="email" type="email" autocomplete="email" required value="${esc(a.email)}"><div class="hint">Order updates are sent here</div></div>
            <div class="field"><label for="f-phone">Mobile number</label><input id="f-phone" name="phone" inputmode="numeric" autocomplete="tel" maxlength="10" required placeholder="10-digit mobile" value="${esc(a.phone)}"><div class="hint">For delivery updates on WhatsApp/SMS</div></div>
          </div>
        </div>
        <div class="panel">
          <h3><span class="num">2</span> Delivery address</h3>
          ${book.length > 1 ? `<div class="field" style="margin-bottom:12px"><label for="f-book">Saved addresses</label><select id="f-book">${book.map((b, i) => `<option value="${i}">${esc(b.name)}, ${esc(b.line1)}, ${esc(b.city)} ${esc(b.pincode)}</option>`).join('')}</select></div>` : ''}
          <div class="form-grid">
            <div class="field full"><label for="f-name">Full name</label><input id="f-name" name="name" autocomplete="name" required value="${esc(a.name)}"></div>
            <div class="field full"><label for="f-line1">Flat, house no., building, street</label><input id="f-line1" name="line1" autocomplete="address-line1" required value="${esc(a.line1 || '')}"></div>
            <div class="field full"><label for="f-line2">Area, landmark (optional)</label><input id="f-line2" name="line2" autocomplete="address-line2" value="${esc(a.line2 || '')}"></div>
            <div class="field"><label for="f-pin">PIN code</label><input id="f-pin" name="pincode" inputmode="numeric" maxlength="6" autocomplete="postal-code" required value="${esc(a.pincode || '')}"><div class="hint" id="pinHint"></div></div>
            <div class="field"><label for="f-city">City</label><input id="f-city" name="city" autocomplete="address-level2" required value="${esc(a.city || '')}"></div>
            <div class="field full"><label for="f-state">State</label><select id="f-state" name="state" required><option value="">Select state</option>${STATES.map((s) => `<option ${a.state === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
            ${currentUser ? '<label class="full" style="display:flex;gap:.5rem;align-items:center;font-size:.9rem"><input type="checkbox" name="saveAddress" checked> Save this address to my account</label>' : ''}
          </div>
        </div>
        <div class="panel">
          <h3><span class="num">3</span> Payment</h3>
          <label class="pay-opt ${onlineOff ? 'disabled' : ''}"><input type="radio" name="payment" value="online" ${onlineOff ? 'disabled' : 'checked'}><span><b>UPI, cards, net banking &amp; wallets</b><small>${onlineOff ? 'Online payment is not available right now. Please use cash on delivery.' : 'Secure payment via Razorpay. GPay, PhonePe, Paytm, RuPay and more.'}</small></span>${onlineOff ? '' : '<span class="pill green">Recommended</span>'}</label>
          <label class="pay-opt" id="codOpt"><input type="radio" name="payment" value="cod" ${onlineOff ? 'checked' : ''}><span><b>Cash on delivery</b><small>Pay when your order arrives. ₹30 COD handling fee.</small></span></label>
        </div>
      </div>
      <aside class="summary">
        <div class="panel">
          <h3>Order summary</h3>
          <div id="coLines"></div>
          <div class="coupon-row"><label class="sr-only" for="couponInput">Coupon code</label><input id="couponInput" placeholder="Coupon code" value="${esc(cart.coupon)}"><button type="button" class="btn btn-ghost btn-sm" id="couponBtn">Apply</button></div>
          <div id="couponMsg"></div>
          <div id="coTotals"></div>
          <button class="btn btn-primary btn-block" id="placeBtn" style="margin-top:14px">Place order</button>
          <p class="muted center" style="font-size:.8rem;margin-top:10px">🔒 100% secure checkout · Prices include GST</p>
        </div>
      </aside>
    </form>
  </div>`;

  const form = $('#coForm');
  const refresh = async () => {
    const q = await api.quote({ items: cart.items, coupon: cart.coupon, payment });
    const t = q.totals;
    $('#coLines').innerHTML = q.lines.map((l) => `<div class="line" style="grid-template-columns:56px 1fr auto"><div class="line-media" style="width:56px;height:56px">${lineMedia(l)}</div><div><div class="line-name">${esc(l.name)}</div><div class="line-meta">${esc(l.label)} × ${l.qty}</div></div><b>${inr(l.price * l.qty)}</b></div>`).join('');
    $('#couponMsg').innerHTML = t.couponApplied ? `<p class="msg ok">${esc(t.couponApplied)} applied. You saved ${inr(t.discount)}.</p>` : t.couponError ? `<p class="msg err">${esc(t.couponError)}</p>` : '<p class="msg muted">Try FIRSTHARVEST for 10% off</p>';
    $('#coTotals').innerHTML = `
      <div class="sum-row"><span>Subtotal (MRP ${inr(t.mrpTotal)})</span><span>${inr(t.subtotal)}</span></div>
      ${t.discount ? `<div class="sum-row save"><span>Coupon discount</span><span>−${inr(t.discount)}</span></div>` : ''}
      <div class="sum-row"><span>Delivery</span><span>${t.shippingFee ? inr(t.shippingFee) : 'FREE'}</span></div>
      ${t.codFee ? `<div class="sum-row"><span>COD fee</span><span>${inr(t.codFee)}</span></div>` : ''}
      <div class="sum-row total"><span>To pay</span><span>${inr(t.total)}</span></div>
      <div class="sum-row muted" style="font-size:.82rem"><span>Includes GST</span><span>${inr(t.gstIncluded)}</span></div>
      ${t.savings ? `<p class="msg ok">You save ${inr(t.savings)} on this order 🎉</p>` : ''}`;
    $('#codOpt').classList.toggle('disabled', !t.codAllowed);
    $('#placeBtn').textContent = payment === 'cod' ? `Place order · ${inr(t.total)}` : `Pay ${inr(t.total)}`;
  };
  await refresh();
  $$('input[name="payment"]', form).forEach((r) => r.addEventListener('change', () => { payment = r.value; refresh(); }));
  $('#f-book')?.addEventListener('change', (e) => {
    const b = book[Number(e.target.value)] || {};
    ['name', 'line1', 'line2', 'pincode', 'city', 'state', 'phone', 'email'].forEach((k) => { const el = form.querySelector(`[name="${k}"]`); if (el && b[k] !== undefined) el.value = b[k]; });
  });
  $('#couponBtn').onclick = () => { cart.setCoupon($('#couponInput').value); refresh(); };
  $('#f-pin').addEventListener('input', async (e) => {
    const v = e.target.value.replace(/\D/g, '');
    e.target.value = v;
    if (v.length !== 6) { $('#pinHint').textContent = ''; return; }
    const r = await api.pincode(v);
    $('#pinHint').innerHTML = r.serviceable ? `<span style="color:#3C7A35">Delivers in ${r.minDays} to ${r.maxDays} days</span>` : '<span style="color:var(--danger)">Not serviceable</span>';
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const address = Object.fromEntries(['name', 'email', 'phone', 'line1', 'line2', 'city', 'state', 'pincode'].map((k) => [k, String(fd.get(k) || '').trim()]));
    const alertBox = $('#coAlert');
    alertBox.innerHTML = '';
    const missing = ['email', 'phone', 'name', 'line1', 'pincode', 'city', 'state'].filter((k) => !address[k]);
    if (missing.length) {
      alertBox.innerHTML = '<div class="alert">Please fill in all the required fields.</div>';
      form.querySelector(`[name="${missing[0]}"]`).focus();
      return;
    }
    localStorage.setItem('kskt.address', JSON.stringify(address));
    const btn = $('#placeBtn');
    btn.disabled = true; btn.textContent = 'Placing your order…';
    try {
      const r = await api.placeOrder({ items: cart.items, coupon: cart.coupon, payment, address, saveAddress: fd.get('saveAddress') === 'on' });
      cart.clear(); // the order now holds the items; an unpaid order can be paid from its page
      if (!r.payment) return finishOrder(r.order);
      return takePayment(r.order, r.payment, address);
    } catch (err) {
      alertBox.innerHTML = `<div class="alert">${esc(err.message)}${err.data?.problems ? `<br>${err.data.problems.map((x) => esc(`${x.sku}: ${x.error}`)).join('<br>')}` : ''}</div>`;
      window.scrollTo({ top: 0, behavior: 'smooth' });
      btn.disabled = false; refresh();
    }
  });
}

function finishOrder(order) {
  sessionStorage.setItem(`kskt.order.${order.number}`, JSON.stringify(order));
  const target = `#/order/${order.number}`;
  if (location.hash === target) route(); else location.hash = target;
}

// Opens the right payment screen for an order (new checkout or "Pay now" later).
function takePayment(order, pay, address = order.address || {}) {
  if (pay?.provider === 'razorpay') return razorpayPay(order, pay, address);
  return demoPay(order);
}

function loadScript(src) {
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
}

async function razorpayPay(order, pay, address) {
  if (!window.Razorpay) {
    try { await loadScript('https://checkout.razorpay.com/v1/checkout.js'); }
    catch { toast('Could not load the payment window. Check your connection and use Pay now on the order page.'); finishOrder(order); return; }
  }
  const rzp = new window.Razorpay({
    key: pay.keyId, amount: pay.amount, currency: 'INR', name: pay.name, description: `Order ${order.number}`, order_id: pay.razorpayOrderId,
    prefill: { name: address.name, email: address.email, contact: address.phone },
    theme: { color: '#2F4A3A' },
    handler: async (resp) => {
      try {
        const r = await api.verifyRazorpay({ orderNumber: order.number, ...resp });
        finishOrder(r.order);
      } catch (e) { toast(e.message); finishOrder(order); }
    },
    modal: { ondismiss: () => { toast('Payment not completed. Your order is saved: use Pay now to try again.'); finishOrder(order); } },
  });
  rzp.on('payment.failed', (resp) => toast(resp?.error?.description || 'Payment failed. You can try again.'));
  rzp.open();
}

function demoPay(order) {
  const wrap = document.createElement('div');
  wrap.className = 'overlay open';
  wrap.style.cssText = 'display:grid;place-items:center;z-index:150';
  wrap.innerHTML = `
    <div class="panel" role="dialog" aria-modal="true" aria-labelledby="demoTitle" style="width:min(420px,92vw);margin:0">
      <h3 id="demoTitle">Pay ${inr(order.totals.total)}</h3>
      <p class="muted" style="font-size:.9rem">Demo payment screen. Add your Razorpay keys on the server to take real UPI and card payments.</p>
      <label class="pay-opt"><input type="radio" name="demoPay" checked><span><b>UPI</b><small>GPay · PhonePe · Paytm · BHIM</small></span></label>
      <label class="pay-opt"><input type="radio" name="demoPay"><span><b>Card</b><small>Visa · Mastercard · RuPay</small></span></label>
      <div style="display:flex;gap:10px;margin-top:12px"><button class="btn btn-ghost" data-cancel style="flex:1">Cancel</button><button class="btn btn-primary" data-pay style="flex:1">Pay now</button></div>
    </div>`;
  document.body.appendChild(wrap);
  $('[data-pay]', wrap).onclick = async () => {
    $('[data-pay]', wrap).textContent = 'Processing…';
    const r = await api.confirmDemo(order.number).catch((e) => { toast(e.message); return {}; });
    wrap.remove();
    finishOrder(r.order || order);
  };
  $('[data-cancel]', wrap).onclick = () => { wrap.remove(); finishOrder(order); };
}

const FLOW = ['placed', 'confirmed', 'packed', 'shipped', 'delivered'];
const when = (d, opts = { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) =>
  new Date(/Z$|[+-]\d\d:?\d\d$/.test(String(d)) ? d : `${d}Z`).toLocaleString('en-IN', opts);
const PAY_TEXT = { cod: 'Cash on delivery', paid: 'Paid online', pending: 'Awaiting payment', failed: 'Payment failed, not charged', expired: 'Payment not received in time', unpaid: 'Not paid' };
const needsPayment = (o) => o.paymentMethod === 'online' && ['pending', 'failed'].includes(o.paymentStatus) && o.status === 'placed';
const canCancel = (o) => ['placed', 'confirmed'].includes(o.status) && o.paymentStatus !== 'paid';

function timeline(o) {
  const idx = FLOW.indexOf(o.status);
  if (o.status === 'cancelled') {
    const last = [...(o.history || [])].reverse().find((h) => h.status === 'cancelled');
    return `<p class="alert">This order was cancelled${last ? ` on ${esc(when(last.at))}: ${esc(last.note)}` : '.'}</p>`;
  }
  const at = (s) => [...(o.history || [])].reverse().find((h) => h.status === s)?.at;
  return `<ol class="timeline">${FLOW.map((s, i) => `<li class="${i <= idx ? 'done' : ''}"><i>${i <= idx ? '✓' : ''}</i>${s[0].toUpperCase() + s.slice(1)}${i <= idx && at(s) ? `<small class="muted" style="display:block;font-size:.72rem">${esc(when(at(s), { day: 'numeric', month: 'short' }))}</small>` : ''}</li>`).join('')}</ol>`;
}

function orderDetail(o) {
  const a = o.address || {};
  const s = o.shipment;
  return `
    ${needsPayment(o) ? `<div class="notice" style="display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap"><span><b>Payment pending.</b> Complete it to confirm your order. Unpaid orders are released after an hour.</span><button type="button" class="btn btn-primary btn-sm" data-pay-now="${esc(o.number)}">Pay ${inr(o.totals.total)} now</button></div>` : ''}
    <div class="panel">${timeline(o)}
      ${s?.awb ? `<div class="ship-box" style="margin-top:14px;padding:12px 14px;border-radius:12px;background:var(--paper,#f6f1e7)">🚚 Shipped with <b>${esc(s.courier)}</b> · AWB <b>${esc(s.awb)}</b>${s.trackingUrl && /^https:\/\//.test(s.trackingUrl) ? ` · <a class="link" href="${esc(s.trackingUrl)}" target="_blank" rel="noopener noreferrer">Track with courier</a>` : ''}</div>` : ''}
    </div>
    <div class="panel">
      <h3>Items</h3>
      ${o.items.map((l) => `<div class="line" style="grid-template-columns:56px 1fr auto"><div class="line-media" style="width:56px;height:56px">${lineMedia(l)}</div><div><div class="line-name">${esc(l.name)}</div><div class="line-meta">${esc(l.label)} × ${l.qty}</div></div><b>${inr(l.price * l.qty)}</b></div>`).join('')}
      <div style="margin-top:12px">
        <div class="sum-row"><span>Subtotal</span><span>${inr(o.totals.subtotal)}</span></div>
        ${o.totals.discount ? `<div class="sum-row save"><span>Discount</span><span>−${inr(o.totals.discount)}</span></div>` : ''}
        <div class="sum-row"><span>Delivery</span><span>${o.totals.shippingFee ? inr(o.totals.shippingFee) : 'FREE'}</span></div>
        ${o.totals.codFee ? `<div class="sum-row"><span>COD fee</span><span>${inr(o.totals.codFee)}</span></div>` : ''}
        <div class="sum-row total"><span>Total</span><span>${inr(o.totals.total)}</span></div>
      </div>
    </div>
    <div class="panel"><h3>Delivering to</h3><p style="margin:0">${esc(a.name)}<br>${esc(a.line1)}${a.line2 ? `, ${esc(a.line2)}` : ''}<br>${esc(a.city)}, ${esc(a.state)} ${esc(a.pincode)}<br>📱 ${esc(o.phone)}</p>
      <p class="muted" style="margin:.8rem 0 0;font-size:.9rem">Payment: ${esc(o.paymentMethod === 'cod' && o.paymentStatus === 'paid' ? 'Cash on delivery (collected)' : PAY_TEXT[o.paymentStatus] || o.paymentStatus)}</p></div>
    ${(o.history || []).length ? `<div class="panel"><h3>Order activity</h3><ul class="activity" style="list-style:none;padding:0;margin:0">${[...o.history].reverse().map((h) => `<li style="padding:6px 0;border-bottom:1px solid rgba(0,0,0,.06)"><span class="muted" style="font-size:.82rem">${esc(when(h.at))}</span><br>${esc(h.note || h.status)}</li>`).join('')}</ul></div>` : ''}
    ${canCancel(o) ? `<p class="center"><button type="button" class="link" data-cancel-order="${esc(o.number)}">Cancel this order</button></p>` : ''}`;
}

// Wires the Pay now / Cancel buttons inside an orderDetail() block.
function bindOrderActions(root, o, reload) {
  $('[data-pay-now]', root)?.addEventListener('click', async (e) => {
    e.target.disabled = true;
    try {
      const r = await api.retryPayment(o.number, o.phone);
      takePayment(r.order, r.payment, r.order.address);
    } catch (err) { toast(err.message); reload(); }
  });
  $('[data-cancel-order]', root)?.addEventListener('click', async () => {
    if (!confirm(`Cancel order ${o.number}?`)) return;
    try { const c = await api.cancelOrder(o.number, o.phone); toast('Your order was cancelled.'); reload(c); }
    catch (err) { toast(err.message); }
  });
}

async function viewOrder(number, fresh = null) {
  let o = fresh || JSON.parse(sessionStorage.getItem(`kskt.order.${number}`) || 'null');
  if (!o) { location.hash = `#/track?order=${encodeURIComponent(number || '')}`; return; }
  // Always show the latest state (payment may have been confirmed by the webhook meanwhile).
  if (!fresh) o = await api.track(o.number, o.phone).catch(() => o);
  sessionStorage.setItem(`kskt.order.${o.number}`, JSON.stringify(o));
  const confirmed = o.paymentStatus === 'paid' || o.paymentMethod === 'cod';
  const cancelled = o.status === 'cancelled';
  app.innerHTML = `
  <div class="wrap confirm">
    <div class="confirm-hero fade-in">
      <div class="check">${ic.check.replace(/18/g, '40')}</div>
      <h1 style="font-size:2.4rem">${cancelled ? 'Order cancelled' : confirmed ? `Thank you, ${esc((o.address?.name || '').split(' ')[0])}!` : 'Almost there!'}</h1>
      <p class="muted">Order <b>${esc(o.number)}</b> ${cancelled ? 'was cancelled.' : confirmed ? 'is confirmed.' : 'is saved and waiting for payment.'}
        ${api.emailEnabled ? `Updates go to ${esc(o.email)}.` : 'Keep this order number to track it any time.'}</p>
    </div>
    <div id="orderBody">${orderDetail(o)}</div>
    <div class="center"><a class="btn btn-primary" href="#/shop">Continue shopping</a> <a class="btn btn-ghost" href="#/track?order=${encodeURIComponent(o.number)}">Track later</a></div>
  </div>`;
  bindOrderActions($('#orderBody'), o, (c) => viewOrder(o.number, c || null));
}

async function viewTrack(prefill = {}) {
  app.innerHTML = `
  <section class="page-hero"><div class="wrap"><h1>Track your order</h1><p class="muted">Enter your order number and the mobile number you used at checkout.</p></div></section>
  <div class="wrap" style="max-width:760px;padding-bottom:80px">
    <form class="panel form-grid" id="trackForm">
      <div class="field"><label for="t-order">Order number</label><input id="t-order" required placeholder="KSKT2612211234" value="${esc(prefill.order || '')}"></div>
      <div class="field"><label for="t-phone">Mobile number${currentUser ? ' (optional when logged in)' : ''}</label><input id="t-phone" ${currentUser ? '' : 'required'} inputmode="numeric" maxlength="10" value="${esc(prefill.phone || '')}"></div>
      <div class="full"><button class="btn btn-primary">Track order</button></div>
    </form>
    <div id="trackOut"></div>
  </div>`;
  const show = (o) => {
    $('#trackOut').innerHTML = `<h2 style="font-size:1.6rem">Order ${esc(o.number)} <span class="status ${esc(o.status)}">${esc(o.status)}</span></h2>${orderDetail(o)}`;
    bindOrderActions($('#trackOut'), o, (c) => (c ? show(c) : lookup()));
  };
  const lookup = async () => {
    try { show(await api.track($('#t-order').value.trim(), $('#t-phone').value.trim())); }
    catch (err) { $('#trackOut').innerHTML = `<div class="alert">${esc(err.message)}</div>`; }
  };
  $('#trackForm').addEventListener('submit', (e) => { e.preventDefault(); lookup(); });
  // Logged-in owners can track from an email link without typing their phone.
  if (prefill.order && (prefill.phone || currentUser)) lookup();
}

async function viewTrace(code) {
  app.innerHTML = `
  <section class="page-hero"><div class="wrap"><div class="eyebrow">Same seeds. Same oil.</div><h1>Trace your <span class="script">oil</span></h1><p class="muted" style="max-width:620px">Every seed potli carries a batch code. Enter it to see which farms grew your seeds, when they were harvested and pressed, and the lab results for that batch.</p>
    <form class="trace-form" id="traceForm" style="margin-top:1rem"><label class="sr-only" for="traceInput">Batch code</label><input id="traceInput" placeholder="e.g. KSKT-MO-2412" value="${esc(code || '')}" required><button class="btn btn-mustard btn-sm">Trace</button></form>
    <p class="muted" style="font-size:.85rem;margin-top:.6rem">Try: <button class="link" data-code="KSKT-MO-2412">KSKT-MO-2412</button> · <button class="link" data-code="KSKT-GO-2411">KSKT-GO-2411</button></p>
  </div></section>
  <div class="wrap" style="padding-bottom:80px" id="traceOut"></div>`;
  $('#traceForm').addEventListener('submit', (e) => { e.preventDefault(); location.hash = `#/trace/${encodeURIComponent($('#traceInput').value.trim())}`; });
  $$('[data-code]').forEach((b) => b.onclick = () => { location.hash = `#/trace/${b.dataset.code}`; });
  if (!code) return;
  try {
    const b = await api.trace(code);
    const fmt = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
    $('#traceOut').innerHTML = `
      <div class="trace-card fade-in">
        <div class="tc-visual" role="img" aria-label="Mustard field"></div>
        <div class="tc-body">
          <span class="pill green">Batch verified</span>
          <h2 style="margin-top:.6rem">${esc(b.product)}</h2>
          <p class="muted">Batch <b>${esc(b.code)}</b> · ${esc(b.crop)}</p>
          <div class="facts">
            <div><small>Grown by</small><b>${esc(b.farm)}</b></div>
            <div><small>Region</small><b>${esc(b.region)}</b></div>
            <div><small>Farmers in this batch</small><b>${esc(b.farmers)}</b></div>
            <div><small>Harvested</small><b>${fmt(b.harvested)}</b></div>
            <div><small>Pressed</small><b>${fmt(b.pressed)}</b></div>
            <div><small>Bottled</small><b>${fmt(b.bottled)}</b></div>
          </div>
          <h4 style="font-family:var(--sans);font-size:.85rem;letter-spacing:.1em;text-transform:uppercase;margin-top:1.2rem">Lab report</h4>
          <table class="nutri">${Object.entries(b.lab || {}).map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table>
        </div>
      </div>`;
  } catch (err) {
    $('#traceOut').innerHTML = `<div class="alert">${esc(err.message)}</div>`;
  }
}

async function viewAccount() {
  if (currentUser) {
    const online = (await getMode()) === 'server';
    const [orders, book] = await Promise.all([api.myOrders().catch(() => []), online ? api.addresses().catch(() => []) : []]);
    app.innerHTML = `
    <section class="page-hero"><div class="wrap"><h1>Namaste, <span class="script">${esc(currentUser.name.split(' ')[0])}</span></h1><p class="muted">${esc(currentUser.email)}</p></div></section>
    <div class="wrap" style="max-width:860px;padding-bottom:80px">
      <div class="panel">
        <h3>Your orders</h3>
        ${orders.length ? orders.map((o) => `
          <div class="order-row"><div><b>${esc(o.number)}</b> <span class="status ${esc(o.status)}">${esc(o.status)}</span>${needsPayment(o) ? ' <span class="pill">Payment pending</span>' : ''}<div class="muted" style="font-size:.88rem">${esc(when(o.createdAt, { day: 'numeric', month: 'short', year: 'numeric' }))} · ${o.items.reduce((s, l) => s + l.qty, 0)} items · ${inr(o.totals.total)}${o.shipment?.awb ? ` · ${esc(o.shipment.courier)} ${esc(o.shipment.awb)}` : ''}</div></div>
          <button class="btn btn-ghost btn-sm" data-view="${esc(o.number)}">${needsPayment(o) ? 'Pay / view' : 'View'}</button></div>`).join('') : '<p class="muted">No orders yet. <a class="link" href="#/shop">Start shopping</a></p>'}
      </div>
      ${online ? `
      <div class="panel">
        <h3>Your details</h3>
        <form id="profileForm" class="form-grid">
          <div class="field"><label for="p-name">Full name</label><input id="p-name" name="name" required value="${esc(currentUser.name)}" autocomplete="name"></div>
          <div class="field"><label for="p-phone">Mobile</label><input id="p-phone" name="phone" inputmode="numeric" maxlength="10" value="${esc(currentUser.phone || '')}" autocomplete="tel"></div>
          <div class="full"><button class="btn btn-primary btn-sm">Save details</button></div>
        </form>
      </div>
      <div class="panel">
        <h3>Saved addresses</h3>
        ${book.length ? book.map((b) => `<div class="order-row"><div>${esc(b.name)}<div class="muted" style="font-size:.88rem">${esc(b.line1)}${b.line2 ? `, ${esc(b.line2)}` : ''}, ${esc(b.city)}, ${esc(b.state)} ${esc(b.pincode)} · ${esc(b.phone)}</div></div><button class="btn btn-ghost btn-sm" data-del-addr="${esc(b.id)}">Remove</button></div>`).join('') : '<p class="muted">Addresses you save at checkout appear here.</p>'}
      </div>
      <div class="panel">
        <h3>Change password</h3>
        <form id="pwForm" class="form-grid">
          <div class="field"><label for="pw-cur">Current password</label><input id="pw-cur" name="current" type="password" required autocomplete="current-password"></div>
          <div class="field"><label for="pw-new">New password</label><input id="pw-new" name="password" type="password" required minlength="8" autocomplete="new-password"><div class="hint">At least 8 characters. You will stay logged in here; other devices are logged out.</div></div>
          <div class="full"><button class="btn btn-primary btn-sm">Update password</button></div>
        </form>
      </div>` : ''}
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        ${currentUser.role === 'admin' ? '<a class="btn btn-mustard" href="admin.html">Open admin dashboard</a>' : ''}
        <button class="btn btn-ghost" id="logoutBtn">Log out</button>
      </div>
    </div>`;
    $$('[data-view]').forEach((b) => b.onclick = () => {
      const o = orders.find((x) => x.number === b.dataset.view);
      sessionStorage.setItem(`kskt.order.${o.number}`, JSON.stringify(o));
      location.hash = `#/order/${o.number}`;
    });
    $('#profileForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try { currentUser = (await api.updateProfile(Object.fromEntries(new FormData(e.target)))).user; toast('Details saved'); viewAccount(); }
      catch (err) { toast(err.message); }
    });
    $('#pwForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try { await api.changePassword(Object.fromEntries(new FormData(e.target))); e.target.reset(); toast('Password updated'); }
      catch (err) { toast(err.message); }
    });
    $$('[data-del-addr]').forEach((b) => b.onclick = async () => {
      try { await api.deleteAddress(b.dataset.delAddr); toast('Address removed'); viewAccount(); } catch (err) { toast(err.message); }
    });
    $('#logoutBtn').onclick = () => { logout(); currentUser = null; toast('Logged out'); viewAccount(); };
    return;
  }
  let tab = 'login';
  const draw = () => {
    if (tab === 'forgot') {
      app.innerHTML = `
      <div class="wrap"><div class="auth-box panel fade-in">
        <h2 style="font-size:1.6rem">Forgot your password?</h2>
        <p class="muted">Enter your account email and we'll send you a link to choose a new password.</p>
        <div id="authAlert"></div>
        <form id="forgotForm" class="form-grid" style="grid-template-columns:1fr">
          <div class="field"><label for="f-mail">Email</label><input id="f-mail" name="email" type="email" required autocomplete="email"></div>
          <button class="btn btn-primary btn-block">Send reset link</button>
        </form>
        <p class="center" style="margin-top:1rem"><button type="button" class="link" data-tab="login">Back to log in</button></p>
      </div></div>`;
      $$('[data-tab]').forEach((b) => b.onclick = () => { tab = b.dataset.tab; draw(); });
      $('#forgotForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          const r = await api.forgotPassword(String(new FormData(e.target).get('email')));
          $('#authAlert').innerHTML = r.emailEnabled
            ? '<div class="notice">If an account exists for that email, a reset link is on its way. It works for 30 minutes.</div>'
            : '<div class="alert">Password reset by email is not switched on yet. Please contact us and we will help you get back in.</div>';
        } catch (err) { $('#authAlert').innerHTML = `<div class="alert">${esc(err.message)}</div>`; }
      });
      return;
    }
    app.innerHTML = `
    <div class="wrap"><div class="auth-box panel fade-in">
      <div class="tabs"><button class="${tab === 'login' ? 'active' : ''}" data-tab="login">Log in</button><button class="${tab === 'register' ? 'active' : ''}" data-tab="register">Create account</button></div>
      <div id="authAlert"></div>
      <form id="authForm" class="form-grid" style="grid-template-columns:1fr">
        ${tab === 'register' ? '<div class="field"><label for="a-name">Full name</label><input id="a-name" name="name" required autocomplete="name"></div><div class="field"><label for="a-phone">Mobile (optional)</label><input id="a-phone" name="phone" inputmode="numeric" maxlength="10" autocomplete="tel"></div>' : ''}
        <div class="field"><label for="a-email">Email</label><input id="a-email" name="email" type="email" required autocomplete="email"></div>
        <div class="field"><label for="a-pass">Password</label><input id="a-pass" name="password" type="password" required minlength="8" autocomplete="${tab === 'login' ? 'current-password' : 'new-password'}">${tab === 'register' ? '<div class="hint">At least 8 characters</div>' : ''}</div>
        <button class="btn btn-primary btn-block">${tab === 'login' ? 'Log in' : 'Create account'}</button>
      </form>
      ${tab === 'login' ? '<p class="center" style="font-size:.88rem;margin-top:.8rem"><button type="button" class="link" data-tab="forgot">Forgot password?</button></p>' : ''}
      <p class="muted center" style="font-size:.88rem;margin-top:1rem">Ordered as a guest? <a class="link" href="#/track">Track your order</a></p>
    </div></div>`;
    $$('[data-tab]').forEach((b) => b.onclick = () => { tab = b.dataset.tab; draw(); });
    $('#authForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const body = Object.fromEntries(new FormData(e.target));
      try {
        const r = tab === 'login' ? await api.login(body) : await api.register(body);
        currentUser = r.user;
        toast(`Welcome${tab === 'login' ? ' back' : ''}, ${r.user.name.split(' ')[0]}!`);
        viewAccount();
      } catch (err) { $('#authAlert').innerHTML = `<div class="alert">${esc(err.message)}</div>`; }
    });
  };
  draw();
}

async function viewReset(token) {
  app.innerHTML = `
  <div class="wrap"><div class="auth-box panel fade-in">
    <h2 style="font-size:1.6rem">Choose a new password</h2>
    <div id="authAlert"></div>
    <form id="resetForm" class="form-grid" style="grid-template-columns:1fr">
      <div class="field"><label for="r-pass">New password</label><input id="r-pass" name="password" type="password" required minlength="8" autocomplete="new-password"><div class="hint">At least 8 characters</div></div>
      <button class="btn btn-primary btn-block">Save password and log in</button>
    </form>
  </div></div>`;
  $('#resetForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const r = await api.resetPassword(token || '', String(new FormData(e.target).get('password')));
      currentUser = r.user;
      toast('Password changed. You are logged in.');
      location.hash = '#/account';
    } catch (err) { $('#authAlert').innerHTML = `<div class="alert">${esc(err.message)}</div>`; }
  });
}

function viewStory() {
  app.innerHTML = `
  <section class="page-hero"><div class="wrap"><div class="eyebrow">Our story</div><h1>Real food. Real fields. <span class="script">Real people.</span></h1></div></section>
  <section class="wrap" style="padding-bottom:40px">
    <div class="story-grid">
      <div>
        <h2>Good food grows from real fields</h2>
        <p>Khet se Kitchen Tak started with a simple question: why does the mustard oil we buy in the city never smell like the one pressed in our village? The answer was everything in between. Blending, refining, months in warehouses and too many hands.</p>
        <p>So we cut out the in-between. We buy seeds straight from farmer groups we know by name, pay them fairly and on time, press the seeds slowly in wooden ghanis and send the oil straight to you. To prove it, every bottle carries a little potli of the very seeds it came from.</p>
        <p>Then our kids came along, and we started reading snack labels the way we read oil labels. That became our makhana, our cookies and the Mom &amp; Kids range: the same honesty, for the whole family.</p>
      </div>
      <img src="img/fields-to-kitchen.jpg" alt="From our fields to your kitchen: mustard seeds, pressing, pure oil and cooking" loading="lazy">
    </div>
    <div class="stats">
      <div class="stat"><b>120+</b><span>farmer families</span></div>
      <div class="stat"><b>0</b><span>additives or blending</span></div>
      <div class="stat"><b>&lt; 45 °C</b><span>pressing temperature</span></div>
      <div class="stat"><b>19,000+</b><span>pin codes delivered</span></div>
    </div>
    <p class="muted center" style="font-size:.8rem;margin-top:12px">Sample figures. Replace with your real numbers before launch.</p>
  </section>
  <section class="section"><div class="wrap center"><img src="img/product-sheet.jpg" alt="The Khet se Kitchen Tak mustard oil pack, inclusions and journey" style="border-radius:24px;box-shadow:var(--shadow);margin:0 auto" loading="lazy"></div></section>`;
}

function viewPolicies() {
  app.innerHTML = `
  <section class="page-hero"><div class="wrap"><h1>Shipping &amp; returns</h1></div></section>
  <div class="wrap" style="max-width:780px;padding-bottom:80px">
    <div class="panel"><h3>Shipping</h3><p>We ship across India. Orders are dispatched within 24 hours on working days and usually arrive in 3 to 7 days, depending on your PIN code. Delivery is free on orders of ₹499 and above; below that a flat ₹49 applies. Cash on delivery is available on orders up to ₹5,000 with a ₹30 handling fee.</p></div>
    <div class="panel"><h3>Returns and replacements</h3><p>Food products can't be returned once opened. If anything arrives damaged, leaking or wrong, send a photo to hello@khetsekitchentak.in or WhatsApp within 48 hours of delivery and we'll replace it or refund you in full.</p></div>
    <div class="panel"><h3>Refunds</h3><p>Approved refunds for online payments go back to the original payment method within 5 to 7 working days. COD refunds are made by UPI or bank transfer.</p></div>
  </div>`;
}

function viewNotFound() {
  app.innerHTML = `<div class="wrap empty" style="padding:120px 0"><h1 class="script" style="font-size:4rem">Oops!</h1><p>We couldn't find that page. It may have been harvested already.</p><a class="btn btn-primary" href="#/">Back home</a></div>`;
}

// ---------- router ----------
async function route() {
  const hash = location.hash.replace(/^#\/?/, '');
  const [path, query] = hash.split('?');
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
  // The Mom & Kids range keeps its internal id 'mom-son'; its public link is #/shop/mom-kids.
  if (parts[0] === 'shop' && parts[1] === 'mom-son') parts[1] = 'mom-kids';
  const params = new URLSearchParams(query || '');
  closeCart();
  $('#nav').classList.remove('open');
  document.title = 'Khet se Kitchen Tak | From our fields to your kitchen';
  setTheme(null);
  $$('#nav a').forEach((a) => a.classList.toggle('active', a.dataset.nav === (parts[0] === 'shop' ? parts[1] : parts[0])));
  app.innerHTML = '<div class="wrap" style="padding:40px 24px"><div class="skeleton"></div></div>';
  window.scrollTo({ top: 0, behavior: 'instant' });
  try {
    switch (parts[0]) {
      case undefined: await viewHome(); break;
      case 'shop': await viewShop(parts[1] === 'mom-kids' ? 'mom-son' : parts[1], params.get('q')); break;
      case 'p': await viewProduct(parts[1]); break;
      case 'checkout': await viewCheckout(); break;
      case 'order': await viewOrder(parts[1]); break;
      case 'track': await viewTrack({ order: params.get('order') || '' }); break;
      case 'reset': await viewReset(parts[1]); break;
      case 'trace': await viewTrace(parts[1]); break;
      case 'account': await viewAccount(); break;
      case 'story': viewStory(); break;
      case 'policies': viewPolicies(); break;
      default: viewNotFound();
    }
  } catch (e) {
    console.error(e);
    app.innerHTML = `<div class="wrap empty" style="padding:120px 0"><h2>Something went wrong</h2><p>${esc(e.message)}</p><a class="btn btn-primary" href="#/">Back home</a></div>`;
  }
  reveal(app);
  app.focus({ preventScroll: true });
}

function updateCount() {
  const n = cart.count;
  const el = $('#cartCount');
  el.textContent = n || '';
  el.dataset.n = n;
}

async function init() {
  $('#year').textContent = new Date().getFullYear();
  try {
    [SEGMENTS, PRODUCTS] = await Promise.all([api.segments(), api.products()]);
  } catch (e) {
    console.error(e);
    $('#app').innerHTML = `<div class="wrap empty" style="padding:120px 0"><h2>The shop is waking up</h2><p>We could not load the products just now. Please try again in a moment.</p><button class="btn btn-primary" onclick="location.reload()">Try again</button></div>`;
    return;
  }
  if (auth.token) currentUser = (await api.me().catch(() => null))?.user || null;
  if (auth.token && !currentUser) logout();
  updateCount();
  cart.subscribe(() => { updateCount(); if ($('#drawer').classList.contains('open')) renderDrawer(); });
  $('#cartBtn').onclick = openCart;
  $('#closeCart').onclick = closeCart;
  $('#overlay').onclick = closeCart;
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeCart(); });
  $('#menuBtn').onclick = () => { const o = $('#nav').classList.toggle('open'); $('#menuBtn').setAttribute('aria-expanded', o); };
  $('#searchBtn').onclick = () => { $('#searchBar').classList.toggle('open'); $('#searchInput').focus(); };
  $('#searchForm').addEventListener('submit', (e) => { e.preventDefault(); const q = $('#searchInput').value.trim(); if (q) { location.hash = `#/shop?q=${encodeURIComponent(q)}`; $('#searchBar').classList.remove('open'); } });
  window.addEventListener('scroll', () => $('#header').classList.toggle('scrolled', window.scrollY > 10), { passive: true });
  window.addEventListener('hashchange', route);
  getMode().then((m) => { if (m === 'local') console.info('Running in preview mode: backend not reachable, using local catalog.'); });
  route();
}

init();
