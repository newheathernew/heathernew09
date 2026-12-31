// The New Year fireworks show: a 30-second Lite-Brite show set to Auld Lang
// Syne, loaded only when someone opens it from the Fireworks tab.
//
// Everything is pegs on a dark board. Heather's designs (src/assets/new-year,
// turned into data by scripts/build-new-year-data.py) light up peg by peg:
// a rocket climbs a column of holes, then the burst lights outward from its
// centre, holds and goes dark. HAPPY NEW YEAR! lights on the big held note
// and 2027 on the last one, with the grand finale; 2027 then blinks like LED
// lights and the show closes itself 5 s after the music ends.
//
// The music is synthesized live with Web Audio, and the picture runs off the
// audio clock, so every burst lands on its beat. 80 BPM x 40 beats = 30 s.
// The melody is the Auld Lang Syne used in Heather's sweater show
// (~/Prototypes/pushing-pixels, tools/make_sounds.py). Clicking anywhere
// launches a firework there.
import DATA from './new-year-data.js';

const BEAT = 0.75; // s at 80 BPM
const SHOW_BEATS = 40;
const BLINK_FROM = 38; // beat: 2027 starts blinking like LED lights
const LINGER = 5; // s after the music ends before the show closes itself
const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const pickOne = (arr) => arr[Math.floor(Math.random() * arr.length)];
const SOUND_KEY = 'hn-fw-sound';

// ---------------------------------------------------------------------------
// Score: Auld Lang Syne (key of C), pickup on beat 3, chords per bar, and the
// fireworks cue sheet. Positions are fractions of the screen; scale 1 = one
// design cell per board hole (bigger scales sit between holes; the board is
// faint enough that it reads fine).
// ---------------------------------------------------------------------------
const MELODY = [
  ['G4', 1], ['C5', 1.5], ['C5', 0.5], ['C5', 1], ['E5', 1], ['D5', 1.5], ['C5', 0.5], ['D5', 1], ['E5', 1],
  ['C5', 1.5], ['C5', 0.5], ['E5', 1], ['G5', 1], ['A5', 3], ['A5', 1],
  ['G5', 1.5], ['E5', 0.5], ['E5', 1], ['C5', 1], ['D5', 1.5], ['C5', 0.5], ['D5', 1], ['E5', 1],
  ['C5', 1.5], ['A4', 0.5], ['A4', 1], ['G4', 1], ['C5', 3],
];
const MELODY_START = 3; // beat
// [beat, beats long, root, chord]
const CHORDS = [
  [0, 4, 'C3', ['C4', 'E4', 'G4']],
  [4, 4, 'C3', ['C4', 'E4', 'G4']], [8, 4, 'G2', ['B3', 'D4', 'G4']],
  [12, 4, 'C3', ['C4', 'E4', 'G4']], [16, 4, 'F2', ['C4', 'F4', 'A4']],
  [20, 4, 'C3', ['C4', 'E4', 'G4']], [24, 4, 'G2', ['B3', 'D4', 'G4']],
  [28, 2, 'A2', ['C4', 'E4', 'A4']], [30, 1, 'D3', ['D4', 'F4', 'A4']], [31, 1, 'G2', ['B3', 'D4', 'F4']],
  [32, 8, 'C3', ['C4', 'E4', 'G4']],
];
// [burst beat, design, x, y, scale]
const CUES = [
  [2, 'chrysanthemum', 0.5, 0.42, 1.2],
  [4, 'halo', 0.27, 0.38, 1.1],
  [6, 'halo', 0.73, 0.38, 1.1],
  [8, 'pinwheel', 0.5, 0.42, 1.3],
  [10, 'double-pop', 0.3, 0.45, 1.15],
  [11, 'chrysanthemum', 0.74, 0.32, 0.95],
  [12, 'golden-willow', 0.5, 0.34, 1.45],
  [13, 'palm-comet', 0.2, 0.5, 1.1],
  [14, 'palm-comet', 0.8, 0.5, 1.1],
  // HAPPY NEW YEAR! is up from beat 16 to 24: small bursts around it
  [17, 'prism-star', 0.1, 0.12, 0.55],
  [18, 'prism-star', 0.9, 0.12, 0.55],
  [20, 'halo', 0.12, 0.88, 0.55],
  [21, 'halo', 0.88, 0.88, 0.55],
  [22, 'chrysanthemum', 0.1, 0.12, 0.5],
  [22.5, 'chrysanthemum', 0.9, 0.12, 0.5],
  [24, 'trident-fountain', 0.5, 0.5, 1.4],
  [25.5, 'prism-star', 0.22, 0.32, 1],
  [26, 'prism-star', 0.78, 0.32, 1],
  [27, 'pinwheel', 0.5, 0.3, 1],
  [28, 'double-pop', 0.28, 0.42, 1.15],
  [29, 'double-pop', 0.72, 0.42, 1.15],
  [30, 'golden-willow', 0.5, 0.3, 1.3],
  [30.5, 'chrysanthemum', 0.14, 0.5, 0.85],
  [31, 'chrysanthemum', 0.86, 0.5, 0.85],
  [32, 'grand-finale', 0.5, 0.42, 1.75],
  // 2027 is up from beat 35 to the end
  [35.5, 'halo', 0.1, 0.12, 0.55],
  [36, 'halo', 0.9, 0.12, 0.55],
  [36.5, 'grand-finale', 0.12, 0.88, 0.55],
  [37, 'grand-finale', 0.88, 0.88, 0.55],
  [38, 'prism-star', 0.1, 0.12, 0.55],
  [38.5, 'prism-star', 0.9, 0.12, 0.55],
  [39, 'double-pop', 0.5, 0.9, 0.5],
];
const TEXT_CUES = [
  ['hny', 16, 24],
  ['year', 35, SHOW_BEATS + 999], // stays lit after the show ends
];

