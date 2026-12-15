// Fonctionnement hors ligne : réseau d'abord (pour recevoir les mises à jour), cache en secours.
const CACHE = 'dilutions-v21-3';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png', './icon-180.png',
  './css/app.css', './css/v2.css', './js/v2.js', './fonts/manrope-latin-wght-normal.woff2', './fonts/manrope-latin-ext-wght-normal.woff2', './js/base.js', './js/core.js', './js/legacy.js', './js/shell.js', './data/refs.js',
  './js/tools/recettes.js', './js/tools/convert.js', './js/tools/timers.js', './js/tools/tables.js', './js/tools/pipcheck.js', './js/tools/egaliseur.js', './js/tools/plaque.js', './js/tools/echantillons.js', './js/tools/extras.js', './js/qr.js', './js/xlsx.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(ca => ca.put(e.request, c)); } return r; })
    .catch(() => caches.match(e.request, {ignoreSearch: true}).then(r => r || caches.match('./index.html'))));
});
