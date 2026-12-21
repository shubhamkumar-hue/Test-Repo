// Generates on-brand SVG product illustrations for items that don't have a photo yet.
// Every illustration shares the kraft label + mustard-field vignette from the real packaging.

import { cookieDefs, cookieShape, makhanaDefs, makhanaPiece } from './foodart.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let uid = 0;

function fieldVignette(x, y, w, h, id) {
  // mini farm scene: sky, two trees, farmhouse, yellow field with flower dots
  const dots = [];
  for (let i = 0; i < 26; i++) {
    const dx = x + ((i * 37) % w);
    const dy = y + h * 0.62 + ((i * 13) % (h * 0.34));
    dots.push(`<circle cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" r="${(1.2 + (i % 3) * 0.5).toFixed(1)}" fill="#F2C511"/>`);
  }
  return `
  <clipPath id="vc${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3"/></clipPath>
  <g clip-path="url(#vc${id})">
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#F7EFD8"/>
    <path d="M${x} ${y + h * 0.6} Q ${x + w * 0.3} ${y + h * 0.45} ${x + w * 0.6} ${y + h * 0.58} T ${x + w} ${y + h * 0.55} V ${y + h} H ${x} Z" fill="#7FA35B"/>
    <path d="M${x} ${y + h * 0.68} Q ${x + w * 0.5} ${y + h * 0.58} ${x + w} ${y + h * 0.66} V ${y + h} H ${x} Z" fill="#E3B505"/>
    ${dots.join('')}
    <rect x="${x + w * 0.42}" y="${y + h * 0.42}" width="${w * 0.16}" height="${h * 0.14}" fill="#F4EBD9" stroke="#8A5A2B" stroke-width=".6"/>
    <path d="M${x + w * 0.4} ${y + h * 0.43} L ${x + w * 0.5} ${y + h * 0.33} L ${x + w * 0.6} ${y + h * 0.43} Z" fill="#B5432B"/>
    <circle cx="${x + w * 0.2}" cy="${y + h * 0.4}" r="${h * 0.12}" fill="#3E6B3A"/>
    <rect x="${x + w * 0.195}" y="${y + h * 0.45}" width="1.4" height="${h * 0.12}" fill="#5B3A21"/>
    <circle cx="${x + w * 0.8}" cy="${y + h * 0.38}" r="${h * 0.14}" fill="#3E6B3A"/>
    <rect x="${x + w * 0.795}" y="${y + h * 0.45}" width="1.4" height="${h * 0.12}" fill="#5B3A21"/>
  </g>`;
}

function flower(cx, cy, s = 1) {
  const petals = [0, 72, 144, 216, 288]
    .map((a) => `<ellipse cx="${cx}" cy="${cy - 4 * s}" rx="${2.2 * s}" ry="${3.6 * s}" fill="#F2C511" transform="rotate(${a} ${cx} ${cy})"/>`)
    .join('');
  return `<g>${petals}<circle cx="${cx}" cy="${cy}" r="${1.6 * s}" fill="#C98B0B"/></g>`;
}

function brandLabel(cx, top, w, name, sub) {
  return `
    <text x="${cx}" y="${top + 16}" text-anchor="middle" font-family="Caveat, cursive" font-weight="700" font-size="15" fill="#22382B">Khet se</text>
    <text x="${cx}" y="${top + 31}" text-anchor="middle" font-family="Caveat, cursive" font-weight="700" font-size="15" fill="#22382B">Kitchen Tak</text>
    ${flower(cx, top + 43, 1)}
    <text x="${cx}" y="${top + 60}" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="700" font-size="${name.length > 13 ? 6.4 : 7.4}" letter-spacing=".6" fill="#22382B">${esc(name.toUpperCase())}</text>
    ${sub ? `<text x="${cx}" y="${top + 69}" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="5.4" fill="#5B3A21">${esc(sub)}</text>` : ''}
    <line x1="${cx - w * 0.25}" y1="${top + 73}" x2="${cx + w * 0.25}" y2="${top + 73}" stroke="#22382B" stroke-width=".4"/>`;
}