// How each design lights, how long it holds, and its sound.
const STYLE = {
  chrysanthemum: { hold: 0.9 },
  halo: { hold: 0.9 },
  'golden-willow': { order: 'willow', hold: 1.6, crackle: true },
  pinwheel: { order: 'spiral', hold: 1.0, chase: true },
  'double-pop': { order: 'centres', hold: 0.8 },
  'palm-comet': { order: 'palm', hold: 1.0, noRocket: true },
  'trident-fountain': { order: 'fountain', hold: 1.0, noRocket: true },
  'prism-star': { hold: 0.9, twinkle: true },
  'grand-finale': { order: 'centres', hold: 1.0, crackle: true },
};

// ---------------------------------------------------------------------------
// Designs: precompute each peg's light-up delay (s after the burst).
// ---------------------------------------------------------------------------
const DESIGNS = {};
for (const [name, d] of Object.entries(DATA.fireworks)) {
  const style = STYLE[name];
  const pegs = d.pegs.map(([x, y, r, ci, glow]) => ({ x, y, r, color: d.colors[ci], glow }));
  const dist = (p, cx = 0, cy = 0) => Math.hypot(p.x - cx, p.y - cy);
  const maxY = Math.max(...pegs.map((p) => p.y));
  if (style.order === 'centres') {
    // Every cream (#fff4d0) peg cluster is its own burst, a beat-fraction apart.
    const centres = [];
    for (const p of pegs)
      if (p.color === '#fff4d0' && !centres.some((c) => dist(p, c.x, c.y) < 4)) centres.push({ x: p.x, y: p.y });
    if (!centres.length) centres.push({ x: 0, y: 0 });
    for (const p of pegs) {
      let best = 0;
      centres.forEach((c, i) => {
        if (dist(p, c.x, c.y) < dist(p, centres[best].x, centres[best].y)) best = i;
      });
      p.delay = best * 0.22 + dist(p, centres[best].x, centres[best].y) * 0.035;
    }
  } else if (style.order === 'spiral') {
    for (const p of pegs) p.delay = (((Math.atan2(p.y, p.x) + TAU) % TAU) / TAU) * 0.35 + dist(p) * 0.03;
  } else if (style.order === 'willow') {
    const top = Math.min(...pegs.map((p) => p.y));
    for (const p of pegs) p.delay = dist(p, 0, top + 2) * 0.03 + Math.max(0, p.y - (top + 3)) * 0.07;
  } else if (style.order === 'palm' || style.order === 'fountain') {
    // The stem climbs first (it is the rocket), then the top spreads out.
    const stem = pegs.filter((p) => p.x === 0);
    const top = style.order === 'palm' ? Math.min(...pegs.map((p) => p.y)) + 2 : 0;
    const climb = (y) => (maxY - y) * 0.045;
    for (const p of pegs) p.delay = stem.includes(p) && p.y >= top ? climb(p.y) : climb(top) + dist(p, 0, top) * 0.03;
  } else {
    for (const p of pegs) p.delay = dist(p) * 0.035;
  }
  const lightTime = Math.max(...pegs.map((p) => p.delay));
  DESIGNS[name] = { pegs, lightTime, style, preRoll: style.noRocket ? Math.min(...pegs.map((p) => p.delay)) : 0 };
}

