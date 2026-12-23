// Offline-Cache für die App-Hülle. Daten kommen aus der Datenbank bzw. dem lokalen Speicher.
const CACHE = 'coaching-v57';
const SHELL = ['./', 'index.html', 'styles.css?v=54', 'app.js?v=56', 'config.js?v=26', 'vendor/supabase.js',
  'module/live.js?v=23', 'module/kadervorschlag.js?v=23', 'module/training.js?v=23', 'module/kalender.js?v=23', 'module/spieltag.js?v=23', 'module/team.js?v=23', 'module/werkzeuge.js?v=23', 'module/spieler.js?v=23', 'module/notizen.js?v=23', 'module/auswertung.js?v=23',
  'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/wappen.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // Netz zuerst (immer aktuellste Version), bei Funkloch aus dem Cache
  e.respondWith(fetch(req).then(res => {
    const copy = res.clone();
    caches.open(CACHE).then(c => c.put(req, copy));
    return res;
  }).catch(() => caches.match(req).then(r => r || caches.match('index.html'))));
});
