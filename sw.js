/* Windowsill service worker: cache-first app shell, works fully offline.
 * BUMP CACHE_VERSION ON EVERY DEPLOY so phones pick up the new files.
 * Update flow (v1.7.2): a new worker takes over as soon as it has installed (skipWaiting); the next launch runs
 * the new files. Pages from before 1.7.2 also post {type:'SKIP_WAITING'} from their "Refresh" banner. */
const CACHE_VERSION = 'windowsill-v81';
const SHELL = [
  './', './index.html', './styles.css', './app.js', './care-library.js', './plant-art.js', './config.js', './scanner.js', './doctor-tools.js', './manifest.webmanifest',
  './fonts/Fraunces-latin.woff2', './fonts/Fraunces-Italic-latin.woff2', './fonts/NunitoSans-latin.woff2',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png',
  './icons/splash/splash-1125x2436.png', './icons/splash/splash-1170x2532.png', './icons/splash/splash-1179x2556.png', './icons/splash/splash-1206x2622.png', './icons/splash/splash-1242x2688.png', './icons/splash/splash-1260x2736.png', './icons/splash/splash-1284x2778.png', './icons/splash/splash-1290x2796.png', './icons/splash/splash-1320x2868.png', './icons/splash/splash-750x1334.png', './icons/splash/splash-828x1792.png'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const c = await caches.open(CACHE_VERSION);
    await c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })));
    self.skipWaiting();
  })());
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => /^windowsill-v\d+$/.test(k) && k !== CACHE_VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const req = event.request;
  // Only our own GETs. Pl@ntNet (the one network exception) and its reference images are never cached.
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    event.respondWith(caches.match('./index.html').then(r => r || fetch(req)));
    return;
  }
  event.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
    if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(CACHE_VERSION).then(c => c.put(req, copy)); }
    return res;
  })));
});
