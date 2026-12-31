/* Vanitas service worker: makes the site installable and keeps the shell available offline. */
const CACHE = 'vanitas-v3';
const SHELL = [
  './',
  './index.html',
  './manifest.json',
  './css/main.css',
  './js/early.js',
  './js/firebase.js',
  './js/core.js',
  './js/nsfw.js',
  './js/titles.js',
  './js/chapters.js',
  './js/comments.js',
  './js/profile.js',
  './js/settings.js',
  './js/admin.js',
  './js/auth.js',
  './js/router.js',
  './js/pwa.js',
  './js/designer.js',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Firebase, fonts and other cross-origin calls go straight to the network.
  if (url.origin !== self.location.origin) return;

  // Navigations: network first so a deploy is picked up, cached shell as the offline fallback.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then(res => {
          const copy = res.clone();
          caches.open(CACHE).then(cache => cache.put(req, copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match(req).then(hit => hit || caches.match('./index.html')))
    );
    return;
  }

  // Static assets: cache first, refreshed in the background.
  event.respondWith(
    caches.match(req).then(hit => {
      const net = fetch(req).then(res => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE).then(cache => cache.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});
