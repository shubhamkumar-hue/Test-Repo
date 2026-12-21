// Textured, lit SVG food illustrations: cookies, makhana, bowls and the scenes used on the
// Cookies and Makhana pages. Everything is generated from a seed, so the same product always
// gets the same drawing. Swap for real photography by setting `image` on a product.

let uidCounter = 0;
export const nextUid = () => `fa${++uidCounter}`;

const f = (n) => +n.toFixed(1);

// Small deterministic PRNG so drawings are stable between renders.
export function seeded(seed) {
  let a = typeof seed === 'number' ? seed : [...String(seed)].reduce((h, c) => (Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0), 2166136261);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Closed, smooth, slightly irregular blob.
function blob(rand, cx, cy, r, jitter = 0.06, n = 26, squash = 1) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = r * (1 + (rand() - 0.5) * jitter * 2);
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * squash]);
  }
  const mid = (p, q) => `${f((p[0] + q[0]) / 2)} ${f((p[1] + q[1]) / 2)}`;
  let d = `M${mid(pts[n - 1], pts[0])}`;
  for (let i = 0; i < n; i++) d += ` Q${f(pts[i][0])} ${f(pts[i][1])} ${mid(pts[i], pts[(i + 1) % n])}`;
  return `${d}Z`;
}

function poly(rand, cx, cy, s, n = 6) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rand() * 0.6;
    const rr = s * (0.65 + rand() * 0.45);
    pts.push(`${f(cx + Math.cos(a) * rr)},${f(cy + Math.sin(a) * rr)}`);
  }
  return pts.join(' ');
}

// A point inside a circle, uniformly spread.
const inside = (rand, cx, cy, r) => {
  const a = rand() * Math.PI * 2;
  const d = Math.sqrt(rand()) * r;
  return [cx + Math.cos(a) * d, cy + Math.sin(a) * d];
};

// Baked surface: fractal noise lit from the top left, multiplied over the dough colour.
function bakeFilter(id, { freq = 0.05, scale = 2.4, seed = 3 } = {}) {
  return `<filter id="${id}" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="3" seed="${seed}" result="n"/>
    <feDiffuseLighting in="n" lighting-color="#fff" surfaceScale="${scale}" result="l"><feDistantLight azimuth="225" elevation="58"/></feDiffuseLighting>
    <feComposite in="l" in2="SourceGraphic" operator="in" result="lc"/>
    <feBlend in="SourceGraphic" in2="lc" mode="multiply"/>
  </filter>`;
}

// ---------------------------------------------------------------- cookies
export const COOKIE_FLAVORS = {
  'ragi-jaggery': { top: '#B07D55', base: '#8E5C3A', edge: '#5C3620', bits: [['speck', '#3B2418', 34], ['jaggery', '#D49A52', 9]] },
  'oats-almond': { top: '#EDCB8E', base: '#D6A866', edge: '#9A6633', bits: [['oat', '#F1E0B4', 13], ['almond', '#EBD3A4', 6], ['speck', '#7A4E2D', 14]] },
  'atta-ajwain': { top: '#F0D49A', base: '#DDB574', edge: '#A6763A', bits: [['seed', '#6B5334', 34], ['kalonji', '#1B1714', 16]] },
  'dark-choc': { top: '#6E4330', base: '#4E2D1D', edge: '#2A160C', bits: [['chunk', '#1A0C06', 9], ['salt', '#FFFFFF', 9]] },
  'choco-chip': { top: '#E2B276', base: '#C98F52', edge: '#8A5528', bits: [['chunk', '#2E170C', 11], ['speck', '#7A4E2D', 10]] },
  'double-choc': { top: '#5A3324', base: '#3F2216', edge: '#21100A', bits: [['chunk', '#8A5A3A', 6], ['chunk', '#120804', 7], ['salt', '#FFFFFF', 6]] },
  'peanut-jaggery': { top: '#E3AD6B', base: '#C98E4C', edge: '#8C5726', bits: [['fork', '#8C5726', 1], ['peanut', '#E7B977', 6], ['speck', '#7A4E2D', 10]] },
  'ragi-banana': { top: '#A87A55', base: '#8A5E3E', edge: '#5A3822', bits: [['date', '#4A2412', 6], ['speck', '#3B2418', 18]] },
  'date-nut': { top: '#C79466', base: '#A87447', edge: '#6E4426', bits: [['almond', '#EBD3A4', 4], ['date', '#4A2412', 6], ['speck', '#5B3A21', 12]] },
};

export function cookieDefs(uid, flavor) {
  const c = COOKIE_FLAVORS[flavor] || COOKIE_FLAVORS['ragi-jaggery'];
  return `<radialGradient id="${uid}-cg" cx="42%" cy="38%" r="68%">
      <stop offset="0" stop-color="${c.top}"/><stop offset=".62" stop-color="${c.base}"/><stop offset=".9" stop-color="${c.edge}"/><stop offset="1" stop-color="${c.edge}"/>
    </radialGradient>
    ${bakeFilter(`${uid}-ct`, { freq: 0.045, scale: 2.6 })}`;
}

