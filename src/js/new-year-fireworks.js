// New Year fireworks, two ways (Dec 31 to Jan 7; ?fireworks forces it on).
//
// 1. On the page: click any empty spot and a rocket climbs from the bottom of
//    the screen and bursts there into brand-colour foil confetti. Glow doesn't
//    read on a light page, so the burst is foil instead of light.
// 2. The show: the tab at middle left opens a 30-second Lite-Brite fireworks
//    show set to Auld Lang Syne (new-year-show.js, loaded on demand).
//
// Self-contained on purpose: injected into every page by vite.config.ts, and
// the homepage does not load global.css, so it brings its own styles.
import '../css/new-year-fireworks.css';

function inSeason(d = new Date()) {
  if (new URLSearchParams(location.search).has('fireworks')) return true;
  return (d.getMonth() === 11 && d.getDate() === 31) || (d.getMonth() === 0 && d.getDate() <= 7);
}

const small = window.innerWidth < 640;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const TAU = Math.PI * 2;
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const rand = (min, max) => min + Math.random() * (max - min);

// Brand colours as [base, shadow, highlight] for the foil gradient.
const FOILS = [
  ['#146068', '#06282c', '#9fe6ec'], // dark teal
  ['#1bb1a5', '#0b4f4a', '#d6fffb'], // teal
  ['#b2f81d', '#4f7300', '#f6ffd9'], // lime
  ['#ff7500', '#7a2d00', '#ffe2c2'], // orange
  ['#f6b352', '#7a4f12', '#fff3dc'], // yellow
];

function fitCanvas(canvas, ctx) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return [w, h];
}

// ===========================================================================
// 1. Click-to-launch on the page
// ===========================================================================

const page = { canvas: null, ctx: null, W: 0, H: 0, rockets: [], foil: [], rings: [], sparks: [], frame: 0, last: 0 };

// Clicks meant for something else never launch: links, controls, form fields,
// media, the site's own demos and canvases, and text being selected.
const SKIP =
  'a, button, input, select, textarea, label, summary, video, audio, iframe, canvas, svg, [role="button"], [role="dialog"], [contenteditable], .codepen, .hn-fw-tab';

function onPageClick(e) {
  if (e.button !== 0 || e.defaultPrevented) return;
  if (e.target.closest?.(SKIP)) return;
  if (String(window.getSelection?.() || '').trim()) return;
  launchRocket(e.clientX, e.clientY);
}

function ensurePage() {
  if (page.canvas) return;
  page.canvas = document.createElement('canvas');
  page.canvas.className = 'hn-fw-page';
  page.canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(page.canvas);
  page.ctx = page.canvas.getContext('2d');
  [page.W, page.H] = fitCanvas(page.canvas, page.ctx);
  window.addEventListener('resize', () => ([page.W, page.H] = fitCanvas(page.canvas, page.ctx)));
}

function launchRocket(x, y) {
  ensurePage();
  const from = x + rand(-60, 60);
  page.rockets.push({ x0: from, y0: page.H + 10, x1: x, y1: y, x: from, y: page.H + 10, t: 0, dur: rand(0.55, 0.8), foil: pick(FOILS) });
  wakePage();
}

function burstFoil(x, y, foil) {
  const n = small ? 55 : 85;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rand(-0.1, 0.1);
    const speed = rand(220, small ? 620 : 780);
    page.foil.push(makeFoil(x, y, a, speed, Math.random() < 0.45 ? foil : pick(FOILS)));
  }
  page.rings.push({ x, y, t: 0, color: foil[0] });
}

function makeFoil(x, y, angle, speed, foil) {
  const shape = Math.random() < 0.6 ? 'strip' : Math.random() < 0.6 ? 'square' : 'dot';
  const w = shape === 'strip' ? rand(5, 7) : rand(7, 10);
  return {
    x, y, foil, shape, w,
    h: shape === 'strip' ? rand(12, 18) : w,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    drag: rand(2.8, 3.6),
    rot: rand(0, TAU), spin: rand(-6, 6),
    flip: rand(0, TAU), flipSpeed: rand(6, 14),
    sway: rand(0, TAU), swaySpeed: rand(2, 4),
    age: 0,
  };
}

function drawFoil(ctx, p) {
  const alpha = p.age > 6 ? Math.max(0, 1 - (p.age - 6)) : 1;
  const face = Math.cos(p.flip);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);
  ctx.scale(1, Math.max(0.08, Math.abs(face)));
  // A bright band slides across as the piece flips: the chrome glint.
  const band = (Math.sin(p.flip * 0.5) + 1) / 2;
  const [base, shadow, hi] = p.foil;
  const g = ctx.createLinearGradient(-p.w / 2, -p.h / 2, p.w / 2, p.h / 2);
  g.addColorStop(0, face < 0 ? shadow : base);
  g.addColorStop(Math.max(0, band - 0.18), base);
  g.addColorStop(band, hi);
  g.addColorStop(Math.min(1, band + 0.18), base);
  g.addColorStop(1, shadow);
  ctx.fillStyle = g;
  if (p.shape === 'dot') {
    ctx.beginPath();
    ctx.arc(0, 0, p.w / 2, 0, TAU);
    ctx.fill();
  } else ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
  ctx.restore();
}

