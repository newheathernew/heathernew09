// Regenerate src/data/project-shapes.json: node scripts/draw-project-shapes.mjs src/data/project-shapes.json
// (then snap colours to the brand palette, see the commit that added this). Needs playwright-core + Chrome.
// Draw each project shape as a simple vector picture in a 13-unit space, then
// sample one pixel per grid cell. Output: per project, an array of pieces.
import { createRequire } from 'node:module';
import { writeFileSync, readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('/Users/agentneue/.npm/_npx/e41f203b7505f1fb/node_modules/playwright-core');
const mSvg = ''; // unused: the M is drawn from its path
const b = await chromium.launch({ channel: 'chrome', headless: true });
const p = await b.newPage();
const out = await p.evaluate(async (mSvg) => {
  const N = 11, U = 20, K = (N * U) / 13;
  const shapes = {
    // BUILT 26: an open-end wrench head on a short handle
    'BUILT 26': (x) => {
      x.save(); x.translate(6.5, 6.5); x.rotate(Math.PI / 4); x.translate(-6.5, -6.5);
      x.fillStyle = '#146068'; x.beginPath(); x.arc(6.5, 3.6, 3.4, 0, Math.PI * 2); x.fill();
      x.fillRect(5.3, 5.5, 2.4, 8.2);
      x.globalCompositeOperation = 'destination-out'; x.fillRect(5.4, -1, 2.2, 4.3);
      x.restore(); x.globalCompositeOperation = 'source-over';
    },
    // Zen Garden: a single sprout, two leaves on a stem
    'Zen Garden': (x) => {
      x.strokeStyle = '#146068'; x.lineWidth = 1.1; x.beginPath(); x.moveTo(6.5, 13); x.quadraticCurveTo(6.3, 9, 6.5, 6.6); x.stroke();
      const leaf = (cx, cy, rx, ry, rot, c) => { x.save(); x.translate(cx, cy); x.rotate(rot); x.fillStyle = c; x.beginPath(); x.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); x.fill(); x.restore(); };
      leaf(3.9, 5.6, 3.1, 1.55, 0.55, '#b2f81d');
      leaf(9.2, 3.6, 3.4, 1.7, -0.6, '#1bb1a5');
    },
    // Wall of Flame: one flame, red outside, orange, then a yellow heart
    'Wall of Flame': (x) => {
      const flame = (s, c) => { x.save(); x.translate(6.5, 12.6); x.scale(s, s); x.translate(-6.5, -12.6); x.fillStyle = c; x.beginPath();
        x.moveTo(6.5, 12.6); x.bezierCurveTo(1.6, 12.6, 1.4, 7.6, 4.3, 4.9); x.bezierCurveTo(4.6, 6.9, 5.6, 7.3, 6.0, 7.1);
        x.bezierCurveTo(5.3, 4.6, 6.9, 2.2, 8.3, 0.6); x.bezierCurveTo(8.1, 3.8, 11.9, 5.7, 11.6, 8.9); x.bezierCurveTo(11.4, 11.5, 9.5, 12.6, 6.5, 12.6); x.fill(); x.restore(); };
      flame(1, '#e3261b'); flame(0.72, '#ff7500'); flame(0.42, '#ffc600');
    },
    // Parasite Hunter: a tick, eight legs
    'Parasite Hunter': (x) => {
      x.strokeStyle = '#111111'; x.lineWidth = 0.95; x.lineCap = 'round';
      const ys = [5.4, 6.8, 8.2, 9.6], ends = [[1.0, 2.6], [0.4, 5.6], [0.4, 9.6], [1.2, 12.4]];
      ys.forEach((y, i) => { for (const s of [-1, 1]) { x.beginPath(); x.moveTo(6.5 + s * 2.2, y); x.lineTo(6.5 + s * (6.5 - ends[i][0]), ends[i][1]); x.stroke(); } });
      x.fillStyle = '#ff7500'; x.beginPath(); x.ellipse(6.5, 7.6, 2.7, 3.6, 0, 0, Math.PI * 2); x.fill();
      x.save(); x.beginPath(); x.rect(0, 0, 13, 6.4); x.clip(); x.fillStyle = '#146068'; x.beginPath(); x.ellipse(6.5, 7.6, 2.7, 3.6, 0, 0, Math.PI * 2); x.fill(); x.restore();
      x.fillStyle = '#3b1413'; x.beginPath(); x.arc(6.5, 3.2, 1.2, 0, Math.PI * 2); x.fill();
    },
    // Race Against the Plates: a clock with hands
    'Race Against the Plates': (x) => {
      x.fillStyle = '#146068'; x.beginPath(); x.arc(6.5, 6.5, 6.3, 0, Math.PI * 2); x.fill();
      x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(6.5, 6.5, 5.1, 0, Math.PI * 2); x.fill(); x.globalCompositeOperation = 'source-over';
      x.strokeStyle = '#ff7500'; x.lineWidth = 1.05; x.lineCap = 'round';
      x.beginPath(); x.moveTo(6.5, 6.5); x.lineTo(6.5, 2.2); x.stroke();          // minute hand at 12
      x.strokeStyle = '#111111'; x.beginPath(); x.moveTo(6.5, 6.5); x.lineTo(9.6, 8.4); x.stroke(); // hour hand
      x.fillStyle = '#b2f81d'; x.beginPath(); x.arc(6.5, 6.5, 0.8, 0, Math.PI * 2); x.fill();
    },
    // Generative Portrait Wall: the photo booth camera
    'Generative Portrait Wall': (x) => {
      x.strokeStyle = '#111111'; x.lineWidth = 1.2; x.beginPath(); x.roundRect(1.2, 4.2, 10.6, 7.4, 1); x.stroke(); x.fillStyle = '#111111'; x.fillRect(4.0, 2.2, 5.0, 1.6);
      x.fillStyle = '#1bb1a5'; x.beginPath(); x.arc(6.5, 7.8, 3.3, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#b2f81d'; x.beginPath(); x.arc(6.5, 7.8, 1.7, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#ff7500'; x.fillRect(9.9, 4.6, 1.6, 1.2);
    },
    // Built Different: pixels masked by the MERGE M
    'Built Different': (x) => {
      const m = new Path2D('M54.5681 0L115.018 110.105L115.03 110.117L175.467 0H230V230.291H179.739V99.0546L115.018 197.428H113.694L49.6172 100.034V230.291H0V0H54.5681Z');
      x.save(); x.translate(0.6, 0.6); x.scale(11.8 / 230, 11.8 / 230); x.fillStyle = '#000'; x.fill(m); x.restore();
      x.globalCompositeOperation = 'source-atop';
      const pal = ['#b2f81d', '#1bb1a5', '#146068', '#111111'];
      let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      for (let c = 0; c < 13; c++) for (let r = 0; r < 13; r++) { x.fillStyle = pal[Math.floor(rnd() * pal.length)]; x.fillRect(c, r, 1, 1); }
      x.globalCompositeOperation = 'source-over';
    },
  };
  const circles = { 'BUILT 26': false, 'Zen Garden': true, 'Wall of Flame': true, 'Parasite Hunter': true, 'Race Against the Plates': true, 'Generative Portrait Wall': false, 'Built Different': false };
  const result = {};
  for (const [name, draw] of Object.entries(shapes)) {
    const cv = document.createElement('canvas'); cv.width = cv.height = N * U;
    const x = cv.getContext('2d'); x.scale(K, K);
    await draw(x);
    const data = x.getImageData(0, 0, N * U, N * U).data;
    const pieces = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const i = ((r * U + U / 2) * N * U + (c * U + U / 2)) * 4;
      if (data[i + 3] < 128) continue;
      const hex = '#' + [0, 1, 2].map((k) => data[i + k].toString(16).padStart(2, '0')).join('');
      // lens and centre dots read better round even in a square-pixel shape
      const round = circles[name] || (name === 'Generative Portrait Wall' && hex !== '#111111' && hex !== '#ff7500');
      pieces.push({ c, r, color: hex, circle: round, scale: 0.78 });
    }
    result[name] = { n: N, pieces, png: cv.toDataURL() };
  }
  return result;
}, mSvg);
writeFileSync(process.argv[2], JSON.stringify(out));
// contact sheet of the sampled grids
console.log(Object.entries(out).map(([k, v]) => `${k}: ${v.pieces.length}`).join(', '));
await b.close();
