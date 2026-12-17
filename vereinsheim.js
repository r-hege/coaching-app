'use strict';
// Vereinsheim-Modus (Laptop), Stufe 2:
// 1) Scrollen: Drohne fliegt auf den Glas-Turm zu und durch die Glastür ins Foyer (Platzhalter-Zeichnung, Flug-Clips kommen in Stufe 3).
// 2) Ab dem Foyer wird geklickt: Räume mit Rundumbild (360°, Bilder aus Google Flow in vh/) – drehen mit zwei Fingern, Pfeiltasten oder Ziehen,
//    zoomen mit zwei Fingern hoch/runter. Anklickbare Gegenstände leuchten (Aura im Shader). Treppen/Türen wechseln den Raum.
// 3) Räume ohne Bild (noch) als einfache Ansicht mit Symbolen.
// Jeder Gegenstand öffnet die normale App (index.html?embed=1#/…) im Fenster rechts – gleiche Daten, gleicher Login.
const $ = s => document.querySelector(s);
const W = 1600, H = 900;
const setMode = m => { try { localStorage.setItem('ca_mode', m); } catch (_) { } };
setMode('heim');
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ───────── Symbole (Räume ohne Bild) ─────────
const IC = {
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M7 14h3M14 14h3M7 17h3"/>',
  chart: '<path d="M3 20h18"/><rect x="5" y="11" width="3" height="7"/><rect x="10.5" y="7" width="3" height="11"/><rect x="16" y="4" width="3" height="14"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="m9 13 2 2 4-4"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
  laptop: '<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2 19h20M9 9h6M9 12h4"/>',
  screens: '<rect x="2" y="4" width="9" height="7" rx="1"/><rect x="13" y="4" width="9" height="7" rx="1"/><rect x="2" y="13" width="9" height="7" rx="1"/><rect x="13" y="13" width="9" height="7" rx="1"/>',
  files: '<path d="M7 3h8l4 4v14H7z"/><path d="M15 3v4h4M10 12h6M10 15h6M10 18h4"/><path d="M4 6v15h11"/>',
  projector: '<rect x="3" y="9" width="18" height="8" rx="2"/><circle cx="15" cy="13" r="2.5"/><path d="M6 17v3M18 17v3M7 12h3"/>',
  books: '<path d="M4 4h3v16H4zM9 4h3v16H9z"/><path d="m14 5 3-1 4 15-3 1z"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5M9 7h6M9 10h6"/>',
  whiteboard: '<rect x="3" y="4" width="18" height="12" rx="1"/><path d="M8 20l4-4 4 4M7 8h4M7 11h7M15 8l2 2"/>',
  fuse: '<rect x="5" y="3" width="14" height="18" rx="1.5"/><path d="M9 7v3M12 7v3M15 7v3M9 14v3M12 14v3M15 14v3"/>',
  key: '<circle cx="8" cy="14" r="4"/><path d="m11 11 8-8M16 6l2 2M14 8l2 2"/>',
  locker: '<rect x="3" y="3" width="8" height="18" rx="1"/><rect x="13" y="3" width="8" height="18" rx="1"/><path d="M5 7h4M15 7h4M8 13v2M18 13v2"/>',
  magnet: '<rect x="3" y="4" width="18" height="14" rx="1"/><circle cx="8" cy="9" r="1.5"/><circle cx="12" cy="13" r="1.5"/><circle cx="16" cy="9" r="1.5"/><path d="M9 21h6"/>',
  tactic: '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M12 4v16"/><circle cx="12" cy="12" r="3"/><path d="m6 8 3 3M9 8l-3 3M15 14q2-4 4-1"/>',
  shirt: '<path d="M8 3 3 6l2 4 2-1v12h10V9l2 1 2-4-5-3a4 4 0 0 1-8 0"/>',
  dumbbell: '<path d="M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12"/>',
  gauge: '<path d="M4 18a8 8 0 1 1 16 0"/><path d="m12 18 4-6"/><path d="M6 14h1M12 9v1M17 14h1"/>',
  clock: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 3h6"/>',
  shelf: '<path d="M4 3v18M20 3v18M4 8h16M4 14h16M4 20h16"/><circle cx="8" cy="11.5" r="2"/><circle cx="13" cy="11.5" r="2"/><path d="m15 18 2-3 2 3z"/><rect x="6" y="4" width="5" height="3"/>',
  score: '<rect x="2" y="5" width="20" height="12" rx="1"/><path d="M8 21h8M12 17v4M7 9v4M10 9v4M14 9h3v4h-3zM12 11h.01"/>',
  door: '<path d="M6 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17"/><path d="M4 21h16"/><circle cx="15" cy="12" r="1"/>',
};
const svgIc = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${IC[k] || IC.door}</svg>`;

// ───────── Räume mit Rundumbild ─────────
// b = Rechteck im Bild [x0,y0,x1,y1] (Bild 2048×512), t = Name, s = was sich öffnet, r = App-Route, go = Raum
const PANO = {
  foyer: { n: 'Foyer', f: 'Erdgeschoss · Glas-Turm', yaw: -180, o: [
    { b: [395, 133, 550, 225], t: 'Fernseher', s: 'Zur normalen App', app: true },
    { b: [348, 236, 598, 355], t: 'Pokalvitrine', s: 'Turnier-Platzierungen – kommt noch' },
    { b: [1570, 192, 1750, 318], t: 'Anzeigetafel', s: 'Zu erledigen & Als Nächstes', r: '#/heute' },
    { b: [772, 240, 925, 395], t: 'Treppe links', s: 'Hoch in den Trainerraum', go: 'trainerraum' },
    { b: [936, 188, 1110, 415], t: 'Große Treppe', s: 'Hoch ins Trainerbüro', go: 'buero' },
    { b: [1120, 240, 1275, 395], t: 'Treppe rechts', s: 'Hoch zu Scouting & Video', go: 'scouting' },
    { b: [695, 272, 718, 362], t: 'Tür zum Flur', s: 'Flur im Erdgeschoss', go: 'flur' },
    { b: [1375, 42, 1530, 420], t: 'Glas-Aufzug', s: 'Direkt ins Trainerbüro', go: 'buero' }] },
  buero: { n: 'Trainerbüro', f: '2. OG', yaw: -103, o: [
    { b: [115, 150, 232, 420], t: 'Glastür zur Terrasse', s: 'Treppe runter zum Rasen', go: 'stadion' },
    { b: [377, 150, 797, 365], t: 'Kaderwand', s: 'Kaderplanung (Tiers)', r: '#/kader/tiers' },
    { b: [872, 138, 1005, 398], t: 'Bürotür', s: 'Zurück ins Foyer', go: 'foyer' },
    { b: [1039, 190, 1301, 325], t: 'Ordner „Ziele“', s: 'Ziele & Ideen', r: '#/mehr/ziele' },
    { b: [1331, 217, 1361, 298], t: 'Wandkalender', s: 'Periodisierungsplan', r: '#/saison/periodisierung' },
    { b: [1389, 195, 1619, 315], t: 'Saisonplan', s: 'Zyklen & Aufgaben', r: '#/saison/zyklen' },
    { b: [1168, 357, 1369, 433], t: 'Spielfeld-Modell', s: 'Positionen & Tiefe', r: '#/kader/positionen' },
    { b: [1669, 332, 1737, 369], t: 'Laptop', s: 'Testspielplanung', r: '#/saison/spiele/tests' },
    { b: [1739, 334, 1787, 361], t: 'Telefon', s: 'Kontakte', r: '#/mehr/kontakte' }] },
  trainerraum: { n: 'Trainerraum', f: '1. OG links', yaw: -110, o: [
    { b: [0, 50, 285, 480], t: 'Bücherregal', s: 'Lexikon', r: '#/training/lexikon' },
    { b: [1940, 50, 2047, 480], t: 'Bücherregal', s: 'Lexikon', r: '#/training/lexikon' },
    { b: [515, 140, 730, 378], t: 'Whiteboard', s: 'Trainingswoche', r: '#/training/woche' },
    { b: [310, 168, 378, 250], t: 'B+', s: 'Übungen · eigener Ballbesitz', r: '#/training/uebungen' },
    { b: [405, 160, 490, 247], t: 'B−', s: 'Übungen · gegnerischer Ballbesitz', r: '#/training/uebungen' },
    { b: [310, 268, 378, 348], t: 'U+', s: 'Übungen · Umschalten nach Ballgewinn', r: '#/training/uebungen' },
    { b: [405, 267, 490, 353], t: 'U−', s: 'Übungen · Umschalten nach Ballverlust', r: '#/training/uebungen' },
    { b: [745, 188, 790, 255], t: 'S', s: 'Übungen · Standards', r: '#/training/uebungen' },
    { b: [745, 268, 790, 332], t: 'Aktivierung', s: 'Übungen · Aktivierung', r: '#/training/uebungen' },
    { b: [800, 200, 832, 255], t: 'Spielform', s: 'Übungen · Spielformen', r: '#/training/uebungen' },
    { b: [800, 268, 832, 322], t: 'Abschluss', s: 'Übungen · Abschluss', r: '#/training/uebungen' },
    { b: [1460, 165, 1590, 415], t: 'Glastür zur Galerie', s: 'Zurück ins Foyer', go: 'foyer' }] },
  flur: { n: 'Flur', f: 'Erdgeschoss, hinter den Treppen', yaw: -240, o: [
    { b: [562, 263, 605, 340], t: 'Tür zum Foyer', s: 'Zurück ins Foyer', go: 'foyer' },
    { b: [180, 172, 238, 420], t: 'Technikraum', s: 'Einstellungen & Zugänge', go: 'technik' },
    { b: [692, 212, 727, 360], t: 'Materialraum', s: 'Material & Einkaufsliste', go: 'material' },
    { b: [960, 220, 1090, 335], t: 'Kraftraum', s: 'Athletik & Entwicklung', go: 'kraft' },
    { b: [1258, 180, 1333, 320], t: 'Namens-Magnete', s: 'Anwesenheit – kommt noch' },
    { b: [1370, 125, 1535, 485], t: 'Kabinentür', s: 'Rein in die Kabine', go: 'kabine' }] },
  kabine: { n: 'Kabine', f: 'Erdgeschoss, rund', yaw: -180, o: [
    { b: [0, 60, 435, 470], t: 'Spinde', s: 'Kader & Spielerkarten (Bewertungsbogen kommt)', r: '#/kader/liste' },
    { b: [590, 130, 828, 410], t: 'Spinde', s: 'Kader & Spielerkarten (Bewertungsbogen kommt)', r: '#/kader/liste' },
    { b: [1100, 130, 1428, 410], t: 'Spinde', s: 'Kader & Spielerkarten (Bewertungsbogen kommt)', r: '#/kader/liste' },
    { b: [1715, 60, 2047, 480], t: 'Spinde', s: 'Kader & Spielerkarten (Bewertungsbogen kommt)', r: '#/kader/liste' },
    { b: [950, 215, 1097, 312], t: 'Taktiktafel', s: 'Malen & Teilen', r: '#/mehr/taktik' },
    { b: [1438, 193, 1532, 328], t: 'Aufstellungstafel', s: 'Feld', r: '#/kader/feld' },
    { b: [455, 140, 562, 390], t: 'Glastür Kraftraum', s: 'Athletik & Entwicklung', go: 'kraft' },
    { b: [828, 218, 868, 360], t: 'Tür zum Flur', s: 'Zurück in den Flur', go: 'flur' },
    { b: [1562, 195, 1660, 400], t: 'Spielertunnel', s: 'Raus ins Stadion', go: 'stadion' }] },
};

// ───────── Räume ohne Bild (einfache Ansicht) ─────────
const FLAT = {
  scouting: { name: 'Scouting & Video', kicker: '1. OG rechts · Bild kommt noch', text: 'Gegner und Talente im Blick.', back: 'foyer',
    items: [{ l: 'Bildschirmwand', s: 'Scouting-Liste', r: '#/mehr/scouting', ic: 'screens', x: 40, y: 40 },
      { l: 'Akten der Gegner', s: 'Vereine', r: '#/mehr/vereine', ic: 'files', x: 60, y: 40 },
      { l: 'Beamer + Leinwand', s: 'Videoanalyse – kommt noch', ic: 'projector', x: 80, y: 40, off: true }] },
  kraft: { name: 'Kraft- & Leistungsraum', kicker: 'Erdgeschoss · Bild kommt noch', text: 'Athletik und Entwicklung.', back: 'kabine',
    items: [{ l: 'Geräte', s: 'Athletik', r: '#/training/lexikon/athletik', ic: 'dumbbell', x: 40, y: 40 },
      { l: 'Messstation', s: 'Spielerentwicklung', r: '#/mehr/ziele/entw', ic: 'gauge', x: 60, y: 40 },
      { l: 'Ampel über der Tür', s: 'Belastungsampel – kommt noch', ic: 'clock', x: 80, y: 40, off: true }] },
  material: { name: 'Materialraum', kicker: 'Erdgeschoss · Bild kommt noch', text: 'Bälle, Hütchen, Leibchen – und was fehlt.', back: 'flur',
    items: [{ l: 'Regale', s: 'Material & Einkaufsliste', r: '#/mehr/material', ic: 'shelf', x: 55, y: 40 }] },
  technik: { name: 'Technikraum', kicker: 'Erdgeschoss · Bild kommt noch', text: 'Einstellungen und Zugänge.', back: 'flur',
    items: [{ l: 'Sicherungskasten', s: 'Einstellungen & Sicherung', r: '#/mehr/einstellungen', ic: 'fuse', x: 45, y: 40 },
      { l: 'Schlüsselbrett', s: 'Zugang, Team & Abmelden', r: '#/mehr', ic: 'key', x: 70, y: 40 }] },
  stadion: { name: 'Stadion', kicker: 'Durch den Spielertunnel · Bild kommt noch', text: 'Spiele, Ergebnisse und die Form.', back: 'kabine', pitch: true,
    items: [{ l: 'Anzeigetafel', s: 'Spiele, Ergebnisse & Formkurve', r: '#/saison/spiele', ic: 'score', x: 45, y: 36 },
      { l: 'Ersatzbank', s: 'Einsatzzeiten', r: '#/kader/einsatz', ic: 'clock', x: 70, y: 36 }] },
};
const NAME = id => (PANO[id] && PANO[id].n) || (FLAT[id] && FLAT[id].name) || id;
const CHIPS = ['foyer', 'buero', 'trainerraum', 'scouting', 'flur', 'kabine', 'kraft', 'material', 'technik', 'stadion'];

// ───────── Außen (Platzhalter bis zu den Flug-Clips) ─────────
const crestSrc = 'icons/wappen.png';
function sceneAussen() {
  const trees = [[120, 560, 70], [210, 590, 55], [1480, 600, 60], [80, 620, 50]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#1f3d25"/><circle cx="${x + r * .3}" cy="${y - r * .3}" r="${r * .7}" fill="#2a5130"/>`).join('');
  const mast = (x, h) => `<line x1="${x}" y1="560" x2="${x}" y2="${560 - h}" stroke="#55535c" stroke-width="5"/><rect x="${x - 22}" y="${552 - h}" width="44" height="14" rx="2" fill="#77737f"/>`;
  const win = []; for (const y of [330, 430, 530]) for (let x = 800; x < 1130; x += 70) win.push(`<rect class="winlight" x="${x}" y="${y}" width="44" height="52" rx="2" style="opacity:calc(.25 + var(--dim))"/><rect x="${x}" y="${y}" width="44" height="52" rx="2" fill="none" stroke="#3a3842" stroke-width="3"/>`);
  const cyl = [560, 590, 625, 660, 695, 730].map(x => `<line x1="${x}" y1="236" x2="${x}" y2="642"/>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">
  <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--sky1)"/><stop offset="1" style="stop-color:var(--sky2)"/></linearGradient>
  <linearGradient id="grass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--grass1)"/><stop offset="1" style="stop-color:var(--grass2)"/></linearGradient>
  <linearGradient id="glassc" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6f93ad"/><stop offset=".45" stop-color="#e4f3fc"/><stop offset="1" stop-color="#4c6f88"/></linearGradient>
  <linearGradient id="gside" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfe7f7" stop-opacity=".9"/><stop offset="1" stop-color="#5a7f99"/></linearGradient>
  <radialGradient id="halo"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  <linearGradient id="cone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffbe6" stop-opacity=".7"/><stop offset="1" stop-color="#fffbe6" stop-opacity="0"/></linearGradient></defs>
  <rect width="${W}" height="${H}" fill="url(#sky)"/>
  <path d="M0 580 Q 300 520 600 560 T 1200 540 T 1600 560 V900 H0Z" fill="#2b4636" opacity=".7"/>
  ${mast(1380, 230)}${mast(1560, 230)}
  <rect y="600" width="${W}" height="300" fill="url(#grass)"/>
  ${trees}
  <polygon points="590,900 710,900 672,642 628,642" fill="#d6d1c8"/>
  <rect x="770" y="286" width="560" height="356" fill="#e9e6e1"/><rect x="764" y="276" width="572" height="14" fill="#2a2830"/>
  <line x1="770" y1="406" x2="1330" y2="406" stroke="#c9c4bc" stroke-width="3"/><line x1="770" y1="506" x2="1330" y2="506" stroke="#c9c4bc" stroke-width="3"/>
  ${win.join('')}
  <rect x="1150" y="300" width="180" height="100" fill="url(#gside)"/><g stroke="rgba(255,255,255,.35)" stroke-width="2">${[1190, 1230, 1270, 1310].map(x => `<line x1="${x}" y1="300" x2="${x}" y2="400"/>`).join('')}</g>
  <rect x="770" y="630" width="560" height="6" fill="#d32f2f"/>
  <rect x="540" y="236" width="230" height="406" fill="url(#glassc)"/>
  <g stroke="rgba(255,255,255,.35)" stroke-width="2">${cyl}</g>
  <ellipse cx="655" cy="236" rx="115" ry="20" fill="#3a3842"/><ellipse cx="655" cy="642" rx="115" ry="16" fill="#1b1a1f"/>
  <rect class="shade" width="${W}" height="${H}"/>
  <rect class="winlight" x="540" y="250" width="230" height="380" style="opacity:calc(var(--dim)*1.1)"/>
  <polygon class="flood" points="1358,290 1402,290 1540,600 1220,600" fill="url(#cone)"/><polygon class="flood" points="1538,290 1582,290 1600,600 1440,600" fill="url(#cone)"/>
  <g class="hot" data-act="enter" tabindex="0" aria-label="Glastür – ins Foyer"><rect class="glow" x="627" y="566" width="56" height="76" fill="#0d0d12" stroke="#9a96a3" stroke-width="2"/><line x1="655" y1="566" x2="655" y2="642" stroke="#9a96a3"/></g>
  <line x1="655" y1="216" x2="655" y2="150" stroke="#5c5a63" stroke-width="7"/>
  <circle cx="655" cy="90" r="110" fill="url(#halo)" style="opacity:calc(var(--dim)*1.6)"/>
  <g transform="translate(655 90)"><g id="crestspin"><image href="${crestSrc}" x="-46" y="-58" width="92" height="116"/></g></g>
</svg>`;
}
const DOOR = [655, 604];

