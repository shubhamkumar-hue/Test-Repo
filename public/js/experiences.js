// Themed landing experiences for the Cookies and Makhana shops.
// Each experience returns { html, bind(root, ctx) }; ctx supplies add-to-basket and price formatting.
import { productArt, esc } from './art.js';
import { cookieSVG, makhanaSVG, bowlSVG, chocolateDrip, pondScene, cultivationArt, ingredientSVG } from './foodart.js';

// What goes into each flavour: [drawing, label, colour]. An empty label draws an extra piece without a tag.
const ING = {
  'peri-peri': { dust: '#D2401F', items: [['chilli', 'Red chilli'], ['garlic', 'Garlic'], ['spice', 'Peri peri masala', '#D2401F'], ['lime', 'Amchur tang'], ['salt', 'Salt'], ['chilli', '']] },
  pudina: { dust: '#4E8B3A', items: [['mint', 'Fresh pudina'], ['salt', 'Kala namak'], ['cumin', 'Roasted jeera'], ['lime', 'Amchur'], ['mint', '']] },
  'gud-caramel': { dust: '#B8742F', items: [['jaggery', 'Organic gud'], ['drop', 'Desi ghee'], ['cardamom', 'Elaichi'], ['jaggery', ''], ['cardamom', '']] },
  tandoori: { dust: '#B8361C', items: [['chilli', 'Kashmiri chilli'], ['herb', 'Kasuri methi'], ['ginger', 'Ginger'], ['garlic', 'Garlic'], ['spice', 'Tandoori masala', '#B8361C']] },
  'cheese-herbs': { dust: '#E9B44A', items: [['cheese', 'Real cheddar'], ['herb', 'Oregano'], ['basil', 'Basil'], ['pepper', 'Black pepper'], ['cheese', '']] },
  'salt-pepper': { dust: '#3A3330', items: [['salt', 'Himalayan pink salt'], ['pepper', 'Black pepper'], ['drop', 'Groundnut oil']] },
  'ragi-jaggery': { dust: '#7A4E2D', items: [['grain', 'Ragi', '#8A4A2E'], ['jaggery', 'Jaggery'], ['drop', 'Desi ghee'], ['cardamom', 'Elaichi']] },
  'oats-almond': { dust: '#C9A56A', items: [['oat', 'Rolled oats'], ['almond', 'Almonds'], ['drop', 'Honey'], ['jaggery', 'Jaggery']] },
  'atta-ajwain': { dust: '#8A6A3E', items: [['grain', 'Whole wheat atta', '#D9B271'], ['cumin', 'Ajwain'], ['pepper', 'Kalonji'], ['drop', 'Mustard oil']] },
  'dark-choc': { dust: '#3A1D0F', items: [['choc', '55% dark chocolate'], ['grain', 'Jowar & bajra', '#C9A87A'], ['spice', 'Cocoa', '#4A2A1B'], ['salt', 'Sea salt']] },
  'choco-chip': { dust: '#3A1D0F', items: [['choc', 'Dark choc chips'], ['grain', 'Jowar', '#E2C48E'], ['jaggery', 'Jaggery'], ['drop', 'Desi ghee']] },
  'double-choc': { dust: '#2B150B', items: [['choc', 'Dark chocolate'], ['spice', 'Pure cocoa', '#3A1D0F'], ['grain', 'Ragi', '#8A4A2E'], ['salt', 'Sea salt'], ['choc', '']] },
  'peanut-jaggery': { dust: '#9A6E38', items: [['peanut', 'Our groundnuts'], ['jaggery', 'Jaggery'], ['grain', 'Whole wheat', '#D9B271'], ['salt', 'Rock salt']] },
};
// Where ingredients settle around the visual: left %, top %, depth.
const SLOTS = [[-8, 6, 1.25], [82, 0, 0.8], [90, 44, 1.3], [-10, 50, 0.95], [36, -10, 0.7], [78, 82, 1.1], [0, 84, 1]];