function cookieBit(rand, type, color, cx, cy, r) {
  const s = r / 86; // drawings are tuned for an 86 px radius cookie
  switch (type) {
    case 'chunk': {
      const sz = (7 + rand() * 6) * s;
      return `<polygon points="${poly(rand, cx + 1.2 * s, cy + 1.6 * s, sz)}" fill="#000" opacity=".28"/>
        <polygon points="${poly(rand, cx, cy, sz)}" fill="${color}"/>
        <ellipse cx="${f(cx - sz * 0.3)}" cy="${f(cy - sz * 0.35)}" rx="${f(sz * 0.38)}" ry="${f(sz * 0.2)}" fill="#fff" opacity=".22" transform="rotate(-30 ${f(cx)} ${f(cy)})"/>`;
    }
    case 'speck': return `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f((0.7 + rand() * 1.1) * s)}" fill="${color}" opacity="${f(0.45 + rand() * 0.4)}"/>`;
    case 'jaggery': return `<rect x="${f(cx)}" y="${f(cy)}" width="${f((3 + rand() * 3) * s)}" height="${f((2.5 + rand() * 2.5) * s)}" rx="${f(1.2 * s)}" fill="${color}" opacity=".85" transform="rotate(${f(rand() * 90)} ${f(cx)} ${f(cy)})"/>`;
    case 'oat': return `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f((5 + rand() * 3) * s)}" ry="${f((2.4 + rand()) * s)}" fill="${color}" stroke="#B88A4E" stroke-width="${f(0.5 * s)}" opacity=".95" transform="rotate(${f(rand() * 180)} ${f(cx)} ${f(cy)})"/>`;
    case 'almond': {
      const rot = f(rand() * 180);
      return `<g transform="rotate(${rot} ${f(cx)} ${f(cy)})"><path d="M${f(cx - 7 * s)} ${f(cy)} Q${f(cx)} ${f(cy - 5 * s)} ${f(cx + 7 * s)} ${f(cy)} Q${f(cx)} ${f(cy + 5 * s)} ${f(cx - 7 * s)} ${f(cy)}Z" fill="${color}" stroke="#A0703F" stroke-width="${f(1.1 * s)}"/></g>`;
    }
    case 'seed': return `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(1.7 * s)}" ry="${f(0.8 * s)}" fill="${color}" transform="rotate(${f(rand() * 180)} ${f(cx)} ${f(cy)})"/>`;
    case 'kalonji': return `<polygon points="${poly(rand, cx, cy, 1.4 * s, 3)}" fill="${color}"/>`;
    case 'salt': return `<rect x="${f(cx)}" y="${f(cy)}" width="${f(1.8 * s)}" height="${f(1.8 * s)}" fill="${color}" opacity=".9" transform="rotate(${f(rand() * 90)} ${f(cx)} ${f(cy)})"/>`;
    case 'peanut': return `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(5 * s)}" ry="${f(3.6 * s)}" fill="${color}" stroke="#A86F33" stroke-width="${f(0.7 * s)}" transform="rotate(${f(rand() * 180)} ${f(cx)} ${f(cy)})"/>`;
    case 'date': return `<path d="${blob(rand, cx, cy, 4.2 * s, 0.25, 8)}" fill="${color}"/><circle cx="${f(cx - 1.2 * s)}" cy="${f(cy - 1.2 * s)}" r="${f(1 * s)}" fill="#fff" opacity=".25"/>`;
    default: return '';
  }
}

// One cookie centred on (cx, cy). Needs cookieDefs(uid, flavor) in the same <svg>.
export function cookieShape(uid, flavor, { cx = 100, cy = 100, r = 86, seed = flavor, shadow = true } = {}) {
  const c = COOKIE_FLAVORS[flavor] || COOKIE_FLAVORS['ragi-jaggery'];
  const rand = seeded(`${seed}-${cx}-${cy}`);
  const outline = blob(rand, cx, cy, r, 0.035, 30);
  const cracks = Array.from({ length: 6 }, () => {
    let [x, y] = inside(rand, cx, cy, r * 0.62);
    let d = `M${f(x)} ${f(y)}`;
    let a = rand() * Math.PI * 2;
    for (let k = 0; k < 3; k++) {
      a += (rand() - 0.5) * 1.4;
      x += Math.cos(a) * r * 0.1; y += Math.sin(a) * r * 0.1;
      d += ` L${f(x)} ${f(y)}`;
    }
    return d;
  });
  const bits = [];
  for (const [type, color, n] of c.bits) {
    if (type === 'fork') {
      for (let k = -1; k <= 1; k++) {
        bits.push(`<path d="M${f(cx - r * 0.5)} ${f(cy + k * r * 0.14 - r * 0.25)} L${f(cx + r * 0.5)} ${f(cy + k * r * 0.14 + r * 0.25)}" stroke="${color}" stroke-width="${f(r * 0.035)}" stroke-linecap="round" opacity=".55"/>`);
        bits.push(`<path d="M${f(cx + r * 0.5)} ${f(cy + k * r * 0.14 - r * 0.25)} L${f(cx - r * 0.5)} ${f(cy + k * r * 0.14 + r * 0.25)}" stroke="${color}" stroke-width="${f(r * 0.035)}" stroke-linecap="round" opacity=".55"/>`);
      }
      continue;
    }
    for (let i = 0; i < n; i++) {
      const [x, y] = inside(rand, cx, cy, r * 0.78);
      bits.push(cookieBit(rand, type, color, x, y, r));
    }
  }
  return `<g>
    ${shadow ? `<ellipse cx="${f(cx + r * 0.04)}" cy="${f(cy + r * 0.1)}" rx="${f(r * 1.02)}" ry="${f(r * 0.98)}" fill="#1a0d05" opacity=".16"/><ellipse cx="${f(cx + r * 0.02)}" cy="${f(cy + r * 0.05)}" rx="${f(r)}" ry="${f(r * 0.99)}" fill="#1a0d05" opacity=".14"/>` : ''}
    <path d="${outline}" fill="url(#${uid}-cg)" filter="url(#${uid}-ct)"/>
    <path d="${blob(rand, cx, cy, r * 0.93, 0.03, 30)}" fill="none" stroke="${c.edge}" stroke-opacity=".3" stroke-width="${f(r * 0.07)}"/>
    ${cracks.map((d) => `<path d="${d}" fill="none" stroke="${c.edge}" stroke-opacity=".45" stroke-width="${f(r * 0.022)}" stroke-linecap="round"/><path d="${d}" transform="translate(-${f(r * 0.012)} -${f(r * 0.014)})" fill="none" stroke="${c.top}" stroke-opacity=".55" stroke-width="${f(r * 0.012)}" stroke-linecap="round"/>`).join('')}
    ${bits.join('')}
    <ellipse cx="${f(cx - r * 0.28)}" cy="${f(cy - r * 0.32)}" rx="${f(r * 0.45)}" ry="${f(r * 0.26)}" fill="#fff" opacity=".07"/>
  </g>`;
}

