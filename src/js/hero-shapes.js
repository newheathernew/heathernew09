// Shape block for two-column page heroes. Usage:
//   <div class="hero-shapes" data-shapes="flame"></div>
// Each composition is a picture made from the site's grid of circles and
// squares, rather than the random confetti used on other pages:
//   flame: tongues of fire rising from the floor (Wall of Flame)
//   build: stacks of blocks going up (Contact, "Let's Build.")
//   plates: a growth chart of bones, each capped by an open growth plate (BioMarin)
//   portrait: a head-and-shoulders made of grid pieces that keep disappearing and
//             reappearing in new colours, the way the wall recomposed portraits (GPW)
import '../css/hero-shapes.css';

const SIZE = 28;
const GAP = 14;
const PITCH = SIZE + GAP;
const RADIUS = 150;

// Seeded so the picture is the same on every load and does not reshuffle
// when the window is resized.
function seeded(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Each returns { color, scale, circle } for a cell, or null to leave it empty.
// `up` is the row counted from the bottom.
const compositions = {
  flame(cols, rows, rand) {
    const p1 = rand() * 6.28;
    const p2 = rand() * 6.28;
    const heights = Array.from({ length: cols }, (_, c) => {
      const wave = Math.sin(c * 0.55 + p1) * 0.5 + Math.sin(c * 1.35 + p2) * 0.3;
      return rows * (0.52 + wave * 0.34) + (rand() - 0.5) * 1.6;
    });
    return (c, up) => {
      const t = up / Math.max(heights[c], 1);
      if (t >= 1) {
        // Embers above the flame.
        if (rand() > 0.1 || t > 1.9) return null;
        return { color: rand() > 0.5 ? '#ff7500' : '#e3261b', scale: 0.18, circle: true };
      }
      const heat = t + (rand() - 0.5) * 0.22;
      const color =
        heat < 0.22 ? '#ffc600' : heat < 0.5 ? '#ff7500' : heat < 0.8 ? '#e3261b' : '#3b1413';
      return { color, scale: 1.15 - t * 0.8 + (rand() - 0.5) * 0.15, circle: rand() > 0.12 };
    };
  },

  build(cols, rows, rand) {
    const palette = ['#1bb1a5', '#146068', '#f6b352', '#ff7500', '#b2f81d', '#111111'];
    const p1 = rand() * 6.28;
    const p2 = rand() * 6.28;
    // A skyline: stacks rise and fall across the block instead of sitting flat.
    const heights = Array.from({ length: cols }, (_, c) => {
      const wave = Math.sin(c * 0.5 + p1) * 0.55 + Math.sin(c * 1.7 + p2) * 0.3;
      const h = Math.round(rows * (0.42 + wave * 0.36) + (rand() - 0.5) * 2);
      return Math.min(rows - 2, Math.max(1, h));
    });
    return (c, up) => {
      const color = palette[Math.floor(rand() * palette.length)];
      if (up < heights[c]) return { color, scale: 1, circle: false };
      // The piece being placed on top of each stack.
      if (up === heights[c]) return { color, scale: 0.7, circle: true };
      if (rand() > 0.06) return null;
      return { color: '#cccccc', scale: 0.2, circle: true };
    };
  },

  plates(cols, rows, rand) {
    // Columns rise left to right like a growth chart. Each one is a bone: a solid
    // shaft, a lime band where the growth plate is still open, then the bone end.
    const heights = Array.from({ length: cols }, (_, c) => {
      const h = rows * (0.3 + 0.55 * (c / Math.max(1, cols - 1))) + (rand() - 0.5) * 1.4;
      return Math.min(rows - 1, Math.max(3, Math.round(h)));
    });
    return (c, up) => {
      const h = heights[c];
      if (up > h) return rand() > 0.05 ? null : { color: '#cccccc', scale: 0.2, circle: true };
      if (up === h) return { color: '#ff7500', scale: 0.9, circle: true };
      if (up === h - 1) return { color: '#b2f81d', scale: 0.5, circle: true };
      const shaft = c % 2 ? '#146068' : '#1bb1a5';
      return { color: shaft, scale: 0.75 + rand() * 0.2, circle: rand() > 0.7 };
    };
  },

  portrait(cols, rows) {
    // Head and shoulders, centred, sitting on the floor of the block.
    const cx = (cols - 1) / 2;
    const head = { up: rows * 0.7, rx: Math.max(1.6, cols * 0.19), ry: Math.max(1.6, rows * 0.24) };
    const body = { rx: Math.max(3, cols * 0.44), ry: Math.max(2, rows * 0.36) };
    const inside = (c, up) => {
      const dx = c - cx;
      if ((dx / head.rx) ** 2 + ((up - head.up) / head.ry) ** 2 <= 1.05) return true;
      if ((dx / body.rx) ** 2 + (up / body.ry) ** 2 <= 1.05) return true;
      // a narrow neck between them, so the head reads as a head
      return Math.abs(dx) <= 0.6 && up >= body.ry - 1 && up <= head.up - head.ry;
    };
    return (c, up, rand) => {
      if (!inside(c, up)) return rand() > 0.06 ? null : { color: '#cccccc', scale: 0.2, circle: true };
      return { color: PALETTE[Math.floor(rand() * PALETTE.length)], scale: 0.9, circle: rand() > 0.5, live: true };
    };
  },
};
const PALETTE = ['#1bb1a5', '#146068', '#f6b352', '#ff7500', '#b2f81d', '#111111', '#e0e0e0'];

function init(el) {
  const cellFor = compositions[el.dataset.shapes];
  if (!cellFor) return;
  el.setAttribute('aria-hidden', 'true');
  let items = [];

  function draw() {
    const box = el.parentElement.getBoundingClientRect();
    const cols = Math.max(4, Math.floor((box.width - 48 + GAP) / PITCH));
    // Extra room top and bottom so the picture does not touch the tiles below.
    const rows = Math.max(4, Math.floor((box.height - 110 + GAP) / PITCH));
    const rand = seeded(el.dataset.shapes.length * 7919);
    const cell = cellFor(cols, rows, rand);
    el.style.gridTemplateColumns = `repeat(${cols}, ${SIZE}px)`;
    el.textContent = '';
    items = [];
    // Column by column so the seeded sequence does not depend on row count
    // order; placed with explicit grid lines.
    for (let c = 0; c < cols; c++) {
      for (let up = 0; up < rows; up++) {
        const spec = cell(c, up, rand);
        if (!spec) continue;
        const i = document.createElement('i');
        if (spec.circle) i.className = 'circle';
        i.style.background = spec.color;
        i.style.gridColumn = c + 1;
        i.style.gridRow = rows - up;
        i.style.setProperty('--s', spec.scale.toFixed(2));
        el.appendChild(i);
        items.push({ el: i, base: spec.scale, live: !!spec.live, shown: true });
      }
    }
    // An empty last row or column would collapse; pin the full size.
    el.style.gridTemplateRows = `repeat(${rows}, ${SIZE}px)`;
  }

  draw();
  let resizeTimer;
  let lastWidth = window.innerWidth;
  window.addEventListener('resize', () => {
    // Phones fire resize when the address bar hides; only width matters here.
    if (window.innerWidth === lastWidth) return;
    lastWidth = window.innerWidth;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(draw, 150);
  });

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // Live pieces (the portrait) blink out and come back as something new, only
  // while the block is on screen.
  if (items.some((i) => i.live)) {
    let visible = false;
    new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(el);
    const shuffle = seeded(Date.now() % 100000);
    setInterval(() => {
      if (!visible || document.hidden) return;
      const live = items.filter((i) => i.live);
      for (let n = 0; n < 3; n++) {
        const item = live[Math.floor(shuffle() * live.length)];
        if (!item) return;
        if (item.shown && live.filter((i) => !i.shown).length < live.length * 0.15) {
          item.shown = false;
          item.base = 0;
        } else {
          item.shown = true;
          item.base = 0.9;
          item.el.style.background = PALETTE[Math.floor(shuffle() * PALETTE.length)];
          item.el.classList.toggle('circle', shuffle() > 0.5);
        }
        item.el.style.setProperty('--s', item.base.toFixed(2));
        item.last = undefined;
      }
    }, 260);
  }

  // Shapes swell toward the pointer, as on the other page heroes.
  let frame = 0;
  function react(x, y) {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      for (const item of items) {
        const r = item.el.getBoundingClientRect();
        const d = Math.hypot(r.left + r.width / 2 - x, r.top + r.height / 2 - y);
        const force = d < RADIUS ? (RADIUS - d) / RADIUS : 0;
        const next = (item.base + force * 0.9).toFixed(2);
        if (item.last !== next) {
          item.el.style.setProperty('--s', next);
          item.last = next;
        }
      }
    });
  }
  const block = el.parentElement;
  block.addEventListener('pointermove', (e) => react(e.clientX, e.clientY));
  block.addEventListener('pointerleave', () => react(-9999, -9999));
}

document.querySelectorAll('.hero-shapes').forEach(init);

// The work index draws small versions of these as project icons.
export { compositions, seeded, PALETTE };