function ingredientsFx(p) {
  const f = ING[p.art?.flavor];
  if (!f) return '';
  const items = f.items.slice(0, SLOTS.length).map(([kind, label, col], i) => {
    const [l, t, z] = SLOTS[i];
    return `<span class="ing" style="--l:${l}%;--t:${t}%;--z:${z};--k:${i};--fx:${l < 40 ? -180 : 180}px;--fy:${t < 40 ? -140 : 140}px">${ingredientSVG(kind, col)}${label ? `<b>${esc(label)}</b>` : ''}</span>`;
  }).join('');
  const dust = Array.from({ length: 14 }, (_, i) => `<i style="--x:${12 + ((i * 37) % 76)}%;--d:${((i * 0.37) % 2.4).toFixed(2)}s;--s:${0.6 + (i % 3) * 0.35}"></i>`).join('');
  return `<div class="ing-orbit" aria-hidden="true">${items}</div><div class="dust-fall" aria-hidden="true" style="--dust:${f.dust}">${dust}</div>`;
}
import { meter, parallax, reducedMotion } from './fx.js';

const arrow = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
const tick = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg>';
// Real product photo when there is one, otherwise the drawn illustration.
const photoOr = (p, drawn) => (p.image ? `<img class="fd-photo" src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy">` : drawn());
const cross ='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>';

// Scroll buttons instead of #anchors, because the hash drives the router.
function bindScrollButtons(root) {
  root.querySelectorAll('[data-scroll]').forEach((b) => b.addEventListener('click', () => {
    document.getElementById(b.dataset.scroll)?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
  }));
}

// Real pouch photos on a CSS 3D ring. Bound by carousel3d().
function shelfSection(shelf, eyebrow, title) {
  if (shelf.length < 3) return '';
  return `
  <section class="section xp-shelf" aria-roledescription="carousel" aria-label="${esc(eyebrow)}">
    <div class="wrap">
      <div class="section-head"><div class="eyebrow">${eyebrow}</div><h2>${title}</h2><p>Drag, swipe or use the arrows. Tap the pouch in front to taste it above.</p></div>
      <div class="c3d" data-c3d style="--n:${shelf.length}">
        <div class="c3d-ring" data-ring>
          ${shelf.map((p, i) => `<button type="button" class="c3d-item" data-i="${i}" data-slug="${esc(p.slug)}" style="--i:${i}" aria-label="${esc(p.name)}" tabindex="-1"><img src="${esc(p.image)}" alt="" loading="lazy" draggable="false"></button>`).join('')}
        </div>
        <span class="c3d-floor" aria-hidden="true"></span>
      </div>
      <div class="c3d-bar">
        <button type="button" class="c3d-nav" data-c3d-prev aria-label="Previous pouch">${arrow}</button>
        <div class="c3d-caption" aria-live="polite" data-c3d-cap></div>
        <button type="button" class="c3d-nav" data-c3d-next aria-label="Next pouch">${arrow}</button>
      </div>
    </div>
  </section>`;
}

