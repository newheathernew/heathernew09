DEPLOY NOTE — 2026-12-25 — heathernew.com
What shipped: Hosted the Family Sheet Music Tracker full-screen iframe wrapper and RealFaviconGenerator icon/manifest bundle at https://heathernew.com/music-tracker/ (`public/music-tracker/`) so iOS Safari "Add to Home Screen" uses the custom F-note `apple-touch-icon.png` instead of a gray fallback "M" on `script.google.com`. Marked `noindex, nofollow` and excluded from `sitemap.xml`.
Services restarted: None (static assets on SiteGround; flushed SiteGround dynamic cache via `site-tools-client domain update id=1 flush_cache=1 include_aliases=1`).
What to monitor:
- Confirm `https://heathernew.com/music-tracker/` continues returning HTTP 200 and embedding the Apps Script `/exec` web app cleanly.
- Security header audit note for Tina: `heathernew.com` responses currently omit `Strict-Transport-Security`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, and `Content-Security-Policy` in `public/.htaccess`. Left untouched for this subfolder deploy so existing embeds (Apps Script, GA, CodePen/media) aren't disrupted without a full CSP inventory.
Known edge cases:
- `apple-touch-icon.png` matches the `-[A-Za-z0-9_-]{8,}\.png$` fingerprinted-asset regex in `public/.htaccess`, so Apache serves it with `Cache-Control: public, max-age=31536000, immutable`. If the icon artwork is ever replaced, add a `?v=2` query string to the `<link rel="apple-touch-icon">` tag in `public/music-tracker/index.html`.
- iOS caches Home Screen icons at bookmark creation time; existing gray-"M" shortcuts on Heather's and Jo's iPhones must be deleted and re-added from Safari at `https://heathernew.com/music-tracker/`.
Credentials: SiteGround SSH key (`~/.ssh/id_ed25519_siteground`) and GitHub agent deploy key (`~/.ssh/agent_id_ed25519`); no application secrets in this deploy.
GitHub commit: 06cd1422f011f206f8e146d99326fcf6d30e6f5c + updated `/exec` URL (`AKfycbzlQwy8D...`, `Who has access: Anyone`) (`newheathernew/heathernew09` `main`)
