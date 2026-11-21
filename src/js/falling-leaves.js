// Seasonal falling leaves with a fixed on/off tab at middle left.
// Every leaf is an unmarked link to a page on the site. A new leaf drops
// every few seconds, settles in the footer, and slowly fades away.
// Self-contained on purpose: injected into every page by vite.config.ts, and
// the homepage does not load global.css, so it brings its own styles.
// No physics library: a column heightmap is enough to stack leaves.
import '../css/falling-leaves.css';

// Months the effect runs (0 = Jan). November only, so it retires itself.
const SEASON_MONTHS = [10];
const STORAGE_KEY = 'hn-leaves';
const small = window.innerWidth < 640;
const START_LEAVES = small ? 10 : 18; // already falling when the page opens
const MAX_AIRBORNE = small ? 16 : 28;
const DROP_EVERY = [350, 900]; // ms between new leaves
const REST = [40000, 70000]; // ms a leaf lies in the footer before fading
const FADE_MS = 4000; // matches the CSS opacity transition
const MAX_PILE = small ? 60 : 120; // past this, the oldest fade early
const COLUMN = 12; // heightmap column width in px

// Indexed pages only; noindex tools and drafts stay out of the rotation.
const PAGES = [
  '/work/biomarin.html',
  '/work/built-26.html',
  '/work/built-different.html',
  '/work/decision-tree.html',
  '/work/elanco.html',
  '/work/generative-portrait-wall.html',
  '/work/hotspot.html',
  '/work/parasite-hunter.html',
  '/work/roller-derby.html',
  '/work/subway.html',
  '/field-notes/',
  '/field-notes/grace-morning-practice.html',
  '/field-notes/skate-mouse.html',
  '/about.html',
].filter((url) => url !== location.pathname);

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const PALETTES = [
  { primary: '#D9381E', secondary: '#B02510', vein: '#F5F2EB' },
  { primary: '#EA580C', secondary: '#C2410C', vein: '#FFF7ED' },
  { primary: '#F97316', secondary: '#EA580C', vein: '#141413' },
  { primary: '#F59E0B', secondary: '#D97706', vein: '#141413' },
  { primary: '#EAB308', secondary: '#CA8A04', vein: '#141413' },
  { primary: '#DC2626', secondary: '#991B1B', vein: '#FEF2F2' },
  { primary: '#B91C1C', secondary: '#7F1D1D', vein: '#FDE68A' },
];

// Geometric leaves: split birch, angular maple, ginkgo fan, diamond elm, aspen.
const SHAPES = [
  (p) =>
    `<svg viewBox="0 0 64 80"><path d="M32 4C14 18 10 46 32 68Z" fill="${p.primary}"/><path d="M32 4C50 18 54 46 32 68Z" fill="${p.secondary}"/><path d="M32 14V78M32 28 21 21M32 42 44 34M32 54 20 47" stroke="${p.vein}" stroke-width="1.8"/></svg>`,
  (p) =>
    `<svg viewBox="0 0 76 76"><polygon points="38,4 48,22 68,18 56,36 72,48 50,52 52,62 38,56" fill="${p.secondary}"/><polygon points="38,4 28,22 8,18 20,36 4,48 26,52 24,62 38,56" fill="${p.primary}"/><path d="M38 16V74M38 42 20 36M38 42 56 36" stroke="${p.vein}" stroke-width="2"/></svg>`,
  (p) =>
    `<svg viewBox="0 0 72 72"><path d="M36 56 8 26A36 36 0 0 1 34 8L36 24 38 8A36 36 0 0 1 64 26Z" fill="${p.primary}"/><path d="M36 56V24L38 8A36 36 0 0 1 64 26Z" fill="${p.secondary}"/><path d="M36 52V70M36 54 22 24M36 54 50 24" stroke="${p.vein}" stroke-width="1.6"/></svg>`,
  (p) =>
    `<svg viewBox="0 0 60 80"><polygon points="30,4 54,36 30,68 6,36" fill="${p.primary}"/><polygon points="30,4 54,36 30,68" fill="${p.secondary}"/><path d="M30 12V78M18 28 30 38 42 28M18 44 30 54 42 44" stroke="${p.vein}" stroke-width="1.8" fill="none"/></svg>`,
  (p) =>
    `<svg viewBox="0 0 64 76"><circle cx="32" cy="40" r="24" fill="${p.primary}"/><polygon points="32,4 52,32 12,32" fill="${p.primary}"/><path d="M32 4 52 32A24 24 0 0 1 32 64Z" fill="${p.secondary}"/><path d="M32 16V74" stroke="${p.vein}" stroke-width="2"/></svg>`,
];

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const rand = (min, max) => min + Math.random() * (max - min);