// ---------------------------------------------------------------- flavour explorer
function explorer({ id, items, groups, thumb, big, title, eyebrow, lede }) {
  const withGroup = items.filter((p) => p.group);
  const first = withGroup.find((p) => p.taste) || withGroup[0];
  const chips = [['all', 'All'], ...groups].filter(([g]) => g === 'all' || withGroup.some((p) => p.group === g));
  const html = `
  <section class="section xp-flavours" id="${id}">
    <div class="wrap">
      <div class="section-head"><div class="eyebrow">${eyebrow}</div><h2>${title}</h2><p>${lede}</p></div>
      <div class="xp-chips" role="group" aria-label="Filter flavours">${chips.map(([g, label], i) => `<button type="button" class="chip ${i ? '' : 'active'}" data-group="${g}" aria-pressed="${i ? 'false' : 'true'}">${label} <small>${g === 'all' ? withGroup.length : withGroup.filter((p) => p.group === g).length}</small></button>`).join('')}</div>
      <div class="flavour-stage">
        <div class="flavour-list" data-list>${withGroup.map((p) => `<button type="button" class="flavour-pick ${p.slug === first.slug ? 'active' : ''}" data-slug="${esc(p.slug)}" data-g="${esc(p.group)}" aria-pressed="${p.slug === first.slug}"><span class="fp-art">${thumb(p)}</span><span class="fp-name">${esc(p.name)}</span></button>`).join('')}</div>
        <div class="flavour-detail" data-detail aria-live="polite"></div>
      </div>
    </div>
  </section>`;

  const detail = (p, ctx) => {
    const v = p.variants.find((x) => x.stock > 0) || p.variants[0];
    const groupName = (groups.find(([g]) => g === p.group) || [, ''])[1];
    return `
      <div class="fd-visual">${big(p)}${ingredientsFx(p)}<span class="fd-glow"></span></div>
      <div class="fd-info">
        <div class="card-seg">${esc(groupName)}</div>
        <h3>${esc(p.name)}</h3>
        <p class="muted">${esc(p.short)}</p>
        ${p.taste ? `<div class="meters">${Object.entries(p.taste).map(([k, n]) => meter(esc(k), n)).join('')}</div>` : ''}
        <ul class="fd-swaps">${(p.highlights || []).slice(0, 4).map((h) => `<li>${tick}${esc(h)}</li>`).join('')}</ul>
        ${p.pairs ? `<p class="fd-pairs"><b>Best with</b> ${esc(p.pairs)}</p>` : ''}
        <div class="fd-buy">
          ${p.variants.length > 1
            ? `<select data-fd-variant aria-label="Choose size">${p.variants.map((x) => `<option value="${esc(x.sku)}" ${x.sku === v.sku ? 'selected' : ''} ${x.stock ? '' : 'disabled'}>${esc(x.label)} · ${ctx.inr(x.price)}</option>`).join('')}</select>`
            : `<span class="fd-size">${esc(v.label)} · <b>${ctx.inr(v.price)}</b></span>`}
          <button type="button" class="btn btn-primary btn-sm" data-fd-add ${v.stock ? '' : 'disabled'}>${v.stock ? 'Add to basket' : 'Sold out'}</button>
          <a class="link" href="#/p/${esc(p.slug)}">Full details</a>
        </div>
      </div>`;
  };

  const bind = (root, ctx) => {
    const sec = root.querySelector(`#${id}`);
    const box = sec.querySelector('[data-detail]');
    const show = (slug) => {
      const p = withGroup.find((x) => x.slug === slug);
      box.innerHTML = detail(p, ctx);
      box.classList.remove('swap'); void box.offsetWidth; box.classList.add('swap');
      parallax(box.querySelector('.fd-visual')); // 3D tilt + ingredient depth follow the pointer
      sec.querySelectorAll('.flavour-pick').forEach((b) => { const on = b.dataset.slug === slug; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on); });
      box.querySelector('[data-fd-add]')?.addEventListener('click', () => {
        const sel = box.querySelector('[data-fd-variant]');
        const v = sel ? p.variants.find((x) => x.sku === sel.value) : p.variants.find((x) => x.stock > 0) || p.variants[0];
        ctx.add(p, v, box.querySelector('.fd-visual > img, .fd-visual > svg'));
      });
    };
    sec.querySelectorAll('.flavour-pick').forEach((b) => b.addEventListener('click', () => show(b.dataset.slug)));
    sec.querySelectorAll('.xp-chips .chip').forEach((c) => c.addEventListener('click', () => {
      const g = c.dataset.group;
      sec.querySelectorAll('.xp-chips .chip').forEach((x) => { x.classList.toggle('active', x === c); x.setAttribute('aria-pressed', x === c); });
      let firstVisible = null;
      sec.querySelectorAll('.flavour-pick').forEach((b) => {
        const vis = g === 'all' || b.dataset.g === g;
        b.hidden = !vis;
        if (vis && !firstVisible) firstVisible = b.dataset.slug;
      });
      if (firstVisible) show(firstVisible);
      ctx.onGroup?.(g);
    }));
    show(first.slug);
  };
  return { html, bind };
}

