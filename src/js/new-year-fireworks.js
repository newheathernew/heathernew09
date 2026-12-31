// New Year fireworks, two ways (Dec 31 to Jan 7; ?fireworks forces it on).
//
// 1. On the page: click any empty spot and a rocket climbs from the bottom of
//    the screen and bursts there into brand-colour foil confetti. Glow doesn't
//    read on a light page, so the burst is foil instead of light.
// 2. The show: the tab at middle left opens a full-screen night sky with
//    glowing shells (peony, chrysanthemum, ring, willow, crossette, crackle,
//    palm) that fire on their own; clicking launches one to that spot.
//
// The show's look (fading trail canvas, additive light, burst flashes, a sky
// that lights up with the stars, shell recipes) is adapted from Caleb Miller's
// "Fireworks" pen, codepen.io/MillerTime/pen/XgpNwb (MIT). Rewritten small, in
// the brand colours, without its settings menu or sound.
//
// Self-contained on purpose: injected into every page by vite.config.ts, and
// the homepage does not load global.css, so it brings its own styles.
import '../css/new-year-fireworks.css';
import TEXT from './new-year-text.js';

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
// Brand colours as light, for the night sky.
const GLOW = ['#b2f81d', '#ff7500', '#1bb1a5', '#7ff3ff', '#f6b352', '#ffffff'];
const GOLD = '#ffc864';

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
// 2. The full-screen show
// ===========================================================================

const show = { el: null, canvas: null, ctx: null, W: 0, H: 0, stars: [], sparks: [], comets: [], flashes: [], frame: 0, last: 0, nextAuto: 0, opener: null };
const SKY = [4, 7, 18]; // night sky rgb
const sky = [...SKY];

function star(x, y, color, angle, speed, life, opts = {}) {
  const s = { x, y, px: x, py: y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, age: 0, life, color, drag: 1.4, gravity: 160, glitter: 0, glitterColor: GOLD, sparkT: 0, ...opts };
  show.stars.push(s);
  return s;
}

function spark(x, y, color, angle, speed, life) {
  show.sparks.push({ x, y, px: x, py: y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, age: 0, life, color });
}

// Shell recipes. Each bursts at (x, y) with a radius r.
const SHELLS = {
  peony(x, y, r) {
    const colors = Math.random() < 0.6 ? [pick(GLOW)] : [pick(GLOW), pick(GLOW)];
    const n = small ? 70 : 110;
    for (let i = 0; i < n; i++) star(x, y, colors[i % colors.length], (i / n) * TAU + rand(-0.05, 0.05), r * 1.4 * Math.sqrt(rand(0.55, 1)), rand(1.1, 1.5));
  },
  chrysanthemum(x, y, r) {
    const c = pick(GLOW);
    const n = small ? 60 : 95;
    for (let i = 0; i < n; i++) star(x, y, c, (i / n) * TAU, r * 1.4 * Math.sqrt(rand(0.6, 1)), rand(1.2, 1.6), { glitter: 0.05, glitterColor: Math.random() < 0.5 ? GOLD : '#ffffff' });
  },
  ring(x, y, r) {
    const c = pick(GLOW);
    const tilt = rand(0, Math.PI);
    const squash = rand(0.25, 1);
    const n = small ? 40 : 60;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const vx = Math.cos(a) * r * 1.4;
      const vy = Math.sin(a) * r * 1.4 * squash;
      star(x, y, c, Math.atan2(vy, vx) + tilt, Math.hypot(vx, vy), 1.3);
    }
    SHELLS.peony.call(null, x, y, r * 0.35);
  },
  willow(x, y, r) {
    const n = small ? 40 : 60;
    for (let i = 0; i < n; i++) star(x, y, GOLD, (i / n) * TAU, r * 1.3 * rand(0.7, 1), rand(2.6, 3.4), { drag: 2.2, gravity: 90, glitter: 0.04, glitterColor: GOLD });
  },
  crossette(x, y, r) {
    const c = pick(GLOW);
    const n = small ? 16 : 24;
    for (let i = 0; i < n; i++)
      star(x, y, c, (i / n) * TAU, r * 1.3, rand(0.7, 0.9), {
        onDeath: (s) => {
          const a0 = rand(0, Math.PI / 2);
          for (let k = 0; k < 4; k++) star(s.x, s.y, s.color, a0 + (k * Math.PI) / 2, r * 0.6, 0.6);
        },
      });
  },
  crackle(x, y, r) {
    const n = small ? 40 : 60;
    for (let i = 0; i < n; i++)
      star(x, y, GOLD, (i / n) * TAU, r * 1.3 * rand(0.7, 1), rand(0.7, 1), {
        onDeath: (s) => {
          for (let k = 0; k < 8; k++) spark(s.x, s.y, GOLD, rand(0, TAU), rand(40, 140), rand(0.2, 0.4));
        },
      });
  },
  palm(x, y, r) {
    const c = pick(GLOW);
    const n = 12;
    for (let i = 0; i < n; i++) star(x, y, c, (i / n) * TAU + rand(-0.1, 0.1), r * 1.5, rand(1.5, 1.9), { gravity: 200, glitter: 0.012, glitterColor: GOLD });
  },
};
const SHELL_NAMES = Object.keys(SHELLS);