function bottle({ fill, label }, id) {
  return `
  <defs>
    <linearGradient id="oil${id}" x1="0" x2="1"><stop offset="0" stop-color="${fill}" stop-opacity=".95"/><stop offset=".45" stop-color="#FFF3B0" stop-opacity=".9"/><stop offset="1" stop-color="${fill}"/></linearGradient>
  </defs>
  <ellipse cx="100" cy="232" rx="46" ry="6" fill="#000" opacity=".12"/>
  <rect x="82" y="22" width="36" height="24" rx="4" fill="#1F3D2B"/>
  <rect x="82" y="40" width="36" height="4" fill="#163021"/>
  <path d="M86 46 h28 v10 q24 12 26 40 v128 q0 8 -8 8 h-64 q-8 0 -8 -8 v-128 q2 -28 26 -40 z" fill="url(#oil${id})" stroke="#B88A12" stroke-opacity=".35"/>
  <path d="M68 108 q2 -20 18 -30" stroke="#fff" stroke-opacity=".55" stroke-width="3" fill="none" stroke-linecap="round"/>
  <rect x="66" y="112" width="68" height="104" rx="3" fill="#F4EBD9" stroke="#D6C29A"/>
  ${brandLabel(100, 112, 68, label, 'From Our Farm')}
  ${fieldVignette(68, 188, 64, 26, id)}`;
}

function makhanaWindow(flavor, id) {
  const uid = `pw${id}`;
  const spots = [[66, 186, 11], [88, 192, 12], [112, 186, 11], [134, 192, 12], [76, 206, 11], [100, 208, 12], [124, 206, 11]];
  return `<defs>${makhanaDefs(uid)}<clipPath id="${uid}-c"><rect x="56" y="170" width="88" height="44" rx="10"/></clipPath></defs>
    <rect x="56" y="170" width="88" height="44" rx="10" fill="#FFF8EC"/>
    <g clip-path="url(#${uid}-c)">${spots.map(([cx, cy, r], i) => makhanaPiece(uid, flavor, { cx, cy, r, seed: i })).join('')}</g>
    <rect x="56" y="170" width="88" height="44" rx="10" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.5"/>
    <path d="M62 176 q10 -4 22 -2" stroke="#fff" stroke-opacity=".8" stroke-width="2" fill="none" stroke-linecap="round"/>`;
}

function pouch({ fill, accent = '#E3B505', label, sub = 'Roasted, not fried', flavor }, id) {
  if (flavor) {
    return `
  <defs><linearGradient id="ps${id}" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".12"/><stop offset=".18" stop-color="#fff" stop-opacity=".16"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".14"/></linearGradient></defs>
  <ellipse cx="100" cy="232" rx="58" ry="6" fill="#000" opacity=".14"/>
  <path d="M46 34 h108 l6 190 q0 6 -6 6 h-108 q-6 0 -6 -6 z" fill="#C8A170"/>
  <path d="M46 34 h108 v14 h-108 z" fill="#B48C5C"/>
  <g stroke="#A27B4D" stroke-width=".8">${Array.from({ length: 12 }, (_, i) => `<line x1="${50 + i * 9}" y1="36" x2="${50 + i * 9}" y2="46"/>`).join('')}</g>
  <path d="M42 150 h116 l2 74 q0 6 -6 6 h-108 q-6 0 -6 -6 z" fill="${fill}"/>
  <path d="M42 150 h116 v6 h-116z" fill="${accent}"/>
  <rect x="60" y="62" width="80" height="84" rx="4" fill="#F4EBD9"/>
  ${brandLabel(100, 64, 80, label, sub)}
  ${makhanaWindow(flavor, id)}
  <text x="100" y="224" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="5.6" font-weight="700" fill="${accent}" letter-spacing="1">NO PALM OIL · NO MSG</text>
  <path d="M40 34 h120 l4 196 h-128z" fill="url(#ps${id})"/>`;
  }
  return `
  <ellipse cx="100" cy="232" rx="58" ry="6" fill="#000" opacity=".12"/>
  <path d="M46 34 h108 l6 190 q0 6 -6 6 h-108 q-6 0 -6 -6 z" fill="#C8A170"/>
  <path d="M46 34 h108 v14 h-108 z" fill="#B48C5C"/>
  <g stroke="#A27B4D" stroke-width=".8">${Array.from({ length: 12 }, (_, i) => `<line x1="${50 + i * 9}" y1="36" x2="${50 + i * 9}" y2="46"/>`).join('')}</g>
  <path d="M42 150 h116 l2 74 q0 6 -6 6 h-108 q-6 0 -6 -6 z" fill="${fill}"/>
  <path d="M42 150 h116 v6 h-116z" fill="${accent}"/>
  <rect x="60" y="62" width="80" height="84" rx="4" fill="#F4EBD9"/>
  ${brandLabel(100, 64, 80, label, sub)}
  <g opacity=".9">${[70, 92, 114, 136].map((x, i) => `<circle cx="${x}" cy="${190 + (i % 2) * 10}" r="9" fill="#FBF6EA" stroke="#E7D9BE"/>`).join('')}</g>
  <text x="100" y="222" text-anchor="middle" font-family="DM Sans, sans-serif" font-size="6" font-weight="700" fill="${accent}" letter-spacing="1">NO PALM OIL · NO MSG</text>`;
}

