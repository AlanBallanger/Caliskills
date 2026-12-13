// Hors ligne : l'enveloppe de l'app et les données sont mises en cache à l'installation.
// Changer VERSION à chaque livraison pour renouveler le cache.
const VERSION = 'caliskills-v28';
const SHELL = ['./', './index.html', './styles.css', './manifest.webmanifest',
  './js/app.js', './js/state.js', './js/hub.js', './js/region.js', './js/layout.js', './js/ui.js', './js/world.js', './js/radial.js', './js/figures.js',
  './js/viewer3d.js', './js/muscles.js', './vendor/jsm/loaders/GLTFLoader.js', './vendor/jsm/utils/BufferGeometryUtils.js', './vendor/jsm/libs/meshopt_decoder.module.js',

  './data/skills.json', './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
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
    e.respondWith(caches.match(e.request).then(m => m || fetch(e.request).then(r => {
      const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); return r;
    })));
    return;
  }
  // Code de l'appli : le réseau d'abord (nouveautés), mais on bascule sur le cache si c'est trop lent.
  e.respondWith(new Promise(resolve => {
    const t = setTimeout(() => caches.match(e.request).then(m => m && resolve(m)), 2500);
    fetch(e.request).then(r => { clearTimeout(t); const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); resolve(r); })
      .catch(() => { clearTimeout(t); caches.match(e.request).then(m => resolve(m || caches.match('./index.html'))); });
  }));
});
