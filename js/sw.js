// Service worker Cemara Laundry. Naikkan VERSI setiap kali Anda memperbarui file situs.
const VERSI = 'cemara-v3.3';
const SHELL = ['./', './index.html', './harga.html', './cek.html', './css/style.css', './js/config.js', './js/core.js', './js/printer.js', './js/pages.js', './js/pages2.js', './js/app.js', './js/pwa.js', './js/public.js', './js/chart3d.js', './js/vendor/qrcode.js', './img/logo.png', './img/icon.png', './img/icon-192.png', './manifest.webmanifest'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSI).then((c) => Promise.all(SHELL.map((u) => c.add(u).catch(() => {})))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSI).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;                                   // POST ke server tidak pernah disentuh
  if (url.hostname.indexOf('script.google') >= 0 || url.hostname.indexOf('googleusercontent') >= 0) return; // data API: tidak pernah di-cache
  if (url.origin !== location.origin) {                               // font dll: cache setelah dipakai
    e.respondWith(caches.open(VERSI).then((c) => c.match(req).then((m) => m || fetch(req).then((r) => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }).catch(() => m))));
    return;
  }
  // file sendiri: jaringan dulu (selalu terbaru), cadangan dari cache saat offline
  e.respondWith(fetch(req).then((r) => { if (r.ok) { const cp = r.clone(); caches.open(VERSI).then((c) => c.put(req, cp)); } return r; }).catch(() => caches.match(req).then((m) => m || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error()))));
});
