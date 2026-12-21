/* Service worker: guarda el juego para jugar sin conexión. VERSION la pone tools/build.js (huella del contenido). */
const VERSION = 'fpsm-9895c080a3';
const FILES = ['./', './index.html', './manifest.webmanifest', './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.pathname.endsWith('/version.json')) { e.respondWith(fetch(req, { cache: 'no-store' }).catch(() => new Response('{}'))); return; }
  if (url.hostname.endsWith('goatcounter.com')) return; // métrica: nunca desde caché
  if (url.hostname.endsWith('supabase.co')) return; // modo online: siempre en directo
  if (url.origin !== location.origin) { // fuentes de Google: caché si se puede
    e.respondWith(caches.open(VERSION).then(c => c.match(req).then(hit => hit || fetch(req).then(r => { c.put(req, r.clone()); return r; }).catch(() => hit))));
    return;
  }
  // red primero (para recibir actualizaciones), caché si no hay conexión
  e.respondWith(fetch(req).then(r => { const cp = r.clone(); caches.open(VERSION).then(c => c.put(req, cp)); return r; }).catch(() => caches.match(req).then(h => h || caches.match('./index.html'))));
});
