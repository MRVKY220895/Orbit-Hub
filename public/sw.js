const CACHE_NAME = 'orbit-hub-v55';
const ASSETS = ['./', './index.html', './manifest.json', './icon.svg', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './keep-awake.html', './keep-awake.js', './shop.html', './shop.js', './trip.html', './trip.js', './recipe.html', './recipe.js'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll(ASSETS.map((a) => new Request(a, { cache: 'no-cache' })))
    )
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  // Only cache same-origin app shell assets; never intercept cross-origin APIs, fonts, or reCAPTCHA
  if (url.origin !== self.location.origin) {
    return;
  }
  if (event.request.method !== 'GET') return;

  const isHashedAsset = url.pathname.includes('/assets/');
  const networkReq = isHashedAsset ? event.request : new Request(event.request, { cache: 'no-cache' });

  event.respondWith(
    fetch(networkReq)
      .then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const contentType = res.headers.get('content-type') || '';
          const badChunkFallback = isHashedAsset && contentType.includes('text/html');
          if (!badChunkFallback) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
        }
        return res;
      })
      .catch(() =>
        caches.match(event.request).then(
          (hit) => hit || caches.match(event.request, { ignoreSearch: true })
        )
      )
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow('./');
      return undefined;
    })
  );
});
