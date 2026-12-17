'use strict';
// Vereinsheim-Modus (Laptop): Scroll-Flug Außen → Foyer → Flur, Räume mit anklickbaren Gegenständen.
// Jeder Gegenstand öffnet die normale App (index.html?embed=1#/…) in einem Fenster rechts – gleiche Daten, gleicher Login.
// Stufe 1: Platzhalter-Grafiken. Später ersetzen Bilder und Flug-Clips aus Google Flow die Szenen; die Raumdaten bleiben.
const $ = s => document.querySelector(s);
const W = 1600, H = 900;
const setMode = m => { try { localStorage.setItem('ca_mode', m); } catch (_) { } };
setMode('heim');
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ───────── Symbole ─────────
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

// ───────── Räume (Lage siehe Grundriss im Whiteboard) ─────────
// x/y = Position in % des Bildschirms. Später liegen die Punkte genau auf den Gegenständen im Raumbild.
const ROOMS = {
  buero: { name: 'Trainerbüro', kicker: 'Vor Kopf', text: 'Hier wird die Saison geplant.', back: 'flur',
    items: [{ l: 'Wandkalender', s: 'Kalender', r: '#/saison/kalender', ic: 'calendar', x: 60, y: 36 },
      { l: 'Saisonplan', s: 'Zyklen & Aufgaben', r: '#/saison/zyklen', ic: 'chart', x: 80, y: 36 },
      { l: 'Ordner „Ziele“', s: 'Ziele & Ideen', r: '#/mehr/ziele', ic: 'folder', x: 24, y: 66 },
      { l: 'Telefon', s: 'Kontakte', r: '#/mehr/kontakte', ic: 'phone', x: 44, y: 72 },
      { l: 'Laptop', s: 'Testspielplanung', r: '#/saison/spiele/tests', ic: 'laptop', x: 66, y: 72 }] },
  kabine: { name: 'Kabine', kicker: 'Rechts hinten', text: 'Kader, Aufstellung, Taktik. Von hier geht es in den Kraftraum, den Materialraum und durch den Tunnel ins Stadion.', back: 'flur',
    items: [{ l: 'Spinde', s: 'Kader & Spielerkarten', r: '#/kader/liste', ic: 'locker', x: 60, y: 36 },
      { l: 'Magnettafel', s: 'Kaderplanung (Tiers)', r: '#/kader/tiers', ic: 'magnet', x: 80, y: 36 },
      { l: 'Taktiktafel', s: 'Malen & Teilen', r: '#/mehr/taktik', ic: 'tactic', x: 22, y: 70 },
      { l: 'Trikotwand', s: 'Positionen', r: '#/kader/positionen', ic: 'shirt', x: 40, y: 74 },
      { l: 'Kraftraum', door: 'kraft', x: 60, y: 74 },
      { l: 'Materialraum', door: 'material', x: 74, y: 74 },
      { l: 'Spielertunnel', door: 'stadion', x: 88, y: 74 }] },
  scouting: { name: 'Scouting & Video', kicker: 'Links hinten', text: 'Gegner und Talente im Blick.', back: 'flur',
    items: [{ l: 'Bildschirmwand', s: 'Scouting-Liste', r: '#/mehr/scouting', ic: 'screens', x: 64, y: 38 },
      { l: 'Akten der Gegner', s: 'Vereine', r: '#/mehr/vereine', ic: 'files', x: 40, y: 70 },
      { l: 'Beamer', s: 'Videoanalyse – kommt später', ic: 'projector', x: 70, y: 72, off: true }] },
  trainerraum: { name: 'Trainerraum', kicker: 'Links, Mitte', text: 'Übungen, Wissen und die Trainingsplanung.', back: 'flur',
    items: [{ l: 'Bücherregal', s: 'Übungen mit Bildern', r: '#/training/uebungen', ic: 'books', x: 24, y: 68 },
      { l: 'Nachschlagewerk', s: 'Lexikon', r: '#/training/lexikon', ic: 'book', x: 44, y: 74 },
      { l: 'Whiteboard', s: 'Trainingswoche', r: '#/training/woche', ic: 'whiteboard', x: 62, y: 38 },
      { l: 'Wandplan', s: 'Periodisierung', r: '#/training/periodisierung', ic: 'chart', x: 82, y: 38 }] },
  kraft: { name: 'Kraft- & Leistungsraum', kicker: 'Neben der Kabine', text: 'Athletik, Entwicklung und Einsatzzeiten.', back: 'kabine',
    items: [{ l: 'Geräte', s: 'Athletik', r: '#/training/lexikon/athletik', ic: 'dumbbell', x: 30, y: 70 },
      { l: 'Messstation', s: 'Spielerentwicklung', r: '#/mehr/ziele/entw', ic: 'gauge', x: 58, y: 40 },
      { l: 'Stempeluhr', s: 'Einsatzzeiten', r: '#/kader/einsatz', ic: 'clock', x: 78, y: 40 }] },
  material: { name: 'Materialraum', kicker: 'Neben der Kabine', text: 'Bälle, Hütchen, Leibchen – und was fehlt.', back: 'flur',
    items: [{ l: 'Regale', s: 'Material & Einkaufsliste', r: '#/mehr/material', ic: 'shelf', x: 62, y: 46 }] },
  stadion: { name: 'Stadion', kicker: 'Durch den Spielertunnel', text: 'Spiele, Ergebnisse und die Form.', back: 'kabine', pitch: true,
    items: [{ l: 'Anzeigetafel', s: 'Spiele, Ergebnisse & Formkurve', r: '#/saison/spiele', ic: 'score', x: 66, y: 34 }] },
  technik: { name: 'Technikraum', kicker: 'Links, beim Foyer', text: 'Einstellungen und Zugänge.', back: 'flur',
    items: [{ l: 'Sicherungskasten', s: 'Einstellungen & Sicherung', r: '#/mehr/einstellungen', ic: 'fuse', x: 56, y: 40 },
      { l: 'Schlüsselbrett', s: 'Zugang, Team & Abmelden', r: '#/mehr', ic: 'key', x: 76, y: 40 }] },
};
const CHIPS = [['foyer', 'Foyer'], ['buero', 'Trainerbüro'], ['kabine', 'Kabine'], ['scouting', 'Scouting & Video'], ['trainerraum', 'Trainerraum'],
  ['kraft', 'Kraftraum'], ['material', 'Materialraum'], ['stadion', 'Stadion'], ['technik', 'Technik']];

