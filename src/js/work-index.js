// Work index: each project is an icon drawn from the same circles-and-squares
// compositions as its page hero. As the page scrolls, the icons fall down the
// screen, sway, nudge each other out of the way and settle into the index grid.
// Without motion (reduced motion, or no JS) the grid simply sits in place.
import { compositions, seeded, PALETTE } from './hero-shapes.js';

// Extra compositions for projects whose page heroes are not split yet, or that
// keep a different hero (Parasite Hunter). Same signature as hero-shapes:
// (cols, rows, rand) => (col, rowFromBottom, rand) => spec | null
const icons = {
  ...compositions,
  // BUILT 26: one badge pinging three stations, as rings from a corner.
  signal(cols, rows) {
    return (c, up) => {
      const d = Math.hypot(c, up);
      const ring = Math.round(d / 2.2);
      if (d < 1.2) return { color: '#146068', scale: 1, circle: true, live: true };
      if (ring >= 1 && ring <= 3 && Math.abs(d / 2.2 - ring) < 0.32)
        return { color: ['#1bb1a5', '#b2f81d', '#ff7500'][ring - 1], scale: 0.8, circle: true, live: true };
      return null;
    };
  },
  // Decision tree: a trunk that branches into a canopy of choices.
  tree(cols, rows, rand) {
    const cx = Math.floor(cols / 2);
    return (c, up) => {
      if (up <= rows * 0.35 && c === cx) return { color: '#3b1413', scale: 0.85, circle: false };
      const dy = up - rows * 0.68, dx = c - cx;
      if ((dx / (cols * 0.48)) ** 2 + (dy / (rows * 0.34)) ** 2 <= 1)
        return rand() > 0.25 ? { color: rand() > 0.5 ? '#1bb1a5' : '#b2f81d', scale: 0.85, circle: true, live: true } : null;
      if (up < 1 && Math.abs(dx) <= 2) return { color: '#ff7500', scale: 0.9, circle: false };
      return null;
    };
  },
  // Parasite Hunter: a tick, body and legs.
  bug(cols, rows) {
    const cx = (cols - 1) / 2, cy = (rows - 1) / 2;
    return (c, up) => {
      const dx = c - cx, dy = up - cy;
      if ((dx / (cols * 0.22)) ** 2 + (dy / (rows * 0.3)) ** 2 <= 1)
        return { color: dy > rows * 0.1 ? '#146068' : '#ff7500', scale: 0.95, circle: true, live: true };
      const leg = Math.abs(Math.abs(dx) - Math.abs(dy) * 0.9 - cols * 0.22) < 0.5 && Math.abs(dy) < rows * 0.45 && Math.abs(dx) < cols * 0.5;
      return leg ? { color: '#111111', scale: 0.45, circle: true } : null;
    };
  },
  // Built Different: a modular system of blocks.
  modules(cols, rows, rand) {
    return (c, up) => {
      const block = (Math.floor(c / 3) + Math.floor(up / 3)) % 2;
      if (rand() > 0.85) return null;
      return { color: block ? '#b2f81d' : ['#146068', '#1bb1a5', '#111111'][(c + up) % 3], scale: block ? 0.95 : 0.7, circle: false, live: true };
    };
  },
  // Red Lens Reveal: a red lens over a hidden paw print.
  lens(cols, rows) {
    const cx = (cols - 1) / 2, cy = (rows - 1) / 2, r = Math.min(cols, rows) * 0.46;
    const paw = (dx, dy) => (dx * dx + (dy + 1.2) ** 2 <= 2.2) || [[-1.8, 1], [-0.6, 2], [0.6, 2], [1.8, 1]].some(([x, y]) => (dx - x) ** 2 + (dy - y) ** 2 <= 0.5);
    return (c, up) => {
      const dx = c - cx, dy = up - cy, d = Math.hypot(dx, dy);
      if (paw(dx, dy)) return { color: '#ffffff', scale: 0.8, circle: true, live: true };
      if (d <= r) return { color: d > r - 1 ? '#3b1413' : '#e3261b', scale: 0.9, circle: true };
      return null;
    };
  },
  // Roller Derby: the jammer's star.
  star(cols, rows) {
    const cx = (cols - 1) / 2, cy = (rows - 1) / 2, R = Math.min(cols, rows) * 0.5;
    return (c, up) => {
      const dx = c - cx, dy = up - cy, d = Math.hypot(dx, dy);
      const a = Math.atan2(dx, dy);
      const edge = R * (0.45 + 0.55 * Math.abs(Math.cos((a * 5) / 2)) ** 3);
      return d <= edge ? { color: d < R * 0.35 ? '#ffffff' : '#e3261b', scale: 0.85, circle: false, live: d >= R * 0.35 } : null;
    };
  },
};