// ---------------------------------------------------------------------------
// Peg sprites: a glowing translucent peg per colour, drawn once.
// ---------------------------------------------------------------------------
const SPRITE_R = 24;
const SPRITE_PAD = 14;
const sprites = new Map();
function sprite(color, glow, square = false) {
  const key = color + glow + square;
  if (sprites.has(key)) return sprites.get(key);
  const s = (SPRITE_R + SPRITE_PAD) * 2;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  const mid = s / 2;
  if (glow) {
    // A tight halo: enough to read as lit plastic, not a soft blur.
    g.shadowColor = color;
    g.shadowBlur = SPRITE_R * 0.55;
  }
  let grad;
  if (square) {
    // Square pegs: a soft corner-to-corner sheen, no round hotspot.
    grad = g.createLinearGradient(mid - SPRITE_R, mid - SPRITE_R, mid + SPRITE_R, mid + SPRITE_R);
    grad.addColorStop(0, mix(color, '#ffffff', 0.3));
    grad.addColorStop(0.5, color);
    grad.addColorStop(1, mix(color, '#000000', 0.15));
  } else {
    grad = g.createRadialGradient(mid - SPRITE_R * 0.25, mid - SPRITE_R * 0.25, 0, mid, mid, SPRITE_R);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.35, mix(color, '#ffffff', 0.45));
    grad.addColorStop(0.8, color);
    grad.addColorStop(1, mix(color, '#000000', 0.25));
  }
  g.fillStyle = grad;
  g.beginPath();
  if (square) g.roundRect(mid - SPRITE_R, mid - SPRITE_R, SPRITE_R * 2, SPRITE_R * 2, SPRITE_R * 0.12);
  else g.arc(mid, mid, SPRITE_R, 0, TAU);
  g.fill();
  sprites.set(key, c);
  return c;
}
function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (s) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}
function drawPeg(ctx, x, y, r, color, glow, alpha, square = false) {
  if (alpha <= 0.01) return;
  const img = sprite(color, glow, square);
  const k = r / SPRITE_R;
  const half = (SPRITE_R + SPRITE_PAD) * k;
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(img, x - half, y - half, half * 2, half * 2);
}

// ---------------------------------------------------------------------------
// Sound: everything synthesized and scheduled at the start of a run.
// ---------------------------------------------------------------------------
const NOTE = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const hz = (n) => 440 * 2 ** ((12 * (+n.slice(-1) + 1) + NOTE[n.slice(0, -1)] - 69) / 12);

function makeAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  const ctx = new AC();
  const master = ctx.createGain();
  const comp = ctx.createDynamicsCompressor();
  master.connect(comp).connect(ctx.destination);
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  ctx.resume?.();
  return { ctx, master, noise, bus: null };
}

