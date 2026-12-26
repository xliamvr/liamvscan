// Liamvscan Service Worker — network-first untuk file sendiri,
// fallback cache saat offline. Naikkan versi cache setiap rilis.
const CACHE_NAME = 'liamvscan-v3.11.1';
const ASSETS = [
  './',
  './index.html',
  './promo.html',
  './css/themes.css',
  './css/style.css',
  './css/promo.css',
  './js/icons.js',
  './js/theme.js',
  './js/db.js',
  './js/excel.js',
  './js/scanner.js',
  './js/vendor/three.min.js',
  './js/kingdom3d.js',
  './js/lokasi.js',
  './js/gudang3d.js',
  './js/report-sales.js',
  './js/report-mtd-ytd.js',
  './js/xlsx-writer.js',
  './js/report-broken.js',
  './js/report-il.js',
  './js/report-final.js',
  './js/absensi.js',
  './js/app.js',
  './js/promo.js',
  './manifest.json',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/icon-maskable-512.png',
  './assets/icons/apple-touch-icon.png',
  './assets/icons/favicon-64.png',
  './assets/logo.webp',
  './assets/fonts/cinzel-decorative-700.woff2',
  './assets/fonts/cinzel-decorative-900.woff2',
  './assets/fonts/cinzel-var.woff2',
  './assets/kingdoms/olympus.webp',
  './assets/kingdoms/tartarus.webp'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).catch(() => {})
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  // Library CDN dibiarkan ke cache HTTP browser; jangan simpan respons
  // opaque/error ke cache aplikasi.
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME)
            .then((cache) => cache.put(event.request, clone))
            .catch(() => {});
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(event.request, { ignoreSearch: true });
        if (cached) return cached;
        if (event.request.mode === 'navigate') {
          return caches.match('./index.html', { ignoreSearch: true });
        }
        return Response.error();
      })
  );
});