export function cookieSVG(flavor, { seed = flavor, cls = '', label = '' } = {}) {
  const uid = nextUid();
  return `<svg class="food ${cls}" viewBox="0 0 200 200" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'} xmlns="http://www.w3.org/2000/svg"><defs>${cookieDefs(uid, flavor)}</defs>${cookieShape(uid, flavor, { seed })}</svg>`;
}

// ---------------------------------------------------------------- makhana
export const MAKHANA_FLAVORS = {
  raw: { tint: null, specks: [] },
  'salt-pepper': { tint: null, specks: [['#1C1A17', 16, 0.9], ['#FFFFFF', 8, 0.8]] },
  'peri-peri': { tint: '#D2512E', tintOp: 0.3, specks: [['#B3261E', 18, 0.9], ['#F08A2B', 10, 0.8]] },
  pudina: { tint: '#9CC58A', tintOp: 0.16, specks: [['#3E7B3A', 18, 1], ['#6FA75E', 10, 0.9]] },
  'gud-caramel': { tint: '#B8742F', tintOp: 0.55, gloss: true, specks: [['#7A4618', 6, 0.7]] },
  tandoori: { tint: '#C9462A', tintOp: 0.38, specks: [['#8E2A16', 14, 0.9], ['#4E7A35', 6, 0.8]] },
  'cheese-herbs': { tint: '#F1B43A', tintOp: 0.3, specks: [['#4F7A34', 14, 0.9], ['#F5C860', 8, 0.9]] },
  ghee: { tint: '#E9C46A', tintOp: 0.14, gloss: true, specks: [] },
  haldi: { tint: '#E3B505', tintOp: 0.3, specks: [['#8A5A2B', 8, 0.7]] },
  mix: { tint: null, specks: [] },
};

export function makhanaDefs(uid) {
  return `<radialGradient id="${uid}-mg" cx="38%" cy="34%" r="72%">
      <stop offset="0" stop-color="#FFFFFF"/><stop offset=".5" stop-color="#F7EFE1"/><stop offset=".82" stop-color="#E2D0B2"/><stop offset="1" stop-color="#C4A784"/>
    </radialGradient>
    <radialGradient id="${uid}-mh" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#A5694A"/><stop offset=".7" stop-color="#8A5236"/><stop offset="1" stop-color="#6E3B24" stop-opacity=".6"/></radialGradient>
    ${bakeFilter(`${uid}-mt`, { freq: 0.11, scale: 1.8, seed: 7 })}`;
}

// One popped fox nut. Needs makhanaDefs(uid) in the same <svg>.
export function makhanaPiece(uid, flavor, { cx = 50, cy = 50, r = 38, seed = 1 } = {}) {
  const fl = MAKHANA_FLAVORS[flavor] || MAKHANA_FLAVORS.raw;
  const rand = seeded(`${flavor}-${seed}-${f(cx)}-${f(cy)}`);
  const outline = blob(rand, cx, cy, r, 0.1, 14, 0.9 + rand() * 0.12);
  const husks = Array.from({ length: 2 + Math.floor(rand() * 2) }, () => {
    const a = rand() * Math.PI * 2;
    const d = r * (0.5 + rand() * 0.28);
    const hx = cx + Math.cos(a) * d;
    const hy = cy + Math.sin(a) * d;
    return `<path d="${blob(rand, hx, hy, r * (0.16 + rand() * 0.16), 0.3, 9)}" fill="url(#${uid}-mh)" opacity=".92"/>
      <circle cx="${f(hx + (rand() - 0.5) * r * 0.1)}" cy="${f(hy + (rand() - 0.5) * r * 0.1)}" r="${f(r * 0.03)}" fill="#4A2414" opacity=".7"/>`;
  }).join('');
  const specks = fl.specks.flatMap(([color, n, op]) => Array.from({ length: Math.round(n * (r / 38)) }, () => {
    const [x, y] = inside(rand, cx, cy, r * 0.85);
    return `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r * (0.018 + rand() * 0.025))}" fill="${color}" opacity="${op}"/>`;
  })).join('');
  return `<g>
    <ellipse cx="${f(cx + r * 0.08)}" cy="${f(cy + r * 0.82)}" rx="${f(r * 0.78)}" ry="${f(r * 0.16)}" fill="#2a1a0c" opacity=".16"/>
    <path d="${outline}" fill="url(#${uid}-mg)" filter="url(#${uid}-mt)"/>
    ${husks}
    ${fl.tint ? `<path d="${outline}" fill="${fl.tint}" opacity="${fl.tintOp}"/>` : ''}
    ${specks}
    <ellipse cx="${f(cx - r * 0.28)}" cy="${f(cy - r * 0.32)}" rx="${f(r * 0.26)}" ry="${f(r * 0.15)}" fill="#fff" opacity="${fl.gloss ? 0.75 : 0.55}" transform="rotate(-25 ${f(cx)} ${f(cy)})"/>
    ${fl.gloss ? `<ellipse cx="${f(cx + r * 0.25)}" cy="${f(cy + r * 0.1)}" rx="${f(r * 0.12)}" ry="${f(r * 0.06)}" fill="#fff" opacity=".5"/>` : ''}
  </g>`;
}

