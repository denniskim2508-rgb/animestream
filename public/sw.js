// Kaisen X service worker.
//
// Goal: the installed app opens instantly (and still boots offline) without ever
// serving stale HTML or stale data.
//   - navigations  → network first, cached shell as fallback
//   - /assets/*    → cache first (hashed filenames, so they never go stale)
//   - images       → cache first, capped so storage cannot grow unbounded
//   - /api/*, HLS, video, range requests → never intercepted
const VERSION = 'v2'
const SHELL_CACHE = `kaisen-shell-${VERSION}`
const STATIC_CACHE = `kaisen-static-${VERSION}`
const IMAGE_CACHE = `kaisen-images-${VERSION}`
const MAX_IMAGES = 80
const SHELL_URLS = ['/', '/manifest.webmanifest', '/favicon.svg', '/icons/icon-192.png']

async function precacheShell() {
  const shell = await caches.open(SHELL_CACHE)
  const staticCache = await caches.open(STATIC_CACHE)
  await Promise.allSettled(SHELL_URLS.map((url) => shell.add(new Request(url, { cache: 'reload' }))))

  // The hashed bundle names only exist in the built HTML, so read them from it.
  try {
    const response = await fetch('/', { cache: 'reload' })
    if (!response.ok) return
    const html = await response.clone().text()
    await shell.put('/index.html', response)
    const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1])
    await Promise.allSettled(assets.map((url) => staticCache.add(new Request(url))))
  } catch {
    // Offline during install: the runtime handlers fill these in later.
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(precacheShell().then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(keys.filter((key) => !key.endsWith(VERSION)).map((key) => caches.delete(key)))
      await self.clients.claim()
    })(),
  )
})

async function trimCache(cacheName, max) {
  const cache = await caches.open(cacheName)
  const keys = await cache.keys()
  if (keys.length <= max) return
  await Promise.all(keys.slice(0, keys.length - max).map((key) => cache.delete(key)))
}

// `mustBeImage` keeps a non-image reply (for example the web page the server
// returns for a missing file, or a half-written download) out of the cache.
// An <img> cannot show that, so caching it would leave a broken picture until
// the cache was cleared by hand.
async function cacheFirst(request, cacheName, max, mustBeImage = false) {
  const cache = await caches.open(cacheName)
  const cached = await cache.match(request)
  if (cached) return cached
  try {
    const response = await fetch(request)
    const type = response?.headers.get('content-type') || ''
    const cacheable = response && (response.ok || response.type === 'opaque') &&
      (!mustBeImage || (response.type === 'opaque' || type.startsWith('image/')))
    if (cacheable) {
      await cache.put(request, response.clone())
      if (max) trimCache(cacheName, max)
    }
    return response
  } catch {
    return Response.error()
  }
}

async function networkFirstNavigation(request) {
  const shell = await caches.open(SHELL_CACHE)
  try {
    const response = await fetch(request)
    if (response && response.ok) await shell.put('/index.html', response.clone())
    return response
  } catch {
    const fallback = (await shell.match('/index.html')) || (await shell.match('/'))
    return fallback || Response.error()
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  const sameOrigin = url.origin === self.location.origin

  // Never sit between the app and its API, the stream passthrough, or byte ranges.
  if (request.headers.has('range')) return
  if (sameOrigin && (url.pathname.startsWith('/api/') || url.pathname === '/sw.js')) return

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstNavigation(request))
    return
  }

  if (sameOrigin && url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirst(request, STATIC_CACHE))
    return
  }

  if (request.destination === 'image' || /\.(png|jpe?g|webp|gif|svg|ico)$/i.test(url.pathname)) {
    event.respondWith(cacheFirst(request, IMAGE_CACHE, MAX_IMAGES, true))
  }
})
