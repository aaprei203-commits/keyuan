const CACHE_NAME = 'zhiye-crm-v3';
const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.json',
  './assets/icon.svg',
  './styles/tokens.css?v=3',
  './styles/app.css?v=3',
  './src/main.js',
  './src/constants.js',
  './src/utils.js',
  './src/seed.js',
  './src/store.js',
  './src/poster.js',
  './src/views/today.js',
  './src/views/clients.js',
  './src/views/kanban.js',
  './src/views/scripts.js',
  './src/views/analytics.js',
  './src/components/drawer.js',
  './src/components/modals.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Never intercept GitHub API cloud sync calls
  if (url.hostname === 'api.github.com') return;

  // Network-first so GitHub Pages pushes take effect immediately, fallback to cache offline
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