// ───────── Aufbau ─────────
const stage = $('#stage');
stage.innerHTML = `<div class="scene" id="sc-aussen">${sceneAussen()}<div class="scene-title"><h2>Willkommen im Vereinsheim</h2><p>Scrollen – die Drohne fliegt auf den Glas-Turm zu und durch die Tür ins Foyer.</p></div></div>`;
$('#spacer').style.height = '220vh';
const SHORT = { scouting: 'Scouting', kraft: 'Kraftraum', material: 'Material', technik: 'Technik' };
$('#rooms').innerHTML = CHIPS.map(k => `<button data-go="${k}"${PANO[k] ? '' : ' class="flat" title="Bild kommt noch"'}>${SHORT[k] || NAME(k)}</button>`).join('');

function origin() {
  const k = Math.max(innerWidth / W, innerHeight / H), ox = (innerWidth - W * k) / 2, oy = (innerHeight - H * k) / 2;
  return `${ox + DOOR[0] * k}px ${oy + DOOR[1] * k}px`;
}
const clamp01 = v => Math.max(0, Math.min(1, v));
let entering = false;
function layout() {
  if (cur) return;
  const f = clamp01(scrollY / innerHeight);   // 0 = draußen, 1 = an der Tür
  const el = $('#sc-aussen'), t = clamp01((f - .15) / .85);
  el.style.transformOrigin = origin(); el.style.transform = `scale(${1 + 5 * t * t})`; el.style.opacity = 1 - clamp01((f - .7) / .3);
  $('#hint').style.opacity = f > .05 ? 0 : .85;
  if (f > .5) loadImg('foyer');
  if (f >= .985 && !entering) { entering = true; location.hash = '#raum/foyer'; }
}
addEventListener('scroll', () => requestAnimationFrame(layout), { passive: true });
addEventListener('resize', () => { layout(); dirty = true; });