function env(a, g, t, peak, attack, decay) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}
function tone(a, t, freq, dur, { type = 'triangle', peak = 0.2, attack = 0.01, partial = 0.3 } = {}) {
  const g = a.ctx.createGain();
  g.connect(a.bus);
  env(a, g, t, peak, attack, dur);
  const o = a.ctx.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  o.connect(g);
  o.start(t);
  o.stop(t + attack + dur + 0.05);
  if (partial) {
    const g2 = a.ctx.createGain();
    g2.gain.value = partial;
    g2.connect(g);
    const o2 = a.ctx.createOscillator();
    o2.frequency.value = freq * 2;
    o2.connect(g2);
    o2.start(t);
    o2.stop(t + attack + dur + 0.05);
  }
}
function noiseHit(a, t, dur, { peak = 0.3, type = 'lowpass', freq = 800, endFreq = freq, q = 0.7 } = {}) {
  const src = a.ctx.createBufferSource();
  src.buffer = a.noise;
  const f = a.ctx.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(freq, t);
  f.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
  const g = a.ctx.createGain();
  env(a, g, t, peak, 0.005, dur);
  src.connect(f).connect(g).connect(a.bus);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.05);
}
function kick(a, t, peak = 0.5) {
  const o = a.ctx.createOscillator();
  const g = a.ctx.createGain();
  o.frequency.setValueAtTime(130, t);
  o.frequency.exponentialRampToValueAtTime(45, t + 0.16);
  env(a, g, t, peak, 0.003, 0.2);
  o.connect(g).connect(a.bus);
  o.start(t);
  o.stop(t + 0.25);
}
const hat = (a, t, peak = 0.06) => noiseHit(a, t, 0.04, { peak, type: 'highpass', freq: 7000 });
function boom(a, t, size = 1) {
  kick(a, t, 0.45 * size);
  noiseHit(a, t, 0.5 + size * 0.4, { peak: 0.35 * size, freq: 1400, endFreq: 160 });
}
function whistle(a, t, dur) {
  const o = a.ctx.createOscillator();
  const g = a.ctx.createGain();
  o.frequency.setValueAtTime(700, t);
  o.frequency.exponentialRampToValueAtTime(1900, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.035, t + 0.08);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.bus);
  o.start(t);
  o.stop(t + dur + 0.05);
}
function crackle(a, t, dur) {
  for (let i = 0; i < dur * 28; i++) noiseHit(a, t + Math.random() * dur, 0.02, { peak: rand(0.04, 0.12), type: 'bandpass', freq: rand(2500, 6000), q: 3 });
}
function pad(a, t, dur, notes) {
  for (const n of notes) {
    const o = a.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = hz(n);
    o.detune.value = rand(-6, 6);
    const f = a.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 900;
    const g = a.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.025, t + 0.3);
    g.gain.setValueAtTime(0.025, t + dur - 0.2);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.3);
    o.connect(f).connect(g).connect(a.bus);
    o.start(t);
    o.stop(t + dur + 0.4);
  }
}

function scoreRun(a, t0) {
  const at = (b) => t0 + b * BEAT;
  let b = MELODY_START;
  for (const [n, len] of MELODY) {
    tone(a, at(b), hz(n), Math.max(0.25, len * BEAT * 0.85), { peak: 0.16 });
    b += len;
  }
  for (const [start, len, root, notes] of CHORDS) {
    pad(a, at(start), len * BEAT, notes);
    for (let k = 0; k < len; k += 2) tone(a, at(start + k), hz(root), BEAT * 1.6, { type: 'sine', peak: 0.22, partial: 0.15 });
  }
  // Beat: kick on 1 and 3, hats on the off-beats; a roll into the finale.
  for (let k = 0; k < 30; k++) {
    if (k % 2 === 0) kick(a, at(k), k < 4 ? 0.3 : 0.4);
    hat(a, at(k + 0.5));
  }
  for (let k = 0; k < 16; k++) hat(a, at(30 + k * 0.125), 0.04 + k * 0.006);
  // Finale sparkle: C major arpeggios over the held chord.
  const sparkle = ['C6', 'E6', 'G6', 'C7'];
  for (let k = 0; k < 24; k++) tone(a, at(33 + k * 0.25), hz(sparkle[k % 4]), 0.3, { peak: 0.05 * (1 - k / 30), partial: 0 });
  for (const [beat, name, , , scale] of CUES) cueSound(a, at(beat), name, scale);
}

function cueSound(a, t, name, scale) {
  const d = DESIGNS[name];
  const launch = rocketTime(scale);
  if (!d.style.noRocket) whistle(a, t - launch, launch);
  else whistle(a, t - d.preRoll, d.preRoll);
  boom(a, t, Math.min(1.3, 0.5 + scale * 0.5));
  if (d.style.crackle) crackle(a, t + 0.25, d.style.hold + 0.6);
}

// ---------------------------------------------------------------------------
// The show
// ---------------------------------------------------------------------------
const rocketTime = (scale) => 0.5 + 0.25 * Math.min(1, scale);
const S = { el: null };

