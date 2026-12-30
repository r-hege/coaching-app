// Offline-Cache für die App-Hülle. Daten kommen aus der Datenbank bzw. dem lokalen Speicher.
const CACHE = 'coaching-v69';
const SHELL = ['./', 'index.html', 'styles.css?v=66', 'app.js?v=68', 'config.js?v=38', 'vendor/supabase.js',
  'module/live.js?v=35', 'module/kadervorschlag.js?v=35', 'module/training.js?v=35', 'module/kalender.js?v=35', 'module/spieltag.js?v=35', 'module/team.js?v=35', 'module/werkzeuge.js?v=35', 'module/spieler.js?v=35', 'module/notizen.js?v=35', 'module/auswertung.js?v=35', 'module/prinzipien.js?v=35', 'module/grundformen.js?v=35', 'module/plan.js?v=35', 'module/platz.js?v=35', 'module/schnell.js?v=35', 'module/werkstatt.js?v=35', 'module/netz.js?v=35', 'module/weg.js?v=35', 'module/uebung.js?v=35', 'module/sonntag.js?v=35', 'module/papiere.js?v=35', 'module/auftrag.js?v=35', 'module/messen.js?v=35', 'module/turnier.js?v=35', 'module/tipp.js?v=35', 'module/aufbau.js?v=35', 'module/zettel.js?v=35', 'module/matchplan.js?v=35', 'module/mitnehmen.js?v=35', 'module/gespraech.js?v=35', 'module/fuenf.js?v=35', 'module/weniger.js?v=35',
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
