const CACHE_PREFIX = 'eqai-shell-';
const CACHE_NAME = CACHE_PREFIX + 'v2';
const SHELL_URLS = new Set([
  './',
  './index.html',
  './cosmos.css',
  './cosmos.js',
  './thought-experiment.js',
  './manifest.json',
  './icons/eqai-icon-180.png?v=2',
  './icons/eqai-icon-192.png?v=2',
  './icons/eqai-icon-512.png?v=2'
].map(path => new URL(path, self.registration.scope).href));

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll([...SHELL_URLS]))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(names => Promise.all(
      names
        .filter(name => name === 'ai-futures-v1' ||
          (name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME))
        .map(name => caches.delete(name))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (event.request.mode === 'navigate') url.search = '';
  if (!SHELL_URLS.has(url.href)) return;

  event.respondWith(
    fetch(event.request).then(response => {
      if (response.ok && event.request.url === url.href) {
        const copy = response.clone();
        event.waitUntil(
          caches.open(CACHE_NAME).then(cache => cache.put(url.href, copy))
            .catch(error => console.warn('EQAI cache refresh failed', error))
        );
      }
      return response;
    }, async () => (await caches.match(url.href)) ?? Response.error())
  );
});