function layout() {
  const W = window.innerWidth;
  const H = window.innerHeight;
  // Board pitch: a design fills about 40% of the height (70% of a phone's
  // width). On wide screens the pitch also lets HAPPY NEW YEAR sit on the
  // board at two holes per letter dot.
  let P = Math.min((W * 0.7) / 24, (H * 0.4) / 24);
  const textFit = (W * 0.94) / (2 * 49);
  if (textFit >= 9) P = Math.min(P, textFit);
  S.W = W;
  S.H = H;
  S.P = P;
  S.ox = (W / 2) % P; // board origin, so the centre column is a hole
  S.oy = (H / 2) % P;
}
const snap = (v, o) => Math.round((v - o) / S.P) * S.P + o;

function drawBoard() {
  const { bg } = S;
  const dpr = fit(S.bgCanvas, bg);
  void dpr;
  bg.fillStyle = '#05070c';
  bg.fillRect(0, 0, S.W, S.H);
  bg.fillStyle = 'rgba(255,255,255,0.09)';
  const r = Math.max(0.7, S.P * 0.07);
  for (let y = S.oy; y < S.H; y += S.P) for (let x = S.ox; x < S.W; x += S.P) bg.fillRect(x - r, y - r, r * 2, r * 2);
}

function fit(canvas, ctx) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(S.W * dpr);
  canvas.height = Math.round(S.H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return dpr;
}

function textLayout(key) {
  const d = DATA.text[key];
  const cols = d.pegs.map((p) => p[0]);
  const rows = d.pegs.map((p) => p[1]);
  const c0 = Math.min(...cols) - 1, c1 = Math.max(...cols) + 1;
  const r0 = Math.min(...rows) - 1, r1 = Math.max(...rows) + 1;
  let pitch = Math.min((S.W * 0.94) / (c1 - c0 + 1), (S.H * 0.7) / (r1 - r0 + 1));
  if (pitch >= S.P * 2) pitch = S.P * 2; // on the board, two holes per dot
  const ox = snap(S.W / 2 - ((c0 + c1) / 2) * pitch, S.ox);
  const oy = snap(S.H * 0.46 - ((r0 + r1) / 2) * pitch, S.oy);
  return { d, pitch, ox, oy, c0 };
}

// The cue sheet is laid out for a landscape screen. On a tall phone, side-by-
// side pairs would overlap and leave the bottom half empty, so spread them
// down a diagonal instead (left ones higher, right ones lower) and shrink the
// big ones a little. Corner accents stay in the corners.
function place(x, y, scale) {
  if (S.H < S.W * 1.2 || scale <= 0.6) return [x, y, scale];
  return [0.5 + (x - 0.5) * 0.7, 0.14 + y * 0.8 + (x - 0.5) * 0.5, scale * 0.85];
}

// A firework instance: a cue or a click.
function makeShot(name, x, y, scale, burstAt) {
  const d = DESIGNS[name];
  const cx = snap(x, S.ox);
  const cy = snap(y, S.oy);
  return { d, name, cx, cy, scale, burstAt, launch: d.style.noRocket ? 0 : rocketTime(scale), seed: Math.random() * 1000 };
}