// ───────── Szenen (Platzhalter-Zeichnungen) ─────────
const crestSrc = 'icons/wappen.png';
function sceneAussen() {
  const mull = []; for (let x = 362; x < 1260; x += 52) if (x < 680 || x > 920) mull.push(`<line x1="${x}" y1="488" x2="${x}" y2="598"/>`);
  const cyl = [712, 742, 772, 828, 858, 888].map(x => `<line x1="${x}" y1="420" x2="${x}" y2="566"/>`).join('');
  const trees = [[120, 560, 70], [210, 590, 55], [1480, 600, 60], [80, 620, 50]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#1f3d25"/><circle cx="${x + r * .3}" cy="${y - r * .3}" r="${r * .7}" fill="#2a5130"/>`).join('');
  const mast = (x, h) => `<line x1="${x}" y1="530" x2="${x}" y2="${530 - h}" stroke="#55535c" stroke-width="5"/><rect x="${x - 22}" y="${522 - h}" width="44" height="14" rx="2" fill="#77737f"/>`;
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">
  <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--sky1)"/><stop offset="1" style="stop-color:var(--sky2)"/></linearGradient>
  <linearGradient id="grass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--grass1)"/><stop offset="1" style="stop-color:var(--grass2)"/></linearGradient>
  <linearGradient id="glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfe7f7" stop-opacity=".85"/><stop offset="1" stop-color="#5a7f99" stop-opacity=".9"/></linearGradient>
  <linearGradient id="glassc" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6f93ad"/><stop offset=".45" stop-color="#e4f3fc"/><stop offset="1" stop-color="#4c6f88"/></linearGradient>
  <radialGradient id="halo"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  <linearGradient id="cone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffbe6" stop-opacity=".7"/><stop offset="1" stop-color="#fffbe6" stop-opacity="0"/></linearGradient></defs>
  <rect width="${W}" height="${H}" fill="url(#sky)"/>
  <path d="M0 560 Q 300 500 600 540 T 1200 520 T 1600 540 V900 H0Z" fill="#2b4636" opacity=".7"/>
  <ellipse cx="1350" cy="528" rx="240" ry="40" fill="#3a3842"/><ellipse cx="1350" cy="530" rx="180" ry="24" fill="#3f8a3a"/>
  ${mast(1120, 200)}${mast(1580, 200)}
  <rect y="540" width="${W}" height="360" fill="url(#grass)"/>
  ${trees}
  <polygon points="690,900 910,900 828,642 772,642" fill="#d6d1c8"/>
  <rect x="280" y="440" width="1040" height="22" rx="11" fill="#3a3842"/>
  <rect x="290" y="452" width="1020" height="190" rx="70" fill="#25232a"/>
  <rect x="330" y="485" width="940" height="115" rx="45" fill="url(#glass)"/>
  <g stroke="rgba(255,255,255,.28)" stroke-width="2">${mull.join('')}</g>
  <rect x="330" y="612" width="940" height="6" fill="#d32f2f"/>
  <text x="420" y="474" fill="#fff" font-size="15" font-weight="800" letter-spacing="6">FC HENNEF 05</text>
  <rect x="690" y="410" width="220" height="232" fill="url(#glassc)"/>
  <g stroke="rgba(255,255,255,.35)" stroke-width="2">${cyl}</g>
  <ellipse cx="800" cy="410" rx="110" ry="20" fill="#3a3842"/><ellipse cx="800" cy="642" rx="110" ry="16" fill="#1b1a1f"/>
  <rect class="shade" width="${W}" height="${H}"/>
  <rect class="winlight" x="330" y="485" width="940" height="115" rx="45" style="opacity:calc(var(--dim)*1.1)"/>
  <rect class="winlight" x="690" y="420" width="220" height="146" style="opacity:calc(var(--dim)*1.1)"/>
  <polygon class="flood" points="1098,318 1142,318 1280,540 960,540" fill="url(#cone)"/><polygon class="flood" points="1558,318 1602,318 1600,540 1420,540" fill="url(#cone)"/>
  <g class="hot" data-act="scroll:1" tabindex="0" aria-label="Eingang – ins Foyer"><rect class="glow" x="772" y="566" width="56" height="76" fill="#0d0d12" stroke="#9a96a3" stroke-width="2"/><line x1="800" y1="566" x2="800" y2="642" stroke="#9a96a3"/></g>
  <line x1="800" y1="390" x2="800" y2="318" stroke="#5c5a63" stroke-width="7"/>
  <circle cx="800" cy="250" r="120" fill="url(#halo)" style="opacity:calc(var(--dim)*1.6)"/>
  <g transform="translate(800 250)"><g id="crestspin"><image href="${crestSrc}" x="-55" y="-70" width="110" height="140"/></g></g>
</svg>`;
}
function sceneFoyer() {
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">
  <defs><linearGradient id="fwall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2e2833"/><stop offset="1" stop-color="#1b171f"/></linearGradient>
  <linearGradient id="ffloor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a433f"/><stop offset="1" stop-color="#110e0c"/></linearGradient>
  <linearGradient id="corr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3340"/><stop offset="1" stop-color="#0d0b0f"/></linearGradient>
  <linearGradient id="fglass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9cc6e4" stop-opacity=".35"/><stop offset="1" stop-color="#9cc6e4" stop-opacity=".05"/></linearGradient></defs>
  <rect width="${W}" height="${H}" fill="#141117"/>
  <path d="M0 110 Q800 30 1600 110 V640 Q800 580 0 640Z" fill="url(#fwall)"/>
  <path d="M0 110 Q90 100 170 95 V636 Q90 638 0 640Z" fill="url(#fglass)"/><path d="M1600 110 Q1510 100 1430 95 V636 Q1510 638 1600 640Z" fill="url(#fglass)"/>
  <g stroke="rgba(255,255,255,.18)">${[40, 90, 135, 1465, 1510, 1560].map(x => `<line x1="${x}" y1="100" x2="${x}" y2="640"/>`).join('')}</g>
  <path d="M0 600 Q800 540 1600 600" stroke="#d32f2f" stroke-width="8" fill="none"/>
  <path d="M0 640 Q800 580 1600 640 V900 H0Z" fill="url(#ffloor)"/>
  <ellipse cx="800" cy="760" rx="520" ry="70" fill="#fff" opacity=".05"/>
  <ellipse cx="800" cy="96" rx="540" ry="34" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="5"/>
  <g class="hot" data-act="app" tabindex="0" aria-label="Fernseher – zur App">
    <rect class="glow" x="610" y="215" width="380" height="220" rx="12" fill="#050507" stroke="#3b3842" stroke-width="8"/>
    <image href="${crestSrc}" x="645" y="252" width="118" height="150"/>
    <text x="785" y="320" fill="#fff" font-size="46" font-weight="900" letter-spacing="2">FC HENNEF</text>
    <text x="788" y="362" fill="#ff5a4f" font-size="17" font-weight="700" letter-spacing="5">ZUR APP ›</text></g>
  <g class="hot" data-act="open:#/heute|Anzeigetafel – heute" tabindex="0" aria-label="Anzeigetafel – heute">
    <rect class="glow" x="200" y="230" width="300" height="270" rx="10" fill="#0b0b0e" stroke="#3b3842" stroke-width="6"/>
    <rect x="200" y="230" width="300" height="44" rx="10" fill="#d32f2f"/><text x="222" y="260" fill="#fff" font-size="18" font-weight="800" letter-spacing="3">ZU ERLEDIGEN</text>
    ${[300, 330, 360].map(y => `<rect x="222" y="${y}" width="${200 + (y % 7) * 6}" height="12" rx="6" fill="#3d3a44"/>`).join('')}
    <text x="222" y="420" fill="#a59fb0" font-size="14" font-weight="700" letter-spacing="3">ALS NÄCHSTES</text>
    <rect x="222" y="436" width="230" height="12" rx="6" fill="#3d3a44"/><rect x="222" y="460" width="180" height="12" rx="6" fill="#3d3a44"/></g>
  <g class="hot" data-act="scroll:2" tabindex="0" aria-label="Zum Flur">
    <path class="glow" d="M1110 640 V300 Q1110 210 1220 210 Q1330 210 1330 300 V640Z" fill="url(#corr)" stroke="#3b3842" stroke-width="6"/>
    <polygon points="1190,470 1250,470 1300,640 1140,640" fill="#2a2420"/><rect x="1196" y="330" width="48" height="140" fill="#4b3a2e"/>
    <text x="1220" y="195" fill="#fff" font-size="16" font-weight="800" letter-spacing="6" text-anchor="middle">FLUR</text></g>
  <rect class="shade" width="${W}" height="${H}" style="opacity:calc(var(--dim)*.5)"/>
</svg>`;
}
// Flur in Zentralperspektive (Fluchtpunkt 800/430); Türen wie im Grundriss
function sceneFlur() {
  const L = (x, f) => { const top = 360 * x / 700, bot = 900 - 380 * x / 700; return [x, bot - f * (bot - top)]; };
  const R = (x, f) => { const [a, b] = L(x, f); return [W - a, b]; };
  const door = (P, x1, x2, label, room) => {
    const pts = [P(x1, 0), P(x1, .72), P(x2, .72), P(x2, 0)].map(p => p.join(',')).join(' ');
    const plate = [P(x1, .78), P(x1, .87), P(x2, .87), P(x2, .78)].map(p => p.join(',')).join(' ');
    const [cx, cy] = P((x1 + x2) / 2, .825), h = L((x1 + x2) / 2, 1)[1] - L((x1 + x2) / 2, 0)[1];
    const fs = Math.max(9, Math.abs(h) * .045);
    const tag = room ? `class="hot" data-act="room:${room}" tabindex="0" aria-label="${label}"` : '';
    return `<g ${tag}><polygon class="glow" points="${pts}" fill="${room ? '#5b3e2c' : '#2b282e'}" stroke="${room ? '#7a5a44' : '#3a3740'}" stroke-width="3"/>
      <polygon points="${plate}" fill="${room ? '#d32f2f' : '#3a3740'}"/><text x="${cx}" y="${cy + fs * .35}" fill="#fff" font-size="${fs}" font-weight="800" text-anchor="middle" letter-spacing="1">${label.toUpperCase()}</text></g>`;
  };
  const lights = [.12, .3, .48, .64, .78].map(t => { const y = 360 * t * .9, w = 260 * (1 - t) + 20; return `<rect x="${800 - w / 2}" y="${y * 1}" width="${w}" height="${10 * (1 - t) + 3}" rx="3" fill="#fff8e8" opacity=".9"/>`; }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">
  <defs><linearGradient id="lw" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2c2631"/><stop offset="1" stop-color="#1a161d"/></linearGradient>
  <linearGradient id="rw" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#2c2631"/><stop offset="1" stop-color="#1a161d"/></linearGradient>
  <linearGradient id="fl" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#4f4842"/><stop offset="1" stop-color="#1c1815"/></linearGradient></defs>
  <rect width="${W}" height="${H}" fill="#111"/>
  <polygon points="0,0 1600,0 900,360 700,360" fill="#1d1a21"/>
  <polygon points="0,900 1600,900 900,520 700,520" fill="url(#fl)"/>
  <polygon points="760,900 840,900 802,520 798,520" fill="#d32f2f" opacity=".55"/>
  <polygon points="0,0 700,360 700,520 0,900" fill="url(#lw)"/>
  <polygon points="1600,0 900,360 900,520 1600,900" fill="url(#rw)"/>
  <polygon points="0,828 700,512 700,520 0,900" fill="#d32f2f" opacity=".7"/><polygon points="1600,828 900,512 900,520 1600,900" fill="#d32f2f" opacity=".7"/>
  ${lights}
  <rect x="700" y="360" width="200" height="160" fill="#26212b"/>
  <g class="hot" data-act="room:buero" tabindex="0" aria-label="Trainerbüro"><rect class="glow" x="764" y="402" width="72" height="118" fill="#5b3e2c" stroke="#7a5a44" stroke-width="3"/>
    <rect x="748" y="378" width="104" height="18" fill="#d32f2f"/><text x="800" y="391" fill="#fff" font-size="10" font-weight="800" text-anchor="middle" letter-spacing="1">TRAINERBÜRO</text></g>
  ${door(L, 40, 210, 'Technik', 'technik')}${door(L, 300, 420, 'Trainerraum', 'trainerraum')}${door(L, 500, 575, 'Scouting & Video', 'scouting')}
  ${door(R, 40, 210, 'frei', null)}${door(R, 300, 420, 'Material', 'material')}${door(R, 500, 575, 'Kabine', 'kabine')}
  <rect class="shade" width="${W}" height="${H}" style="opacity:calc(var(--dim)*.4)"/>
</svg>`;
}
const SCENES = [
  { id: 'aussen', svg: sceneAussen, origin: [800, 604], title: 'Willkommen im Vereinsheim', text: 'Scrollen – die Drohne fliegt zum Eingang.' },
  { id: 'foyer', svg: sceneFoyer, origin: [1220, 430], title: 'Foyer', text: 'Der Fernseher führt in die App, die Anzeigetafel zeigt, was heute ansteht.' },
  { id: 'flur', svg: sceneFlur, origin: [800, 440], title: 'Der Flur', text: 'Tür anklicken – oder oben einen Raum wählen.' },
];

// ───────── Aufbau ─────────
const stage = $('#stage');
stage.innerHTML = SCENES.map((s, i) => `<div class="scene" id="sc-${s.id}" style="z-index:${10 - i}">${s.svg()}<div class="scene-title"><h2>${s.title}</h2><p>${s.text}</p></div></div>`).join('');
$('#spacer').style.height = (SCENES.length * 100) + 'vh';
$('#rooms').innerHTML = CHIPS.map(([k, l]) => `<button data-go="${k}">${l}</button>`).join('');

function origin(s) {
  const k = Math.max(innerWidth / W, innerHeight / H), ox = (innerWidth - W * k) / 2, oy = (innerHeight - H * k) / 2;
  return `${ox + s.origin[0] * k}px ${oy + s.origin[1] * k}px`;
}
const clamp = v => Math.max(0, Math.min(1, v));
function layout() {
  const f = Math.max(0, Math.min(SCENES.length - 1, scrollY / innerHeight));
  SCENES.forEach((s, i) => {
    const el = document.getElementById('sc-' + s.id), d = f - i; let o = 0, k = 1;
    if (d >= -1 && d < 0) { o = clamp((d + .45) / .45); k = .94 + .06 * o; }
    else if (d >= 0 && d <= 1) { const t = i === SCENES.length - 1 ? 0 : clamp((d - .4) / .6); o = 1 - t; k = 1 + 2.4 * t * t; }
    el.style.opacity = o; el.style.transform = `scale(${k})`; el.style.transformOrigin = origin(s);
    el.style.visibility = o < .01 ? 'hidden' : 'visible'; el.style.pointerEvents = o > .9 ? 'auto' : 'none';
  });
  $('#hint').style.opacity = f > .05 ? 0 : .85;
  const near = Math.round(f);
  document.querySelectorAll('#rooms button').forEach(b => b.classList.toggle('on', !curRoom && ((b.dataset.go === 'foyer' && near === 1))));
}
addEventListener('scroll', () => requestAnimationFrame(layout), { passive: true });
addEventListener('resize', layout);

// Wappen dreht sich
let ang = 0, lastT = 0;
function spin(t) {
  const g = document.getElementById('crestspin'), vis = document.getElementById('sc-aussen').style.visibility !== 'hidden';
  if (g && vis && !curRoom) { ang += Math.min(50, t - (lastT || t)) / 1000 * 1.1; g.setAttribute('transform', `scale(${Math.max(.04, Math.abs(Math.cos(ang))).toFixed(3)} 1)`); }
  lastT = t; requestAnimationFrame(spin);
}
if (!REDUCED) requestAnimationFrame(spin);

// Licht nach Uhrzeit (zum Testen: ?zeit=tag|abend|nacht)
function light() {
  const q = new URLSearchParams(location.search).get('zeit'), d = new Date(), h = d.getHours();
  const c = ['tag', 'abend', 'nacht'].includes(q) ? q : h >= 8 && h < 16 ? 'tag' : h >= 16 && h < 19 ? 'abend' : 'nacht';
  document.body.classList.remove('tag', 'abend', 'nacht'); document.body.classList.add(c);
  $('#clock').textContent = `${String(h).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} · ${c === 'tag' ? 'Tageslicht' : 'Flutlicht an'}`;
}
light(); setInterval(light, 60e3);

// ───────── Räume ─────────
let curRoom = null;
function showRoom(id) {
  const R = ROOMS[id]; if (!R) return; curRoom = id;
  const el = $('#room');
  el.style.setProperty('--wall', R.pitch ? 'linear-gradient(var(--sky1),var(--sky2))' : '');
  el.style.setProperty('--floor', R.pitch ? 'repeating-linear-gradient(90deg,#3f8a3a 0 120px,#367c32 120px 240px)' : '');
  const obj = it => it.door
    ? `<button class="obj door" style="left:${it.x}%;top:${it.y}%" data-room="${it.door}"><div class="ic">${svgIc('door')}</div><b>${it.l}</b><span>Tür</span></button>`
    : `<button class="obj${it.off ? ' off' : ''}" style="left:${it.x}%;top:${it.y}%" ${it.r ? `data-r="${it.r}" data-t="${it.l} – ${it.s}"` : ''}><div class="ic">${svgIc(it.ic)}</div><b>${it.l}</b><span>${it.s}</span></button>`;
  el.innerHTML = `<div class="wall"></div><div class="floor"></div>${R.pitch ? '<div class="flood-room"></div>' : ''}<div class="shade"></div>
    <div class="rtitle"><small>${R.kicker}</small><h2>${R.name}</h2><p>${R.text}</p></div>
    ${R.items.map(obj).join('')}
    <button class="ghost back" data-room="${R.back}">← ${R.back === 'flur' ? 'Zurück in den Flur' : 'Zurück: ' + ROOMS[R.back].name}</button>`;
  el.hidden = false; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
  document.body.style.overflow = 'hidden';
  document.querySelectorAll('#rooms button').forEach(b => b.classList.toggle('on', b.dataset.go === id));
}
function hideRoom() { curRoom = null; $('#room').hidden = true; document.body.style.overflow = ''; layout(); }
const jump = (i, smooth = true) => scrollTo({ top: i * innerHeight, behavior: smooth && !REDUCED ? 'smooth' : 'auto' });
function onHash(first) {
  const h = location.hash, m = h.match(/^#raum\/(\w+)/);
  if (m && ROOMS[m[1]]) { if (first) jump(SCENES.length - 1, false); return showRoom(m[1]); }
  const wasRoom = !!curRoom; hideRoom();
  if (h === '#flur') jump(2, !first && !wasRoom); else if (h === '#foyer') jump(1, !first); else if (first) jump(0, false);
}
addEventListener('hashchange', () => onHash(false));
const goRoom = id => { if (id === 'flur') location.hash = '#flur'; else location.hash = '#raum/' + id; };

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
$('#pclose').onclick = () => { $('#panel').hidden = true; };
$('#popen').onclick = () => toApp(curRoute);
$('#toApp').onclick = () => toApp();
$('#skip').onclick = () => { if (location.hash === '#flur') jump(2); else location.hash = '#flur'; };
$('#home').onclick = () => { if (location.hash) location.hash = ''; hideRoom(); jump(0); };

function act(a) {
  if (a === 'app') return toApp();
  if (a.startsWith('scroll:')) return jump(+a.slice(7));
  if (a.startsWith('room:')) return goRoom(a.slice(5));
  if (a.startsWith('open:')) { const [r, t] = a.slice(5).split('|'); return openPanel(r, t); }
}
document.addEventListener('click', e => {
  const h = e.target.closest('[data-act]'); if (h) return act(h.dataset.act);
  const o = e.target.closest('[data-r]'); if (o) return openPanel(o.dataset.r, o.dataset.t);
  const r = e.target.closest('[data-room]'); if (r) return goRoom(r.dataset.room);
  const g = e.target.closest('[data-go]'); if (g) { const k = g.dataset.go; if (k === 'foyer') { location.hash = '#foyer'; if (!curRoom) jump(1); } else goRoom(k); }
});
document.addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[data-act]')) { e.preventDefault(); act(e.target.dataset.act); }
  if (e.key === 'Escape') { if (!$('#panel').hidden) $('#panel').hidden = true; else if (curRoom) goRoom(ROOMS[curRoom].back); }
});

onHash(true); layout();
