// BaseRivals Progressive Web App Service Worker
const CACHE_NAME = 'baserivals-pwa-v1';

const STATIC_ASSETS = [
  '/',
  '/manifest.json',
  '/assets/splash/victory.png',
  '/assets/splash/defeat.png',
  '/assets/cartoon_ui/green/gamepad.png',
  '/assets/cartoon_ui/yellow/trophy.png',
  '/assets/cartoon_ui/yellow/star.png',
  '/images/chess_3d.jpg',
  '/images/checkers_3d.jpg',
  '/images/ludo_3d.jpg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch((err) => {
        console.warn('[SW] Cache addAll warning:', err);
      });
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  // Pass through non-GET and API / socket requests directly to network
  if (
    event.request.method !== 'GET' ||
    event.request.url.includes('/api/') ||
    event.request.url.includes('/socket.io') ||
    event.request.url.startsWith('chrome-extension')
  ) {
    return;
  }

  event.respondWith(
    fetch(event.request).catch(() => {
      return caches.match(event.request).then((cachedResponse) => {
        if (cachedResponse) return cachedResponse;
        if (event.request.mode === 'navigate') {
          return caches.match('/');
        }
      });
    })
  );
});
