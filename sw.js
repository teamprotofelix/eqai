const CACHE_PREFIX = 'eqai-shell-';
const CACHE_NAME = CACHE_PREFIX + 'v15';
const SHELL_URLS = new Set([
  './',
  './index.html',
  './cosmos.css',
  './cosmos.js',
  './assets/3d/living-card.css',
  './assets/3d/living-card.js',
  './assets/ecosystem/gateway.css',
  './assets/ecosystem/gateway.js',
  './consultation.jpg',
  './paused/quality.html',
  './paused/quality-api-transition.webp',
  './images/services/ai-invention-office-card.webp',
  './images/services/ai-spacetime-lab-card.webp',
  './images/services/logos-01-card.webp',
  './icons/aio-mark.svg',
  './icons/github-invertocat.svg',
  './manifest.json',
  './icons/eqai-icon-180.png?v=2',
  './icons/eqai-icon-192.png?v=2',
  './icons/eqai-icon-512.png?v=2'
].map(path => new URL(path, self.registration.scope).href));

const LAZY_3D_URL = new URL('./assets/3d/', self.registration.scope).href;

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      // An update can arrive before the browser's previously cached HTML expires.
      .then(cache => cache.addAll([...SHELL_URLS].map(url => new Request(url, { cache: 'reload' }))))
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
  if (event.request.mode === 'navigate') {
    url.search = '';
    url.hash = '';
  }
  const lazy3D = url.href.startsWith(LAZY_3D_URL) && url.pathname.endsWith('.js');
  if (!SHELL_URLS.has(url.href) && !lazy3D) return;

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
