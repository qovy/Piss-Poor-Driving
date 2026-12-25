// Service worker: keeps the whole game for offline play.
// scripts/offline.ts fills in the version and file list at build time.
const PREFIX = 'piss-poor-driving-';
const CACHE = PREFIX + '__VERSION__';
const FILES = __FILES__;
const scope = self.registration.scope;

self.addEventListener('install', (event) => {
  // 'reload' skips the browser's own cache, so files always match this version.
  event.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll(FILES.map((f) => new Request(scope + f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  // Other projects on the same address have caches too: only touch our own.
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = request.mode === 'navigate' ? await cache.match(scope) : await cache.match(request, { ignoreSearch: true });
    return hit ?? fetch(request);
  })());
});
