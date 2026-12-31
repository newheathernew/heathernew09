// New Year confetti with a fixed on/off tab at middle left (the snow's spot).
// Comes in spurts: every few seconds a cannon fires from a bottom corner or a
// popper bursts in mid-air. Pieces are the brand colours with a chrome sheen:
// a bright band slides across each piece as it flips, so it glints like foil.
// Drawn on one canvas, so a few hundred pieces stay cheap. No pointer events.
// Self-contained on purpose: injected into every page by vite.config.ts, and
// the homepage does not load global.css, so it brings its own styles.
import '../css/new-year-confetti.css';

// Runs New Year's Eve through Jan 7, so it retires itself. ?confetti forces it on.
function inSeason(d = new Date()) {
  if (new URLSearchParams(location.search).has('confetti')) return true;
  return (d.getMonth() === 11 && d.getDate() === 31) || (d.getMonth() === 0 && d.getDate() <= 7);
}

const STORAGE_KEY = 'hn-confetti';
const small = window.innerWidth < 640;
const MAX_PIECES = small ? 140 : 320;
const BURST = small ? [28, 45] : [50, 85]; // pieces per spurt
const GAP = [3500, 8000]; // ms between spurts
const GRAVITY = 520; // px/s², light so pieces hang in the air
const LIFE = 9000; // ms, then a one-second fade

// Brand colours as [base, shadow, highlight] for the foil gradient.
const FOILS = [
  ['#146068', '#06282c', '#9fe6ec'], // dark teal
  ['#1bb1a5', '#0b4f4a', '#d6fffb'], // teal
  ['#b2f81d', '#4f7300', '#f6ffd9'], // lime
  ['#ff7500', '#7a2d00', '#ffe2c2'], // orange
  ['#f6b352', '#7a4f12', '#fff3dc'], // yellow
];

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const rand = (min, max) => min + Math.random() * (max - min);

function savedOn() {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (v === 'on') return true;
    if (v === 'off') return false;
  } catch {
    // Storage can be blocked; fall through to the default.
  }
  return !reducedMotion;
}

function save(on) {
  try {
    localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off');
  } catch {
    // Private windows can refuse storage. The choice still holds for this page.
  }
}

let canvas = null;
let ctx = null;
let pieces = [];
let frame = 0;
let last = 0;
let burstTimer = 0;
let W = 0;
let H = 0;

function size() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function makePiece(x, y, angle, speed) {
  const shape = Math.random() < 0.6 ? 'strip' : Math.random() < 0.6 ? 'square' : 'dot';
  const s = small ? 0.85 : 1;
  const w = (shape === 'strip' ? rand(5, 7) : rand(7, 10)) * s;
  const h = (shape === 'strip' ? rand(12, 18) : w) * (shape === 'dot' ? 1 : s);
  return {
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    drag: rand(2.8, 3.6), // paper: drag sets a slow terminal speed
    w,
    h,
    shape,
    foil: pick(FOILS),
    rot: rand(0, Math.PI * 2),
    spin: rand(-6, 6),
    flip: rand(0, Math.PI * 2),
    flipSpeed: rand(6, 14),
    sway: rand(0, Math.PI * 2),
    swaySpeed: rand(2, 4),
    born: performance.now(),
  };
}

// One spurt: a corner cannon aimed up and inward, or a mid-air pop.
function burst() {
  const room = MAX_PIECES - pieces.length;
  const n = Math.min(Math.round(rand(...BURST)), room);
  if (n <= 0) return;
  if (Math.random() < 0.55) {
    const left = Math.random() < 0.5;
    const x = left ? rand(0, W * 0.08) : rand(W * 0.92, W);
    const aim = left ? -Math.PI / 2 + 0.45 : -Math.PI / 2 - 0.45;
    // Drag eats speed fast, so launch speed scales with the screen height.
    for (let i = 0; i < n; i++) pieces.push(makePiece(x, H + 10, aim + rand(-0.32, 0.32), H * rand(2.7, 3.7)));
  } else {
    const x = rand(W * 0.15, W * 0.85);
    const y = rand(H * 0.12, H * 0.5);
    for (let i = 0; i < n; i++) pieces.push(makePiece(x, y, rand(0, Math.PI * 2), rand(150, small ? 520 : 680)));
  }
}

