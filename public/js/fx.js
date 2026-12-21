// Small interaction helpers shared by every page: scroll reveal, fly-to-basket,
// recently viewed and parallax. All of them stand down when the visitor prefers reduced motion.

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- scroll reveal ----------
let io;
const AUTO = '.section-head, .seg-card, .journey-step, .review, .pack-point, .promise, .trust-item, .card, .xp-reveal';

export function reveal(root = document) {
  if (reducedMotion() || !('IntersectionObserver' in window)) return;
  const els = [...root.querySelectorAll(AUTO)].filter((el) => !el.dataset.rv);
  io ||= new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const el = e.target;
      el.classList.add('rv-in');
      io.unobserve(el);
      // Once revealed, hand transitions back to the element's own styles (hover lifts etc.).
      setTimeout(() => el.classList.remove('rv', 'rv-in'), 800 + (parseInt(el.style.getPropertyValue('--rv-delay'), 10) || 0));
    }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  // Stagger siblings so rows of cards arrive one after another.
  const order = new Map();
  for (const el of els) {
    const n = order.get(el.parentElement) || 0;
    order.set(el.parentElement, n + 1);
    el.style.setProperty('--rv-delay', `${Math.min(n, 8) * 70}ms`);
    el.dataset.rv = '1';
    el.classList.add('rv');
    io.observe(el);
  }
}

// ---------- fly to basket ----------
export function flyToCart(fromEl) {
  const target = document.getElementById('cartBtn');
  const count = document.getElementById('cartCount');
  const bump = () => { count.classList.remove('bump'); void count.offsetWidth; count.classList.add('bump'); };
  if (!fromEl || !target || reducedMotion()) { bump(); return; }
  const a = fromEl.getBoundingClientRect();
  const b = target.getBoundingClientRect();
  if (!a.width) { bump(); return; }
  const ghost = fromEl.cloneNode(true);
  ghost.removeAttribute('id');
  ghost.classList.add('fly-ghost');
  Object.assign(ghost.style, { left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px` });
  document.body.appendChild(ghost);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height / 2 - (a.top + a.height / 2);
  const anim = ghost.animate([
    { transform: 'translate(0,0) scale(1)', opacity: 1 },
    { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 90}px) scale(.55) rotate(-8deg)`, opacity: 0.95, offset: 0.5 },
    { transform: `translate(${dx}px, ${dy}px) scale(.08) rotate(8deg)`, opacity: 0.4 },
  ], { duration: 750, easing: 'cubic-bezier(.5,0,.3,1)' });
  anim.onfinish = () => { ghost.remove(); bump(); };
}

// ---------- recently viewed ----------
const RECENT = 'kskt.recent';
export const recent = {
  list() { try { return JSON.parse(localStorage.getItem(RECENT)) || []; } catch { return []; } },
  push(slug) { localStorage.setItem(RECENT, JSON.stringify([slug, ...this.list().filter((s) => s !== slug)].slice(0, 10))); },
};

// ---------- pointer parallax ----------
// Sets --px / --py (-1..1) on the element while the pointer moves over it.
export function parallax(el) {
  if (!el || reducedMotion() || matchMedia('(hover: none)').matches) return;
  let raf = 0;
  el.addEventListener('pointermove', (e) => {
    const r = el.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 2 - 1;
    const y = ((e.clientY - r.top) / r.height) * 2 - 1;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => { el.style.setProperty('--px', x.toFixed(3)); el.style.setProperty('--py', y.toFixed(3)); });
  });
  el.addEventListener('pointerleave', () => { el.style.setProperty('--px', 0); el.style.setProperty('--py', 0); });
}

// ---------- meters ----------
export function meter(label, value, max = 5) {
  const v = Math.max(0, Math.min(max, value | 0));
  return `<div class="meter" role="img" aria-label="${label}: ${v} out of ${max}"><span class="meter-label">${label}</span><span class="meter-track">${Array.from({ length: max }, (_, i) => `<i class="${i < v ? 'on' : ''}" style="--i:${i}"></i>`).join('')}</span></div>`;
}