export function makhanaSVG(flavor, { seed = 1, cls = '' } = {}) {
  const uid = nextUid();
  return `<svg class="food ${cls}" viewBox="0 0 100 100" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><defs>${makhanaDefs(uid)}</defs>${makhanaPiece(uid, flavor, { seed })}</svg>`;
}

// Pile of makhana in a clay bowl.
export function bowlSVG(flavor, { seed = flavor, cls = '', label = '' } = {}) {
  const uid = nextUid();
  const rand = seeded(`bowl-${seed}`);
  const pieces = [];
  const rows = [
    { y: 92, xs: [58, 88, 120, 152, 182], r: 17 },
    { y: 74, xs: [72, 104, 136, 168], r: 18 },
    { y: 57, xs: [90, 122, 152], r: 18 },
    { y: 42, xs: [108, 136], r: 17 },
  ];
  rows.forEach((row, ri) => row.xs.forEach((x, i) => pieces.push({ cx: x + (rand() - 0.5) * 6, cy: row.y + (rand() - 0.5) * 5, r: row.r + rand() * 3, seed: ri * 10 + i })));
  const extra = flavor === 'mix'
    ? `<g transform="translate(70 66) rotate(-20)"><path d="M-9 0 Q0 -7 9 0 Q0 7 -9 0Z" fill="#B87A45" stroke="#7A4A22"/></g><g transform="translate(150 60) rotate(25)"><path d="M-9 0 Q0 -7 9 0 Q0 7 -9 0Z" fill="#B87A45" stroke="#7A4A22"/></g><circle cx="118" cy="86" r="3" fill="#3A5E2A"/><circle cx="96" cy="50" r="2.6" fill="#3A5E2A"/>`
    : '';
  return `<svg class="food bowl ${cls}" viewBox="0 0 240 180" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'} xmlns="http://www.w3.org/2000/svg">
    <defs>${makhanaDefs(uid)}
      <linearGradient id="${uid}-bw" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#B5643A"/><stop offset=".55" stop-color="#8E4526"/><stop offset="1" stop-color="#5E2B16"/></linearGradient>
      <linearGradient id="${uid}-bs" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".25" stop-color="#fff" stop-opacity=".22"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/></linearGradient>
      ${bakeFilter(`${uid}-bt`, { freq: 0.25, scale: 1.2, seed: 11 })}
    </defs>
    <ellipse cx="120" cy="168" rx="92" ry="9" fill="#2a1a0c" opacity=".22"/>
    <ellipse cx="120" cy="100" rx="98" ry="22" fill="#4A2010"/>
    ${pieces.map((p) => makhanaPiece(uid, flavor, p)).join('')}
    ${extra}
    <path d="M22 100 Q 26 160 120 164 Q 214 160 218 100 Q 170 124 120 124 Q 70 124 22 100Z" fill="url(#${uid}-bw)" filter="url(#${uid}-bt)"/>
    <path d="M22 100 Q 26 160 120 164 Q 214 160 218 100 Q 170 124 120 124 Q 70 124 22 100Z" fill="url(#${uid}-bs)"/>
    <path d="M22 100 Q 70 124 120 124 Q 170 124 218 100" fill="none" stroke="#D08458" stroke-width="3" stroke-linecap="round"/>
  </svg>`;
}

