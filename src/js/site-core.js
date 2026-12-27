/**
 * SITE CORE: Unified Logic
 */
import './motion-control.js';

(function () {
  'use strict';

  // --- 1. PATH RESOLVER (Minimalist) ---
  window.APP_BASE = window.location.origin;

  // Only prefixes /partials/ for HTML fragments.
  // Otherwise, returns the path as-is from the root.
  window.resolvePath = (path, isPartial = true) => {
    const cleanPath = path.replace(/^(\/|\.\/|\.\.\/|partials\/)/, '');
    if (isPartial) {
      return `${window.APP_BASE}/partials/${cleanPath}`;
    }
    return `/${cleanPath}`;
  };

  // --- 2. SECTION MANAGER ---
  class SectionManager {
    constructor() {
      this.activeSection = null;
      this.sections = new Map();
    }
    register(id, activate, deactivate) {
      this.sections.set(id, { activate, deactivate, isActive: false });
      const el = document.getElementById(id);
      if (el?.getAttribute('data-is-intersecting') === 'true') this.activate(id);
    }
    activate(id) {
      if (this.activeSection && this.activeSection !== id) {
        const curr = this.sections.get(this.activeSection);
        if (curr?.isActive) {
          curr.deactivate();
          curr.isActive = false;
        }
      }
      const sec = this.sections.get(id);
      if (sec && !sec.isActive) {
        sec.activate();
        sec.isActive = true;
        this.activeSection = id;
      }
    }
    deactivate(id) {
      const sec = this.sections.get(id);
      if (sec?.isActive) {
        sec.deactivate();
        sec.isActive = false;
      }
      if (this.activeSection === id) this.activeSection = null;
    }
  }
  window.sectionManager = new SectionManager();

  // --- 3. DYNAMIC OBSERVERS (No Recursion) ---
  const sectionObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        const id = entry.target.id;
        if (!id) return;
        if (entry.isIntersecting) {
          entry.target.setAttribute('data-is-intersecting', 'true');
          window.sectionManager.activate(id);
        } else {
          entry.target.setAttribute('data-is-intersecting', 'false');
          window.sectionManager.deactivate(id);
        }
      });
    },
    { threshold: 0.1 }
  );

  const domWatcher = new MutationObserver((mutations) => {
    if (!mutations.some((m) => m.addedNodes.length > 0)) return;

    document.querySelectorAll('section[id]').forEach((sec) => {
      if (sec.getAttribute('data-observed') !== 'true') {
        sectionObserver.observe(sec);
        sec.setAttribute('data-observed', 'true');
      }
    });

    if (document.getElementById('footer-trigger') && !window.footerInitialized) {
      initFooterSkater();
    }
  });

  // --- 4. FOOTER SKATER LOGIC (Restored & Reliable) ---
  function initFooterSkater() {
    const skater = document.getElementById('mouse-skater');
    const flipper = document.getElementById('mouse-flipper');
    const footerWrapper = document.getElementById('footer-trigger');

    if (!skater || !flipper || !footerWrapper || window.footerInitialized) return;
    window.footerInitialized = true;

    let currentX = -110,
      targetX = -110,
      lastScrollY = window.scrollY;
    let currentDirection = 'down',
      pauseTimeout = null,
      isVisible = false;
    const lerp = 0.12;

    const observer = new IntersectionObserver(
      (e) => {
        isVisible = e[0].isIntersecting;
      },
      { threshold: 0 }
    );
    observer.observe(footerWrapper);

    function updateAnimation() {
      if (!isVisible) {
        requestAnimationFrame(updateAnimation);
        return;
      }

      const scrollY = window.scrollY;
      const windowHeight = window.innerHeight;
      const rect = footerWrapper.getBoundingClientRect();

      const delta = scrollY - lastScrollY;
      if (Math.abs(delta) > 0.5) {
        const newDirection = delta > 0 ? 'down' : 'up';
        if (newDirection !== currentDirection) {
          currentDirection = newDirection;
          if (currentDirection === 'up') {
            flipper.classList.add('facing-left');
            skater.style.setProperty('--direction-scale', '-1');
          } else {
            flipper.classList.remove('facing-left');
            skater.style.setProperty('--direction-scale', '1');
          }
        }
        skater.classList.remove('paused');
        clearTimeout(pauseTimeout);
        pauseTimeout = setTimeout(() => skater.classList.add('paused'), 100);
      }

      const progress = Math.max(0, Math.min(1, (windowHeight - rect.top) / 500));
      targetX = -110 + progress * (window.innerWidth + 110);
      currentX += (targetX - currentX) * lerp;
      skater.style.transform = `translateX(${currentX}px)`;

      lastScrollY = scrollY;
      requestAnimationFrame(updateAnimation);
    }
    updateAnimation();
  }

  // --- 5. INITIALIZE ---
  domWatcher.observe(document.body, { childList: true, subtree: true, attributes: false });
  if (document.getElementById('footer-trigger')) initFooterSkater();

  // Nav Logic
  const menu = {
    overlay: () => document.getElementById('pages-overlay'),
    // Links the page can actually show. Some pages hide the Home link.
    links: () =>
      [...document.querySelectorAll('#pages-overlay .pages-main-nav a')].filter(
        (a) => a.getClientRects().length
      ),
    button: () => document.getElementById('nav-block'),
    isOpen: () => !!document.getElementById('pages-overlay')?.classList.contains('open'),
  };

  // Returns true once focus is inside the menu, and stops listening then.
  function focusFirstLink() {
    const overlay = menu.overlay();
    if (!menu.isOpen()) return false;
    if (!overlay.contains(document.activeElement)) menu.links()[0]?.focus();
    const done = overlay.contains(document.activeElement);
    if (done) overlay.removeEventListener('transitionend', focusFirstLink);
    return done;
  }

  // Opening sends focus to the first link and closing hands it back to the
  // Menu button, so a keyboard user is never left on the page behind the menu.
  function setMenu(open, { restoreFocus = true } = {}) {
    const overlay = menu.overlay();
    const navBlock = menu.button();
    if (!overlay) return;
    overlay.classList.toggle('open', open);
    document.getElementById('nav-hamburger-icon')?.classList.toggle('active', open);
    navBlock?.classList.toggle('active', open);
    navBlock?.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
    overlay.removeEventListener('transitionend', focusFirstLink);
    // The overlay fades in from visibility: hidden, and a hidden link cannot
    // take focus, so keep trying as the fade's transitions finish.
    if (open && !focusFirstLink()) overlay.addEventListener('transitionend', focusFirstLink);
    if (!open && restoreFocus) navBlock?.focus();
  }

  document.addEventListener('click', (e) => {
    if (e.target.closest('#nav-block')) {
      setMenu(!menu.isOpen());
      return;
    }
    // A click on the backdrop closes the menu. So does a click on a link, but
    // there the browser is about to navigate, so focus is left alone.
    if (e.target === menu.overlay()) setMenu(false);
    else if (e.target.closest('.pages-main-nav a')) setMenu(false, { restoreFocus: false });
  });

  document.addEventListener('keydown', (e) => {
    if (!menu.isOpen()) return;
    if (e.key === 'Escape') {
      setMenu(false);
      return;
    }
    if (e.key !== 'Tab') return;
    // Keep Tab inside the menu: its links plus the Close button.
    const stops = [...menu.links(), menu.button()].filter(Boolean);
    const at = stops.indexOf(document.activeElement);
    const next = e.shiftKey
      ? at <= 0
        ? stops.length - 1
        : at - 1
      : at === stops.length - 1
        ? 0
        : at + 1;
    e.preventDefault();
    stops[next].focus();
  });
  // Links that open a new tab say so to screen readers. Field Notes builds
  // its cards after load, so newly added links are covered too.
  const NEW_TAB = ' (opens in a new tab)';
  const markNewTab = (root) => {
    root.querySelectorAll?.('a[target="_blank"]:not([data-newtab])').forEach((a) => {
      a.dataset.newtab = '';
      const label = a.getAttribute('aria-label');
      if (label) {
        if (!/new tab/i.test(label)) a.setAttribute('aria-label', label + NEW_TAB);
        return;
      }
      const hint = document.createElement('span');
      hint.textContent = NEW_TAB;
      hint.style.cssText =
        'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap';
      a.append(hint);
    });
  };
  markNewTab(document);
  new MutationObserver((records) => {
    for (const r of records) r.addedNodes.forEach((n) => n.nodeType === 1 && markNewTab(n.parentNode || n));
  }).observe(document.body, { childList: true, subtree: true });
})();
