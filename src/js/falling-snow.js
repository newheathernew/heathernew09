// Seasonal glass snow with a fixed on/off tab at middle left.
// Two kinds of flake: glass snowflakes in several crystal shapes that bend and
// split whatever is behind them into red, green and blue, and many small
// frosted specks for density. Flakes fall under gravity and air drag, are
// pushed around by a shifting wind with occasional gusts, spin in response to
// that push, then drift into the footer and melt.
// The RGB split needs an SVG filter as a backdrop-filter, which only
// Chromium supports; Safari and Firefox get a frosted blur instead.
// Self-contained on purpose: injected into every page by vite.config.ts, and
// the homepage does not load global.css, so it brings its own styles.
import '../css/falling-snow.css';

// Months the effect runs (0 = Jan). December only, so it retires itself.
const SEASON_MONTHS = [11];
const STORAGE_KEY = 'hn-snow';
const small = window.innerWidth < 640;

const START = { glass: small ? 3 : 5, speck: small ? 18 : 40 };
const MAX_AIRBORNE = { glass: small ? 5 : 12, speck: small ? 40 : 90 };
const DROP_EVERY = [120, 320]; // ms between new flakes
const GLASS_SHARE = 0.12; // share of new flakes that are glass
const REST = [30000, 55000]; // ms a flake lies in the drift before melting
const MELT_MS = 3500; // matches the CSS opacity transition
const MAX_PILE = small ? 90 : 180;
const COLUMN = 10;
const GLASS_SIZES = small ? [52, 64] : [64, 80, 96]; // one SVG filter per size and shape

const GRAVITY = 260; // px/s²; drag caps each flake at its own terminal speed

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const chromium = !!navigator.userAgentData?.brands?.some((b) => b.brand === 'Chromium');

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const rand = (min, max) => min + Math.random() * (max - min);

// ---------------------------------------------------------------------------
// Crystal shapes. Each is a hub plus one arm made of pieces in a 100x100 box,
// repeated six times. Pieces: ['r', cx, cy, w, h, rot, radius] rounded rect,
// ['c', cx, cy, r] circle. The arm points up from the centre.
// The same geometry feeds the clipPath (glass outline), the displacement map
// (bevelled edges) and the frost overlay (tint, shine, rim).
// ---------------------------------------------------------------------------
const SHAPES = {
  // Classic stellar dendrite: two pairs of swept branches.
  stellar: {
    hub: ['c', 9],
    arm: [
      ['r', 0, -25, 9, 48, 0, 4.5],
      ['r', -6.5, -25, 5.5, 17, -55, 2.75],
      ['r', 6.5, -25, 5.5, 17, 55, 2.75],
      ['r', -5, -37, 5, 11, -55, 2.5],
      ['r', 5, -37, 5, 11, 55, 2.5],
    ],
  },
  // Fernlike: three short branch pairs climbing the arm.
  fern: {
    hub: ['hex', 9],
    arm: [
      ['r', 0, -25, 7, 48, 0, 3.5],
      ['r', -5, -17, 4.5, 12, -60, 2.25],
      ['r', 5, -17, 4.5, 12, 60, 2.25],
      ['r', -5, -27, 4.5, 13, -60, 2.25],
      ['r', 5, -27, 4.5, 13, 60, 2.25],
      ['r', -4, -37, 4, 9, -60, 2],
      ['r', 4, -37, 4, 9, 60, 2],
    ],
  },
  // Sector plate: a hexagonal centre with paddle-shaped tips.
  plate: {
    hub: ['hex', 16],
    arm: [
      ['r', 0, -28, 8, 36, 0, 4],
      ['r', 0, -40, 15, 14, 0, 4],
    ],
  },
  // Simple star: plain arms with a bead at each tip and one at mid-arm.
  star: {
    hub: ['c', 8],
    arm: [
      ['r', 0, -24, 8, 44, 0, 4],
      ['c', 0, -26, 6],
      ['c', 0, -43, 5.5],
    ],
  },
  // Needle cross: thin arms crossed by a short bar near the tip.
  needle: {
    hub: ['hex', 11],
    arm: [
      ['r', 0, -25, 6, 48, 0, 3],
      ['r', 0, -34, 18, 5, 0, 2.5],
      ['r', 0, -21, 12, 4.5, 0, 2.25],
    ],
  },
};
const SHAPE_NAMES = Object.keys(SHAPES);
const ARMS = [0, 60, 120, 180, 240, 300];

