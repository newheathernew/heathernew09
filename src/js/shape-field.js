// Shape field: a grid of circles and squares in the site palette that fills
// its box, swells, drifts and turns toward the pointer, and pulses on click.
// The hero pictures (flame, plates, portrait) live in hero-shapes.js; this is
// the free-form field. Usage, inside any sized box:
//   <div class="shape-field"></div>
// Optional: data-size (shape px, default 25) and data-gap (px, default 15).
import '../css/shape-field.css';

const PALETTE = ['#1bb1a5', '#146068', '#f6b352', '#ff7500', '#b2f81d', '#e0e0e0', '#cccccc'];
const SCALES = [0.15, 0.35, 0.6, 0.9, 1.2];
const RADIUS = 180;

const pick = (list) => list[Math.floor(Math.random() * list.length)];

function init(el) {
  const size = Number(el.dataset.size) || 25;
  const gap = Number(el.dataset.gap) || 15;
  const pitch = size + gap;
  el.setAttribute('aria-hidden', 'true');
  el.style.setProperty('--size', `${size}px`);
  el.style.setProperty('--gap', `${gap}px`);
  let items = [];

  function draw() {
    const box = el.parentElement.getBoundingClientRect();
    const w = (box.width || window.innerWidth / 2) - 40;
    const h = (box.height || window.innerHeight * 0.6) - 40;
    const cols = Math.max(1, Math.floor(w / pitch));
    const rows = Math.max(1, Math.floor(h / pitch));
    el.style.width = `${cols * pitch}px`;
    el.style.height = `${rows * pitch}px`;
    el.textContent = '';
    items = [];
    for (let n = 0; n < cols * rows; n++) {
      const shape = document.createElement('i');
      const square = Math.random() > 0.85;
      if (square) shape.className = 'is-square';
      shape.style.background = pick(PALETTE);
      const base = pick(SCALES);
      shape.style.setProperty('--s', base);
      el.appendChild(shape);
      items.push({ el: shape, square, base, active: false });
    }
    // Centers relative to the field, so pointer math survives scrolling
    for (const item of items) {
      item.cx = item.el.offsetLeft + size / 2;
      item.cy = item.el.offsetTop + size / 2;
    }
  }

  draw();
  let resizeTimer;
  let lastWidth = window.innerWidth;
  window.addEventListener('resize', () => {
    // Phones fire resize when the address bar hides; only width matters
    if (window.innerWidth === lastWidth) return;
    lastWidth = window.innerWidth;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(draw, 150);
  });

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // Shapes near the pointer swell, lean away from it and turn; squares round
  // off and circles square up a little. Out of range, they spring back.
  let frame = 0;
  function react(x, y) {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const origin = el.getBoundingClientRect();
      for (const item of items) {
        const dx = origin.left + item.cx - x;
        const dy = origin.top + item.cy - y;
        const d = Math.hypot(dx, dy);
        const s = item.el.style;
        if (d < RADIUS) {
          const force = (RADIUS - d) / RADIUS;
          item.el.classList.add('is-active');
          s.setProperty('--s', (item.base + force * 1.5).toFixed(2));
          s.setProperty('--x', `${(-dx * force * 0.4).toFixed(1)}px`);
          s.setProperty('--y', `${(-dy * force * 0.4).toFixed(1)}px`);
          s.setProperty('--r', `${(item.square ? force * 90 : force * -45).toFixed(1)}deg`);
          s.borderRadius = item.square ? `${force * 50}%` : `${50 - force * 20}%`;
          item.active = true;
        } else if (item.active) {
          item.el.classList.remove('is-active');
          s.setProperty('--s', item.base);
          s.setProperty('--x', '0px');
          s.setProperty('--y', '0px');
          s.setProperty('--r', '0deg');
          s.borderRadius = '';
          item.active = false;
        }
      }
    });
  }

  // A click sends a pulse out from where it landed
  function pulse(x, y) {
    const origin = el.getBoundingClientRect();
    for (const item of items) {
      const d = Math.hypot(origin.left + item.cx - x, origin.top + item.cy - y);
      const boost = Math.max(0, 1 - d / 300) * 1.2;
      if (!boost) continue;
      item.el.classList.add('is-active');
      item.el.style.setProperty('--s', (item.base + boost).toFixed(2));
      setTimeout(() => {
        item.el.classList.remove('is-active');
        if (!item.active) item.el.style.setProperty('--s', item.base);
      }, 400);
    }
  }

  // The whole hero listens, so the field also reacts from the title side
  const area = el.closest('.ds-page-hero, header, section') || el.parentElement;
  area.addEventListener('pointermove', (e) => react(e.clientX, e.clientY));
  area.addEventListener('pointerleave', () => react(-9999, -9999));
  area.addEventListener('click', (e) => pulse(e.clientX, e.clientY));
}

document.querySelectorAll('.shape-field').forEach(init);