function jar({ fill, accent = '#E3B505', label, flavor }, id) {
  if (flavor) {
    const uid = `jr${id}`;
    const spots = [[74, 80, 20], [112, 74, 21], [138, 96, 18], [90, 104, 19], [64, 112, 16], [78, 212, 17], [116, 214, 18]];
    return `
  <defs>${cookieDefs(uid, flavor)}
    <clipPath id="jc${id}"><path d="M60 56 h80 q10 0 10 12 v148 q0 10 -10 10 h-80 q-10 0 -10 -10 v-148 q0 -12 10 -12z"/></clipPath>
    <linearGradient id="jg${id}" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".1"/><stop offset=".12" stop-color="#fff" stop-opacity=".55"/><stop offset=".22" stop-color="#fff" stop-opacity=".08"/><stop offset=".85" stop-color="#fff" stop-opacity=".04"/><stop offset=".95" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity=".05"/></linearGradient>
  </defs>
  <ellipse cx="100" cy="232" rx="54" ry="6" fill="#000" opacity=".14"/>
  <path d="M60 52 h80 q12 0 12 14 v152 q0 12 -12 12 h-80 q-12 0 -12 -12 v-152 q0 -14 12 -14z" fill="#FFF9F0" fill-opacity=".5" stroke="#CDBB98"/>
  <g clip-path="url(#jc${id})">${spots.map(([cx, cy, r], i) => cookieShape(uid, flavor, { cx, cy, r, seed: `${flavor}${i}`, shadow: i < 5 })).join('')}</g>
  <path d="M48 52 h104 v178 h-104z" fill="url(#jg${id})" clip-path="url(#jc${id})"/>
  <rect x="56" y="26" width="88" height="26" rx="6" fill="#C8A170"/>
  <rect x="56" y="44" width="88" height="5" fill="#A27B4D"/>
  <g stroke="#A27B4D" stroke-width=".7" opacity=".7">${Array.from({ length: 14 }, (_, i) => `<line x1="${60 + i * 6}" y1="28" x2="${60 + i * 6}" y2="43"/>`).join('')}</g>
  <rect x="60" y="120" width="80" height="80" rx="3" fill="#F4EBD9" stroke="#D6C29A"/>
  ${brandLabel(100, 120, 80, label, 'Small batch cookies')}
  <rect x="60" y="194" width="80" height="6" fill="${accent}"/>`;
  }
  const cookies = [];
  for (let i = 0; i < 9; i++) {
    const cx = 66 + (i % 3) * 34;
    const cy = 120 + Math.floor(i / 3) * 34;
    cookies.push(`<circle cx="${cx}" cy="${cy}" r="15" fill="${fill}" stroke="#00000022"/>
      <circle cx="${cx - 5}" cy="${cy - 3}" r="1.6" fill="#00000033"/><circle cx="${cx + 4}" cy="${cy + 4}" r="1.4" fill="#00000033"/><circle cx="${cx + 3}" cy="${cy - 6}" r="1.2" fill="#ffffff44"/>`);
  }
  return `
  <ellipse cx="100" cy="232" rx="54" ry="6" fill="#000" opacity=".12"/>
  <rect x="58" y="30" width="84" height="22" rx="5" fill="#C8A170"/>
  <rect x="58" y="44" width="84" height="5" fill="#A27B4D"/>
  <path d="M60 52 h80 q12 0 12 14 v152 q0 12 -12 12 h-80 q-12 0 -12 -12 v-152 q0 -14 12 -14z" fill="#FFFFFF" fill-opacity=".35" stroke="#CDBB98"/>
  <clipPath id="jc${id}"><path d="M60 56 h80 q10 0 10 12 v148 q0 10 -10 10 h-80 q-10 0 -10 -10 v-148 q0 -12 10 -12z"/></clipPath>
  <g clip-path="url(#jc${id})">${cookies.join('')}</g>
  <rect x="60" y="116" width="80" height="82" rx="3" fill="#F4EBD9" stroke="#D6C29A"/>
  ${brandLabel(100, 116, 80, label, 'Small batch cookies')}
  <rect x="60" y="192" width="80" height="6" fill="${accent}"/>
  <path d="M56 66 q0 -8 8 -10" stroke="#fff" stroke-width="3" stroke-opacity=".7" fill="none"/>`;
}