function hexPoints(r) {
  return Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i + Math.PI / 6;
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
}

function shapeSvg(name, scale, extra = '') {
  const { hub, arm } = SHAPES[name];
  const pre = scale !== 1 ? `scale(${scale}) ` : '';
  const hubEl =
    hub[0] === 'hex'
      ? `<polygon transform="${pre}translate(50 50)" points="${hexPoints(hub[1]).join(' ')}" ${extra}/>`
      : `<circle transform="${pre}translate(50 50)" r="${hub[1]}" ${extra}/>`;
  const pieces = ARMS.flatMap((a) =>
    arm.map((p) => {
      if (p[0] === 'c') {
        const [, cx, cy, r] = p;
        return `<circle transform="${pre}translate(50 50) rotate(${a}) translate(${cx} ${cy})" r="${r}" ${extra}/>`;
      }
      const [, cx, cy, w, h, rot, r] = p;
      return `<rect transform="${pre}translate(50 50) rotate(${a}) translate(${cx} ${cy}) rotate(${rot})" x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${r}" ${extra}/>`;
    })
  );
  return hubEl + pieces.join('');
}

function drawShape(ctx, name, size) {
  const { hub, arm } = SHAPES[name];
  ctx.save();
  ctx.scale(size / 100, size / 100);
  ctx.translate(50, 50);
  ctx.beginPath();
  if (hub[0] === 'hex') {
    hexPoints(hub[1]).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
  } else {
    ctx.arc(0, 0, hub[1], 0, Math.PI * 2);
  }
  ctx.fill();
  for (const a of ARMS) {
    for (const p of arm) {
      ctx.save();
      ctx.rotate((a * Math.PI) / 180);
      ctx.beginPath();
      if (p[0] === 'c') {
        ctx.arc(p[1], p[2], p[3], 0, Math.PI * 2);
      } else {
        const [, cx, cy, w, h, rot, r] = p;
        ctx.translate(cx, cy);
        ctx.rotate((rot * Math.PI) / 180);
        ctx.roundRect(-w / 2, -h / 2, w, h, r);
      }
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
}

// Blur the silhouette into a height field; its slope becomes the push
// direction, so the bend is strongest on the bevels and calm mid-arm.
function lensMap(name, size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, size, size);
  ctx.filter = `blur(${(size * 0.025).toFixed(1)}px)`;
  ctx.fillStyle = '#fff';
  drawShape(ctx, name, size);
  const h = ctx.getImageData(0, 0, size, size).data;
  const clamp = (v) => Math.min(Math.max(v, 0), size - 1);
  const at = (x, y) => h[(clamp(y) * size + clamp(x)) * 4];
  const gx = new Float32Array(size * size);
  const gy = new Float32Array(size * size);
  let max = 1;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      gx[i] = at(x + 1, y) - at(x - 1, y);
      gy[i] = at(x, y + 1) - at(x, y - 1);
      max = Math.max(max, Math.abs(gx[i]), Math.abs(gy[i]));
    }
  }
  const out = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    out.data[i * 4] = 128 + (gx[i] / max) * 127;
    out.data[i * 4 + 1] = 128 + (gy[i] / max) * 127;
    out.data[i * 4 + 2] = 128;
    out.data[i * 4 + 3] = 255;
  }
  ctx.filter = 'none';
  ctx.putImageData(out, 0, 0);
  return c.toDataURL();
}

// Each colour channel is displaced by a different amount, then the three are
// screened back together: type behind the edges splits into R, G and B.
const CHANNELS = [
  ['r', '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0', 1],
  ['g', '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0', 1.45],
  ['b', '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0', 1.9],
];

function lensFilter(name, size) {
  const scale = size * 0.16;
  const parts = CHANNELS.map(
    ([ch, matrix, mult]) =>
      `<feDisplacementMap in="SourceGraphic" in2="map" scale="${(scale * mult).toFixed(1)}" xChannelSelector="R" yChannelSelector="G" result="d${ch}"/>` +
      `<feColorMatrix in="d${ch}" type="matrix" values="${matrix}" result="${ch}"/>`
  ).join('');
  return `<filter id="hn-snow-lens-${name}-${size}" x="0" y="0" width="${size}" height="${size}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
    <feImage href="${lensMap(name, size)}" x="0" y="0" width="${size}" height="${size}" preserveAspectRatio="none" result="map"/>
    ${parts}
    <feBlend in="r" in2="g" mode="screen" result="rg"/>
    <feBlend in="rg" in2="b" mode="screen"/>
  </filter>`;
}

