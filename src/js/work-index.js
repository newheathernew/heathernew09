// Work index: one project per screen. Each project's shape is a Lite-Brite board
// (11x11 holes). Scrolling a project into view presses its pegs into the board
// one by one and brings up the quip and pull quote; scrolling on leaves them in
// place, scrolling back up pulls them out again. The scroll position drives it,
// so it always reverses cleanly. Reduced motion shows everything at once.
import shapes from '../data/project-shapes.json';

const N = 11;
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// The same seeded shuffle every load, so pegs always go in in the same order.
function seeded(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const projects = [...document.querySelectorAll('.wi-project')].map((el, k) => {
  const board = el.querySelector('.wi-board');
  const shape = shapes[el.dataset.shape];
  const filled = new Map(shape.pieces.map((p) => [`${p.c},${p.r}`, p]));
  const pegs = [];
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      const cell = document.createElement('span');
      cell.className = 'wi-hole';
      const p = filled.get(`${c},${r}`);
      if (p) {
        const peg = document.createElement('i');
        if (p.circle) peg.className = 'circle';
        peg.style.setProperty('--c', p.color);
        cell.appendChild(peg);
        pegs.push(peg);
      }
      board.appendChild(cell);
    }
  }
  // Press order: shuffled, like hands filling a Lite-Brite.
  const rand = seeded(k * 7919 + 11);
  for (let i = pegs.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pegs[i], pegs[j]] = [pegs[j], pegs[i]];
  }
  return { el, pegs, shown: -1 };
});

if (reduce) {
  for (const p of projects) {
    p.pegs.forEach((g) => g.classList.add('on'));
    p.el.style.setProperty('--text', 1);
  }
} else {
  document.documentElement.classList.add('wi-motion');
  const clamp = (x) => Math.max(0, Math.min(1, x));
  let ticking = false;
  function frame() {
    ticking = false;
    const vh = window.innerHeight;
    for (const p of projects) {
      const top = p.el.getBoundingClientRect().top;
      // 0 when the project's top reaches the bottom of the screen, 1 once it has
      // risen to 15% from the top. Past that it stays at 1.
      const t = clamp((vh - top) / (vh * 0.85));
      const count = Math.round(clamp(t / 0.75) * p.pegs.length);
      if (count !== p.shown) {
        p.pegs.forEach((g, i) => g.classList.toggle('on', i < count));
        p.shown = count;
      }
      p.el.style.setProperty('--text', clamp((t - 0.55) / 0.35).toFixed(2));
    }
  }
  const request = () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(frame);
    }
  };
  window.addEventListener('scroll', request, { passive: true });
  window.addEventListener('resize', request);
  frame();
}