// ---------------------------------------------------------------- ingredients
// Small appetising ingredient drawings (64 x 64) that float around product photos.
export function ingredientSVG(kind, color = '#C8371F') {
  const u = nextUid();
  const g = (id, a, b, x2 = 1, y2 = 1) => `<linearGradient id="${u}${id}" x1="0" y1="0" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
  const shine = (cx, cy, rx, ry, rot = -30) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#fff" opacity=".55" transform="rotate(${rot} ${cx} ${cy})"/>`;
  const art = {
    chilli: `<defs>${g('a', '#F0473A', '#9E1B16')}</defs><path d="M14 20 C 22 18 30 24 36 34 C 42 44 48 52 56 56 C 44 58 32 52 24 42 C 18 34 14 28 14 20Z" fill="url(#${u}a)"/><path d="M12 22 C 10 16 12 10 18 8 M14 20 q-3 -2 -2 -6" stroke="#3E7B2F" stroke-width="4" stroke-linecap="round" fill="none"/>${shine(28, 30, 9, 2.4, 40)}`,
    garlic: `<defs><radialGradient id="${u}a" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".7" stop-color="#F1E8DC"/><stop offset="1" stop-color="#D9C3B4"/></radialGradient></defs><path d="M32 10 C 26 18 12 24 12 40 C 12 52 22 58 32 58 C 42 58 52 52 52 40 C 52 24 38 18 32 10Z" fill="url(#${u}a)"/><path d="M32 14 C 28 26 26 40 28 57 M32 14 C 36 26 38 40 36 57 M22 26 C 18 36 18 48 22 55 M42 26 C 46 36 46 48 42 55" stroke="#C9AFA2" stroke-width="1.4" fill="none"/><path d="M30 6 h4 l-1 8 h-2z" fill="#B59B7E"/><path d="M14 44 q4 10 14 13" stroke="#B48BA6" stroke-width="2" fill="none" opacity=".6"/>`,
    spice: `<defs>${g('a', '#A26A3E', '#5E3A1E', 0, 1)}<radialGradient id="${u}b" cx="45%" cy="30%" r="70%"><stop offset="0" stop-color="${color}" stop-opacity=".85"/><stop offset="1" stop-color="${color}"/></radialGradient></defs><path d="M10 34 Q 32 14 54 34Z" fill="url(#${u}b)"/>${Array.from({ length: 10 }, (_, i) => `<circle cx="${16 + i * 3.4}" cy="${30 - (i % 3) * 3}" r="1" fill="#fff" opacity=".35"/>`).join('')}<path d="M6 34 h52 q-2 20 -26 22 q-24 -2 -26 -22z" fill="url(#${u}a)"/><path d="M6 34 h52" stroke="#C58F5D" stroke-width="2.4" stroke-linecap="round"/>`,
    lime: `<defs><radialGradient id="${u}a" cx="50%" cy="80%" r="80%"><stop offset="0" stop-color="#F3F7B5"/><stop offset="1" stop-color="#B9D85A"/></radialGradient></defs><path d="M6 40 A 26 26 0 0 1 58 40 Z" fill="#5E9B2E"/><path d="M10 40 A 22 22 0 0 1 54 40 Z" fill="url(#${u}a)"/>${[-60, -30, 0, 30, 60].map((a) => `<path d="M32 40 L ${(32 + Math.sin((a * Math.PI) / 180) * 20).toFixed(1)} ${(40 - Math.cos((a * Math.PI) / 180) * 20).toFixed(1)}" stroke="#F8FBDC" stroke-width="1.6"/>`).join('')}`,
    salt: `${[[22, 30, 10, '#FFFFFF'], [38, 26, 9, '#F7D9DC'], [30, 42, 11, '#FDF3F2'], [44, 42, 7, '#F2C9CE'], [16, 44, 6, '#FFFFFF']].map(([x, y, s, c]) => `<polygon points="${x - s},${y} ${x - s / 3},${y - s} ${x + s},${y - s / 2} ${x + s / 2},${y + s} ${x - s / 2},${y + s * 0.8}" fill="${c}" stroke="#D9B8BC" stroke-width=".8"/><path d="M${x - s / 3} ${y - s} L ${x} ${y}" stroke="#fff" stroke-width="1.4" opacity=".9"/>`).join('')}`,
    pepper: `${[[20, 26], [36, 22], [28, 38], [44, 36], [18, 44], [38, 50]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="#2A211C"/><path d="M${x - 4} ${y} q4 -3 8 0 M${x - 3} ${y + 3} q3 -2 6 0" stroke="#4A3B32" stroke-width="1.2" fill="none"/>${shine(x - 2, y - 3, 2.4, 1.3)}`).join('')}`,
    mint: `<defs>${g('a', '#7BC46B', '#2F7A34')}</defs><path d="M32 58 C 14 48 8 30 20 10 C 34 18 40 38 32 58Z" fill="url(#${u}a)"/><path d="M32 58 C 46 46 56 32 50 14 C 38 22 32 38 32 58Z" fill="url(#${u}a)" opacity=".9"/><path d="M32 58 C 26 40 22 26 20 12 M32 58 C 40 42 46 28 50 16" stroke="#D7F0CC" stroke-width="1.6" fill="none"/><path d="M24 30 l6 2 M22 22 l5 3 M44 28 l-6 3 M46 22 l-5 3" stroke="#D7F0CC" stroke-width="1.1"/>`,
    basil: `<defs>${g('a', '#5FB24E', '#1F6A2A')}</defs><path d="M32 6 C 54 16 56 44 32 58 C 8 44 10 16 32 6Z" fill="url(#${u}a)"/><path d="M32 8 V 56 M32 20 l-10 6 M32 20 l10 6 M32 32 l-12 6 M32 32 l12 6 M32 44 l-9 5 M32 44 l9 5" stroke="#BFE5B3" stroke-width="1.3" fill="none"/>${shine(24, 22, 6, 2.4, -50)}`,
    herb: `<path d="M32 60 C 30 44 34 26 30 6" stroke="#4A7A2E" stroke-width="2.4" fill="none"/>${[[30, 10, -30], [36, 16, 30], [27, 22, -30], [37, 28, 30], [28, 34, -30], [37, 40, 30], [29, 46, -30], [36, 52, 30]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="6.5" ry="3.6" fill="${r < 0 ? '#5E9B3A' : '#4C8A2E'}" transform="rotate(${r} ${x} ${y})"/>`).join('')}`,
    cumin: `${[[18, 22, 30], [34, 18, -20], [44, 30, 50], [24, 38, -40], [38, 44, 20], [16, 50, 70]].map(([x, y, r]) => `<g transform="rotate(${r} ${x} ${y})"><ellipse cx="${x}" cy="${y}" rx="8" ry="2.8" fill="#8A6A3E"/><path d="M${x - 6} ${y} h12" stroke="#5E4526" stroke-width=".9"/></g>`).join('')}`,
    jaggery: `<path d="M12 24 L 30 14 L 54 22 L 36 32Z" fill="#E1A04E"/><path d="M12 24 L 36 32 V 54 L 12 46Z" fill="#B86E2A"/><path d="M36 32 L 54 22 V 44 L 36 54Z" fill="#9A5720"/>${Array.from({ length: 14 }, (_, i) => `<circle cx="${14 + ((i * 7) % 38)}" cy="${26 + ((i * 11) % 24)}" r=".9" fill="#5E3210" opacity=".5"/>`).join('')}${shine(30, 20, 7, 2)}`,
    drop: `<defs><radialGradient id="${u}a" cx="40%" cy="55%" r="65%"><stop offset="0" stop-color="#FFE9A3"/><stop offset=".6" stop-color="#F2C14E"/><stop offset="1" stop-color="#C98B0B"/></radialGradient></defs><path d="M32 6 C 40 20 50 30 50 42 A 18 18 0 0 1 14 42 C 14 30 24 20 32 6Z" fill="url(#${u}a)"/>${shine(26, 38, 4, 8, 15)}`,
    cardamom: `<defs>${g('a', '#A6C76A', '#5E8A33')}</defs><g transform="rotate(-30 32 32)"><ellipse cx="32" cy="32" rx="12" ry="22" fill="url(#${u}a)"/><path d="M32 10 V 54 M26 14 q-4 18 0 36 M38 14 q4 18 0 36" stroke="#4D7428" stroke-width="1.1" fill="none"/><path d="M32 8 l-2 -4 h4z" fill="#6E8A3E"/></g>`,
    ginger: `<defs>${g('a', '#E8C48A', '#B98A4E')}</defs><path d="M8 38 C 10 28 20 30 24 24 C 26 16 36 14 40 22 C 46 18 56 22 54 32 C 58 40 50 48 42 44 C 36 52 24 52 20 46 C 14 50 6 46 8 38Z" fill="url(#${u}a)"/><path d="M20 36 q8 -4 14 0 M36 30 q6 -2 10 2" stroke="#9A6E38" stroke-width="1.2" fill="none"/>${shine(32, 26, 6, 2)}`,
    cheese: `<path d="M8 44 L 54 26 L 56 48 L 10 56Z" fill="#F2B93B"/><path d="M8 44 L 54 26 L 46 18 Z" fill="#FFD976"/><path d="M8 44 L 10 56 L 56 48 L 54 26" fill="none" stroke="#D9982A" stroke-width="1.2"/>${[[22, 46, 3.6], [36, 44, 2.6], [46, 38, 3], [30, 52, 2]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#D9982A"/>`).join('')}<circle cx="36" cy="24" r="2.4" fill="#E9B44A"/>`,
    choc: `<defs>${g('a', '#6B3A22', '#2B150B')}</defs><path d="M10 22 L 40 12 L 56 30 L 26 42Z" fill="#7A4A2E"/><path d="M10 22 L 26 42 V 54 L 10 34Z" fill="#3A1D0F"/><path d="M26 42 L 56 30 V 42 L 26 54Z" fill="url(#${u}a)"/><path d="M25 17 L 41 36 M18 30 L 48 19" stroke="#5A3020" stroke-width="1.4"/>${shine(30, 20, 8, 2)}`,
    almond: `<defs>${g('a', '#D49A62', '#8E5529')}</defs><path d="M32 6 C 46 16 50 40 32 58 C 14 40 18 16 32 6Z" fill="url(#${u}a)"/><path d="M32 10 C 28 26 28 40 32 54 M26 18 q-3 12 0 26 M38 18 q3 12 0 26" stroke="#7A4520" stroke-width="1" fill="none" opacity=".6"/>${shine(27, 22, 3, 8, 10)}`,
    oat: `${[[22, 26, -20], [40, 24, 25], [30, 42, 5]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="12" ry="7" fill="#F1DDAB" stroke="#C9A56A" stroke-width="1.2" transform="rotate(${r} ${x} ${y})"/><path d="M${x - 8} ${y} h16" stroke="#D8BC82" stroke-width="1" transform="rotate(${r} ${x} ${y})"/>`).join('')}`,
    peanut: `<defs>${g('a', '#E8C08A', '#B98A52')}</defs><path d="M20 12 C 30 8 38 16 34 26 C 32 30 34 34 40 38 C 50 44 46 58 34 56 C 24 54 26 44 22 40 C 18 36 10 34 10 24 C 10 18 14 14 20 12Z" fill="url(#${u}a)"/>${Array.from({ length: 10 }, (_, i) => `<circle cx="${16 + ((i * 9) % 28)}" cy="${18 + ((i * 13) % 34)}" r="1" fill="#9A6E38" opacity=".55"/>`).join('')}`,
    date: `<defs><radialGradient id="${u}a" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#8A4A26"/><stop offset="1" stop-color="#3A1808"/></radialGradient></defs><ellipse cx="32" cy="32" rx="14" ry="24" fill="url(#${u}a)" transform="rotate(25 32 32)"/><path d="M26 18 q6 6 2 14 M34 30 q4 8 0 16" stroke="#2A1004" stroke-width="1.2" fill="none" opacity=".7"/>${shine(26, 20, 3, 7, 25)}`,
    grain: `${Array.from({ length: 22 }, (_, i) => { const a = i * 2.4; const d = 4 + (i % 6) * 3.4; return `<circle cx="${(32 + Math.cos(a) * d).toFixed(1)}" cy="${(34 + Math.sin(a) * d).toFixed(1)}" r="3.2" fill="${color}"/><circle cx="${(31 + Math.cos(a) * d).toFixed(1)}" cy="${(33 + Math.sin(a) * d).toFixed(1)}" r="1" fill="#fff" opacity=".4"/>`; }).join('')}`,
  };
  return `<svg viewBox="0 0 64 64" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">${art[kind] || art.spice}</svg>`;
}