// ---------------------------------------------------------------- cookies
export function cookiesExperience(items) {
  const flavours = items.filter((p) => p.art?.flavor);
  const shelf = items.filter((p) => p.image && p.group);
  const floaters = ['dark-choc', 'oats-almond', 'ragi-jaggery', 'choco-chip', 'double-choc', 'peanut-jaggery'];
  const spots = [[6, 18, 0.9, 0], [88, 12, 0.7, 2], [80, 70, 1.1, 4], [2, 72, 0.75, 1], [46, 86, 0.6, 3], [60, 6, 0.55, 5]];
  const ex = explorer({
    id: 'xpFlavours',
    items,
    groups: [['chocolate', 'Chocolate'], ['classic', 'Classic'], ['savoury', 'Savoury']],
    thumb: (p) => cookieSVG(p.art.flavor, { seed: p.slug }),
    big: (p) => photoOr(p, () => cookieSVG(p.art.flavor, { seed: p.slug, cls: 'spin-slow', label: p.name })),
    eyebrow: 'Pick a flavour',
    title: `${flavours.length} cookies, <span class="underline-swash">not a gram of maida</span>`,
    lede: 'Tap a cookie to see how sweet, crunchy and chocolatey it is, and what we swapped in to make it better for you.',
  });

  const compare = [
    ['Flour', 'Refined maida', 'Millets (ragi, jowar, bajra) and whole wheat atta'],
    ['Sweetener', 'White sugar, invert syrup', 'Jaggery or coconut sugar'],
    ['Fat', 'Palm oil or vanaspati', 'Desi ghee, butter or our cold-pressed oils'],
    ['Chocolate', '"Choco" compound coating', 'Real 55% dark chocolate and pure cocoa'],
    ['Flavour', 'Artificial flavours', 'Vanilla, cardamom, cocoa. That\u2019s it'],
  ];

  const html = `
  <section class="xp-hero xp-cookies" id="xpHero">
    ${chocolateDrip()}
    <div class="cocoa-dust" aria-hidden="true">${Array.from({ length: 16 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--d:${(i % 5) * 1.3}s;--s:${0.6 + (i % 3) * 0.4}"></i>`).join('')}</div>
    <div class="floaters" aria-hidden="true">${spots.map(([x, y, s, k]) => `<span style="--x:${x}%;--y:${y}%;--s:${s};--d:${k * -1.4}s;--z:${s}">${cookieSVG(floaters[k], { seed: `fl${k}` })}</span>`).join('')}</div>
    <div class="wrap xp-hero-grid">
      <div class="xp-copy fade-in">
        <div class="crumbs"><a href="#/">Home</a> / <a href="#/shop">Shop</a> / Cookies</div>
        <div class="eyebrow">The cookie bakehouse</div>
        <h1>Healthy. <span class="script">Chocolatey.</span> Honest.</h1>
        <p class="xp-lede">Millet and atta cookies baked in small batches with jaggery, desi ghee and real 55% dark chocolate. No maida, no palm oil, no artificial flavour.</p>
        <div class="hero-cta">
          <button type="button" class="btn btn-mustard" data-scroll="xpFlavours">Find your flavour ${arrow}</button>
          <button type="button" class="btn btn-ghost-light" data-scroll="shopGrid">Shop all cookies</button>
        </div>
        <div class="xp-stats">
          <span><b>${flavours.length}</b>flavours</span>
          <span><b>0 g</b>maida</span>
          <span><b>55%</b>dark chocolate</span>
        </div>
      </div>
      <div class="xp-visual">
        <button type="button" class="break-cookie" id="breakCookie" aria-pressed="false" aria-label="Break the cookie in half">
          <span class="half l">${cookieSVG('choco-chip', { seed: 'hero' })}</span>
          <span class="half r">${cookieSVG('choco-chip', { seed: 'hero' })}</span>
          <svg class="goo" viewBox="0 0 60 200" aria-hidden="true"><path d="M10 40 Q 30 60 50 44 M8 96 Q 30 120 52 100 M12 150 Q 28 168 48 154" stroke="#3A1D0F" stroke-width="7" stroke-linecap="round" fill="none"/></svg>
          <span class="crumbs-burst" aria-hidden="true">${Array.from({ length: 12 }, (_, i) => `<i style="--a:${i * 30}deg;--r:${70 + (i % 4) * 22}px"></i>`).join('')}</span>
        </button>
        <span class="tap-hint">Go on, break it</span>
      </div>
    </div>
  </section>

  ${ex.html}

  ${shelfSection(shelf, 'Fresh off the shelf', 'Spin the shelf, <span class="underline-swash">grab a pouch</span>')}

  <section class="section xp-compare">
    <div class="wrap">
      <div class="section-head"><div class="eyebrow">Chocolate, the honest way</div><h2>What we leave out, and what we put in</h2><p>Many mass-market cookies are built on maida, sugar and palm oil. Ours aren't. Here's the swap list.</p></div>
      <div class="compare">
        <div class="compare-head"><span></span><span>Typical packaged cookie</span><span>Our bakehouse</span></div>
        ${compare.map(([k, a, b]) => `<div class="compare-row xp-reveal"><b>${k}</b><span class="bad">${cross}${a}</span><span class="good">${tick}${b}</span></div>`).join('')}
      </div>
      <div class="ingredient-cloud" aria-label="Ingredients we bake with">${['Ragi', 'Jowar', 'Bajra', 'Whole wheat atta', 'Jaggery', 'Coconut sugar', 'Desi ghee', '55% dark chocolate', 'Pure cocoa', 'Almonds', 'Our own groundnuts', 'Cardamom'].map((t, i) => `<span style="--i:${i}">${t}</span>`).join('')}</div>
    </div>
  </section>`;

  const bind = (root, ctx) => {
    bindScrollButtons(root);
    parallax(root.querySelector('#xpHero'));
    const btn = root.querySelector('#breakCookie');
    btn.addEventListener('click', () => {
      const on = btn.classList.toggle('broken');
      btn.setAttribute('aria-pressed', on);
      btn.setAttribute('aria-label', on ? 'Put the cookie back together' : 'Break the cookie in half');
      root.querySelector('.tap-hint').textContent = on ? 'Melty, right? Tap to fix it' : 'Go on, break it';
    });
    ex.bind(root, ctx);
    carousel3d(root, shelf, ctx);
  };
  return { html, bind };
}

// ---------------------------------------------------------------- makhana
export function makhanaExperience(items) {
  const flavoured = items.filter((p) => p.art?.flavor);
  const ex = explorer({
    id: 'xpFlavours',
    items,
    groups: [['roasted', 'Roasted & spiced'], ['sweet', 'Sweet'], ['raw', 'Raw makhana'], ['box', 'Boxes']],
    thumb: (p) => (p.art?.flavor ? makhanaSVG(p.art.flavor, { seed: 3 }) : productArt(p, { size: 'sm' })),
    big: (p) => photoOr(p, () => (p.art?.flavor ? bowlSVG(p.art.flavor, { seed: p.slug, label: p.name }) : productArt(p, { size: 'lg' }))),
    eyebrow: 'Choose your crunch',
    title: `${flavoured.length} ways to <span class="underline-swash">pop</span> a fox nut`,
    lede: 'From plain 6-suta phool makhana to fiery peri peri. See how spicy, tangy or sweet each one is before you add it.',
  });

  const steps = [
    ['pond', 'In still-water ponds', 'Makhana is the seed of Euryale ferox, a prickly water lily. Its giant round leaves cover the ponds of Darbhanga, Madhubani and nearby districts of Bihar, and violet flowers poke through them.'],
    ['harvest', 'Gathered by divers', 'Ripe seeds sink to the muddy pond bed. Farmers dive down and gather them by hand with bamboo scoops and nets, one breath at a time.'],
    ['dry', 'Washed and sun-dried', 'The seeds are washed clean of pond mud and spread on mats to dry in the sun until they are hard and ready to roast.'],
    ['grade', 'Graded by size', 'Sieves sort the seeds into grades called suta. The bigger the seed, the bigger and airier the pop. Our premium pack uses 6-suta and above.'],
    ['roast', 'Roasted and popped by hand', 'Seeds are roasted in hot iron pans, then struck with a wooden mallet so the white kernel bursts out of its hard black shell. A skill passed down in families.'],
    ['pack', 'Sorted, roasted, sealed', 'In our kitchen we hand-sort out unpopped and dark pieces, slow-roast in our own cold-pressed oil with real spices, and seal the pouch so it stays crisp.'],
  ];

  // Real pouch photos for the 3D shelf, flavoured ones first.
  const shelf = items.filter((p) => p.image && p.group && p.group !== 'box').sort((x, y) => (y.art?.flavor ? 1 : 0) - (x.art?.flavor ? 1 : 0));

  const grades = [
    ['4', 0.62, '4 suta', 'Smaller and denser. Fine for kheer, namkeen and curries.'],
    ['5', 0.8, '5 suta', 'The everyday grade most shops sell.'],
    ['6', 1, '6 suta +', 'Big, airy, evenly popped and extra crunchy. This is what goes into our packs.'],
  ];

  const html = `
  <section class="xp-hero xp-makhana" id="xpHero">
    <div class="pond-wrap" aria-hidden="true">${pondScene()}</div>
    <div class="wrap xp-hero-grid">
      <div class="xp-copy fade-in">
        <div class="crumbs"><a href="#/">Home</a> / <a href="#/shop">Shop</a> / Makhana</div>
        <div class="eyebrow">From the ponds of Mithila</div>
        <h1>Makhana, <span class="script">straight from the pond</span></h1>
        <p class="xp-lede">GI-tagged Mithila fox nuts, gathered by hand, graded for size and roasted in our own cold-pressed oil. Never fried. No palm oil, no MSG.</p>
        <div class="hero-cta">
          <button type="button" class="btn btn-mustard" data-scroll="xpFlavours">Taste the flavours ${arrow}</button>
          <button type="button" class="btn btn-ghost-light" data-scroll="xpJourney">See how it's grown</button>
        </div>
        <div class="xp-stats">
          <span><b>GI</b>tagged Mithila</span>
          <span><b>6 suta</b>premium grade</span>
          <span><b>0</b>palm oil</span>
        </div>
      </div>
      <div class="xp-visual">
        <div class="bowl-stage photo-stage">
          <img class="hero-photo" src="img/products/makhana-lightly-salted.jpg" alt="Roasted and lightly salted makhana pouch with a wooden bowl of makhana" width="1199" height="1312">
          ${[0, 1, 2, 3, 4].map((i) => `<span class="pop-piece" style="--x:${18 + i * 16}%;--d:${i * 0.55}s;--h:${120 + (i % 3) * 40}px;--r:${(i % 2 ? 1 : -1) * (120 + i * 40)}deg">${makhanaSVG(['peri-peri', 'raw', 'pudina', 'salt-pepper', 'gud-caramel'][i], { seed: i })}</span>`).join('')}
        </div>
      </div>
    </div>
  </section>

  ${ex.html}

  ${shelfSection(shelf, 'The whole shelf', 'Spin the range, <span class="underline-swash">find your pouch</span>')}

  <section class="section xp-journey" id="xpJourney">
    <div class="wrap">
      <div class="section-head"><div class="eyebrow">Pond to pop</div><h2>How makhana is grown, and why it takes so many hands</h2><p>Every handful passes through six stages, most of them by hand. Here's the journey.</p></div>
      <div class="cult">
        <div class="cult-line" aria-hidden="true"><span></span></div>
        ${steps.map(([k, t, d], i) => `
          <article class="cult-step" data-step="${i}">
            <div class="cult-art">${cultivationArt(k)}</div>
            <div class="cult-text"><span class="cult-num">${String(i + 1).padStart(2, '0')}</span><h3>${t}</h3><p>${d}</p></div>
          </article>`).join('')}
      </div>
    </div>
  </section>

  <section class="section xp-quality">
    <div class="wrap">
      <div class="section-head"><div class="eyebrow">Quality you can check</div><h2>Size, colour, crunch. <span class="underline-swash">See for yourself.</span></h2></div>
      <div class="quality-grid">
        <div class="panel grade-viewer">
          <h3>Size grade viewer</h3>
          <div class="grade-tabs" role="group" aria-label="Makhana size grade">${grades.map(([g, , label], i) => `<button type="button" class="chip ${i === 2 ? 'active' : ''}" data-grade="${g}" aria-pressed="${i === 2}">${label}</button>`).join('')}</div>
          <div class="grade-stage">${grades.map(([g, s]) => `<span class="grade-piece" data-g="${g}" style="--s:${s}">${makhanaSVG('raw', { seed: Number(g) })}</span>`).join('')}</div>
          <p class="grade-note" aria-live="polite">${grades[2][3]}</p>
        </div>
        <div class="panel">
          <h3>How to spot good makhana</h3>
          <ul class="spot-list">
            <li>${tick}<span><b>Bright, creamy white</b>No grey, yellow or dull patches</span></li>
            <li>${tick}<span><b>Big and evenly round</b>Uniform size means it was graded</span></li>
            <li>${tick}<span><b>Light and airy</b>Snaps with a clean crunch, never chewy</span></li>
            <li>${tick}<span><b>Smells of nothing</b>A musty smell means old or damp stock</span></li>
            <li>${tick}<span><b>Very few dark spots</b>A little brown husk is natural. Lots means poor sorting</span></li>
          </ul>
          <div class="pill-row">${['GI-tagged Mithila sourcing', 'Hand-sorted twice', 'Roasted in our own cold-pressed oil', 'No palm oil', 'No MSG', 'Moisture-sealed pouch'].map((t) => `<span class="pill soft">${t}</span>`).join('')}</div>
        </div>
      </div>
    </div>
  </section>`;

  const bind = (root, ctx) => {
    bindScrollButtons(root);
    parallax(root.querySelector('#xpHero'));
    // grade viewer
    root.querySelectorAll('[data-grade]').forEach((b) => b.addEventListener('click', () => {
      const g = grades.find((x) => x[0] === b.dataset.grade);
      root.querySelectorAll('[data-grade]').forEach((x) => { x.classList.toggle('active', x === b); x.setAttribute('aria-pressed', x === b); });
      root.querySelectorAll('.grade-piece').forEach((p) => p.classList.toggle('dim', p.dataset.g !== g[0]));
      root.querySelector('.grade-note').textContent = g[3];
    }));
    root.querySelectorAll('.grade-piece').forEach((p) => p.classList.toggle('dim', p.dataset.g !== '6'));
    // journey: light up steps as they scroll past and grow the line with them
    const stepsEls = [...root.querySelectorAll('.cult-step')];
    const fill = root.querySelector('.cult-line span');
    const update = () => {
      const mid = window.innerHeight * 0.6;
      let last = -1;
      stepsEls.forEach((s, i) => { const on = s.getBoundingClientRect().top < mid; s.classList.toggle('lit', on); if (on) last = i; });
      fill.style.transform = `scaleY(${(last + 1) / stepsEls.length})`;
    };
    update();
    const onScroll = () => { if (!document.body.contains(fill)) { window.removeEventListener('scroll', onScroll); return; } requestAnimationFrame(update); };
    window.addEventListener('scroll', onScroll, { passive: true });
    ex.bind(root, ctx);
    carousel3d(root, shelf, ctx);
  };
  return { html, bind };
}

// CSS 3D ring of pouches. JS only turns the ring and keeps the caption in step.
function carousel3d(root, shelf, ctx) {
  const stage = root.querySelector('[data-c3d]');
  if (!stage) return;
  const ring = stage.querySelector('[data-ring]');
  const cap = root.querySelector('[data-c3d-cap]');
  const els = [...ring.children];
  const n = shelf.length;
  let at = 0;
  let timer = null;
  const go = (i) => {
    at = ((i % n) + n) % n;
    ring.style.setProperty('--turn', i);
    els.forEach((el, k) => { const on = k === at; el.classList.toggle('front', on); el.tabIndex = on ? 0 : -1; });
    const p = shelf[at];
    const v = p.variants.find((x) => x.stock > 0) || p.variants[0];
    cap.innerHTML = `<b>${esc(p.name)}</b><span>${esc(v.label)} · ${ctx.inr(v.price)}</span><a class="link" href="#/p/${esc(p.slug)}">Details</a>`;
  };
  let turn = 0; // unbounded, so the ring always spins the short way round
  const step = (d) => { turn += d; go(turn); };
  const stop = () => { clearInterval(timer); timer = null; };
  const play = () => {
    stop();
    if (reducedMotion()) return;
    timer = setInterval(() => { if (!document.body.contains(stage)) return stop(); if (!document.hidden) step(1); }, 3200);
  };
  root.querySelector('[data-c3d-prev]').addEventListener('click', () => { step(-1); play(); });
  root.querySelector('[data-c3d-next]').addEventListener('click', () => { step(1); play(); });
  els.forEach((el, k) => el.addEventListener('click', () => {
    if (dragged) { dragged = false; return; }
    if (k !== at) { const diff = ((k - at + n + n / 2) % n) - n / 2; step(Math.round(diff)); play(); return; }
    const pick = root.querySelector(`.flavour-pick[data-slug="${CSS.escape(shelf[k].slug)}"]`);
    if (pick) { pick.hidden = false; pick.click(); pick.closest('section')?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' }); }
    else location.hash = `#/p/${shelf[k].slug}`;
  }));
  stage.addEventListener('pointerenter', stop);
  stage.addEventListener('pointerleave', play);
  // swipe / drag
  let x0 = null;
  let dragged = false;
  stage.addEventListener('pointerdown', (e) => { x0 = e.clientX; dragged = false; });
  stage.addEventListener('pointerup', (e) => { if (x0 === null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 40) { dragged = true; step(dx < 0 ? 1 : -1); } });
  stage.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1); else return; e.preventDefault(); els[at].focus(); });
  go(0);
  play();
}