function drawShot(ctx, s, t) {
  const { d, cx, cy, scale } = s;
  const pitch = S.P * scale;
  const since = t - s.burstAt;
  // Rocket: a short trail of pegs climbing a column of holes.
  if (s.launch && since < 0 && since > -s.launch) {
    const p = 1 + since / s.launch; // 0..1
    const yStart = snap(S.H - S.P, S.oy);
    const head = yStart + (cy - yStart) * (1 - (1 - p) ** 2);
    for (let k = 0; k < 4; k++) {
      const y = snap(head, S.oy) + k * S.P;
      if (y > yStart + 1) break;
      drawPeg(ctx, cx, y, S.P * (0.26 - k * 0.04), k ? '#ff9f42' : '#fff4d0', 1, 1 - k * 0.25);
    }
  }
  const dt = since + d.preRoll; // stems start before the burst beat
  if (dt < 0) return true;
  const fadeStart = d.lightTime + d.style.hold;
  if (dt > fadeStart + d.lightTime * 0.6 + 0.7) return false;
  const turn = t * 4 + s.seed;
  for (const peg of d.pegs) {
    const local = dt - peg.delay;
    if (local < 0) continue;
    const pop = local < 0.18 ? 1 + 0.4 * Math.sin((local / 0.18) * Math.PI) : 1;
    let alpha = Math.min(1, local / 0.06);
    const out = dt - (fadeStart + peg.delay * 0.6);
    if (out > 0) alpha *= Math.max(0, 1 - out / 0.7) * (out > 0.3 && Math.sin(turn * 7 + peg.x * 3 + peg.y) > 0.4 ? 0.4 : 1);
    if (d.style.twinkle) alpha *= 0.75 + 0.25 * Math.sin(turn * 3 + peg.x * 1.7 + peg.y * 2.3);
    if (d.style.chase) alpha *= 0.6 + 0.4 * Math.max(0, Math.cos(Math.atan2(peg.y, peg.x) - turn));
    drawPeg(ctx, cx + peg.x * pitch, cy + peg.y * pitch, peg.r * pitch * pop, peg.color, peg.glow, alpha);
  }
  return true;
}

function drawText(ctx, key, on, off, t) {
  const b = t / BEAT;
  if (b < on || b > off + 1.5) return;
  const L = S.text[key];
  const { d, pitch, ox, oy, c0 } = L;
  const sweep = 1.5 * BEAT; // left to right over a beat and a half
  const since = t - on * BEAT;
  const gone = t - off * BEAT;
  for (const [c, r, ci, square] of d.pegs) {
    const local = since - ((c - c0) / 49) * sweep;
    if (local < 0) continue;
    const pop = local < 0.2 ? 1 + 0.35 * Math.sin((local / 0.2) * Math.PI) : 1;
    let alpha = Math.min(1, local / 0.08) * (0.88 + 0.12 * Math.sin(t * 3 + c * 0.45 + r));
    // Coming down: pegs go dark one by one, like pulling them out.
    if (gone > 0) alpha *= ((c * 7 + r * 13) % 17) / 17 > gone / BEAT ? 1 : 0;
    // The ending: 2027 blinks on the beat like LED lights. Off pegs stay
    // faintly visible, like an unlit bulb.
    if (key === 'year' && b >= BLINK_FROM && b % 1 >= 0.5) alpha *= 0.12;
    const x = ox + c * pitch;
    const y = oy + r * pitch;
    drawPeg(ctx, x, y, pitch * 0.39 * pop, d.colors[ci], 1, alpha, !!square);
  }
}

function frame() {
  if (!S.el) return;
  // A browser that won't start audio would freeze the audio clock: carry on
  // silently on the page clock instead.
  if (S.audio && S.audio.ctx.state !== 'running' && performance.now() - S.openedAt > 800) {
    S.audio.ctx.close();
    S.audio = null;
    startRun();
  }
  const t = clock();
  const { ctx } = S;
  ctx.clearRect(0, 0, S.W, S.H);
  if (S.running && t >= 0) {
    for (const cue of S.pending) {
      if (!cue.shot && t >= cue.beat * BEAT - 1.2) {
        const [x, y, scale] = place(cue.x, cue.y, cue.scale);
        cue.shot = makeShot(cue.name, x * S.W, y * S.H, scale, cue.beat * BEAT);
      }
    }
  }
  S.shots = S.shots.filter((s) => drawShot(ctx, s, t));
  for (const cue of S.pending) if (cue.shot && !cue.done && !drawShot(ctx, cue.shot, t)) cue.done = true;
  for (const [key, on, off] of TEXT_CUES) drawText(ctx, key, on, off, t);
  ctx.globalAlpha = 1;
  if (S.running && t > SHOW_BEATS * BEAT) S.running = false;
  // Linger on the blinking 2027, then fade back to the page.
  if (t > SHOW_BEATS * BEAT + LINGER && !S.leaving) {
    S.leaving = true;
    S.el.classList.add('is-leaving');
    setTimeout(closeShow, 600);
  }
  S.raf = requestAnimationFrame(frame);
}

function clock() {
  return S.audio ? S.audio.ctx.currentTime - S.t0 : (performance.now() - S.t0) / 1000;
}

