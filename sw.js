/* Offline support: app shell is cached on install, data and fonts are cached as they are used. */
const VERSION = 'bubu-v31';
const SHELL = [
  './', 'index.html', 'css/style.css', 'manifest.webmanifest', 'icons/icon-192.png',
  'images/lotus/lotus-0.webp', 'images/lotus/lotus-1.webp', 'images/lotus/lotus-2.webp', 'images/lotus/lotus-3.webp', 'images/lotus/lotus-4.webp', 'images/lotus/lotus-5.webp', 'images/lotus/bouquet.webp',
  'images/backdrops/fog.jpg', 'images/petals/petal-2.webp',
  'js/pinyin.js', 'js/art.js', 'js/store.js', 'js/dict.js', 'js/media.js', 'js/ui.js', 'js/grammar.js', 'js/session.js', 'js/plan.js', 'js/views.js', 'js/stories.js', 'js/app.js',
  'data/dict.js', 'data/tocfl.js', 'data/examples.js', 'data/chars.js', 'data/grammar.js', 'data/stories.js', 'vendor/hanzi-writer.min.js',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const isFont = url.host.includes('fonts.googleapis.com') || url.host.includes('fonts.gstatic.com');
  if (url.origin !== location.origin && !isFont) return;
  // app code: network first so updates arrive; everything else: cache first
  const networkFirst = url.origin === location.origin && /\.(html|css|js)$|\/$/.test(url.pathname) && !url.pathname.includes('/data/');
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    if (networkFirst) {
      try {
        const res = await fetch(req);
        if (res.ok) cache.put(req, res.clone());
        return res;
      } catch {
        return (await cache.match(req)) || (await cache.match('index.html'));
      }
    }
    const hit = await cache.match(req);
    if (hit) return hit;
    const res = await fetch(req);
    if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
    return res;
  })());
});
