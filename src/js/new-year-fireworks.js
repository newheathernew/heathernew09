// New Year: the homepage's "Don't click until 2027" link opens a 30-second
// Lite-Brite fireworks show set to Auld Lang Syne.
// Runs Dec 31 to Jan 7, so it retires itself; ?fireworks forces it on.
// The show and its music live in new-year-show.js and load only when the link
// is pressed, so ordinary page views carry almost nothing.
//
// Self-contained on purpose: injected into every page by vite.config.ts, and
// the homepage does not load global.css, so it brings its own styles.
import '../css/new-year-fireworks.css';

function inSeason(d = new Date()) {
  if (new URLSearchParams(location.search).has('fireworks')) return true;
  return (d.getMonth() === 11 && d.getDate() === 31) || (d.getMonth() === 0 && d.getDate() <= 7);
}

// Any [data-fireworks] button opens the show. The homepage has one, hidden
// until the season starts so it never sits there dead the rest of the year.
function wireLinks() {
  for (const btn of document.querySelectorAll('[data-fireworks]')) {
    btn.closest('[hidden]')?.removeAttribute('hidden');
    btn.addEventListener('click', () => import('./new-year-show.js').then((m) => m.openShow(btn)));
  }
}

if (inSeason()) wireLinks();
