// Registers the service worker for offline app-shell caching (web build only).
// Base-path aware, so it works at root ("/") and subpaths ("/kvl-arcade/").
//
// The app version is passed as a `?v=` query so the service worker can name its
// cache per release AND so a new version registers a fresh script URL (which
// triggers install → activate → old-cache cleanup). Bumping package.json is all
// that's needed to ship a new app shell to users.

/** Injected at build time by Vite `define` (app version from package.json). */
declare const __APP_VERSION__: string

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const base = import.meta.env.BASE_URL
    const swUrl = `${base}sw.js?v=${encodeURIComponent(__APP_VERSION__)}`
    void navigator.serviceWorker.register(swUrl, { scope: base }).catch(() => {
      // Non-fatal: the app still works online without the service worker.
    })
  })
}