// ---------------------------------------------------------------- scenes
export function chocolateDrip() {
  const uid = nextUid();
  const drips = [[90, 60], [230, 110], [360, 48], [520, 140], [690, 72], [830, 120], [980, 54], [1130, 150], [1290, 86], [1400, 64]];
  let d = 'M0 0 H1440 V34';
  for (let i = drips.length - 1; i >= 0; i--) {
    const [x, len] = drips[i];
    d += ` L${x + 26} 34 Q${x + 14} 38 ${x + 13} ${len} A13 13 0 0 1 ${x - 13} ${len} Q${x - 14} 38 ${x - 26} 34`;
  }
  d += ' L0 34Z';
  return `<svg class="choc-drip" viewBox="0 0 1440 170" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="${uid}-d" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#2B150B"/><stop offset="1" stop-color="#4E2A18"/></linearGradient></defs>
    <path d="${d}" fill="url(#${uid}-d)"/>
    <path d="M0 22 H1440" stroke="#7A4A2E" stroke-opacity=".5" stroke-width="3"/>
    ${drips.map(([x, len], i) => `<ellipse cx="${x - 4}" cy="${len - 4}" rx="3" ry="6" fill="#fff" opacity=".18"/><circle class="drop" style="animation-delay:${(i * 0.7) % 4}s" cx="${x}" cy="${len + 8}" r="7" fill="#3A1D0F"/>`).join('')}
  </svg>`;
}