function fireShell(x, y, name = pick(SHELL_NAMES)) {
  const from = x + rand(-30, 30);
  show.comets.push({ x0: from, y0: show.H + 10, x1: x, y1: y, x: from, y: show.H + 10, px: from, py: show.H + 10, t: 0, dur: rand(0.9, 1.3), name, color: pick(GLOW) });
}

function burstShell(c) {
  const r = Math.min(show.W, show.H) * rand(0.16, 0.26);
  SHELLS[c.name](c.x, c.y, r);
  show.flashes.push({ x: c.x, y: c.y, r: r * 1.1 });
}

// ---------------------------------------------------------------------------
// The message: Heather's dot-matrix HAPPY NEW YEAR, then a bigger 2027, light
// up like an LED sign about 5 s into the show (and every 40 s after). Dots pop
// on column by column with a few sparks, hold, then HAPPY NEW YEAR bursts into
// glitter and 2027 lights; 2027 finally falls away as gold willow sparks.
// Auto fire pauses while the words are up; clicks still launch.
// ---------------------------------------------------------------------------
const MSG_FIRST = 5; // s after opening
const MSG_EVERY = 40; // s between repeats
const SWEEP = 0.03; // s per column
const POP = 0.35; // s for a dot to pop on

function layoutText(d, fill, maxH) {
  // Size by the lit dots (plus one dot of margin), so phones get bigger text.
  const cs = d.lit.map((l) => l[0]);
  const rs = d.lit.map((l) => l[1]);
  const c0 = Math.min(...cs) - 1, c1 = Math.max(...cs) + 1;
  const r0 = Math.min(...rs) - 1, r1 = Math.max(...rs) + 1;
  const pitch = Math.min((show.W * fill) / (c1 - c0 + 1), (show.H * maxH) / (r1 - r0 + 1));
  const ox = show.W / 2 - ((c0 + c1) / 2) * pitch;
  const oy = show.H * 0.42 - ((r0 + r1) / 2) * pitch;
  const at = (c, r) => [ox + c * pitch, oy + r * pitch];
  return { d, pitch, at, c0, c1, r0, r1 };
}

function startMessage(t) {
  show.msg = {
    t0: t,
    hny: layoutText(TEXT.hny, 0.86, 0.6),
    year: layoutText(TEXT.year, 0.95, 0.62),
    popped: { hny: new Set(), year: new Set() },
    burst: false,
    fell: false,
  };
}

// Phase times relative to t0: words on, swap, 2027 off, done.
const HNY_HOLD = 49 * SWEEP + 2.6;
const YEAR_ON = HNY_HOLD + 0.35;
const YEAR_OFF = YEAR_ON + 49 * SWEEP + 3.2;
const MSG_END = YEAR_OFF + 1.2;

