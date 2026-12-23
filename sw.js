// Offline-Cache für die App-Hülle. Daten kommen aus der Datenbank bzw. dem lokalen Speicher.
const CACHE = 'coaching-v60';
const SHELL = ['./', 'index.html', 'styles.css?v=57', 'app.js?v=59', 'config.js?v=29', 'vendor/supabase.js',
  'module/live.js?v=26', 'module/kadervorschlag.js?v=26', 'module/training.js?v=26', 'module/kalender.js?v=26', 'module/spieltag.js?v=26', 'module/team.js?v=26', 'module/werkzeuge.js?v=26', 'module/spieler.js?v=26', 'module/notizen.js?v=26', 'module/auswertung.js?v=26',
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
