/**
 * Network first: when the local server runs, the app always loads the latest files.
 * The cache is only a fallback so the window still opens if the server is off.
 * Task data (/api/tasks) is never cached.
 */
const CACHE_NAME = 'todos-v2';

const ASSETS = [
  './',
  'index.html',
  'css/styles.css',
  'js/store.js',
  'js/api.js',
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
  const url = new URL(request.url);
  const isApi = url.pathname.endsWith('/api/tasks');
  if (request.method !== 'GET' || url.origin !== self.location.origin || isApi) return;

  event.respondWith(
    fetch(request)
      .then(async (response) => {
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }
        return response;
      })
      .catch(() => caches.match(request, { ignoreSearch: true })),
  );
});