function wakePage() {
  if (page.frame) return;
  page.last = performance.now();
  page.frame = requestAnimationFrame(tickPage);
}

function tickPage(now) {
  const dt = Math.min(0.05, (now - page.last) / 1000);
  page.last = now;
  const { ctx, W, H } = page;
  ctx.clearRect(0, 0, W, H);

  // Rockets: ease out toward the click, shedding a spark trail.
  page.rockets = page.rockets.filter((r) => {
    r.t += dt / r.dur;
    const e = 1 - Math.pow(1 - Math.min(1, r.t), 3);
    r.x = r.x0 + (r.x1 - r.x0) * e;
    r.y = r.y0 + (r.y1 - r.y0) * e;
    for (let i = 0; i < 3; i++)
      page.sparks.push({ x: r.x + rand(-2, 2), y: r.y + rand(0, 4), vx: rand(-40, 40), vy: rand(20, 90), age: 0, life: rand(0.35, 0.7), color: pick(['#ff7500', '#f6b352', '#146068']) });
    ctx.fillStyle = '#146068';
    ctx.beginPath();
    ctx.arc(r.x, r.y, 3.5, 0, TAU);
    ctx.fill();
    if (r.t >= 1) {
      burstFoil(r.x, r.y, r.foil);
      return false;
    }
    return true;
  });

  page.sparks = page.sparks.filter((s) => {
    s.age += dt;
    s.vy += 300 * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    ctx.globalAlpha = Math.max(0, 1 - s.age / s.life);
    ctx.fillStyle = s.color;
    ctx.fillRect(s.x - 1.5, s.y - 1.5, 3, 3);
    return s.age < s.life;
  });
  ctx.globalAlpha = 1;

  // Shock ring: a quick outline that marks the burst.
  page.rings = page.rings.filter((g) => {
    g.t += dt / 0.45;
    ctx.globalAlpha = Math.max(0, 1 - g.t);
    ctx.strokeStyle = g.color;
    ctx.lineWidth = 3 * (1 - g.t) + 0.5;
    ctx.beginPath();
    ctx.arc(g.x, g.y, 20 + g.t * (small ? 90 : 130), 0, TAU);
    ctx.stroke();
    return g.t < 1;
  });
  ctx.globalAlpha = 1;

  page.foil = page.foil.filter((p) => {
    const k = Math.exp(-p.drag * dt);
    p.vy += 520 * dt;
    p.vx *= k;
    p.vy *= k;
    p.sway += p.swaySpeed * dt;
    p.x += (p.vx + Math.sin(p.sway) * 55) * dt;
    p.y += p.vy * dt;
    p.rot += p.spin * dt;
    p.flip += p.flipSpeed * dt;
    p.age += dt;
    drawFoil(ctx, p);
    return p.y < H + 40 && p.age < 7;
  });

  const busy = page.rockets.length || page.sparks.length || page.rings.length || page.foil.length;
  page.frame = busy ? requestAnimationFrame(tickPage) : 0;
}

// ===========================================================================
// Tab and start-up
// ===========================================================================

const ROCKET_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
  '<g stroke-width="2" stroke-linecap="round" fill="none">' +
  '<path d="M12 3v4M12 17v4M3 12h4M17 12h4" stroke="#b2f81d"/>' +
  '<path d="M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8" stroke="#ff7500"/>' +
  '<path d="M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8" stroke="#1bb1a5"/>' +
  '</g><circle cx="12" cy="12" r="2" fill="#f6b352"/></svg>';

function buildTab() {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'hn-fw-tab';
  btn.setAttribute('aria-label', 'Open the fireworks show');
  btn.innerHTML = `${ROCKET_ICON}<span class="hn-fw-tab__label">Fireworks</span>`;
  // The show and its music load only when someone asks for them.
  btn.addEventListener('click', () => import('./new-year-show.js').then((m) => m.openShow(btn)));
  document.body.appendChild(btn);
}

function init() {
  if (!inSeason()) return;
  buildTab();
  // Clicking the page is motion people didn't ask for, so it stays off for
  // anyone who prefers less; the show is still one tap away.
  if (reducedMotion) return;
  document.addEventListener('click', onPageClick);
  // One rocket on the first page of a visit, so people discover it.
  try {
    if (!sessionStorage.getItem('hn-fw-hello')) {
      sessionStorage.setItem('hn-fw-hello', '1');
      setTimeout(() => launchRocket(window.innerWidth * rand(0.55, 0.8), window.innerHeight * rand(0.25, 0.4)), 900);
    }
  } catch {
    // Storage can be blocked; skip the hello.
  }
}

init();
