const CACHE_NAME = 'mlbet-cache-v4';
const urlsToCache = [
  './',
  './index.html',
  './index.css',
  './css/history.css',
  './js/api.js',
  './js/models.js',
  './js/recommendations.js',
  './js/history.js',
  './js/ui.js',
  './js/app.js',
  './manifest.json',
  './assets/iconoapp.png'
];

self.addEventListener('install', event => {
  self.skipWaiting(); // Force the waiting service worker to become the active service worker.
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        return cache.addAll(urlsToCache);
      })
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(self.clients.claim()); // Take control of all clients immediately
  
  const cacheWhitelist = [CACHE_NAME];
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          if (cacheWhitelist.indexOf(cacheName) === -1) {
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
});

self.addEventListener('fetch', event => {
  // Ignorar peticiones a las APIs externas (statsapi, the-odds-api, firestore)
  if (
    event.request.url.includes('api.the-odds-api.com') || 
    event.request.url.includes('statsapi.mlb.com') ||
    event.request.url.includes('googleapis.com') ||
    event.request.url.includes('gstatic.com')
  ) {
    return;
  }

  // Network-First strategy
  event.respondWith(
    fetch(event.request)
      .then(response => {
        // Si la red funcionó, guardamos una copia fresca en caché y la retornamos
        if (response && response.status === 200) {
          const responseClone = response.clone();
          caches.open(CACHE_NAME).then(cache => {
            cache.put(event.request, responseClone);
          });
        }
        return response;
      })
      .catch(() => {
        // Si falló la red (estamos offline), usamos la caché
        return caches.match(event.request);
      })
  );
});