// Wappen dreht sich
let ang = 0, lastT = 0;
function spin(t) {
  const g = document.getElementById('crestspin');
  if (g && !cur) { ang += Math.min(50, t - (lastT || t)) / 1000 * 1.1; g.setAttribute('transform', `scale(${Math.max(.04, Math.abs(Math.cos(ang))).toFixed(3)} 1)`); }
  lastT = t; requestAnimationFrame(spin);
}
if (!REDUCED) requestAnimationFrame(spin);

// Licht nach Uhrzeit (zum Testen: ?zeit=tag|abend|nacht)
let LIT = 1;
function light() {
  const q = new URLSearchParams(location.search).get('zeit'), d = new Date(), h = d.getHours();
  const c = ['tag', 'abend', 'nacht'].includes(q) ? q : h >= 8 && h < 16 ? 'tag' : h >= 16 && h < 19 ? 'abend' : 'nacht';
  document.body.classList.remove('tag', 'abend', 'nacht'); document.body.classList.add(c);
  LIT = { tag: 1, abend: .86, nacht: .72 }[c]; dirty = true;
  $('#clock').textContent = `${String(h).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} · ${c === 'tag' ? 'Tageslicht' : 'Flutlicht an'}`;
}

// ───────── Rundumbild (WebGL) ─────────
const IW = 2048, IH = 512, MAX = 16, H_R = (IH / IW) * 2 * Math.PI, VFULL = 2 * Math.atan(H_R / 2) * 180 / Math.PI;
const view = $('#pano'), cv = $('#gl'), tip = $('#tip');
const gl = cv.getContext('webgl', { antialias: false });
let O = [], yaw = 0, pitch = 0, fov = 62, vel = 0, hover = -1, ready = false, dirty = true;
const VS = 'attribute vec2 p;varying vec2 q;void main(){q=p;gl_Position=vec4(p,0.,1.);}';
const FS = `precision highp float;varying vec2 q;uniform sampler2D t;uniform float yaw,pitch,tf,asp,hr,tm,hov,cnt,lit;uniform vec4 bx[${MAX}];
float box(vec2 p,vec4 b){vec2 c=(b.xy+b.zw)*.5,h=(b.zw-b.xy)*.5+6.;vec2 d=abs(p-c)-h+8.;return length(max(d,0.))+min(max(d.x,d.y),0.)-8.;}
void main(){vec3 d=normalize(vec3(q.x*tf*asp,q.y*tf,-1.));
 float cp=cos(pitch),sp=sin(pitch);d=vec3(d.x,d.y*cp-d.z*sp,d.y*sp+d.z*cp);
 float cy=cos(yaw),sy=sin(yaw);d=vec3(d.x*cy+d.z*sy,d.y,-d.x*sy+d.z*cy);
 float u=fract(atan(d.x,-d.z)/6.2831853+1.);float w=.5-(d.y/length(d.xz))/hr;
 if(w<0.||w>1.){gl_FragColor=vec4(0.,0.,0.,1.);return;}
 vec3 col=texture2D(t,vec2(u,w)).rgb*lit;col.r*=mix(1.,1.04,1.-lit);vec2 px=vec2(u*${IW}.,w*${IH}.);
 float pulse=.55+.25*sin(tm*2.2);
 for(int i=0;i<${MAX};i++){if(float(i)>=cnt)break;float e=box(px,bx[i]);float on=float(i)==hov?1.:0.;
  float ring=exp(-abs(e)/(3.+2.*on))*(pulse+on*.6);float halo=exp(-max(e,0.)/10.)*step(0.,e)*(.25+on*.35);
  col+=vec3(1.,.82,.72)*ring*.55+vec3(.95,.25,.3)*halo*.35;if(e<0.)col+=on*.08;}
 gl_FragColor=vec4(col,1.);}`;