function box({ fill, label }, id) {
  return `
  <ellipse cx="100" cy="232" rx="66" ry="6" fill="#000" opacity=".12"/>
  <path d="M34 70 l66 -26 l66 26 v150 l-66 10 l-66 -10z" fill="${fill}"/>
  <path d="M100 44 l66 26 l-66 22 l-66 -22z" fill="#E2C79C"/>
  <path d="M100 92 v138" stroke="#00000022"/>
  <rect x="48" y="108" width="40" height="64" rx="3" fill="#3B2418" fill-opacity=".85"/>
  <rect x="52" y="118" width="14" height="50" rx="3" fill="#E8B923"/><rect x="70" y="118" width="14" height="50" rx="3" fill="#D9A441"/>
  <text x="134" y="128" text-anchor="middle" font-family="Caveat, cursive" font-weight="700" font-size="14" fill="#22382B">Khet se</text>
  <text x="134" y="142" text-anchor="middle" font-family="Caveat, cursive" font-weight="700" font-size="14" fill="#22382B">Kitchen Tak</text>
  ${flower(134, 156, 1)}
  <text x="134" y="174" text-anchor="middle" font-family="DM Sans, sans-serif" font-weight="700" font-size="6.6" fill="#22382B">${esc(label.toUpperCase())}</text>
  ${fieldVignette(36, 190, 128, 30, id)}`;
}

export function productArt(product, { size = 'md' } = {}) {
  const id = ++uid;
  const a = product.art || { kind: 'pouch', fill: '#C8A170', label: product.name };
  const body = { bottle, pouch, jar, box, tin: box }[a.kind] || pouch;
  return `<svg class="art art-${size}" viewBox="0 0 200 240" role="img" aria-label="${esc(product.name)}" xmlns="http://www.w3.org/2000/svg">${body(a, id)}</svg>`;
}

export function segmentIcon(name) {
  const icons = {
    drop: '<path d="M12 2.5c3.5 4.6 6.5 8.4 6.5 11.7A6.5 6.5 0 0 1 5.5 14.2C5.5 10.9 8.5 7.1 12 2.5z"/>',
    makhana: '<circle cx="12" cy="12" r="7.5"/><path d="M8 10c1.5-2 6.5-2 8 0M8.5 14.5c2 1.5 5 1.5 7 0"/>',
    cookie: '<circle cx="12" cy="12" r="8.5"/><circle cx="9" cy="9.5" r="1"/><circle cx="14.5" cy="11" r="1"/><circle cx="10.5" cy="15" r="1"/>',
    heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  };
  return `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${icons[name] || icons.drop}</svg>`;
}

export { esc };
