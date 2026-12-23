// Offline-Cache für die App-Hülle. Daten kommen aus der Datenbank bzw. dem lokalen Speicher.
const CACHE = 'coaching-v53';
const SHELL = ['./', 'index.html', 'styles.css?v=50', 'app.js?v=52', 'config.js?v=22', 'vendor/supabase.js',
  'module/live.js?v=19', 'module/kadervorschlag.js?v=19', 'module/training.js?v=19', 'module/kalender.js?v=19', 'module/spieltag.js?v=19', 'module/team.js?v=19', 'module/werkzeuge.js?v=19', 'module/spieler.js?v=19', 'module/notizen.js?v=19', 'module/auswertung.js?v=19',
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
