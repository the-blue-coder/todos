/**
 * Offline support: serve from cache instantly, refresh the cache in the background
 * (stale-while-revalidate). The app keeps working even when the local server is off.
 */
const CACHE_NAME = 'todos-v1';

const ASSETS = [
  './',
  'index.html',
  'css/styles.css',
  'js/store.js',
  'js/task-view.js',
  'js/motion.js',
  'js/drag.js',
  'js/modal.js',
  'js/app.js',
  'favicon.svg',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  const network = fetch(request).then(async (response) => {
    if (response.ok) {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(request, response.clone());
    }
    return response;
  });

  event.waitUntil(network.catch(() => {}));
  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((cached) => cached ?? network),
  );
});