function scheduleBurst() {
  burstTimer = setTimeout(() => {
    if (!document.hidden) burst();
    scheduleBurst();
  }, rand(...GAP));
}

function draw(p, now) {
  const age = now - p.born;
  const alpha = age > LIFE ? Math.max(0, 1 - (age - LIFE) / 1000) : 1;
  const face = Math.cos(p.flip); // -1..1: which side faces us and how squashed
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);
  ctx.scale(1, Math.max(0.08, Math.abs(face)));
  // The highlight band slides across as the piece flips: the chrome glint.
  const band = (Math.sin(p.flip * 0.5) + 1) / 2;
  const g = ctx.createLinearGradient(-p.w / 2, -p.h / 2, p.w / 2, p.h / 2);
  const [base, shadow, hi] = p.foil;
  g.addColorStop(0, face < 0 ? shadow : base);
  g.addColorStop(Math.max(0, band - 0.18), base);
  g.addColorStop(band, hi);
  g.addColorStop(Math.min(1, band + 0.18), base);
  g.addColorStop(1, shadow);
  ctx.fillStyle = g;
  if (p.shape === 'dot') {
    ctx.beginPath();
    ctx.arc(0, 0, p.w / 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
  }
  ctx.restore();
}

function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  ctx.clearRect(0, 0, W, H);
  const keep = [];
  for (const p of pieces) {
    // Gravity pulls, drag slows: paper settles at about GRAVITY / drag px/s.
    const k = Math.exp(-p.drag * dt);
    p.vy += GRAVITY * dt;
    p.vx *= k;
    p.vy *= k;
    p.sway += p.swaySpeed * dt;
    p.x += (p.vx + Math.sin(p.sway) * 55) * dt;
    p.y += p.vy * dt;
    p.rot += p.spin * dt;
    p.flip += p.flipSpeed * dt;
    const age = now - p.born;
    if (p.y < H + 40 && age < LIFE + 1000) {
      draw(p, now);
      keep.push(p);
    }
  }
  pieces = keep;
  frame = requestAnimationFrame(tick);
}

let resizeTimer;
function queueResize() {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(size, 150);
}

function start() {
  if (canvas) return;
  canvas = document.createElement('canvas');
  canvas.className = 'hn-confetti';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  ctx = canvas.getContext('2d');
  size();
  pieces = [];
  last = performance.now();
  frame = requestAnimationFrame(tick);
  setTimeout(burst, 600); // a first pop soon after the page appears
  scheduleBurst();
  window.addEventListener('resize', queueResize);
}

function stop() {
  cancelAnimationFrame(frame);
  clearTimeout(burstTimer);
  window.removeEventListener('resize', queueResize);
  canvas?.remove();
  canvas = ctx = null;
  pieces = [];
}

const CONFETTI_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
  '<rect x="3" y="4" width="4" height="8" rx="1" transform="rotate(-20 5 8)" fill="#b2f81d"/>' +
  '<rect x="10" y="2" width="4" height="4" rx="1" fill="#ff7500"/>' +
  '<rect x="16" y="6" width="4" height="8" rx="1" transform="rotate(25 18 10)" fill="#1bb1a5"/>' +
  '<circle cx="8" cy="18" r="2.2" fill="#f6b352"/>' +
  '<rect x="13" y="15" width="4" height="7" rx="1" transform="rotate(-35 15 18)" fill="#9fe6ec"/>' +
  '</svg>';

function buildToggle(on) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'hn-confetti-toggle';
  btn.innerHTML = `${CONFETTI_ICON}<span class="hn-confetti-toggle__label"></span>`;
  const label = btn.querySelector('.hn-confetti-toggle__label');
  const render = (state) => {
    btn.setAttribute('aria-pressed', String(state));
    btn.setAttribute('aria-label', state ? 'Turn off confetti' : 'Turn on confetti');
    label.textContent = state ? 'Confetti off' : 'Confetti on';
  };
  render(on);
  btn.addEventListener('click', () => {
    const next = btn.getAttribute('aria-pressed') !== 'true';
    next ? start() : stop();
    save(next);
    render(next);
  });
  document.body.appendChild(btn);
}

function init() {
  if (!inSeason()) return;
  const on = savedOn();
  buildToggle(on);
  if (on) start();

  document.addEventListener('visibilitychange', () => {
    if (!canvas) return;
    if (document.hidden) cancelAnimationFrame(frame);
    else {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  });
}

init();
