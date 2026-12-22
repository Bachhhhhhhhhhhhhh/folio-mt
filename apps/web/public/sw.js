/**
 * Folio MT Privacy-Safe Service Worker
 * STRICT RULE: ONLY caches immutable public static assets (icons, manifest, Next static chunks).
 * NEVER caches /api/*, authenticated HTML documents, private notes, CVs, or user responses!
 */
const STATIC_CACHE = 'folio-mt-static-v1';
const SAFE_STATIC_PATHS = ['/manifest.webmanifest', '/icon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.addAll(SAFE_STATIC_PATHS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== STATIC_CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Never touch cross-origin, API routes, auth callbacks, or dynamic HTML pages
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/auth/')) return;

  const isImmutableStatic =
    url.pathname.startsWith('/_next/static/') || SAFE_STATIC_PATHS.includes(url.pathname);

  if (!isImmutableStatic) return;

  event.respondWith(
    caches.match(req).then(
      (cached) =>
        cached ||
        fetch(req).then((res) => {
          if (res.ok && res.status === 200) {
            const clone = res.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put(req, clone));
          }
          return res;
        })
    )
  );
});