// Shuffled deck so every page comes up before any repeats.
let deck = [];
function nextPage() {
  if (!deck.length) deck = [...PAGES].sort(() => Math.random() - 0.5);
  return deck.pop();
}

function savedOn() {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (v === 'on') return true;
    if (v === 'off') return false;
  } catch {
    // Storage can be blocked; fall through to the default.
  }
  return !reducedMotion; // reduced-motion visitors start with leaves off
}

function save(on) {
  try {
    localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off');
  } catch {
    // Private windows can refuse storage. The choice still holds for this page.
  }
}

let stage = null;
let airborne = [];
let pile = []; // settled leaves: { el, size, xFrac, lift, angle, fadeAt }
let heights = []; // pile height per column, measured up from the page bottom
let docHeight = 0;
let frame = 0;
let last = 0;
let dropTimer = 0;

// The stage covers the whole document so leaves can land in the footer.
function measure() {
  stage.style.height = '0px';
  docHeight = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
  stage.style.height = `${docHeight}px`;
}

function makeLeafEl() {
  const a = document.createElement('a');
  a.className = 'hn-leaf';
  a.href = nextPage();
  a.tabIndex = -1; // decorative bonus links; keep them out of the tab order
  a.innerHTML = pick(SHAPES)(pick(PALETTES));
  const size = rand(30, 50) * (small ? 0.8 : 1);
  a.style.width = `${size}px`;
  a.style.height = `${size * 1.18}px`;
  stage.appendChild(a);
  return { el: a, size };
}

// Leaves start just above the visible area, in page coordinates.
function launch(leaf, scatter) {
  const top = window.scrollY;
  leaf.x = rand(0, window.innerWidth - leaf.size);
  leaf.y = scatter
    ? top + rand(-window.innerHeight * 0.5, window.innerHeight * 0.7)
    : top - rand(60, 180);
  leaf.fall = rand(36, 70); // px per second
  leaf.swayAmp = rand(20, 60);
  leaf.swayFreq = rand(0.35, 0.8);
  leaf.phase = rand(0, Math.PI * 2);
  leaf.spin = rand(-50, 50);
  leaf.angle = rand(0, 360);
  leaf.t = 0;
}

function columnsFor(x, size) {
  const first = Math.max(0, Math.floor(x / COLUMN));
  const last = Math.min(heights.length - 1, Math.floor((x + size) / COLUMN));
  return [first, last];
}

function pileTop(x, size) {
  const [a, b] = columnsFor(x, size);
  let max = 0;
  for (let i = a; i <= b; i++) max = Math.max(max, heights[i] || 0);
  return max;
}