function buildDefs() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'hn-snow-defs');
  const lenses = chromium
    ? SHAPE_NAMES.flatMap((n) => GLASS_SIZES.map((s) => lensFilter(n, s))).join('')
    : '';
  const clips = SHAPE_NAMES.map(
    (n) =>
      `<clipPath id="hn-snow-clip-${n}" clipPathUnits="objectBoundingBox">${shapeSvg(n, 0.01)}</clipPath>`
  ).join('');
  // Rim: the outline's inner edge in blue-grey, a white shine on the top-left
  // edges, and a faint icy tint, so the flake reads on plain white.
  svg.innerHTML = `${lenses}${clips}
    <filter id="hn-snow-rim" x="-5%" y="-5%" width="110%" height="110%">
      <feMorphology in="SourceAlpha" operator="erode" radius="1.4" result="inner"/>
      <feComposite in="SourceAlpha" in2="inner" operator="out" result="edge"/>
      <feFlood flood-color="#4a6f94" flood-opacity="0.6"/>
      <feComposite in2="edge" operator="in" result="rim"/>
      <feOffset in="inner" dx="-1.2" dy="-1.2" result="shifted"/>
      <feComposite in="inner" in2="shifted" operator="out" result="lit"/>
      <feFlood flood-color="#fff" flood-opacity="0.95"/>
      <feComposite in2="lit" operator="in" result="shine"/>
      <feFlood flood-color="#dcebf7" flood-opacity="0.25"/>
      <feComposite in2="inner" operator="in" result="tint"/>
      <feMerge><feMergeNode in="tint"/><feMergeNode in="shine"/><feMergeNode in="rim"/></feMerge>
    </filter>`;
  document.body.appendChild(svg);
  return svg;
}

const FROST = Object.fromEntries(
  SHAPE_NAMES.map((n) => [
    n,
    `<svg class="hn-flake__frost" viewBox="0 0 100 100" aria-hidden="true"><g filter="url(#hn-snow-rim)" fill="#000">${shapeSvg(n, 1)}</g></svg>`,
  ])
);

// ---------------------------------------------------------------------------
// Wind: a slow drift that wanders left and right, plus gusts that build and
// die away every so often, plus local turbulence that varies with height so
// neighbouring flakes don't move in lockstep.
// ---------------------------------------------------------------------------
const gust = { strength: 0, target: 0, nextAt: 0 };

function updateGust(now, dt) {
  if (now >= gust.nextAt) {
    gust.target = rand(60, 140) * (Math.random() < 0.5 ? -1 : 1);
    gust.nextAt = now + rand(7000, 15000);
    setTimeout(() => (gust.target = 0), rand(1800, 3500)); // gusts blow out
  }
  // Ease toward the target: gusts rise and fall, never snap.
  gust.strength += (gust.target - gust.strength) * Math.min(dt * 0.9, 1);
}

function windAt(x, y, t) {
  const drift = 22 * Math.sin(t * 0.11) + 12 * Math.sin(t * 0.29 + 1.7);
  const turbulence =
    16 * Math.sin(y * 0.006 + t * 0.8 + x * 0.003) + 8 * Math.sin(y * 0.017 - t * 1.6);
  return drift + turbulence + gust.strength;
}

// ---------------------------------------------------------------------------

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

// The cursor (or a focused link) pushes snow aside so it never hides what the
// reader is about to click. Page coordinates, so it lines up with the flakes.
const REPEL_R = small ? 70 : 110;
const pointer = { x: 0, y: 0, active: false };
function aimAt(x, y) {
  pointer.x = x;
  pointer.y = y;
  pointer.active = true;
}
function onPointerMove(e) {
  aimAt(e.pageX, e.pageY);
}
function onPointerOut(e) {
  if (!e.relatedTarget) pointer.active = false;
}
function onFocusIn(e) {
  const r = e.target.getBoundingClientRect ? e.target.getBoundingClientRect() : null;
  if (r && r.width) aimAt(r.left + r.width / 2 + window.scrollX, r.top + r.height / 2 + window.scrollY);
}