let U = () => null, tex = null;
if (gl) {
  const sh = (ty, src) => { const o = gl.createShader(ty); gl.shaderSource(o, src); gl.compileShader(o); return o; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  U = n => gl.getUniformLocation(pr, n);
  tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
}
const imgCache = {};
const loadImg = k => imgCache[k] || (imgCache[k] = new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = `vh/${k}.jpg?v=1`; }));
function setPano(k, img) {
  const R = PANO[k]; O = R.o;
  gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
  const a = new Float32Array(MAX * 4); O.slice(0, MAX).forEach((o, i) => a.set(o.b, i * 4)); gl.uniform4fv(U('bx'), a); gl.uniform1f(U('cnt'), Math.min(O.length, MAX));
  yaw = R.yaw; pitch = 0; fov = 62; vel = 0; hover = -1; ready = true; dirty = true;
  $('#rn').textContent = R.n; $('#rf').textContent = R.f;
  $('#olist').innerHTML = O.map((o, i) => `<button data-i="${i}">${label(o)}</button>`).join('');
}
function fit() { fov = Math.max(34, Math.min(VFULL - 2, fov)); const lim = Math.max(0, (VFULL - fov) / 2); pitch = Math.max(-lim, Math.min(lim, pitch)); }
function frame(tm) {
  if (gl && !view.hidden && (dirty || !REDUCED)) {
    const dpr = Math.min(2, devicePixelRatio || 1), w = view.clientWidth, h = view.clientHeight;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    fit(); gl.viewport(0, 0, cv.width, cv.height);
    gl.uniform1f(U('yaw'), yaw * Math.PI / 180); gl.uniform1f(U('pitch'), pitch * Math.PI / 180); gl.uniform1f(U('tf'), Math.tan(fov * Math.PI / 360));
    gl.uniform1f(U('asp'), w / h); gl.uniform1f(U('hr'), H_R); gl.uniform1f(U('tm'), REDUCED ? 1 : tm / 1000); gl.uniform1f(U('hov'), hover); gl.uniform1f(U('lit'), LIT);
    if (ready) gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); dirty = false;
  }
  if (Math.abs(vel) > .02 && !drag) { yaw += vel; vel *= .92; dirty = true; }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
