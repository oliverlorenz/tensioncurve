const CACHE = 'tensioncurve-' + __VERSION__;
const FILES = __FILES__;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)));
});

// Erst wenn der Nutzer den Hinweis antippt, sonst wechselt die Version mitten in einer Einschätzung (Issue #88).
self.addEventListener('message', (event) => {
  if (event.data === 'aktivieren') void self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('tensioncurve-') && k !== CACHE).map((k) => caches.delete(k)))),
  );
});

// Zuerst aus dem Speicher: Die erste Frage soll sofort da sein.
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const key = event.request.mode === 'navigate' ? './' : event.request;
  event.respondWith(
    caches
      .open(CACHE)
      .then((cache) => cache.match(key, { ignoreVary: true }))
      .then((hit) => hit ?? fetch(event.request)),
  );
});
