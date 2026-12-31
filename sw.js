// Offline-Cache für die App-Hülle. Daten kommen aus der Datenbank bzw. dem lokalen Speicher.
const CACHE = 'coaching-v75';
const SHELL = ['./', 'index.html', 'styles.css?v=72', 'app.js?v=74', 'config.js?v=44', 'vendor/supabase.js',
  'module/live.js?v=41', 'module/kadervorschlag.js?v=41', 'module/training.js?v=41', 'module/kalender.js?v=41', 'module/spieltag.js?v=41', 'module/team.js?v=41', 'module/werkzeuge.js?v=41', 'module/spieler.js?v=41', 'module/notizen.js?v=41', 'module/auswertung.js?v=41', 'module/prinzipien.js?v=41', 'module/grundformen.js?v=41', 'module/plan.js?v=41', 'module/platz.js?v=41', 'module/schnell.js?v=41', 'module/werkstatt.js?v=41', 'module/netz.js?v=41', 'module/weg.js?v=41', 'module/uebung.js?v=41', 'module/sonntag.js?v=41', 'module/papiere.js?v=41', 'module/auftrag.js?v=41', 'module/messen.js?v=41', 'module/turnier.js?v=41', 'module/tipp.js?v=41', 'module/aufbau.js?v=41', 'module/zettel.js?v=41', 'module/matchplan.js?v=41', 'module/standards.js?v=41', 'module/akte.js?v=41', 'module/spielplus.js?v=41', 'module/frage.js?v=41', 'module/trainplus.js?v=41', 'module/mitnehmen.js?v=41', 'module/gespraech.js?v=41', 'module/nachtrag.js?v=41', 'module/impuls.js?v=41', 'module/tausch.js?v=41', 'module/sterne.js?v=41', 'module/steckbrief.js?v=41', 'module/kabine.js?v=41', 'module/fuenf.js?v=41', 'module/weniger.js?v=41', 'module/zusammen.js?v=41', 'module/sicherung.js?v=41',
  'raetsel.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/wappen.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
const WARTEN = 3000; // so lange darf das Netz brauchen, dann kommt der gespeicherte Stand
let lahm = 0; // zuletzt zu langsam: die nächsten Dateien warten eine halbe Minute lang nicht noch einmal
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), da = await c.match(req);
    // Dateien mit Versionsnummer ändern sich nie: sofort aus dem Speicher. So passen Startseite und Programm immer zusammen.
    if (da && url.searchParams.has('v')) return da;
    // Sonst Netz zuerst (immer aktuellste Version), bei Funkloch oder sehr schwachem Netz aus dem Speicher. Fehlerseiten werden nie gespeichert.
    const netz = fetch(req).then(res => { if (res.status === 200) { const fertig = c.put(req, res.clone()).catch(() => { }); try { e.waitUntil(fertig); } catch (_) { } } return res; });
    if (da) return Promise.race([netz.catch(() => da), new Promise(z => setTimeout(() => { lahm = Date.now(); z(da); }, Date.now() - lahm < 30000 ? 0 : WARTEN))]);
    // Startseite nur als Ersatz für die App selbst, nie für Programmdateien oder die Spieler-Seite
    return netz.catch(async x => { const start = req.mode === 'navigate' && /\/(index\.html)?$/.test(url.pathname) && await c.match('index.html'); if (start) return start; throw x; });
  })());
});
