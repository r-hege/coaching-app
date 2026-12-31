// Offline-Cache für die App-Hülle. Daten kommen aus der Datenbank bzw. dem lokalen Speicher.
const CACHE = 'coaching-v77';
const SHELL = ['./', 'index.html', 'styles.css?v=74', 'app.js?v=76', 'config.js?v=46', 'vendor/supabase.js',
  'module/live.js?v=43', 'module/kadervorschlag.js?v=43', 'module/training.js?v=43', 'module/kalender.js?v=43', 'module/spieltag.js?v=43', 'module/team.js?v=43', 'module/werkzeuge.js?v=43', 'module/spieler.js?v=43', 'module/notizen.js?v=43', 'module/auswertung.js?v=43', 'module/prinzipien.js?v=43', 'module/grundformen.js?v=43', 'module/plan.js?v=43', 'module/platz.js?v=43', 'module/schnell.js?v=43', 'module/werkstatt.js?v=43', 'module/netz.js?v=43', 'module/weg.js?v=43', 'module/uebung.js?v=43', 'module/sonntag.js?v=43', 'module/papiere.js?v=43', 'module/auftrag.js?v=43', 'module/messen.js?v=43', 'module/turnier.js?v=43', 'module/tipp.js?v=43', 'module/aufbau.js?v=43', 'module/zettel.js?v=43', 'module/matchplan.js?v=43', 'module/standards.js?v=43', 'module/akte.js?v=43', 'module/spielplus.js?v=43', 'module/frage.js?v=43', 'module/trainplus.js?v=43', 'module/ich.js?v=43', 'module/kurs.js?v=43', 'module/mitreden.js?v=43', 'module/listen.js?v=43', 'module/film.js?v=43', 'module/mitnehmen.js?v=43', 'module/gespraech.js?v=43', 'module/nachtrag.js?v=43', 'module/impuls.js?v=43', 'module/tausch.js?v=43', 'module/sterne.js?v=43', 'module/steckbrief.js?v=43', 'module/kabine.js?v=43', 'module/fuenf.js?v=43', 'module/weniger.js?v=43', 'module/zusammen.js?v=43', 'module/sicherung.js?v=43',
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
