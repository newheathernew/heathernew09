// Red lens reveal (Elanco, GPE 2025). Each paw print hides a message in cyan
// under a red-and-white speckle. The lens window is pure red with
// mix-blend-mode: multiply, so red and white under it both read as one flat
// red while cyan multiplies to near black: the same color theory as the
// printed decoder card. Mouse: the card follows the pointer. Touch and
// keyboard: tapping or focusing a paw moves the card onto it.

const stage = document.querySelector('.lens-stage');
const card = stage && stage.querySelector('.lens-card');

if (stage && card) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let shown = false;

  // The card is positioned with left/top, never transform: a transform would
  // make it an isolated group and the multiply would have nothing to blend with.
  const place = (x, y, glide) => {
    const r = stage.getBoundingClientRect();
    const w = card.offsetWidth;
    const h = card.offsetHeight;
    // Centre the red window (top part of the card) on the point.
    const win = card.querySelector('.lens-window');
    const wy = win.offsetTop + win.offsetHeight / 2;
    const left = Math.max(-w / 2, Math.min(r.width - w / 2, x - r.left - w / 2));
    const top = Math.max(-wy, Math.min(r.height - wy, y - r.top - wy));
    card.classList.toggle('is-gliding', Boolean(glide) && !reduced);
    card.style.left = `${left}px`;
    card.style.top = `${top}px`;
    if (!shown) {
      shown = true;
      stage.classList.add('has-lens');
    }
  };

  const onPaw = (paw, glide) => {
    const b = paw.getBoundingClientRect();
    place(b.left + b.width / 2, b.top + b.height * 0.62, glide);
    stage.querySelectorAll('.paw').forEach((p) => p.classList.toggle('is-read', p === paw));
  };

  stage.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') place(e.clientX, e.clientY, false);
  });
  stage.addEventListener('click', (e) => {
    const paw = e.target.closest('.paw');
    if (paw) onPaw(paw, true);
  });
  stage.addEventListener('focusin', (e) => {
    const paw = e.target.closest('.paw');
    if (paw) onPaw(paw, true);
  });

  // Start with the card resting on the first paw, so the idea is obvious.
  const first = stage.querySelector('.paw');
  const start = () => first && onPaw(first, false);
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
  window.addEventListener('resize', () => {
    const read = stage.querySelector('.paw.is-read');
    if (read) onPaw(read, false);
  });
}
