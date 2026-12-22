const CACHE_PREFIX = 'folio-mt-static-';
const STATIC_CACHE = CACHE_PREFIX + 'v2';
const OFFLINE_PAGE = '/folio-offline.html';
const SAFE_STATIC_PATHS = [
  '/manifest.webmanifest',
  '/icon.svg',
  '/folio-192.png',
  '/folio-512.png',
  '/folio-maskable-512.png',
  OFFLINE_PAGE,
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.addAll(SAFE_STATIC_PATHS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== STATIC_CACHE)
        .map((key) => caches.delete(key))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || /^\/(?:api|auth)(?:\/|$)/.test(url.pathname)) return;

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(async () => {
      const cache = await caches.open(STATIC_CACHE);
      return (await cache.match(OFFLINE_PAGE)) ?? Response.error();
    }));
    return;
  }

  if (!url.pathname.startsWith('/_next/static/') && !SAFE_STATIC_PATHS.includes(url.pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(STATIC_CACHE);
    const cached = await cache.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok && !response.redirected) {
      await cache.put(request, response.clone()).catch(() => {});
    }
    return response;
  })());
});