let stage = null;
let defs = null;
let airborne = [];
let pile = [];
let heights = [];
let docHeight = 0;
let frame = 0;
let last = 0;
let clock = 0;
let dropTimer = 0;

function measure() {
  stage.style.height = '0px';
  docHeight = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
  stage.style.height = `${docHeight}px`;
}

function count(kind) {
  return airborne.filter((f) => f.kind === kind).length;
}

function makeFlake(kind) {
  const el = document.createElement('div');
  let size;
  if (kind === 'glass') {
    size = pick(GLASS_SIZES);
    const shape = pick(SHAPE_NAMES);
    el.className = `hn-flake hn-flake--glass${chromium ? ' is-lens' : ''}`;
    el.style.setProperty('--clip', `url(#hn-snow-clip-${shape})`);
    if (chromium) el.style.setProperty('--lens', `url(#hn-snow-lens-${shape}-${size})`);
    el.innerHTML = FROST[shape];
  } else {
    size = rand(7, 16) * (small ? 0.85 : 1);
    el.className = 'hn-flake hn-flake--speck';
  }
  el.style.width = el.style.height = `${size}px`;
  stage.appendChild(el);
  return { el, kind, size };
}

function launch(f, scatter) {
  const top = window.scrollY;
  f.x = rand(-f.size, window.innerWidth);
  f.y = scatter
    ? top + rand(-window.innerHeight * 0.3, window.innerHeight * 0.9)
    : top - rand(f.size, 200);
  // Terminal speed: big open crystals have lots of drag for their weight and
  // fall slowly; small dense specks fall faster.
  f.vt = f.kind === 'glass' ? rand(38, 58) * (80 / f.size) ** 0.35 : rand(45, 85);
  // How quickly the flake picks up the wind's speed (light ones respond fast).
  f.grip = f.kind === 'glass' ? rand(0.7, 1.2) : rand(1.6, 2.6);
  f.vx = 0;
  f.vy = scatter ? f.vt : rand(0, f.vt * 0.5);
  // Every crystal has a slight natural twist from its asymmetry.
  f.bias = f.kind === 'glass' ? rand(15, 45) * (Math.random() < 0.5 ? -1 : 1) : 0;
  f.omega = f.bias;
  f.angle = rand(0, 360);
  f.phase = rand(0, Math.PI * 2);
  f.flutter = rand(0.6, 1.4); // oscillations per second while falling
}

// One physics step. Gravity pulls down; quadratic drag means the flake settles
// at its terminal speed. Horizontally it is dragged toward the local wind. A
// flat crystal sideslips as it rocks, and the wind pushing past it twists it.
function step(f, dt) {
  const wind = windAt(f.x, f.y, clock);
  const drag = GRAVITY / (f.vt * f.vt);
  f.vy += (GRAVITY - drag * f.vy * Math.abs(f.vy)) * dt;
  f.vx += (wind - f.vx) * f.grip * dt;

  if (pointer.active) {
    const dx = f.x + f.size / 2 - pointer.x;
    const dy = f.y + f.size / 2 - pointer.y;
    const d = Math.hypot(dx, dy);
    if (d < REPEL_R && d > 0.1) {
      const push = (1 - d / REPEL_R) * 1600;
      f.vx += (dx / d) * push * dt;
      f.vy += (dy / d) * push * dt * 0.6;
    }
  }

  f.phase += f.flutter * Math.PI * 2 * dt;
  const rock = Math.sin(f.phase);
  const slip = rock * (f.kind === 'glass' ? 26 : 10); // side-to-side glide
  const lift = Math.abs(Math.cos(f.phase)) * (f.kind === 'glass' ? 10 : 4); // brief hang at each turn

  f.x += (f.vx + slip) * dt;
  f.y += (f.vy - lift) * dt;

  if (f.kind === 'glass') {
    // Torque from relative wind plus the rocking motion; angular drag relaxes
    // it back toward the crystal's own slow twist.
    const relWind = wind - f.vx;
    const torque = relWind * 2.2 + rock * 30;
    f.omega += (torque + (f.bias - f.omega) * 1.4) * dt;
    f.angle += f.omega * dt;
  }

  // Wrap around the sides so gusts don't sweep the screen empty.
  const w = window.innerWidth;
  if (f.x > w + f.size) f.x = -f.size;
  else if (f.x < -f.size * 2) f.x = w;
}

