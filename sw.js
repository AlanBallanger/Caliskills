// Hors ligne : l'enveloppe de l'app et les données sont mises en cache à l'installation.
// Changer VERSION à chaque livraison pour renouveler le cache.
const VERSION = 'caliskills-v208';
const SHELL = ['./', './index.html', './styles.css', './manifest.webmanifest',
  './js/app.js', './js/state.js', './js/hub.js', './js/region.js', './js/layout.js', './js/ui.js', './js/world.js', './js/haptics.js', './js/photos.js', './js/test-lien.html', './js/fx.js', './js/radial.js', './js/islands.js', './js/figures.js',
  './js/viewer3d.js', './js/muscles.js', './js/muscle-parts.js', './js/guides.js', './js/gear.js', './js/descriptions.js', './js/families.js', './js/names.js', './js/guide-bases.js', './vendor/jsm/loaders/GLTFLoader.js', './vendor/jsm/utils/BufferGeometryUtils.js', './vendor/jsm/libs/meshopt_decoder.module.js',

  './data/skills.json', './assets/fonts/archivo.woff2', './assets/muscle/hero/push.webp', './assets/muscle/hero/pull.webp', './assets/muscle/hero/legs.webp', './assets/muscle/hero/core.webp', './icons/app-180.png', './icons/app-192.png', './icons/app-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Réseau d'abord pour garder l'app à jour, cache en secours hors ligne.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  const lourd = /\/(assets|vendor|icons|data)\//.test(url.pathname);
  if (lourd) {
    // Fichiers lourds et versionnés avec l'appli : le cache d'abord, le réseau seulement la première fois.
    e.respondWith(caches.match(e.request).then(m => m || fetch(e.request, { cache: 'no-cache' }).then(r => {
      const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); return r;
    })));
    return;
  }
  // Code de l'appli : toujours servi depuis le cache de la version en cours (précaché à l'installation), pour ne jamais mélanger d'anciens et de nouveaux modules.
  e.respondWith(caches.open(VERSION).then(c => c.match(e.request)).then(m => m || fetch(e.request).then(r => {
    const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); return r;
  }).catch(() => caches.match('./index.html'))));
});
