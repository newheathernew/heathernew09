// Audio sampler: any button with data-audio-src plays and pauses its clip.
// One clip plays at a time; the label reads Play, Loading, Pause.
const buttons = document.querySelectorAll('.ds-audio-sampler [data-audio-src]');
const players = new Map();

function setState(btn, state) {
  btn.textContent = state === 'playing' ? 'Pause' : state === 'loading' ? 'Loading' : 'Play';
  btn.setAttribute('aria-pressed', String(state === 'playing'));
}

buttons.forEach((btn) => {
  btn.addEventListener('click', () => {
    let audio = players.get(btn);
    if (!audio) {
      audio = new Audio(btn.dataset.audioSrc);
      audio.addEventListener('ended', () => setState(btn, 'paused'));
      audio.addEventListener('pause', () => setState(btn, 'paused'));
      audio.addEventListener('playing', () => setState(btn, 'playing'));
      players.set(btn, audio);
    }
    if (audio.paused) {
      players.forEach((other) => other !== audio && other.pause());
      setState(btn, 'loading');
      audio.play().catch(() => setState(btn, 'paused'));
    } else {
      audio.pause();
    }
  });
});