function drawIcon(el, name, n) {
  const cell = icons[name](n, n, seeded(name.length * 7919 + n));
  const rand = seeded(name.length * 104729);
  const pieces = [];
  for (let c = 0; c < n; c++) {
    for (let up = 0; up < n; up++) {
      const spec = cell(c, up, rand);
      if (!spec) continue;
      const i = document.createElement('i');
      if (spec.circle) i.className = 'circle';
      i.style.background = spec.color;
      i.style.gridColumn = c + 1;
      i.style.gridRow = n - up;
      i.style.setProperty('--s', spec.scale.toFixed(2));
      el.appendChild(i);
      pieces.push({ el: i, base: spec.scale, live: !!spec.live });
    }
  }
  el.style.gridTemplateColumns = `repeat(${n}, 1fr)`;
  el.style.gridTemplateRows = `repeat(${n}, 1fr)`;
  return pieces;
}

const items = [...document.querySelectorAll('.wi-item')].map((a, k) => ({
  a,
  icon: a.querySelector('.wi-icon'),
  pieces: drawIcon(a.querySelector('.wi-icon'), a.dataset.icon, 9),
  k,
}));

const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const track = document.querySelector('.wi-track');

// Hover: the icon's pieces swell and reshuffle, the same reaction as the heroes.
for (const it of items) {
  it.a.addEventListener('pointerenter', () => it.pieces.forEach((p) => p.el.style.setProperty('--s', Math.min(1.15, p.base + 0.3).toFixed(2))));
  it.a.addEventListener('pointerleave', () => it.pieces.forEach((p) => p.el.style.setProperty('--s', p.base.toFixed(2))));
}

if (!reduce && track) {
  document.documentElement.classList.add('wi-motion');
  const rnd = seeded(2026);
  for (const it of items) {
    it.dx = (rnd() - 0.5) * 2;             // where across the screen it starts
    it.spin = (rnd() - 0.5) * 120;         // degrees of tumble on the way down
    it.sway = 0.6 + rnd() * 0.8;
    it.delay = it.k * 0.055 + rnd() * 0.05;
  }
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const ease = (t) => 1 - (1 - t) ** 3;
  const pinned = () => window.matchMedia('(min-width: 769px)').matches;

  // Pieces blink while an icon is still falling.
  setInterval(() => {
    if (document.hidden) return;
    for (const it of items) {
      if (it.done) continue;
      const live = it.pieces.filter((p) => p.live);
      const p = live[Math.floor(rnd() * live.length)];
      if (!p) continue;
      p.el.style.background = PALETTE[Math.floor(rnd() * PALETTE.length)];
      p.el.classList.toggle('circle', rnd() > 0.4);
    }
  }, 180);

  let ticking = false;
  function frame() {
    ticking = false;
    const vh = window.innerHeight, vw = window.innerWidth;
    const r = track.getBoundingClientRect();
    const progress = clamp(-r.top / Math.max(1, r.height - vh));
    // 1. Where each icon is on its way down, before nudging.
    for (const it of items) {
      let t;
      if (pinned()) t = clamp((progress - it.delay) / 0.42);
      else {
        // Phones: each icon falls into place as its slot scrolls up the screen.
        const slot = it.a.getBoundingClientRect().top;
        t = clamp((vh * 0.95 - slot) / (vh * 0.6));
      }
      const e = ease(t);
      const left = 1 - e;
      it.t = t;
      it.done = t >= 1;
      // Start just above the top of the screen, whatever the slot's height.
      const slotTop = it.a.getBoundingClientRect().top;
      it.y = pinned()
        ? -(Math.max(0, slotTop) + it.icon.offsetHeight + 30 + it.k * 12) * left
        : -vh * 0.4 * left;   // phones: a short drop into place, not from off screen
      it.x = it.dx * vw * 0.18 * left + Math.sin(t * Math.PI * 2 * it.sway) * 40 * left;
      it.rot = it.spin * left;
    }
    // 2. Icons in flight nudge each other apart, so they jostle on the way down.
    const pos = items.map((it) => {
      const b = it.icon.getBoundingClientRect();
      return { cx: b.left + b.width / 2 - (it.lastX || 0) + it.x, cy: b.top + b.height / 2 - (it.lastY || 0) + it.y, w: b.width };
    });
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const A = items[i], B = items[j];
        const free = Math.min(1 - ease(A.t), 1 - ease(B.t));
        if (free <= 0) continue;
        const dx = pos[j].cx - pos[i].cx, dy = pos[j].cy - pos[i].cy, d = Math.hypot(dx, dy) || 1;
        const reach = pos[i].w * 1.15;
        if (d < reach) {
          const push = ((reach - d) / 2) * free;
          A.x -= (dx / d) * push; A.y -= (dy / d) * push;
          B.x += (dx / d) * push; B.y += (dy / d) * push;
        }
      }
    }
    for (const it of items) {
      it.lastX = it.x; it.lastY = it.y;
      it.icon.style.transform = `translate(${it.x.toFixed(1)}px, ${it.y.toFixed(1)}px) rotate(${it.rot.toFixed(1)}deg)`;
      it.icon.style.opacity = Math.min(1, it.t * 6).toFixed(2);
      it.a.style.setProperty('--label', clamp((it.t - 0.8) / 0.2).toFixed(2));
    }
  }
  const request = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
  window.addEventListener('scroll', request, { passive: true });
  window.addEventListener('resize', request);
  frame();
}