function startRun() {
  const a = S.audio;
  if (a) {
    if (a.bus) a.bus.disconnect(); // silence a previous run's scheduled notes
    a.bus = a.ctx.createGain();
    a.bus.connect(a.master);
    S.t0 = a.ctx.currentTime + 0.15;
    scoreRun(a, S.t0);
  } else S.t0 = performance.now() + 150;
  S.pending = CUES.map(([beat, name, x, y, scale]) => ({ beat, name, x, y, scale }));
  S.shots = [];
  S.running = true;
  S.leaving = false;
}

function setSound(on) {
  S.sound = on;
  try {
    localStorage.setItem(SOUND_KEY, on ? 'on' : 'off');
  } catch {
    // Storage can be blocked; the choice holds for this visit.
  }
  if (S.audio) S.audio.master.gain.setTargetAtTime(on ? 0.5 : 0, S.audio.ctx.currentTime, 0.05);
  const btn = S.el.querySelector('.hn-fw-show__sound');
  btn.setAttribute('aria-pressed', String(on));
  btn.textContent = on ? 'Sound on' : 'Sound off';
}

function onClick(e) {
  const t = clock();
  const name = pickOne(['chrysanthemum', 'halo', 'pinwheel', 'double-pop', 'prism-star', 'golden-willow']);
  const shot = makeShot(name, e.clientX, e.clientY, 0.6, t + rocketTime(0.6));
  S.shots.push(shot);
  if (S.audio) cueSound(S.audio, S.t0 + shot.burstAt, name, 0.6);
}

function onKey(e) {
  if (e.key === 'Escape') closeShow();
  if (e.key === 'Tab') {
    // Keep focus inside the show: cycle its buttons.
    const btns = [...S.el.querySelectorAll('button:not([hidden])')];
    const i = btns.indexOf(document.activeElement);
    e.preventDefault();
    btns[(i + (e.shiftKey ? btns.length - 1 : 1)) % btns.length].focus();
  }
}

function onResize() {
  layout();
  fit(S.canvas, S.ctx);
  drawBoard();
  S.text = { hny: textLayout('hny'), year: textLayout('year') };
}

export function openShow(opener) {
  if (S.el) return;
  S.opener = opener;
  let sound = true;
  try {
    sound = localStorage.getItem(SOUND_KEY) !== 'off';
  } catch {
    // keep the default
  }
  const el = document.createElement('div');
  el.className = 'hn-fw-show';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', 'Fireworks show: Happy New Year, 2027');
  el.innerHTML =
    '<canvas aria-hidden="true"></canvas><canvas aria-hidden="true"></canvas>' +
    '<div class="hn-fw-show__bar">' +
    '<button type="button" class="hn-fw-show__sound" aria-pressed="true">Sound on</button>' +
    '<button type="button" class="hn-fw-show__close">Close</button></div>' +
    '<p class="hn-fw-show__hint">Click anywhere to add your own. Happy New Year!</p>';
  document.body.appendChild(el);
  document.documentElement.classList.add('hn-fw-locked');
  S.el = el;
  [S.bgCanvas, S.canvas] = el.querySelectorAll('canvas');
  S.bg = S.bgCanvas.getContext('2d');
  S.ctx = S.canvas.getContext('2d');
  onResize();
  S.audio = makeAudio();
  S.openedAt = performance.now();
  setSound(sound);
  el.querySelector('.hn-fw-show__close').addEventListener('click', closeShow);
  el.querySelector('.hn-fw-show__sound').addEventListener('click', () => setSound(!S.sound));
  S.canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault(); // keep focus on the buttons, so Esc and Tab still work
    onClick(e);
  });
  document.addEventListener('keydown', onKey);
  window.addEventListener('resize', onResize);
  el.querySelector('.hn-fw-show__close').focus();
  startRun();
  S.raf = requestAnimationFrame(frame);
}

function closeShow() {
  if (!S.el) return;
  cancelAnimationFrame(S.raf);
  document.removeEventListener('keydown', onKey);
  window.removeEventListener('resize', onResize);
  S.audio?.ctx.close();
  S.audio = null;
  S.el.remove();
  S.el = null;
  document.documentElement.classList.remove('hn-fw-locked');
  S.opener?.focus();
}
