const CACHE_NAME = 'campusconnect-v1';
// Use relative paths so caching works whether served at domain root or subpath
const ASSETS = [
  'index.html',
  'styles.css',
  'dashboard-styles.css',
  'main.js',
  // module-loader.js removed (dashboard scripts load directly)
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS)));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  e.respondWith(
    caches.match(req).then(cached => cached || fetch(req).then(res => {
      const resClone = res.clone();
      caches.open(CACHE_NAME).then(cache => { if (req.method === 'GET' && res.status === 200) cache.put(req, resClone); });
      return res;
    }).catch(() => caches.match('index.html')))
  );
});


