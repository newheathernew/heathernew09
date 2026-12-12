/**
 * GLOBAL HEADER NAV
 */
document.addEventListener('click', (e) => {
  const overlay = document.getElementById('pages-overlay');

  // Open Menu
  if (e.target.closest('#nav-hamburger-icon')) {
    overlay?.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  // Close Menu (X button, clicking outside, or clicking a link)
  if (
    e.target.closest('#pages-close-menu') ||
    e.target === overlay ||
    e.target.closest('.pages-main-nav a')
  ) {
    overlay?.classList.remove('open');
    document.body.style.overflow = '';
  }
});

function markActiveLink() {
  const currentPath = window.location.pathname;
  const navLinks = document.querySelectorAll('.pages-main-nav a');

  navLinks.forEach((link) => {
    const linkPath = link.getAttribute('href');
    // Compare without .html or a trailing slash, so /about and /about.html both match
    const normalizedLink = linkPath.replace(/\.html$/, '').replace(/\/$/, '');
    const normalizedCurrent = currentPath.replace(/\.html$/, '').replace(/\/$/, '');

    if (normalizedCurrent === normalizedLink || (currentPath === '/' && linkPath === '/')) {
      link.classList.add('active');
    } else {
      link.classList.remove('active');
    }
  });
}

// Run on load
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', markActiveLink);
} else {
  markActiveLink();
}