function columnsFor(x, size) {
  const a = Math.max(0, Math.floor(x / COLUMN));
  const b = Math.min(heights.length - 1, Math.floor((x + size) / COLUMN));
  return [a, b];
}

function pileTop(x, size) {
  const [a, b] = columnsFor(x, size);
  let max = 0;
  for (let i = a; i <= b; i++) max = Math.max(max, heights[i] || 0);
  return max;
}

// Glass rests half sunk in the drift; specks pack tight.
const raiseBy = (f) => (f.kind === 'glass' ? f.size * 0.22 : f.size * 0.55);

function placeSettled(s) {
  const x = s.xFrac * window.innerWidth + (s.ox || 0);
  const y = docHeight - s.lift - s.size + (s.oy || 0);
  s.el.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0) rotate(${s.angle}deg)`;
}

// Settled flakes slide away from the cursor and drift back once it leaves.
function nudgePile(dt) {
  const w = window.innerWidth;
  const ease = Math.min(1, dt * 9);
  for (const s of pile) {
    let tx = 0;
    let ty = 0;
    if (pointer.active) {
      const dx = s.xFrac * w + s.size / 2 - pointer.x;
      const dy = docHeight - s.lift - s.size / 2 - pointer.y;
      const d = Math.hypot(dx, dy);
      if (d < REPEL_R) {
        const away = (REPEL_R - d) * 1.1;
        const nx = d > 0.1 ? dx / d : 1;
        const ny = d > 0.1 ? dy / d : 0;
        tx = nx * away;
        ty = Math.min(ny * away, s.lift); // never shove a flake below the page
      }
    }
    const ox = (s.ox || 0) + (tx - (s.ox || 0)) * ease;
    const oy = (s.oy || 0) + (ty - (s.oy || 0)) * ease;
    if (Math.abs(ox - (s.ox || 0)) > 0.2 || Math.abs(oy - (s.oy || 0)) > 0.2) {
      s.ox = ox;
      s.oy = oy;
      placeSettled(s);
    }
  }
}

function settle(f, x, meltAt = performance.now() + rand(...REST)) {
  x = Math.min(Math.max(x, 0), window.innerWidth - f.size);
  const lift = pileTop(x, f.size);
  const [a, b] = columnsFor(x, f.size);
  for (let i = a; i <= b; i++) heights[i] = lift + raiseBy(f);
  const s = {
    el: f.el,
    kind: f.kind,
    size: f.size,
    xFrac: x / window.innerWidth,
    lift,
    angle: f.angle,
    meltAt,
  };
  s.el.classList.add('is-settled');
  pile.push(s);
  placeSettled(s);
  const waiting = pile.filter((p) => !p.melting);
  if (waiting.length > MAX_PILE) waiting[0].meltAt = Math.min(waiting[0].meltAt, performance.now());
}

function rebuildHeights() {
  heights = new Array(Math.ceil(window.innerWidth / COLUMN) + 1).fill(0);
  for (const s of pile) {
    if (s.melting) continue;
    const [a, b] = columnsFor(s.xFrac * window.innerWidth, s.size);
    for (let i = a; i <= b; i++) heights[i] = Math.max(heights[i], s.lift + raiseBy(s));
  }
}

function melt(now) {
  let changed = false;
  for (let i = pile.length - 1; i >= 0; i--) {
    const s = pile[i];
    if (!s.melting && now >= s.meltAt) {
      s.melting = true;
      s.el.classList.add('is-melting');
      changed = true;
    } else if (s.melting && now >= s.meltAt + MELT_MS) {
      s.el.remove();
      pile.splice(i, 1);
    }
  }
  if (changed) rebuildHeights();
}

function drop(kind, scatter) {
  if (!stage || count(kind) >= MAX_AIRBORNE[kind]) return;
  const f = makeFlake(kind);
  launch(f, scatter);
  airborne.push(f);
}

function scheduleDrop() {
  dropTimer = setTimeout(
    () => {
      if (!document.hidden) drop(Math.random() < GLASS_SHARE ? 'glass' : 'speck', false);
      scheduleDrop();
    },
    rand(...DROP_EVERY)
  );
}

function tick(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  clock += dt;
  updateGust(now, dt);
  const viewBottom = window.scrollY + window.innerHeight;

  for (let i = airborne.length - 1; i >= 0; i--) {
    const f = airborne[i];
    step(f, dt);
    const floor = docHeight - pileTop(f.x, f.size) - f.size;

    // Out-of-view flakes skip the long trip and join the drift directly.
    if (f.y >= floor || f.y > viewBottom + 40) {
      settle(f, f.x);
      airborne.splice(i, 1);
      continue;
    }
    if (f.y < window.scrollY - 400) launch(f, false);
    // Whole pixels keep the lens filter from re-rasterising on sub-pixel moves.
    f.el.style.transform = `translate3d(${Math.round(f.x)}px, ${Math.round(f.y)}px, 0) rotate(${f.angle.toFixed(1)}deg)`;
  }
  melt(now);
  nudgePile(dt);
  frame = requestAnimationFrame(tick);
}

function onResize() {
  if (!stage) return;
  measure();
  heights = new Array(Math.ceil(window.innerWidth / COLUMN) + 1).fill(0);
  const settled = pile;
  pile = [];
  for (const s of settled) {
    if (s.melting) pile.push(s);
    else settle(s, s.xFrac * window.innerWidth, s.meltAt);
  }
}

let resizeTimer;
function queueResize() {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(onResize, 150);
}

function start() {
  if (stage) return;
  defs = buildDefs();
  stage = document.createElement('div');
  stage.className = 'hn-snow';
  stage.setAttribute('aria-hidden', 'true');
  document.body.appendChild(stage);
  measure();
  heights = new Array(Math.ceil(window.innerWidth / COLUMN) + 1).fill(0);
  airborne = [];
  gust.nextAt = performance.now() + rand(4000, 8000);
  for (let i = 0; i < START.glass; i++) drop('glass', true);
  for (let i = 0; i < START.speck; i++) drop('speck', true);
  scheduleDrop();
  last = performance.now();
  frame = requestAnimationFrame(tick);
  window.addEventListener('resize', queueResize);
  window.addEventListener('load', queueResize);
  document.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('pointerdown', onPointerMove, { passive: true });
  document.addEventListener('pointerout', onPointerOut);
  document.addEventListener('focusin', onFocusIn);
}

function stop() {
  cancelAnimationFrame(frame);
  clearTimeout(dropTimer);
  window.removeEventListener('resize', queueResize);
  document.removeEventListener('pointermove', onPointerMove);
  document.removeEventListener('pointerdown', onPointerMove);
  document.removeEventListener('pointerout', onPointerOut);
  document.removeEventListener('focusin', onFocusIn);
  stage?.remove();
  defs?.remove();
  stage = defs = null;
  airborne = [];
  pile = [];
}

const FLAKE_ICON =
  '<svg viewBox="-50 -50 100 100" aria-hidden="true" focusable="false">' +
  [0, 60, 120]
    .map(
      (a) =>
        `<g transform="rotate(${a})"><path d="M0 -40V40M0 -26 -11 -36M0 -26 11 -36M0 26 -11 36M0 26 11 36"/></g>`
    )
    .join('') +
  '</svg>';

function buildToggle(on) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'hn-snow-toggle';
  btn.innerHTML = `${FLAKE_ICON}<span class="hn-snow-toggle__label"></span>`;
  const label = btn.querySelector('.hn-snow-toggle__label');
  const render = (state) => {
    btn.setAttribute('aria-pressed', String(state));
    btn.setAttribute('aria-label', state ? 'Turn off falling snow' : 'Turn on falling snow');
    label.textContent = state ? 'Snow off' : 'Snow on';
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
  // A page can keep its snow all year with <body data-snow="always">
  // (the Christmas sweater field note does); everywhere else it's December only,
  // and New Year's Eve belongs to the fireworks (new-year-fireworks.js).
  const always = document.body.dataset.snow === 'always';
  const today = new Date();
  if (!always && !SEASON_MONTHS.includes(today.getMonth())) return;
  if (!always && today.getMonth() === 11 && today.getDate() === 31) return;
  const on = savedOn();
  buildToggle(on);
  if (on) start();

  document.addEventListener('visibilitychange', () => {
    if (!stage) return;
    if (document.hidden) cancelAnimationFrame(frame);
    else {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  });
}

init();