function euryaleLeaf(uid, cx, cy, r, rot, rand) {
  const veins = Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2;
    return `M${cx} ${cy} L${f(cx + Math.cos(a) * r * 0.94)} ${f(cy + Math.sin(a) * r * 0.94 * 0.82)}`;
  }).join(' ');
  const prickles = Array.from({ length: 18 }, () => {
    const [x, y] = inside(rand, cx, cy, r * 0.85);
    return `<circle cx="${f(x)}" cy="${f(cy + (y - cy) * 0.82)}" r="1.4" fill="#2C5A2A" opacity=".7"/>`;
  }).join('');
  return `<g class="leaf" style="animation-delay:${f(-rand() * 6)}s" transform="rotate(${rot} ${cx} ${cy})">
    <ellipse cx="${cx + 6}" cy="${cy + 8}" rx="${r}" ry="${f(r * 0.82)}" fill="#0E2A25" opacity=".35"/>
    <ellipse cx="${cx}" cy="${cy}" rx="${r + 4}" ry="${f(r * 0.82 + 4)}" fill="#7A3B5E"/>
    <ellipse cx="${cx}" cy="${cy}" rx="${r}" ry="${f(r * 0.82)}" fill="url(#${uid}-lf)" filter="url(#${uid}-lt)"/>
    <path d="${veins}" stroke="#2C5A2A" stroke-opacity=".55" stroke-width="1.4"/>
    ${prickles}
  </g>`;
}

function euryaleFlower(cx, cy, s = 1) {
  const petals = [-50, -25, 0, 25, 50].map((a) => `<ellipse cx="${cx}" cy="${cy - 12 * s}" rx="${5 * s}" ry="${13 * s}" fill="#9B4F9E" transform="rotate(${a} ${cx} ${cy})"/>`).join('');
  const inner = [-20, 0, 20].map((a) => `<ellipse cx="${cx}" cy="${cy - 9 * s}" rx="${3.4 * s}" ry="${9 * s}" fill="#D49AD0" transform="rotate(${a} ${cx} ${cy})"/>`).join('');
  return `<g class="flower"><ellipse cx="${cx}" cy="${cy + 2 * s}" rx="${12 * s}" ry="${5 * s}" fill="#3E6B2F"/>${petals}${inner}<circle cx="${cx}" cy="${cy - 2 * s}" r="${3 * s}" fill="#F3D36B"/></g>`;
}

export function pondScene() {
  const uid = nextUid();
  const rand = seeded('pond');
  const leaves = [[120, 120, 92, 10], [330, 330, 120, -8], [560, 90, 70, 20], [760, 400, 96, 4], [980, 150, 110, -14], [1210, 360, 100, 12], [1360, 110, 80, -6], [60, 420, 70, 0], [1020, 470, 60, 8]];
  const ripples = [[450, 220], [870, 290], [1150, 200], [250, 470], [660, 470]];
  const streaks = Array.from({ length: 7 }, (_, i) => `<ellipse class="glint" style="animation-delay:${-i * 1.7}s" cx="${180 + i * 190}" cy="${120 + ((i * 97) % 320)}" rx="70" ry="5" fill="#BFE3D6" opacity=".18"/>`).join('');
  return `<svg class="pond" viewBox="0 0 1440 520" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="${uid}-w" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#2F6E62"/><stop offset="1" stop-color="#143A34"/></linearGradient>
      <radialGradient id="${uid}-lf" cx="45%" cy="40%" r="70%"><stop offset="0" stop-color="#6FA85C"/><stop offset=".7" stop-color="#3F7D3E"/><stop offset="1" stop-color="#2E6332"/></radialGradient>
      ${bakeFilter(`${uid}-lt`, { freq: 0.035, scale: 3, seed: 5 })}
    </defs>
    <rect width="1440" height="520" fill="url(#${uid}-w)"/>
    ${streaks}
    ${ripples.map(([x, y], i) => [0, 1.3, 2.6].map((d) => `<ellipse class="ripple" style="animation-delay:${d + i * 0.8}s" cx="${x}" cy="${y}" rx="60" ry="22" fill="none" stroke="#CFEDE2" stroke-width="2"/>`).join('')).join('')}
    ${leaves.map(([x, y, r, rot]) => euryaleLeaf(uid, x, y, r, rot, rand)).join('')}
    ${euryaleFlower(470, 300, 1.4)}${euryaleFlower(1090, 280, 1.2)}${euryaleFlower(700, 160, 1)}${euryaleFlower(1300, 230, 1.1)}
  </svg>`;
}