// Bildschirmpunkt -> Bildpunkt (gleiche Rechnung wie im Shader)
function pick(cx, cy) {
  const r = view.getBoundingClientRect(), w = r.width, h = r.height, tf = Math.tan(fov * Math.PI / 360);
  let x = ((cx - r.left) / w * 2 - 1) * tf * (w / h), y = (1 - (cy - r.top) / h * 2) * tf, z = -1;
  const P = pitch * Math.PI / 180, Y = yaw * Math.PI / 180;
  [y, z] = [y * Math.cos(P) - z * Math.sin(P), y * Math.sin(P) + z * Math.cos(P)];
  [x, z] = [x * Math.cos(Y) + z * Math.sin(Y), -x * Math.sin(Y) + z * Math.cos(Y)];
  const u = ((Math.atan2(x, -z) / (2 * Math.PI)) % 1 + 1) % 1, wv = .5 - (y / Math.hypot(x, z)) / H_R, px = u * IW, py = wv * IH;
  return O.findIndex(o => px >= o.b[0] - 6 && px <= o.b[2] + 6 && py >= o.b[1] - 6 && py <= o.b[3] + 6);
}
const label = o => o.t + (o.go ? ' → ' + NAME(o.go) : '');
function useObj(o) {
  if (o.go) return goRoom(o.go);
  if (o.app) return toApp();
  if (o.r) return openPanel(o.r, `${o.t} – ${o.s}`);
  toast(`${o.t}: ${o.s}`);
}
let drag = null, moved = 0;
view.addEventListener('pointerdown', e => { if (e.target.closest('.zoom,.sr')) return; drag = { x: e.clientX, y: e.clientY, t: performance.now() }; moved = 0; vel = 0; view.classList.add('drag'); view.setPointerCapture(e.pointerId); });
view.addEventListener('pointermove', e => {
  if (drag) { const k = fov / view.clientHeight, dx = e.clientX - drag.x, dy = e.clientY - drag.y, now = performance.now();
    moved += Math.abs(dx) + Math.abs(dy); yaw += dx * k; pitch += dy * k * .8; vel = dx * k / Math.max(8, now - drag.t) * 16; drag = { x: e.clientX, y: e.clientY, t: now }; tip.hidden = true; dirty = true; return; }
  if (e.target.closest('.zoom')) return;
  const i = pick(e.clientX, e.clientY);
  if (i !== hover) { hover = i; view.classList.toggle('hot', i >= 0); dirty = true; }
  if (i >= 0) { const r = view.getBoundingClientRect(); tip.textContent = label(O[i]); tip.style.left = (e.clientX - r.left) + 'px'; tip.style.top = (e.clientY - r.top) + 'px'; tip.hidden = false; }
  else tip.hidden = true;
});
view.addEventListener('pointerup', e => { if (!drag) return; const click = moved < 6; drag = null; view.classList.remove('drag');
  if (click) { vel = 0; const i = pick(e.clientX, e.clientY); if (i >= 0) useObj(O[i]); } else if (REDUCED) vel = 0; });