function placeSettled(s) {
  const x = s.xFrac * window.innerWidth;
  const y = docHeight - s.lift - s.size * 1.18;
  s.el.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${s.angle}deg)`;
}

// Leaves overlap in a pile, so each one only raises it by part of its height.
// fadeAt is kept on resize so a re-stack doesn't reset the clock.
function settle(leaf, x, fadeAt = performance.now() + rand(...REST)) {
  const lift = pileTop(x, leaf.size);
  const [a, b] = columnsFor(x, leaf.size);
  const add = leaf.size * 0.3;
  for (let i = a; i <= b; i++) heights[i] = lift + add;
  const s = {
    fadeAt,
    el: leaf.el,
    size: leaf.size,
    xFrac: x / window.innerWidth,
    lift,
    angle: rand(-80, 80) + (Math.random() < 0.5 ? 0 : 180), // land roughly flat
  };
  s.el.classList.add('is-settled');
  pile.push(s);
  placeSettled(s);
  // Too many on the ground: hurry the oldest along.
  const waiting = pile.filter((p) => !p.fading);
  if (waiting.length > MAX_PILE) waiting[0].fadeAt = Math.min(waiting[0].fadeAt, performance.now());
}

// The pile only ever grows from what is still on the ground.
function rebuildHeights() {
  heights = new Array(Math.ceil(window.innerWidth / COLUMN) + 1).fill(0);
  for (const s of pile) {
    if (s.fading) continue;
    const [a, b] = columnsFor(s.xFrac * window.innerWidth, s.size);
    for (let i = a; i <= b; i++) heights[i] = Math.max(heights[i], s.lift + s.size * 0.3);
  }
}

function ageFooter(now) {
  let changed = false;
  for (let i = pile.length - 1; i >= 0; i--) {
    const s = pile[i];
    if (!s.fading && now >= s.fadeAt) {
      s.fading = true;
      s.el.classList.add('is-fading');
      changed = true;
    } else if (s.fading && now >= s.fadeAt + FADE_MS) {
      s.el.remove();
      pile.splice(i, 1);
    }
  }
  if (changed) rebuildHeights();
}

function drop(scatter) {
  if (stage && airborne.length < MAX_AIRBORNE) {
    const leaf = makeLeafEl();
    launch(leaf, scatter);
    airborne.push(leaf);
  }
}

function scheduleDrop() {
  dropTimer = setTimeout(
    () => {
      if (!document.hidden) drop(false);
      scheduleDrop();
    },
    rand(...DROP_EVERY)
  );
}

function tick(now) {
  const dt = Math.min((now - last) / 1000, 0.05); // clamp after tab switches
  last = now;
  const viewBottom = window.scrollY + window.innerHeight;

  for (let i = airborne.length - 1; i >= 0; i--) {
    const leaf = airborne[i];
    leaf.t += dt;
    leaf.y += leaf.fall * dt;
    leaf.angle += leaf.spin * dt;
    const wave = leaf.t * leaf.swayFreq * Math.PI * 2 + leaf.phase;
    const x = Math.min(
      Math.max(leaf.x + Math.sin(wave) * leaf.swayAmp, 0),
      window.innerWidth - leaf.size
    );
    const floor = docHeight - pileTop(x, leaf.size) - leaf.size * 1.18;

    // Touched the pile, or slipped out of view below: either way it joins
    // the footer pile. Out-of-view leaves skip the long trip down the page.
    if (leaf.y >= floor || leaf.y > viewBottom + 40) {
      settle(leaf, x);
      airborne.splice(i, 1);
      continue;
    }
    // Leaves that fell behind a fast upward scroll restart above the view.
    if (leaf.y < window.scrollY - 400) launch(leaf, false);

    const rock = Math.cos(wave) * 25; // tilt into the sway
    leaf.el.style.transform = `translate3d(${x}px, ${leaf.y}px, 0) rotate(${leaf.angle + rock}deg)`;
  }
  ageFooter(now);
  frame = requestAnimationFrame(tick);
}

function onResize() {
  if (!stage) return;
  measure();
  // Re-stack the pile from scratch at the new width.
  heights = new Array(Math.ceil(window.innerWidth / COLUMN) + 1).fill(0);
  const settled = pile;
  pile = [];
  for (const s of settled) {
    if (s.fading) pile.push(s);
    else settle({ el: s.el, size: s.size }, s.xFrac * window.innerWidth, s.fadeAt);
  }
}

let resizeTimer;
function queueResize() {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(onResize, 150);
}

function start() {
  if (stage) return;
  stage = document.createElement('div');
  stage.className = 'hn-leaves';
  stage.setAttribute('aria-hidden', 'true');
  document.body.appendChild(stage);
  measure();
  heights = new Array(Math.ceil(window.innerWidth / COLUMN) + 1).fill(0);
  airborne = [];
  for (let i = 0; i < START_LEAVES; i++) drop(true);
  scheduleDrop();
  last = performance.now();
  frame = requestAnimationFrame(tick);
  window.addEventListener('resize', queueResize);
  // Images and lazy content change the page height after load.
  window.addEventListener('load', queueResize);
}

function stop() {
  cancelAnimationFrame(frame);
  clearTimeout(dropTimer);
  window.removeEventListener('resize', queueResize);
  stage?.remove();
  stage = null;
  airborne = [];
  pile = [];
}

const LEAF_ICON =
  '<svg viewBox="0 0 64 80" aria-hidden="true" focusable="false"><path d="M32 4C14 18 10 46 32 68Z" fill="currentColor"/><path d="M32 4C50 18 54 46 32 68Z" fill="currentColor" opacity=".6"/><path d="M32 14V78" stroke="currentColor" stroke-width="4"/></svg>';

function buildToggle(on) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'hn-leaves-toggle';
  btn.innerHTML = `${LEAF_ICON}<span class="hn-leaves-toggle__label"></span>`;
  const label = btn.querySelector('.hn-leaves-toggle__label');
  const render = (state) => {
    btn.setAttribute('aria-pressed', String(state));
    btn.setAttribute('aria-label', state ? 'Turn off falling leaves' : 'Turn on falling leaves');
    label.textContent = state ? 'Leaves off' : 'Leaves on';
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
  if (!SEASON_MONTHS.includes(new Date().getMonth())) return;
  const on = savedOn();
  buildToggle(on);
  if (on) start();

  // No point animating a tab nobody is looking at.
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