function drawWord(ctx, L, key, since, now) {
  const { d, pitch, at } = L;
  const popped = show.msg.popped[key];
  // Faint board of grid dots, inside the lit area only.
  ctx.fillStyle = `rgba(255,255,255,${0.1 * Math.min(1, since / 0.5)})`;
  const gr = Math.max(0.8, pitch * 0.07);
  for (let r = L.r0; r <= L.r1; r++)
    for (let c = L.c0; c <= L.c1; c++) {
      const [x, y] = at(c, r);
      ctx.fillRect(x - gr, y - gr, gr * 2, gr * 2);
    }
  const R = pitch * 0.39;
  for (const [c, r, ci] of d.lit) {
    const local = since - (c - L.c0) * SWEEP;
    if (local <= 0) continue;
    const [x, y] = at(c, r);
    const color = d.colors[ci];
    const id = c * 100 + r;
    if (!popped.has(id)) {
      popped.add(id);
      for (let k = 0; k < 2; k++) spark(x, y, color, rand(0, TAU), rand(40, 120), rand(0.25, 0.5));
    }
    const p = Math.min(1, local / POP);
    const scale = p < 1 ? Math.sin(p * Math.PI * 0.75) * 1.35 / Math.sin(Math.PI * 0.75) : 1;
    const twinkle = 0.85 + 0.15 * Math.sin(now * 3 + c * 0.45 + r);
    ctx.globalAlpha = Math.min(1, p * 2) * twinkle;
    ctx.shadowColor = color;
    ctx.shadowBlur = R * 1.6;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, R * Math.min(scale, 1.35), 0, TAU);
    ctx.fill();
    // A light sheen on each dot, like a bulb.
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(x - R * 0.28, y - R * 0.28, R * 0.32 * Math.min(scale, 1.35), 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function dissolve(L, mode) {
  const { d, at, pitch } = L;
  for (const [c, r, ci] of d.lit) {
    const [x, y] = at(c, r);
    if (mode === 'glitter') star(x, y, d.colors[ci], rand(0, TAU), rand(pitch * 1.5, pitch * 5), rand(0.8, 1.3), { drag: 2, gravity: 80, glitter: 0.12, glitterColor: '#ffffff' });
    else star(x, y, GOLD, rand(Math.PI * 0.35, Math.PI * 0.65), rand(10, 60), rand(2, 3), { drag: 2.2, gravity: 90, glitter: 0.06, glitterColor: GOLD });
  }
}

function tickMessage(now) {
  const t = now / 1000;
  const tctx = show.tctx;
  tctx.clearRect(0, 0, show.W, show.H);
  if (!show.msg) {
    if (t >= show.nextMsg) startMessage(t);
    else return;
  }
  const m = show.msg;
  const since = t - m.t0;
  if (since < HNY_HOLD) drawWord(tctx, m.hny, 'hny', since, t);
  else if (!m.burst) {
    m.burst = true;
    dissolve(m.hny, 'glitter');
  }
  if (since >= YEAR_ON && since < YEAR_OFF) drawWord(tctx, m.year, 'year', since - YEAR_ON, t);
  else if (since >= YEAR_OFF && !m.fell) {
    m.fell = true;
    dissolve(m.year, 'willow');
  }
  if (since >= MSG_END) {
    show.msg = null;
    show.nextMsg = t + MSG_EVERY;
    show.nextAuto = now + 600;
  }
}

function autoFire(now) {
  if (show.msg || now / 1000 > show.nextMsg - 0.6) return; // quiet while the words are up
  if (now < show.nextAuto) return;
  const roll = Math.random();
  const spot = () => [rand(show.W * 0.15, show.W * 0.85), rand(show.H * 0.12, show.H * 0.5)];
  if (roll < 0.12) {
    // Small finale: a quick barrage across the sky.
    for (let i = 0; i < 7; i++) setTimeout(() => show.el && fireShell(...spot(), pick(['peony', 'chrysanthemum', 'crackle'])), i * 140);
    show.nextAuto = now + 4200;
  } else if (roll < 0.4) {
    fireShell(show.W * rand(0.2, 0.4), rand(show.H * 0.15, show.H * 0.45));
    setTimeout(() => show.el && fireShell(show.W * rand(0.6, 0.8), rand(show.H * 0.15, show.H * 0.45)), 120);
    show.nextAuto = now + rand(2200, 3000);
  } else {
    fireShell(...spot());
    show.nextAuto = now + rand(1300, 2200);
  }
}

function tickShow(now) {
  const dt = Math.min(0.05, (now - show.last) / 1000);
  show.last = now;
  const { ctx, W, H } = show;
  autoFire(now);
  tickMessage(now);

  // Fade what's there instead of clearing: that leaves the light trails.
  ctx.globalCompositeOperation = 'source-over';
  // Fade toward black; the canvas blends with 'lighten' over the sky colour
  // behind it, so faint leftovers vanish instead of leaving a haze.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
  ctx.fillRect(0, 0, W, H);

  for (const f of show.flashes) {
    const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
    g.addColorStop(0.02, 'rgba(255,255,255,0.9)');
    g.addColorStop(0.15, 'rgba(255,170,60,0.22)');
    g.addColorStop(1, 'rgba(255,140,40,0)');
    ctx.fillStyle = g;
    ctx.fillRect(f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
  }
  show.flashes = [];
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';

  show.comets = show.comets.filter((c) => {
    c.t += dt / c.dur;
    const e = 1 - Math.pow(1 - Math.min(1, c.t), 2.4);
    c.px = c.x;
    c.py = c.y;
    c.x = c.x0 + (c.x1 - c.x0) * e;
    c.y = c.y0 + (c.y1 - c.y0) * e;
    spark(c.x, c.y, GOLD, rand(Math.PI * 0.3, Math.PI * 0.7), rand(20, 80), rand(0.2, 0.45));
    ctx.strokeStyle = c.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(c.px, c.py);
    ctx.lineTo(c.x, c.y);
    ctx.stroke();
    if (c.t >= 1) {
      burstShell(c);
      return false;
    }
    return true;
  });

  const dead = [];
  let lit = 0;
  const glow = [0, 0, 0];
  show.stars = show.stars.filter((s) => {
    s.age += dt;
    if (s.age >= s.life) {
      dead.push(s);
      return false;
    }
    const k = Math.exp(-s.drag * dt);
    s.vy += s.gravity * dt;
    s.vx *= k;
    s.vy *= k;
    s.px = s.x;
    s.py = s.y;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.glitter) {
      s.sparkT -= dt;
      while (s.sparkT < 0) {
        s.sparkT += s.glitter;
        spark(s.x, s.y, s.glitterColor, rand(0, TAU), rand(10, 60), rand(0.3, 0.8));
      }
    }
    const fade = Math.min(1, (s.life - s.age) / 0.35);
    ctx.globalAlpha = fade;
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(s.px, s.py);
    ctx.lineTo(s.x, s.y);
    ctx.stroke();
    // A white-hot core on top.
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 1;
    ctx.stroke();
    lit++;
    const n = parseInt(s.color.slice(1), 16);
    glow[0] += n >> 16;
    glow[1] += (n >> 8) & 255;
    glow[2] += n & 255;
    return true;
  });
  for (const s of dead) s.onDeath?.(s);

  ctx.lineWidth = 1;
  show.sparks = show.sparks.filter((p) => {
    p.age += dt;
    const k = Math.exp(-5 * dt);
    p.vy += 120 * dt;
    p.vx *= k;
    p.vy *= k;
    p.px = p.x;
    p.py = p.y;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.strokeStyle = p.color;
    ctx.beginPath();
    ctx.moveTo(p.px, p.py);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    return p.age < p.life;
  });
  ctx.globalAlpha = 1;

  // The sky takes on a little of the stars' colour while they burn.
  const intensity = Math.pow(Math.min(1, lit / 400), 0.4);
  const top = Math.max(1, ...glow);
  for (let i = 0; i < 3; i++) {
    const target = SKY[i] + (glow[i] / top) * 26 * intensity;
    sky[i] += (target - sky[i]) * Math.min(1, dt * 6);
  }
  show.el.style.backgroundColor = `rgb(${sky[0] | 0}, ${sky[1] | 0}, ${sky[2] | 0})`;

  show.frame = requestAnimationFrame(tickShow);
}

function openShow(opener) {
  if (show.el) return;
  show.opener = opener;
  const el = document.createElement('div');
  el.className = 'hn-fw-show';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', 'Fireworks show: Happy New Year, 2027');
  el.innerHTML =
    '<canvas aria-hidden="true"></canvas>' +
    '<canvas class="hn-fw-show__text" aria-hidden="true"></canvas>' +
    '<button type="button" class="hn-fw-show__close">Close</button>' +
    '<p class="hn-fw-show__hint">Click anywhere to launch one. Happy New Year!</p>';
  document.body.appendChild(el);
  document.documentElement.classList.add('hn-fw-locked');
  show.el = el;
  show.canvas = el.querySelector('canvas');
  show.tcanvas = el.querySelector('.hn-fw-show__text');
  show.tctx = show.tcanvas.getContext('2d');
  fitCanvas(show.tcanvas, show.tctx);
  show.msg = null;
  show.nextMsg = performance.now() / 1000 + MSG_FIRST;
  show.ctx = show.canvas.getContext('2d');
  [show.W, show.H] = fitCanvas(show.canvas, show.ctx);
  show.stars = [];
  show.sparks = [];
  show.comets = [];
  sky.splice(0, 3, ...SKY);
  const close = el.querySelector('.hn-fw-show__close');
  close.addEventListener('click', closeShow);
  show.canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault(); // keep focus on Close, so Esc and Tab still land here
    fireShell(e.clientX, e.clientY);
  });
  document.addEventListener('keydown', onShowKey);
  window.addEventListener('resize', resizeShow);
  close.focus();
  fireShell(show.W / 2, show.H * 0.3, 'chrysanthemum');
  show.nextAuto = performance.now() + 1600;
  show.last = performance.now();
  show.frame = requestAnimationFrame(tickShow);
}

function onShowKey(e) {
  if (e.key === 'Escape') closeShow();
  if (e.key === 'Tab') {
    e.preventDefault(); // the close button is the only stop
    show.el.querySelector('.hn-fw-show__close').focus();
  }
}

function resizeShow() {
  if (!show.el) return;
  [show.W, show.H] = fitCanvas(show.canvas, show.ctx);
  fitCanvas(show.tcanvas, show.tctx);
  if (show.msg) {
    show.msg.hny = layoutText(TEXT.hny, 0.86, 0.6);
    show.msg.year = layoutText(TEXT.year, 0.95, 0.62);
  }
}

function closeShow() {
  if (!show.el) return;
  cancelAnimationFrame(show.frame);
  window.removeEventListener('resize', resizeShow);
  document.removeEventListener('keydown', onShowKey);
  show.el.remove();
  show.el = null;
  document.documentElement.classList.remove('hn-fw-locked');
  show.opener?.focus();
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
  btn.addEventListener('click', () => openShow(btn));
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