// Small illustrations for the "pond to pop" story. viewBox 240 x 160.
export function cultivationArt(step) {
  const uid = nextUid();
  const rand = seeded(`cult-${step}`);
  const defs = `<defs>${makhanaDefs(uid)}<linearGradient id="${uid}-wa" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#3C7F71"/><stop offset="1" stop-color="#163F38"/></linearGradient>
    <radialGradient id="${uid}-lf" cx="45%" cy="40%" r="70%"><stop offset="0" stop-color="#6FA85C"/><stop offset="1" stop-color="#2E6332"/></radialGradient>${bakeFilter(`${uid}-lt`, { freq: 0.06, scale: 2.4 })}</defs>`;
  const seeds = (n, x0, y0, w, h, size = 4) => Array.from({ length: n }, () => `<ellipse cx="${f(x0 + rand() * w)}" cy="${f(y0 + rand() * h)}" rx="${size}" ry="${f(size * 0.85)}" fill="#3A2116"/>`).join('');
  const scenes = {
    pond: `<rect width="240" height="160" fill="url(#${uid}-wa)"/>
      ${euryaleLeaf(uid, 70, 70, 50, 6, rand)}${euryaleLeaf(uid, 180, 110, 42, -10, rand)}${euryaleFlower(150, 58, 1)}
      <ellipse class="ripple" cx="190" cy="40" rx="24" ry="8" fill="none" stroke="#CFEDE2" stroke-width="1.5"/>`,
    harvest: `<rect width="240" height="160" fill="url(#${uid}-wa)"/><rect width="240" height="26" fill="#8FC2B3" opacity=".55"/>
      <path d="M0 26 Q 30 20 60 26 T 120 26 T 180 26 T 240 26" stroke="#E3F4EE" stroke-width="2" fill="none"/>
      <rect y="134" width="240" height="26" fill="#3B2A1A"/>${seeds(16, 10, 136, 220, 18, 3.2)}
      <g class="diver"><circle cx="120" cy="88" r="9" fill="#5B3A21"/><path d="M112 96 Q 100 120 92 130 M128 96 Q 140 118 146 128 M120 97 v22" stroke="#5B3A21" stroke-width="6" stroke-linecap="round"/><path d="M134 116 h26 l-4 16 h-18z" fill="#C8A170" stroke="#8A6136"/></g>
      ${[0, 1, 2, 3].map((i) => `<circle class="bubble" style="animation-delay:${i * 0.6}s" cx="${118 + i * 4}" cy="74" r="${2 + (i % 2)}" fill="none" stroke="#E3F4EE"/>`).join('')}`,
    dry: `<rect width="240" height="160" fill="#F6E7C1"/><g class="sun-rays" style="transform-origin:200px 36px">${Array.from({ length: 12 }, (_, i) => `<path d="M200 36 L${f(200 + Math.cos(i * 0.52) * 32)} ${f(36 + Math.sin(i * 0.52) * 32)}" stroke="#E3B505" stroke-width="3" stroke-linecap="round"/>`).join('')}</g><circle cx="200" cy="36" r="17" fill="#F2C511"/>
      <path d="M14 96 h190 l22 50 h-232z" fill="#C8A170"/><path d="M14 96 h190 l22 50 h-232z" fill="none" stroke="#A27B4D" stroke-dasharray="4 5"/>${seeds(46, 20, 104, 196, 36, 3.6)}`,
    grade: `<rect width="240" height="160" fill="#F4EBD9"/>${[[50, 3.2, '4'], [120, 4.6, '5'], [192, 6.4, '6']].map(([x, s, n]) => `<ellipse cx="${x}" cy="118" rx="34" ry="10" fill="#C8A170"/><ellipse cx="${x}" cy="114" rx="30" ry="8" fill="#A27B4D"/>${Array.from({ length: 7 }, (_, i) => `<circle cx="${f(x - 18 + (i % 4) * 12 + (i > 3 ? 6 : 0))}" cy="${f(108 - (i > 3 ? 9 : 0))}" r="${s}" fill="#3A2116"/>`).join('')}<text x="${x}" y="150" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="700" font-size="12" fill="#5B3A21">${n} suta</text>`).join('')}
      <text x="120" y="34" text-anchor="middle" font-family="Caveat, cursive" font-weight="700" font-size="20" fill="#2F4A3A">bigger seed, bigger pop</text>`,
    roast: `<rect width="240" height="160" fill="#2B1A12"/>
      ${[0, 1, 2, 3, 4].map((i) => `<path class="flame" style="animation-delay:${i * 0.15}s" d="M${70 + i * 22} 150 q -10 -18 0 -34 q 10 16 0 34z" fill="${i % 2 ? '#F2C511' : '#E46A2B'}"/>`).join('')}
      <path d="M44 112 Q 120 150 196 112 Z" fill="#1A1A1A"/><path d="M40 112 h160" stroke="#4A4A4A" stroke-width="4" stroke-linecap="round"/>${seeds(10, 80, 104, 80, 8, 3.2)}
      <g class="mallet" style="transform-origin:206px 60px"><rect x="128" y="56" width="78" height="7" rx="3" fill="#A27B4D"/><rect x="118" y="46" width="18" height="28" rx="4" fill="#7A5230"/></g>
      ${[[96, 1], [150, 2]].map(([x, s]) => `<g class="pop" style="animation-delay:${s * 0.4}s">${makhanaPiece(uid, 'raw', { cx: x, cy: 92, r: 10, seed: s })}</g>`).join('')}`,
    pack: `<rect width="240" height="160" fill="#F4EBD9"/>
      <path d="M20 120 Q 90 150 160 120 L150 100 H30Z" fill="#2B2B2B"/>
      ${[[50, 100], [74, 96], [98, 100], [122, 96], [86, 84], [110, 84]].map(([x, y], i) => makhanaPiece(uid, 'peri-peri', { cx: x, cy: y, r: 11, seed: i })).join('')}
      ${[0, 1, 2, 3, 4, 5].map((i) => `<circle class="sprinkle" style="animation-delay:${i * 0.25}s" cx="${70 + i * 9}" cy="50" r="2" fill="${i % 2 ? '#B3261E' : '#F08A2B'}"/>`).join('')}
      <path d="M170 40 h52 l3 100 h-58z" fill="#B5432B"/><rect x="176" y="56" width="40" height="40" rx="3" fill="#F4EBD9"/><text x="196" y="80" text-anchor="middle" font-family="Caveat, cursive" font-weight="700" font-size="11" fill="#22382B">Makhana</text>`,
  };
  return `<svg class="cult-art" viewBox="0 0 240 160" aria-hidden="true">${defs}${scenes[step] || scenes.pond}</svg>`;
}