view.addEventListener('pointercancel', () => { drag = null; view.classList.remove('drag'); });
view.addEventListener('pointerleave', () => { if (hover >= 0) { hover = -1; dirty = true; } tip.hidden = true; view.classList.remove('hot'); });
// Trackpad: zwei Finger seitlich = drehen, hoch/runter = zoomen; Mausrad = zoomen
view.addEventListener('wheel', e => { e.preventDefault(); const k = fov / view.clientHeight;
  if (e.ctrlKey) fov += e.deltaY * .25; else { yaw -= e.deltaX * k; fov += e.deltaY * .04; }
  tip.hidden = true; dirty = true; }, { passive: false });
$('#zi').onclick = () => { fov -= 6; dirty = true; };
$('#zo').onclick = () => { fov += 6; dirty = true; };
$('#olist').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const o = O[+b.dataset.i]; yaw = -((o.b[0] + o.b[2]) / 2 / IW) * 360; dirty = true; useObj(o); });

// ───────── Räume anzeigen ─────────
let cur = null;
function showFlat(id) {
  const R = FLAT[id], el = $('#room');
  el.style.setProperty('--wall', R.pitch ? 'linear-gradient(var(--sky1),var(--sky2))' : '');
  el.style.setProperty('--floor', R.pitch ? 'repeating-linear-gradient(90deg,#3f8a3a 0 120px,#367c32 120px 240px)' : '');
  const obj = it => `<button class="obj${it.off ? ' off' : ''}" style="left:${it.x}%;top:${it.y}%" ${it.r ? `data-r="${it.r}" data-t="${it.l} – ${it.s}"` : ''}><div class="ic">${svgIc(it.ic)}</div><b>${it.l}</b><span>${it.s}</span></button>`;
  el.innerHTML = `<div class="wall"></div><div class="floor"></div>${R.pitch ? '<div class="flood-room"></div>' : ''}<div class="shade"></div>
    <div class="rtitle"><small>${R.kicker}</small><h2>${R.name}</h2><p>${R.text}</p></div>
    ${R.items.map(obj).join('')}
    <button class="ghost back" data-room="${R.back}">← Zurück: ${NAME(R.back)}</button>`;
  el.hidden = false; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
}
async function showRoom(id) {
  const same = cur === id; cur = id; tip.hidden = true;
  document.body.classList.add('inside'); stage.style.visibility = 'hidden'; $('#hint').style.opacity = 0;
  document.querySelectorAll('#rooms button').forEach(b => b.classList.toggle('on', b.dataset.go === id));
  if (same) return;
  if (PANO[id] && gl) {
    $('#room').hidden = true; view.hidden = false; cv.classList.add('fade');
    try { const img = await loadImg(id); if (cur !== id) return; setPano(id, img); }
    catch (_) { toast('Bild konnte nicht geladen werden.'); }
    requestAnimationFrame(() => cv.classList.remove('fade'));
    CHIPS.filter(k => PANO[k]).forEach(loadImg);
  } else if (FLAT[id]) { view.hidden = true; showFlat(id); }
}
function hideRooms() {
  cur = null; entering = false; view.hidden = true; $('#room').hidden = true;
  document.body.classList.remove('inside'); stage.style.visibility = ''; document.querySelectorAll('#rooms button').forEach(b => b.classList.remove('on'));
}
function onHash(first) {
  const h = location.hash, m = h.match(/^#raum\/(\w+)/) || (h === '#foyer' && [0, 'foyer']);
  if (m && (PANO[m[1]] || FLAT[m[1]])) return showRoom(m[1]);
  hideRooms(); scrollTo({ top: first ? 0 : 0, behavior: 'auto' }); layout();
}
addEventListener('hashchange', () => onHash(false));
const goRoom = id => { location.hash = '#raum/' + id; };

// ───────── App-Fenster rechts ─────────
let frameReady = false, curRoute = '#/heute';
$('#pframe').addEventListener('load', () => { frameReady = true; });
function openPanel(route, title) {
  curRoute = route; $('#ptitle').textContent = title; $('#panel').hidden = false;
  const f = $('#pframe');
  if (frameReady) { try { f.contentWindow.location.hash = route; return; } catch (_) { } }
  f.src = 'index.html?embed=1' + route;
}
const toApp = (route = '') => { setMode('app'); location.href = 'index.html' + route; };
let toastT = 0;
function toast(t) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, 2600); }
$('#pclose').onclick = () => { $('#panel').hidden = true; };
$('#popen').onclick = () => toApp(curRoute);
$('#toApp').onclick = () => toApp();
$('#skip').onclick = () => goRoom('foyer');
$('#home').onclick = () => { location.hash = ''; hideRooms(); scrollTo(0, 0); layout(); };

document.addEventListener('click', e => {
  const h = e.target.closest('[data-act]'); if (h && h.dataset.act === 'enter') return goRoom('foyer');
  const o = e.target.closest('[data-r]'); if (o) return openPanel(o.dataset.r, o.dataset.t);
  const r = e.target.closest('[data-room]'); if (r) return goRoom(r.dataset.room);
  const g = e.target.closest('[data-go]'); if (g) return goRoom(g.dataset.go);
});
document.addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[data-act]')) { e.preventDefault(); goRoom('foyer'); }
  if (cur && PANO[cur] && !view.hidden) { const m = { ArrowLeft: [5, 0], ArrowRight: [-5, 0], ArrowUp: [0, -3], ArrowDown: [0, 3] }[e.key];
    if (m && !e.target.closest('input,textarea')) { yaw += m[0]; pitch += m[1]; dirty = true; e.preventDefault(); } }
  if (e.key === 'Escape') { if (!$('#panel').hidden) $('#panel').hidden = true; else if (cur && FLAT[cur]) goRoom(FLAT[cur].back); }
});

light(); setInterval(light, 60e3);
onHash(true); layout();
