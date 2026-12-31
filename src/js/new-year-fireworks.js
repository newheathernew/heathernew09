// New Year: a "Happy New Year" tab at middle left (bottom corner on phones)
// that opens a 30-second Lite-Brite fireworks show set to Auld Lang Syne.
// Runs Dec 31 to Jan 7, so it retires itself; ?fireworks forces it on.
// The show and its music live in new-year-show.js and load only when the tab
// is pressed, so ordinary page views carry almost nothing.
//
// Self-contained on purpose: injected into every page by vite.config.ts, and
// the homepage does not load global.css, so it brings its own styles.
import '../css/new-year-fireworks.css';

function inSeason(d = new Date()) {
  if (new URLSearchParams(location.search).has('fireworks')) return true;
  return (d.getMonth() === 11 && d.getDate() === 31) || (d.getMonth() === 0 && d.getDate() <= 7);
}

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
  btn.setAttribute('aria-label', 'Play the Happy New Year fireworks show');
  btn.innerHTML = `${ROCKET_ICON}<span class="hn-fw-tab__label">Happy New Year</span>`;
  btn.addEventListener('click', () => import('./new-year-show.js').then((m) => m.openShow(btn)));
  document.body.appendChild(btn);
}

if (inSeason()) buildTab();
