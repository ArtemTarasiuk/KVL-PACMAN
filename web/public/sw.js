/* KVL Arcade service worker — minimal, dependency-free app-shell cache.
 * Scope/paths are relative so it works at root and subpath deployments. */

// Version comes from the `?v=` query set by registerSW.ts (the app version).
// A new version → a new cache name → old caches are purged on activate.
const VERSION = new URL(self.location.href).searchParams.get('v') || 'dev'
const CACHE = `kvl-arcade-${VERSION}`
const CACHE_PREFIX = 'kvl-arcade-'

const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png'
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          // Remove only our own stale caches (previous versions).
          keys.filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE).map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return

  const url = new URL(req.url)
  // Never intercept cross-origin requests (e.g. Supabase) — let them hit the
  // network so offline detection / queuing works as designed.
  if (url.origin !== self.location.origin) return

  // Navigations: network-first, fall back to the cached shell when offline.
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).catch(() => caches.match('./index.html')))
    return
  }

  // Static assets: cache-first, then populate the cache on first fetch.
  event.respondWith(
    caches.match(req).then(
      (cached) =>
        cached ||
        fetch(req)
          .then((res) => {
            const copy = res.clone()
            void caches.open(CACHE).then((cache) => cache.put(req, copy))
            return res
          })
          .catch(() => cached)
    )
  )
})
