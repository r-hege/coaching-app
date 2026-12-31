'use strict';
/* Coaching-App U14 – eine Datei, kein Build-Schritt.
   Daten: Supabase (Tabelle "items": id, kind, data) mit Login; lokal gecacht für offline. */

const CFG = window.APP_CONFIG || {};
const REMOTE = !!(CFG.supabaseUrl && CFG.supabaseKey);
const VERSION = '5.15.1';
// Vereinsheim-Modus (Laptop): eingebettet als Fenster (?embed=1) oder Weiterleitung, wenn auf diesem Gerät gewählt
const EMBED = new URLSearchParams(location.search).has('embed');
const WIDE = () => matchMedia('(min-width: 900px)').matches;
const heimWanted = () => { try { return localStorage.getItem('ca_mode') === 'heim'; } catch (_) { return false; } };

// ───────────────────────── Hilfsfunktionen ─────────────────────────
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = p => p + ':' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0);
const byDate = (a, b) => (a.date || '').localeCompare(b.date || '') || (a.time || '').localeCompare(b.time || '');
const byName = (a, b) => (a.name || '').localeCompare(b.name || '', 'de');
const cap = (n, s, p) => `${n} ${n === 1 ? s : p}`;

const D = {
  parse(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); },
  iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); },
  today() { return D.iso(new Date()); },
  add(s, n) { const d = D.parse(s); d.setDate(d.getDate() + n); return D.iso(d); },
  diff(a, b) { return Math.round((D.parse(b) - D.parse(a)) / 864e5); },
  week(s) {
    const d = D.parse(s), day = (d.getDay() + 6) % 7, mon = new Date(d); mon.setDate(d.getDate() - day);
    const thu = new Date(mon); thu.setDate(mon.getDate() + 3); const y = thu.getFullYear();
    const jan4 = new Date(y, 0, 4), w1 = new Date(jan4); w1.setDate(jan4.getDate() - ((jan4.getDay() + 6) % 7));
    const wk = 1 + Math.round((mon - w1) / (7 * 864e5));
    return { year: y, week: wk, key: `${y}-W${String(wk).padStart(2, '0')}`, monday: D.iso(mon) };
  },
  fromKey(key) {
    const [y, w] = key.split('-W').map(Number), jan4 = new Date(y, 0, 4), w1 = new Date(jan4);
    w1.setDate(jan4.getDate() - ((jan4.getDay() + 6) % 7) + (w - 1) * 7); return D.iso(w1);
  },
  wd(s) { return ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][D.parse(s).getDay()]; },
  short(s) { const d = D.parse(s); return String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.'; },
  long(s) { return D.wd(s) + ' ' + D.short(s); },
  full(s) { return D.short(s) + D.parse(s).getFullYear(); },
  month(s) { return D.parse(s).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' }); },
};
const WD = ['', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];

// ───────────────────────── Fachliche Konstanten ─────────────────────────
// Spielphasen: interne Schlüssel bleiben (Daten), angezeigt werden die Kürzel s
const GP = {
  EBB: { s: 'B+', l: 'Eigener Ballbesitz', c: '#2563eb' },
  GBB: { s: 'B−', l: 'Gegnerischer Ballbesitz', c: '#dc2626' },
  UBG: { s: 'U+', l: 'Umschalten nach Ballgewinn', c: '#16a34a' },
  UBV: { s: 'U−', l: 'Umschalten nach Ballverlust', c: '#ea580c' },
  STD: { s: 'S', l: 'Standards', c: '#c99400' },
  ATH: { s: 'ATH', l: 'Athletik', c: '#475569' },
  FUN: { s: 'SP', l: 'Spaß', c: '#db2777' },
  FREI: { s: 'frei', l: 'Frei (kein Training)', c: '#a99cc9' },
};
// Hauptschwerpunkte der Saison: je mindestens 18 % der Wochen · Spaßwochen: 2 pro Saison
const GP_MAIN = ['EBB', 'GBB', 'UBG', 'UBV'], GP_TARGET = 0.18, FUN_TARGET = 2;
const GP5 = ['EBB', 'GBB', 'UBG', 'UBV', 'STD'];
const gpS = k => GP[k]?.s || k;
// Spielphase = Schwerpunkt der Woche (alte Tageswerte nur noch als Rückfall)
const phOf = (key, d) => GP[weekData(key).phase] || (d ? GP[((weekData(key).days || {})[d] || {}).phase] : null) || null;
const TIERS = [
  { k: 'top', l: 'Top Tier', s: 'Top', c: '#1e40af', bg: '#dbe4ff' }, { k: 'good', l: 'Gut', s: 'Gut', c: '#15803d', bg: '#dcf3e3' },
  { k: 'okay', l: 'Okay', s: 'Okay', c: '#ca8a04', bg: '#fdf1cf' }, { k: 'q', l: '?', s: '?', c: '#d2544a', bg: '#fbe1de' },
  { k: '', l: 'Ohne Einstufung', s: 'Ohne', c: '#a3a1b1', bg: '#eceaf2' }];
const TIER_RANK = ['top', 'good', 'okay', 'q'];
const tierOf = k => TIERS.find(t => t.k === (k || '')) || TIERS[TIERS.length - 1];
// Stärke auf einer Position: Stammposition = eigene Einstufung, „kommt in Frage“ = eine Stufe tiefer
function effTier(p, posKey) {
  const lv = (p.posv || {})[posKey]; const r = TIER_RANK.indexOf(p.tier || '');
  if (!lv || r < 0) return null;
  const e = r + (lv === 2 ? 1 : 0);
  return e < TIER_RANK.length ? { rank: e, tier: TIER_RANK[e], lv } : { rank: 9, tier: null, lv };
}
const POSV = [
  { k: 'TW', l: 'TW', f: 'Torwart', g: 'Tor' },
  { k: 'LIV', l: 'LIV', f: 'Linker Innenverteidiger', g: 'Abwehr' }, { k: 'ZIV', l: 'ZIV', f: 'Zentraler Innenverteidiger', g: 'Abwehr' },
  { k: 'RIV', l: 'RIV', f: 'Rechter Innenverteidiger', g: 'Abwehr' },
  { k: 'LV', l: 'LV', f: 'Linksverteidiger (Viererkette)', g: 'Abwehr' }, { k: 'RV', l: 'RV', f: 'Rechtsverteidiger (Viererkette)', g: 'Abwehr' },
  { k: 'LS', l: 'LAV', f: 'Linker Außenverteidiger', g: 'Abwehr' }, { k: 'RS', l: 'RAV', f: 'Rechter Außenverteidiger', g: 'Abwehr' },
  { k: 'SECHS', l: 'ZDM', f: 'Zentrales defensives Mittelfeld (ZDM)', g: 'Mittelfeld' }, { k: 'ACHT', l: 'ZM', f: 'Zentrales Mittelfeld (ZM)', g: 'Mittelfeld' },
  { k: 'ZEHN', l: 'ZOM', f: 'Zentrales offensives Mittelfeld (ZOM)', g: 'Mittelfeld' },
  { k: 'LF', l: 'LF', f: 'Linker Flügel', g: 'Angriff' }, { k: 'RF', l: 'RF', f: 'Rechter Flügel', g: 'Angriff' },
  { k: 'ACHTFUENF', l: '8,5', f: 'Hängende Spitze (8,5)', g: 'Angriff' }, { k: 'NEUN', l: 'ST', f: 'Stürmer (ST)', g: 'Angriff' }];
const posvOf = k => POSV.find(p => p.k === k);
const POSVLV = { 1: 'Stamm', 2: 'in Frage' };
const GROUPS = ['TW', 'Abwehr', 'Mittelfeld', 'Sturm'];
const GROUPL = { TW: 'Torwart', Abwehr: 'Abwehr', Mittelfeld: 'Mittelfeld', Sturm: 'Sturm' };
// Feld-Anordnung (6er-Raster): [Position, Spalte von, Spalte bis]
// Feld: 10er-Raster = 5 Zonen (Außen · Halbraum · Zentrum · Halbraum · Außen) à 2 Spalten.
// Obere Hälfte: Angriff, 8,5/10, 8 · untere Hälfte: LAV/6/RAV, Abwehrreihe, TW
const PITCH_TOP = [
  [['LF', 1, 4], ['NEUN', 4, 8], ['RF', 8, 11]],
  [['ACHTFUENF', 2, 6], ['ZEHN', 6, 10]],
  [['ACHT', 3, 9]]];
const PITCH_BOT = [
  [['LS', 1, 4], ['SECHS', 4, 8], ['RS', 8, 11]],
  [['LV', 1, 3], ['LIV', 3, 5], ['ZIV', 5, 7], ['RIV', 7, 9], ['RV', 9, 11]],
  [['TW', 4, 8]]];
const PITCH = [...PITCH_TOP, ...PITCH_BOT];
// Einmalige Umstellung: alte grobe Positionen (TW, VZ, VA, MZ, MA, AZ, AA) + alter Positionsplan → 15 Positionen
function migratePositions() {
  const lu = (Store.data('lineup:main') || {}).slots || {};
  const SLOTMAP = { TW: 'TW', RAV: 'RV', LAV: 'LV', RIV: 'RIV', ZIV: 'ZIV', LIV: 'LIV', RFV: 'RS', LFV: 'LS', DM: 'SECHS', ZM: 'ACHT', ZEHN: 'ZEHN', ACHT: 'ACHTFUENF', MS: 'NEUN', RF: 'RF', LF: 'LF' };
  const FAM = {
    TW: { 1: { TW: 1 }, x: { TW: 2 } },
    VZ: { 1: { LIV: 1, ZIV: 1, RIV: 1 }, x: { LIV: 2, ZIV: 2, RIV: 2 } },
    VA: { 1: { LV: 1, RV: 1, LS: 2, RS: 2 }, x: { LV: 2, RV: 2 } },
    MZ: { 1: { SECHS: 1, ACHT: 1, ZEHN: 2 }, x: { SECHS: 2, ACHT: 2 } },
    MA: { 1: { LS: 2, RS: 2, LF: 2, RF: 2 }, x: { LF: 2, RF: 2 } },
    AZ: { 1: { NEUN: 1, ZEHN: 2 }, x: { NEUN: 2 } },
    AA: { 1: { LF: 1, RF: 1 }, x: { LF: 2, RF: 2 } } };
  let n = 0;
  for (const p of Store.all('player')) {
    if (p.posv) continue;
    const pv = {}, set = (k, l) => { if (!pv[k] || l < pv[k]) pv[k] = l; };
    for (const [fam, lvl] of Object.entries(p.pos || {})) { const m = FAM[fam]; if (m) for (const [k, l] of Object.entries(lvl === 1 ? m[1] : m.x)) set(k, l); }
    for (const [slot, ids] of Object.entries(lu)) { const i = (ids || []).indexOf(p.id); if (i >= 0 && SLOTMAP[slot]) set(SLOTMAP[slot], i < 2 ? 1 : 2); }
    Store.put(p.id, 'player', { ...Store.data(p.id), posv: pv }, true); n++;
  }
  if (n) Store.flushSoon();
}
const MAKRO = { HR: 'Hinrunde', RR: 'Rückrunde' };
const PHC = { vorb: '#8a74dc', wettk: '#5a3fc0', nachb: '#a98be6' }; // Saison = Violett-Familie (Farbcode 3.0)
// Trainingsbewertung 1–5 (Farbbalken rot → blau)
const RATE = { 1: { c: '#dc2626', l: 'schwach' }, 2: { c: '#f2711c', l: 'mäßig' }, 3: { c: '#eab308', l: 'okay' }, 4: { c: '#16a34a', l: 'gut' }, 5: { c: '#2563eb', l: 'top' } };
// Offene Testspieltermine (???): gelten als besetzt, sobald an dem Tag ein Spiel steht
const slotTaken = s => Store.all('game').some(g => !g.cancelled && g.date === s.date);
// Ferien: Kalenderwochen, gespeichert in setting:holidays { weeks: { '2026-W43': 'Herbstferien', … } }
const holidays = () => (Store.data('setting:holidays') || {}).weeks || {};
const holDays = () => (Store.data('setting:holidays') || {}).days || {};
const isHoliday = date => { const dd = holDays(); return date in dd ? !!dd[date] : !!holidays()[D.week(date).key]; };
// Offene Testspieltermine: gespeicherte Termine + automatisch jedes Wochenende (Sa/So) in der Saison außerhalb der Ferien, ohne Spiel
function allSlots() {
  const stored = Store.all('slot'), byDay = new Map(stored.map(x => [x.date, x])), ps = phases(), out = [...stored];
  if (ps.length) {
    const games = Store.all('game').filter(g => !g.cancelled), busy = new Set([...games.map(g => g.date), ...games.map(g => g.alt).filter(Boolean)]);
    let d = D.today() > ps[0].start ? D.today() : ps[0].start; const end = ps[ps.length - 1].end;
    for (; d <= end; d = D.add(d, 1)) { const wd = dayIdx(d); if (wd < 6 || byDay.has(d) || busy.has(d) || isHoliday(d)) continue; out.push({ id: 'slot:' + d, date: d, auto: true }); }
  }
  return out;
}
const slots = () => allSlots().filter(s => !s.free && !slotTaken(s)).sort(byDate);
const freeSlots = () => Store.all('slot').filter(s => s.free && s.date >= D.today()).sort(byDate);
const LEVELS = [
  { k: 'NLZ', l: 'NLZ' }, { k: 'Regio', l: 'Regionalliga' }, { k: 'VL', l: 'Verbandsliga' },
  { k: 'BZL', l: 'Bezirksliga' }, { k: 'SDL', l: 'Sonderliga' }, { k: '', l: 'Ohne Niveau' }];
const GTYPES = ['Liga', 'Pokal', 'Test', 'LV', 'Turnier'];
const isPflicht = g => ['Liga', 'Pokal'].includes(g.type || '') || !!g.important;
const LVL3 = ['niedrig', 'mittel', 'hoch'];
const FITL = { 3: 'Ideal', 2: 'Gut', 1: 'Möglich', 0: '–' };

const IC = {
  heute: '<path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5.5h4V20"/>',
  saison: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M7.5 14h3M13.5 14h3M7.5 17.5h3"/>',
  spiele: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5l4 2.9-1.5 4.6h-5L8 10.4z"/><path d="M12 7.5V3.2M16 10.4l4.2-1.3M14.5 15l2.6 3.6M9.5 15l-2.6 3.6M8 10.4 3.8 9.1"/>',
  kader: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.5-3.6 3.2-5.6 6.5-5.6s6 2 6.5 5.6"/><circle cx="17.2" cy="9" r="2.6"/><path d="M16.6 14.6c2.6.2 4.4 2 4.9 4.9"/>',
  training: '<path d="M12 3.5 17.8 19H6.2z"/><path d="M8.3 13.5h7.4M9.9 9h4.2M3 21h18"/>',
  tests: '<path d="M4 20V5a1 1 0 0 1 1.4-.9L12 7l6.6-2.9A1 1 0 0 1 20 5v9.5l-8 3.5-8-3.5"/><path d="M12 7v11"/>',
  mehr: '<circle cx="5" cy="12" r="1.7" fill="currentColor"/><circle cx="12" cy="12" r="1.7" fill="currentColor"/><circle cx="19" cy="12" r="1.7" fill="currentColor"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  chev: '<path d="m9 6 6 6-6 6"/>',
  left: '<path d="M15 5l-7 7 7 7"/>',
  right: '<path d="m9 5 7 7-7 7"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
  chat: '<path d="M4 20l1.4-4A8 8 0 1 1 8 18.6z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.5-3.6 3.2-5.6 6.5-5.6s6 2 6.5 5.6"/>',
  box: '<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="m3 7.5 9 4.5 9-4.5M12 12v9"/>',
  video: '<rect x="3" y="6" width="12.5" height="12" rx="2.5"/><path d="m15.5 10.5 5-3v9l-5-3"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12"/><circle cx="12" cy="12" r="3"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  up: '<path d="m6 15 6-6 6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>',
  filter: '<path d="M4 5h16l-6 7.5V19l-4 1.5v-8z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M12 12.5v5M9.5 15h5"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>',
  pause: '<path d="M8.5 6v12M15.5 6v12" stroke-width="3.4"/>',
  trophy: '<path d="M8 4h8v6a4 4 0 0 1-8 0zM8 5.5H4.5V8A3.5 3.5 0 0 0 8 11M16 5.5h3.5V8A3.5 3.5 0 0 1 16 11M12 14v3.5M8.5 20.5h7"/>',
  swap: '<path d="M4 8h14l-3.5-3.5M20 16H6l3.5 3.5"/>',
  bolt: '<path d="M13 3 5 13.5h6L10 21l8-10.5h-6z"/>',
  flag: '<path d="M5 21V4M5 4.5h12l-2.5 4 2.5 4H5"/>',
  grip: '<path d="M5 8h14M5 12h14M5 16h14"/>',
  skip: '<path d="M5 6l7 6-7 6zM12 6l7 6-7 6z"/>',
  clock: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 3h6"/>',
  feld: '<rect x="2.5" y="6" width="19" height="12" rx="1.6"/><path d="M12 6v12"/><circle cx="12" cy="12" r="2.4"/><path d="M2.5 9.5h2.6v5H2.5M21.5 9.5h-2.6v5h2.6"/>',
  board: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16"/><circle cx="12" cy="12" r="2.6"/><path d="m6 9 3 3M9 9l-3 3M15.5 15.5l3-5"/>',
};
const crestBtn = on => `<button class="crest ${on ? 'on' : ''}" data-a="open" data-h="#/mehr" aria-label="Mehr: Kontakte, Material, Scouting, Einstellungen"><img src="icons/wappen.png" alt="FC Hennef 05"></button>`;
const icon = (n, cls = '') => `<svg viewBox="0 0 24 24" class="${cls}">${IC[n] || ''}</svg>`;

// ───────────────────────── Datenspeicher ─────────────────────────
// Teams: jedes Team hat eigene Daten (in der Datenbank mit Präfix „<team>|“, U14 ohne Präfix)
const TEAMS = { u14: 'U14', herren: 'Herren' };
let TEAM = (() => { try { const t = localStorage.getItem('ca_team'); return TEAMS[t] ? t : 'u14'; } catch (_) { return 'u14'; } })();
const tPre = () => TEAM === 'u14' ? '' : TEAM + '|';
// Rollen: Eigentümer (alles) oder Co-Trainer (intern 'viewer': ansehen überall; ändern nur Spiele, Testspiele, Training, Übungen). Co-Trainer = sieht Daten eines anderen Kontos.
let ROLE = 'owner';
const VIEW_EDIT = new Set(['slot', 'club', 'week', 'exercise', 'athletic', 'athsession', 'topic', 'game', 'lvday']);
const canEdit = kind => ROLE !== 'viewer' || VIEW_EDIT.has(kind);
const Store = {
  items: new Map(), pending: {}, rejected: [], user: null, sb: null, syncing: false, error: '', owner: null,
  // ident: true, sobald Rolle und Eigentümer für dieses Konto feststehen (aus der Datenbank, danach auf dem Gerät gemerkt)
  // loaded: true, sobald der Datenbestand in dieser Sitzung vollständig geladen ist. Nur dann laufen Startdaten, Migrationen und Automatiken.
  // settled: der erste Ladeversuch ist vorbei (erfolgreich oder nicht)
  ident: !REMOTE, loaded: !REMOTE, settled: !REMOTE, stranded: 0,
  _seq: 0, _touched: new Map(), _run: 0, _bulk: 0, _saved: new Set(),
  // Zwei Handys: _basis = Stand, den dieses Gerät zuletzt gesehen hat (Text je Eintrag, unabhängig von Änderungen im Objekt).
  // Er wandert mit jeder offenen Änderung mit (b). Beim Senden wird gegen den Server zusammengeführt (misch in module/zusammen.js).
  _basis: new Map(), _later: false,
  key() { return 'ca_cache_' + (this.user?.id || 'local') + (TEAM === 'u14' ? '' : '_' + TEAM); },
  all(kind) { const o = []; for (const it of this.items.values()) if (it.kind === kind) o.push({ id: it.id, ...it.data }); return o; },
  get(id) { const it = this.items.get(id); return it ? { id, ...it.data } : null; },
  data(id) { return this.items.get(id)?.data; },
  // Ohne bekannte Rolle/Eigentümer wird nichts gespeichert und nichts vorgemerkt
  canWrite(quiet) {
    if (this.ident) return true;
    if (!quiet) warn('Nicht gespeichert – die App muss erst einmal mit Internet geladen werden');
    return false;
  },
  put(id, kind, data, quiet) {
    if (!this.canWrite(quiet)) return false;
    if (!canEdit(kind)) { if (!quiet) warn('🔒 Gesperrt – das darf nur der Trainer ändern'); return false; }
    Undo.record(id, this.items.get(id));
    const clean = { ...data }; delete clean.id;
    this.items.set(id, { id, kind, data: clean });
    // ergänzt eine Migration gerade erst angelegte Startdaten, bleiben es Startdaten (nie überschreibend)
    const seed = this._mig && this.pending[id]?.op === 'seed';
    this.mark(id, { op: seed ? 'seed' : 'up', kind, data: clean }); if (seed) this._basis.set(id, JSON.stringify(clean));
    Undo.after(id, clean);
    if (!quiet) this.flushSoon();
    return true;
  },
  // Startdaten: nur für Einträge, die es nicht gibt. Auch die Datenbank legt sie nur an, wenn die id noch frei ist.
  seed(id, kind, data) {
    if (!this.loaded || !this.canWrite(true) || !canEdit(kind) || this.items.has(id)) return false;
    this.items.set(id, { id, kind, data });
    this.mark(id, { op: 'seed', kind, data }); this._basis.set(id, JSON.stringify(data));
    return true;
  },
  patch(id, kind, part) { return this.put(id, kind, { ...(this.items.get(id)?.data || {}), ...part }); },
  remove(id) {
    if (!this.canWrite()) return false;
    if (ROLE === 'viewer') { warn('🔒 Gesperrt – löschen darf nur der Trainer'); return false; }
    const it = this.items.get(id); Undo.record(id, it); this.items.delete(id);
    this.mark(id, { op: 'del', kind: it?.kind || '' }); this.flushSoon(); return true;
  },
  // Änderung vormerken – immer mit der Eigentümer-id, für die sie gemacht wurde (o)
  mark(id, p) { this.pending[id] = { ...p, ...(REMOTE ? this.herkunft(id) : {}), o: this.owner || this.user?.id || 'local', v: uid('v') }; this._touched.set(id, ++this._seq); this.keep(id); this.persist(); },
  // Worauf baut diese Änderung auf? b = zuletzt gesehener Stand, neu = auf dem Server noch unbekannt, vs = gesendete Fassungen [Text, Zeitstempel],
  // deren Antwort noch fehlt (steht der Zeitstempel auf dem Server, ist genau diese angekommen), ket = Vorgänger in der Warteschlange, at = Zeitpunkt der Eingabe (0 = automatisch),
  // auf = dabei verdrängte Werte, solange die Antwort fehlt
  herkunft(id) {
    const a = this.pending[id], at = !this._mig ? Date.now() : a ? a.at : 0, b = this._basis.get(id);
    if (!a) return { at, b, neu: b === undefined };
    if (a.op === 'seed') return { at, b, neu: true, ket: [a.v] };
    return { at, auf: a.auf, b: a.b, neu: a.neu, weg: a.op === 'del' || a.weg, vs: a.vs, ket: [...(a.ket || []), a.v].slice(-20) };
  },
  // Gerät und Server sind für diesen Eintrag abgeglichen
  gesehen(id, txt) { if (txt === undefined) this._basis.delete(id); else this._basis.set(id, txt); },
  // offene Änderung ergänzen, ohne eine neuere aus einem anderen Fenster zu überschreiben
  notiz(id, p) { if (!this._saved.has(p.v)) return; try { const q = JSON.parse(localStorage.getItem(this.key() + '_p:' + id)); if (q && q.v === p.v) this.save('_p:' + id, p); } catch (_) { } },
  // Verdrängte Werte (beide haben dasselbe Feld geändert), nur auf diesem Gerät
  konf() { try { return JSON.parse(localStorage.getItem(this.key() + '_v')) || []; } catch (_) { return []; } },
  konfWeg(n) { this.save('_v', this.konf().filter(x => x.n !== n)); },
  konfNeu(id, kind, streit, ich) {
    const l = streit.map(x => ({ n: uid('k'), id, kind, ...x, ich, at: new Date().toISOString() })); if (!l.length) return;
    let v = [...this.konf(), ...l].slice(-40); const n = v.map(x => JSON.stringify(x).length); while (v.length > l.length && n.slice(-v.length).reduce((a, b) => a + b, 0) > 3e5) v = v.slice(1); // höchstens 40 und etwa 300 KB
    this.save('_v', v); (this._neuKonf = this._neuKonf || []).push(...l);
  },
  // Mehrere Fenster: Jede offene (_p:) und jede abgelehnte (_r:) Änderung liegt unter einem eigenen Schlüssel.
  // So kann kein Fenster die Liste eines anderen überschreiben. v bzw. n kennzeichnen genau diese Änderung.
  scan(part) { const pre = this.key() + part, o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(pre)) { try { o[k.slice(pre.length)] = JSON.parse(localStorage.getItem(k)); } catch (_) { } } } return o; },
  save(k, v) { try { localStorage.setItem(this.key() + k, JSON.stringify(v)); return true; } catch (e) { this.full(e); return false; } },
  // Speicher fast voll: lieber ohne die Angaben zum Zusammenführen sichern als gar nicht (dann gilt beim Senden der ganze Eintrag, wie früher)
  keep(id) { const p = this.pending[id]; if (!REMOTE || !p) return; const k = this.key() + '_p:' + id, { op, kind, data, o, v, at, b, neu, weg } = p;
    for (const x of [p, { op, kind, data, o, v, at, b, neu, weg }]) try { localStorage.setItem(k, JSON.stringify(x)); this._saved.add(v); return; } catch (_) { }
    if (this.save('_p:' + id, { op, kind, data, o, v, neu, weg })) this._saved.add(v); },
  drop(id, p) { // erledigt: nur entfernen, wenn dort nicht schon eine neuere Änderung (auch aus einem anderen Fenster) steht
    if (this.pending[id] === p) delete this.pending[id];
    try { const k = this.key() + '_p:' + id, q = JSON.parse(localStorage.getItem(k)); if (q && q.v === p.v) localStorage.removeItem(k); } catch (_) { }
  },
  // Stand der anderen Fenster übernehmen: Neues dazu, dort Gesendetes weg, spätere Änderung am selben Eintrag gewinnt
  pull() {
    if (!REMOTE) return;
    try {
      const ps = this.scan('_p:'), rj = Object.values(this.scan('_r:')), intact = localStorage.getItem(this.key()) !== null;
      for (const [id, p] of Object.entries(ps)) { const m = this.pending[id]; if (m && (m.v === p.v || !this._saved.has(m.v))) continue;
        this.pending[id] = p; this._saved.add(p.v); this._touched.set(id, ++this._seq); if (p.op === 'del') this.items.delete(id); else this.items.set(id, { id, kind: p.kind, data: p.data }); }
      if (intact) for (const [id, m] of Object.entries(this.pending)) if (!ps[id] && this._saved.has(m.v)) { delete this.pending[id]; this.gesehen(id, m.op === 'del' ? undefined : JSON.stringify(m.data)); this._touched.set(id, ++this._seq); }
      const own = this.rejected.filter(x => x.unsaved); this.rejected = [...rj, ...own].sort((a, b) => a.at.localeCompare(b.at));
    } catch (e) { console.warn(e); }
  },
  unreject(n) { this.rejected = this.rejected.filter(x => x.n !== n); try { localStorage.removeItem(this.key() + '_r:' + n); } catch (_) { } },
  full(e) { console.warn(e); if (!this._full) { this._full = true; this.log('Zwischenspeicher auf diesem Gerät voll oder gesperrt: ' + (e.message || e)); warn('Achtung: Zwischenspeicher auf diesem Gerät ist voll'); } },
  bulk(fn) { this._bulk++; try { return fn(); } finally { this._bulk--; this.persist(); } },
  persist() {
    if (this._bulk) return;
    // nur der jederzeit neu ladbare Datenbestand; Offenes und Abgelehntes sind schon einzeln gesichert
    // Speicher wurde von außen geleert: offene Änderungen zuerst wieder sichern, sonst hielte pull() sie für erledigt
    if (REMOTE && localStorage.getItem(this.key()) === null) Object.keys(this.pending).forEach(id => this.keep(id));
    try { localStorage.setItem(this.key(), JSON.stringify([...this.items.values()])); this._full = false; } catch (e) { this.full(e); }
  },
  restore() {
    const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (_) { return d; } };
    this.items = new Map(read(this.key(), []).map(x => [x.id, x]));
    this._basis = new Map(REMOTE ? [...this.items.values()].map(x => [x.id, JSON.stringify(x.data)]) : []); this._later = false;
    this.pending = read(this.key() + '_p', {}); this.rejected = []; this._saved = new Set(); // „_p“ in einem Stück: Format bis 3.2
    this._touched = new Map(); this.loaded = this.settled = !REMOTE;
    // Altlast bis 3.2: Startdaten, die vor dem Laden angelegt wurden, dürfen nichts überschreiben
    if (this.pending['setting:migr15'] && !this.pending['setting:migr15'].o)
      for (const [id, p] of Object.entries(this.pending)) if (!p.o && p.op === 'up' && /^(goal:[sin]\d\d$|ex:abschluss-|setting:migr)/.test(id)) p.op = 'seed';
    if (REMOTE) { // altes Format einmalig in einzelne Plätze umziehen; erst löschen, wenn alles sicher liegt
      const neu = this.scan('_p:'), alt = Object.entries(this.pending); let all = true;
      for (const [id, p] of alt) if (!neu[id]) { p.v = p.v || uid('v'); this.keep(id); all = all && this._saved.has(p.v); }
      if (all) try { localStorage.removeItem(this.key() + '_p'); } catch (_) { }
      this.pull();
    }
    for (const [id, p] of Object.entries(this.pending)) { if (p.op === 'del') this.items.delete(id); else if (p.op !== 'seed' || !this.items.has(id)) this.items.set(id, { id, kind: p.kind, data: p.data }); }
    // gemerkte Rolle: gilt auch ohne Netz weiter
    const id = REMOTE && this.user ? read('ca_ident_' + this.user.id, null) : null;
    if (REMOTE) { this.ident = !!id; this.setIdent(id ? id.owner : null, id ? id.role : 'owner'); }
  },
  setIdent(owner, role) { this.owner = owner || null; ROLE = (() => { try { return localStorage.getItem('ca_role_test') || role; } catch (_) { return role; } })(); },
  log(msg) {
    const k = 'ca_log_' + (this.user?.id || 'local');
    try { const l = JSON.parse(localStorage.getItem(k) || '[]'); l.push({ t: new Date().toISOString(), msg }); localStorage.setItem(k, JSON.stringify(l.slice(-60))); } catch (_) { }
    console.warn('[Speichern]', msg);
  },
  logs() { try { return JSON.parse(localStorage.getItem('ca_log_' + (this.user?.id || 'local')) || '[]'); } catch (_) { return []; } },
  // Ohne gültige Anmeldung liefert die Datenbank eine leere Liste statt eines Fehlers – deshalb vorher und nachher prüfen
  async session() {
    if (navigator.onLine === false) throw new Error('Offline');
    const { data } = await this.sb.auth.getSession();
    if (!data?.session || data.session.user?.id !== this.user?.id) throw new Error('Keine Verbindung oder Anmeldung abgelaufen');
  },
  // Alle Zeilen laden. Gilt nur als vollständig, wenn die Anzahl mit der Zählung der Datenbank übereinstimmt.
  async loadRows() {
    for (let run = 0; run < 3; run++) {
      const got = new Map(); let total = null, same = true;
      for (let from = 0; ;) {
        const { data, error, count } = await this.sb.from('items').select('user_id,id,kind,data', { count: 'exact' }).neq('kind', 'board').order('user_id').order('id').range(from, from + 999);
        if (error) throw error;
        if (!Array.isArray(data) || typeof count !== 'number') throw new Error('Datenbestand unvollständig geladen');
        if (total === null) total = count; else if (total !== count) same = false;
        for (const r of data) got.set(r.user_id + '|' + r.id, r);
        from += data.length; if (!data.length || from >= count) break;
      }
      if (same && got.size === total) return [...got.values()];
    }
    throw new Error('Datenbestand unvollständig geladen');
  },
  // Wem gehören die Daten? Maßgeblich ist team_access; gibt es die Tabelle nicht, entscheiden die sichtbaren Zeilen.
  async findIdent(rows) {
    const me = this.user.id, foreign = [...new Set(rows.map(r => r.user_id).filter(u => u && u !== me))];
    const { data, error, status } = await this.sb.from('team_access').select('*').eq('member', me);
    let owners = foreign;
    if (!error) owners = [...new Set([...(data || []).map(r => r.owner).filter(o => o !== me), ...foreign])];
    else if (!(status === 404 || ['42P01', 'PGRST205'].includes(error.code)) && !(error.code === '42501' && status !== 401 && rows.length)) throw error;
    // „gar nichts sichtbar“ zählt nur, wenn der Server die Anmeldung ausdrücklich bestätigt
    if (!rows.length && !owners.length) { const u = await this.sb.auth.getUser(); if (u.error || u.data?.user?.id !== me) throw u.error || new Error('Anmeldung nicht bestätigt'); }
    const owner = owners.includes(this.owner) ? this.owner : owners[0] || null;
    // Zugang mit role = 'full' (Spalte in team_access) arbeitet wie der Trainer, aber mit den Daten des Eigentümers
    const full = !error && (data || []).some(r => r.owner === owner && r.role === 'full');
    return { owner, role: owner && !full ? 'viewer' : 'owner' };
  },
  // warten: Tippt gerade jemand, bleibt der angezeigte Stand liegen und wird danach nachgeholt (nachholen)
  async fetchAll(warten) {
    if (!REMOTE) return true;
    this.pull();
    const team = TEAM, run = ++this._run, mark = this._seq, open = Object.keys(this.pending);
    await this.session();
    let rows = await this.loadRows(); const id = await this.findIdent(rows);
    await this.session();
    if (team !== TEAM || run !== this._run) return false; // inzwischen Team gewechselt oder neuer geladen
    if (!rows.length && [...this.items.keys()].some(k => !this.pending[k])) throw new Error('Die Datenbank meldet keine Daten, auf dem Gerät sind aber welche – nichts übernommen');
    this.stranded = id.owner ? rows.filter(r => r.user_id === this.user.id && VIEW_EDIT.has(r.kind) && !/ex:abschluss-/.test(r.id)).length : 0;
    this.setIdent(id.owner, id.role); this.ident = true;
    try { localStorage.setItem('ca_ident_' + this.user.id, JSON.stringify(id)); } catch (_) { }
    if (warten && this.items.size && editing()) { this._later = true; this.error = ''; return false; }
    const mine = id.owner || this.user.id, pre = tPre();
    rows = rows.filter(r => r.user_id === mine && (pre ? r.id.startsWith(pre) : !r.id.includes('|'))).map(r => ({ ...r, id: r.id.slice(pre.length) }));
    const m = new Map(rows.map(r => [r.id, { id: r.id, kind: r.kind, data: r.data }]));
    // Vorrang für alles, was hier noch offen ist oder während des Ladens geändert/gesendet wurde (sonst käme ein alter Stand zurück)
    const keep = new Set([...open, ...Object.keys(this.pending)]); for (const [k, n] of this._touched) if (n > mark) keep.add(k);
    for (const k of keep) {
      if (!this.pending[k] && this.rejected.some(r => r.id === k)) continue;
      const it = this.items.get(k); if (this.pending[k]?.op === 'seed' && m.has(k)) { this.drop(k, this.pending[k]); continue; }
      if (it) m.set(k, it); else m.delete(k);
    }
    const B = new Map([...m].map(([k, x]) => [k, keep.has(k) && this.items.get(k) === x ? this._basis.get(k) : JSON.stringify(x.data)])); for (const [k, v] of B) if (v === undefined) B.delete(k);
    this._basis = B; this._later = false; if (UI.att && UI.att.key && !sameJson(this.data('week:' + UI.att.key), m.get('week:' + UI.att.key)?.data)) UI.att = null;
    this.items = m; this.loaded = true; this.persist(); return true;
  },
  flushSoon() { clearTimeout(this._t); this._t = setTimeout(() => this.flush(), 350); },
  // läuft schon eine Übertragung, wird auf sie gewartet
  flush() { return this._fl || (this._fl = this._flush().finally(() => { this._fl = null; })); },
  // Ablehnung, die sich durch Wiederholen nicht ändert (Rechte, ungültiger Inhalt) – im Gegensatz zu Netz-, Anmelde- und Serverproblemen
  reject(id, p, why) {
    const { op, kind, data, o } = p;
    if (!this.rejected.some(r => r.id === id && r.op === op && sameJson(r.data, data))) { const x = { n: uid('r'), id, op, kind, data, o, why, at: new Date().toISOString() }; if (!this.save('_r:' + x.n, x)) x.unsaved = true; this.rejected.push(x); }
    this.log(`Abgelehnt: ${id} (${kind || '–'}) – ${why}`); this._again = true;
  },
  async _flush() {
    if (!REMOTE) { this.pending = {}; this.persist(); return; }
    if (!this.user || !this.ident) return;
    this.pull();
    const snap = { ...this.pending }, ids = Object.keys(snap); if (!ids.length) return;
    const pre = tPre(), done = id => this.drop(id, snap[id]); let held = '';
    this.syncing = true; Sync.show();
    const now = () => new Date().toISOString().replace('Z', String(Math.floor(Math.random() * 100)).padStart(2, '0') + (1 + Math.floor(Math.random() * 9)) + 'Z'); // eindeutig auch in derselben Millisekunde, ohne Null am Ende (die ließe die Datenbank weg)
    const tab = () => this.sb.from('items');
    // abgelehnt: das Gerät zeigt wieder, was wirklich auf dem Server steht (c, sonst nichts)
    const echt = (id, c) => { const w = this.pending[id] === snap[id]; done(id); if (!w) return; if (c) { this.items.set(id, { id, kind: snap[id].kind, data: c.data }); this.gesehen(id, JSON.stringify(c.data)); } else { this.items.delete(id); this.gesehen(id); } this._touched.set(id, ++this._seq); this._fremd = true; };
    // Liegt es am Eintrag selbst (Rechte, ungültiger Inhalt), wird nur er abgelehnt. Netz/Anmeldung/Server: alles bleibt vorgemerkt.
    const nein = (id, r, c) => {
      const e = r.error, s = r.status || 0; if (!s || s === 401 || s === 408 || s === 429 || s >= 500) throw e;
      const why = e.message || e.code || 'unbekannter Fehler';
      if (e.code === '42501' || /^2[23]/.test(e.code || '')) { this.reject(id, snap[id], why); echt(id, c); this.persist(); }
      else { held = why; this.log(`Nicht gespeichert, bleibt vorgemerkt: ${id} – ${why}`); }
    };
    // nur die neueste Fassung senden; kam inzwischen eine neue Eingabe, geht die im nächsten Durchgang mit
    const aktuell = id => this.pending[id] === snap[id];
    const auf = (p, o) => [...o.streit, ...(p.auf || []).filter(x => !o.streit.some(y => sameJson([x.p, x.alt, x.teil], [y.p, y.alt, y.teil])))]; // jeder verdrängte Wert einmal
    const los = (id, txt, o) => { const p = snap[id]; p.um = now(); p.vs = [...(p.vs || []), [txt, p.um]].slice(-4); if (o?.streit.length) p.auf = auf(p, o); this.notiz(id, p); };
    // angekommen: data = Stand auf dem Server
    const da = (id, data, txt, o) => {
      const p = snap[id], q = this.pending[id], neu = JSON.stringify(data);
      if (o) this.konfNeu(id, p.kind, auf(p, o), o.ich); if (q && q !== p) q.auf = undefined;
      done(id);
      if (q !== p) { if (q && (q.ket || []).includes(p.v)) { q.b = txt; q.neu = false; q.vs = undefined; this.notiz(id, q); } return; }
      this._touched.set(id, ++this._seq);
      if (sameJson(data, JSON.parse(txt))) return this.gesehen(id, txt);
      if (editing() && this.items.has(id)) { this.gesehen(id, txt); this._later = true; return; }
      this.items.set(id, { id, kind: p.kind, data: JSON.parse(neu) }); this.gesehen(id, neu); this._fremd = true; if (id.startsWith('week:')) UI.att = null;
    };
    // höchstens 100 Kennungen und 4000 Zeichen je Abfrage (Länge der Adresse); Anführungszeichen verträgt die Liste nicht, die gehen einzeln
    const lesen = async (list, o) => { const m = new Map(), teile = [], heikel = id => /["\\]/.test(id); let t = null, n = 0;
      for (const id of list) { const l = encodeURIComponent(pre + id).length + 3; if (heikel(id)) { teile.push([id]); continue; } if (!t || t.length >= 100 || n + l > 4000) { teile.push(t = []); n = 0; } t.push(id); n += l; }
      for (const l of teile) { const q = tab().select('id,data,updated_at').eq('user_id', o), r = await (heikel(l[0]) ? q.eq('id', pre + l[0]) : q.in('id', l.map(id => pre + id))); if (r.error) throw r.error; r.data.forEach(x => m.set(x.id.slice(pre.length), x)); } return m; };
    const einzeln = async (l, f) => { for (let i = 0; i < l.length; i += 8) { const e = (await Promise.allSettled(l.slice(i, i + 8).map(f))).find(x => x.status === 'rejected'); if (e) throw e.reason; } };
    const anlegen = async (list, g, next) => {
      const r = await tab().upsert(list.map(id => ({ user_id: g.o, id: pre + id, kind: g.kind, data: snap[id].data, updated_at: snap[id].um })), { onConflict: 'user_id,id', ignoreDuplicates: true }).select('id');
      if (r.error) { if (list.length < 2 || !r.status || r.status === 401 || r.status === 408 || r.status === 429 || r.status >= 500) return nein(list[0], r); const h = list.length >> 1; await anlegen(list.slice(0, h), g, next); return anlegen(list.slice(h), g, next); }
      const got = new Set(r.data.map(x => x.id)); for (const id of list) if (!got.has(pre + id)) next.push(id); else { const p = snap[id]; if (!p.neu && !p.weg && p.b !== undefined) this.log(`War auf einem anderen Gerät gelöscht, wegen deiner Eingabe wieder da: ${id}`); const txt = p.vs[p.vs.length - 1][0]; da(id, JSON.parse(txt), txt); }
    };
    // Lesen, zusammenführen, nur schreiben, wenn der Eintrag noch genau so ist (updated_at). Kam jemand dazwischen: noch einmal.
    const send = async (list, g) => {
      const versuch = new Map(); let offen = list;
      for (let n = 0; offen.length && n < 12; n++) {
        const cur = await lesen(offen, g.o), fehlt = [], schreiben = [], next = [];
        for (const id of offen) { if (!aktuell(id)) continue; const p = snap[id], c = cur.get(id), alt = !p.neu && p.b === undefined; // alt = vorgemerkt mit einer Version ohne Zusammenführen
          if (g.op === 'del') { const rest = () => this.konfNeu(id, p.kind, p.auf || [], true); if (!c) { rest(); done(id); this.gesehen(id); } else if (alt || [p.b, ...(p.vs || []).map(x => x[0])].some(b => b !== undefined && sameJson(JSON.parse(b), c.data))) schreiben.push({ id, c, alt }); else { // inzwischen geändert: nicht löschen
              rest(); done(id); this.items.set(id, { id, kind: p.kind, data: c.data }); this.gesehen(id, JSON.stringify(c.data)); this._touched.set(id, ++this._seq); this._fremd = true; (this._bleibt = this._bleibt || []).push(id); } continue; }
          const txt = JSON.stringify(p.data), ich = JSON.parse(txt);
          if (!c) { los(id, txt); fehlt.push(id); continue; }
          const o = { kind: p.kind, streit: [], ich: p.at === undefined || p.at >= Date.parse(c.updated_at) };
          const ja = (p.vs || []).find(x => x[1].slice(0, 26) === c.updated_at.slice(0, 26)), basen = ja ? [ja[0]] : [p.b === undefined ? '{}' : p.b, ...(p.vs || []).map(x => x[0]).filter(x => x !== txt)];
          const neu = alt ? ich : misch(basen.map(x => JSON.parse(x)), ich, c.data, o);
          if (alt && !sameJson(c.data, ich)) o.streit.push({ p: [], alt: c.data, neu: ich, still: true });
          if (!p.at && !alt) o.streit = []; // automatisch entstanden: kein Hinweis
          if (sameJson(neu, c.data)) da(id, c.data, txt, o); else { los(id, txt, o); schreiben.push({ id, c, neu, txt, o }); } }
        if (fehlt.length) await anlegen(fehlt, g, next);
        await einzeln(schreiben, async ({ id, c, neu, txt, o, alt }) => {
          if (versuch.get(id) === c.updated_at) { this.reject(id, snap[id], 'keine Berechtigung'); echt(id, c); return; } // unverändert und trotzdem nicht schreibbar
          const q = g.op === 'del' ? tab().delete() : tab().update({ kind: g.kind, data: neu, updated_at: snap[id].um }), r = await q.eq('user_id', g.o).eq('id', pre + id).eq('updated_at', c.updated_at).select('id');
          if (r.error) return nein(id, r, c); if (!r.data.length) { versuch.set(id, c.updated_at); next.push(id); return; }
          if (g.op !== 'del') return da(id, neu, txt, o);
          const p = snap[id], w = this.pending[id]; done(id); this.konfNeu(id, p.kind, alt && c.data ? [{ p: [], alt: c.data, still: true }] : p.auf || [], true); if (w === p) this.gesehen(id); else if (w) { w.b = undefined; w.neu = true; w.vs = undefined; this.notiz(id, w); }
        });
        this.persist(); offen = next;
      }
      if (offen.length) throw new Error('Der Eintrag wird gerade auf einem anderen Gerät geändert');
    };
    const startdaten = async (list, g) => {
      const r = await tab().upsert(list.map(id => ({ user_id: g.o, id: pre + id, kind: g.kind, data: snap[id].data, updated_at: now() })), { onConflict: 'user_id,id', ignoreDuplicates: true });
      if (!r.error) { for (const id of list) { const q = this.pending[id]; done(id); if (q !== snap[id] && q) { q.neu = false; this.notiz(id, q); } } this._again = true; this.persist(); return; }
      if (list.length > 1 && r.status && r.status !== 401 && r.status !== 408 && r.status !== 429 && r.status < 500) { const h = list.length >> 1; await startdaten(list.slice(0, h), g); return startdaten(list.slice(h), g); }
      nein(list[0], r);
    };
    try {
      await this.session();
      const groups = new Map();
      for (const id of ids) {
        const p = snap[id], o = p.o || this.owner || this.user.id;
        if (ROLE === 'viewer' && (p.op === 'del' || !VIEW_EDIT.has(p.kind))) { this.reject(id, p, 'darf nur der Trainer ändern'); done(id); continue; }
        const flag = /^setting:migr/.test(id), k = [p.op, o, p.kind, flag].join('|'); if (!groups.has(k)) groups.set(k, { op: p.op, o, kind: p.kind, flag, ids: [] }); groups.get(k).ids.push(id);
      }
      this.persist();
      // „erledigt“-Vermerke (setting:migr…) immer zuletzt und nur, wenn alles davor angekommen ist
      for (const g of [...groups.values()].sort((a, b) => a.flag - b.flag)) { if (g.flag && held) break; const n = g.op === 'del' ? 150 : 400; for (let i = 0; i < g.ids.length; i += n) await (g.op === 'seed' ? startdaten : send)(g.ids.slice(i, i + n), g); }
      this.error = held;
    } catch (e) { const m = e.message || String(e); if (m !== this.error) this.log('Übertragung unterbrochen, Änderungen bleiben vorgemerkt: ' + m); this.error = m; }
    this.syncing = false; Sync.show(); if (!this.error) this.persist(); miHinweis();
    if (this._fremd) { this._fremd = false; if (!editing()) render(); }
    if (!this.error && Object.keys(this.pending).some(id => this.pending[id] !== snap[id])) this.flushSoon();
    // nach Ablehnung oder Startdaten den echten Stand der Datenbank holen
    if (this._again && !this.error) { this._again = false; setTimeout(() => refresh(true), 0); }
  },
};
const canon = v => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => [k, canon(v[k])])) : v;
const sameJson = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));
// Tippt gerade jemand in der Seite? Dann nicht neu zeichnen.
const editing = () => { const el = document.activeElement; return !$('#sheet').hidden || !!(el && el.matches('input:not([type=checkbox]),textarea,select')); };
// Laden → (nur beim Trainer, nur bei vollständigem Stand) Migrationen → anzeigen → Offenes senden
async function refresh(warten) {
  try { await Store.flush(); if (await Store.fetchAll(warten)) { Store.error = ''; migrateAll(); } }
  catch (e) { Store.error = e.message || String(e); Store.log('Laden nicht möglich: ' + Store.error); }
  Store.settled = true;
  if (!editing()) render(); else Sync.show();
  if (!Store.error) { await Store.flush(); Sicher.wochenlauf(); }
}
// Fremde Eingaben, die während des Tippens kamen, danach übernehmen
function nachholen() { if (!Store._later) return; clearTimeout(Store._l); Store._l = setTimeout(() => { if (Store._later && !editing()) { Store._later = false; refresh(true); } }, 400); }
document.addEventListener('focusout', nachholen);
let migrated = '';
function migrateAll() {
  if (!Store.loaded || !Store.ident || TEAM !== 'u14' || ROLE === 'viewer' || migrated === TEAM + Store.user?.id) return;
  migrated = TEAM + Store.user?.id;
  try { Store.bulk(() => { Undo.off++; Store._mig = true; try { migratePositions(); migrate13(); Store.seed('setting:statab', 'setting', { from: '2027-01-01', dev: '2026-12-01' }); } finally { Undo.off--; Store._mig = false; } }); }
  catch (e) { console.error(e); Store.log('Migration abgebrochen: ' + e.message); }
}
const Sync = {
  show() {
    const el = $('#sync'); if (!el) return;
    const n = Object.keys(Store.pending).length, r = Store.rejected.length;
    const k = REMOTE ? Store.konf().filter(x => !x.still).length : 0; el.className = !REMOTE ? 'local' : Store.syncing ? 'busy' : Store.error || r ? 'err' : n ? 'busy' : k ? 'zwei' : '';
    el.title = !REMOTE ? 'Lokaler Testmodus' : r ? `${r} Änderung(en) abgelehnt – antippen` : Store.error ? 'Nicht verbunden – Änderungen werden später gespeichert' : n ? 'Speichert…' : k ? 'Gleichzeitig geändert – antippen' : 'Gespeichert';
  },
};
// Protokoll hinter dem Sync-Punkt: was ist offen, was wurde abgelehnt, was ist passiert
function syncSheet() {
  const n = Object.keys(Store.pending).length, rj = Store.rejected, lg = Store.logs().slice(-12).reverse();
  const when = t => new Date(t).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const name = r => { const d = r.data || {}; return d.title || d.name || d.opponent || r.id; };
  Sheet.open('Speichern & Protokoll', `<div class="card"><b>${Store.error ? 'Nicht verbunden' : n ? 'Wird gespeichert' : 'Verbunden'}</b><div class="small mute">${n ? cap(n, 'Änderung wartet', 'Änderungen warten') + ' auf diesem Gerät.' : 'Keine offenen Änderungen.'}${Store.error ? ' ' + esc(Store.error) : ''}</div>
      ${Store.stranded ? `<div class="warnbox">${cap(Store.stranded, 'älterer Eintrag liegt', 'ältere Einträge liegen')} in deinem eigenen Konto statt bei der Mannschaft (Fehler bis Version 3.2). Es wird nichts gelöscht – bitte mit dem Trainer besprechen.</div>` : ''}</div>
    ${rj.length ? sec(`Abgelehnt · ${rj.length}`) + `<div class="tiny mute" style="margin:0 4px 6px">Diese Änderungen hat die Datenbank nicht angenommen. Sie bleiben hier, bis du sie erneut sendest oder verwirfst.</div><div class="card list">${rj.map(r => `<div class="li"><div class="grow"><div class="t">${esc(name(r))}</div><div class="s">${esc([when(r.at), r.op === 'del' ? 'Löschen' : 'Änderung', r.why].join(' · '))}</div></div><button class="link sm" data-a="rejRetry" data-n="${esc(r.n)}">Erneut</button><button class="link sm" data-a="rejDrop" data-n="${esc(r.n)}">Verwerfen</button></div>`).join('')}</div>` : ''}
    ${miAnzeige(Store.konf())}
    ${lg.length ? sec('Protokoll') + `<div class="card list">${lg.map(l => `<div class="li"><div class="grow"><div class="s">${esc(when(l.t))}</div><div class="small">${esc(l.msg)}</div></div></div>`).join('')}</div>` : ''}`,
    `<button class="btn primary" data-a="syncNow">Jetzt abgleichen</button>`);
}
const setting = () => Store.data('setting:main') || { trainingDays: [2, 4, 5], squadMax: 17, dresscode: {}, exPlayers: 16 };

// ───────────────────────── UI-Grundgerüst ─────────────────────────
const UI = { vereine: { q: '', inc: false }, ex: { n: null, cat: '', diff: '', int: '', ph: '', tph: '', q: '', sort: 'fit' }, ath: { cat: '', q: '' }, kader: { grp: '', q: '' },
  games: { when: 'next', type: '' }, tests: { lvls: new Set(), st: '', q: '' }, contacts: { q: '' }, scout: { prio: '', q: '' }, topics: { ph: '' }, mat: 'need' };

const TABS = [
  { k: 'heute', l: 'Kabine' }, { k: 'saison', l: 'Saison' }, { k: 'kader', l: 'Kader' }, { k: 'training', l: 'Training' }];
const TAB_OF = { spiele: 'saison', tests: 'saison' };

function route() {
  const h = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
  const parts = h.split('/').filter(Boolean);
  return { tab: VIEWS[parts[0]] ? parts[0] : 'heute', parts: parts.slice(1) };
}
const go = h => { location.hash = h; };
let LAST = {}; try { LAST = JSON.parse(localStorage.getItem('ca_last') || '{}'); } catch (_) { }

// ── Design 4.0: Hilfen ──
const inf = txt => `<details class="inf"><summary aria-label="Info">i</summary><div>${txt}</div></details>`;
document.addEventListener('click', e => { document.querySelectorAll('.inf[open]').forEach(d => { if (!d.contains(e.target)) d.open = false; }); });
// weiche Kurve durch Punkte (ohne Überschwingen)
function softPath(p) { let d = `M${p[0][0].toFixed(1)},${p[0][1].toFixed(1)}`; for (let i = 1; i < p.length; i++) { const [x0, y0] = p[i - 1], [x1, y1] = p[i], m = (x1 - x0) * .48; d += `C${(x0 + m).toFixed(1)},${y0.toFixed(1)} ${(x1 - m).toFixed(1)},${y1.toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`; } return d; }
const formRoll = (gs, nachGegner) => { const pts = { S: 3, U: 1, N: 0 }, f = nachGegner ? formPunkte : x => pts[outcome(x)]; return gs.map((g, i) => { const w = gs.slice(Math.max(0, i - 4), i + 1); return w.reduce((s, x) => s + f(x), 0) / w.length; }); };
let lastHash = null;
const NAV = { stack: [], back: false };
// Zyklusaufgabe „Testspielplanung“ ist automatisch erledigt, wenn in den folgenden 2 Zyklen kein ??? mehr offen ist
function syncAutoTasks() {
  if (!Store.loaded || !Store.ident) return; // nie auf Basis eines alten oder unvollständigen Stands automatisch schreiben
  const ps = phases(), open = slots(); if (!ps.length) return; let ch = false;
  Undo.off++;
  for (const t of Store.all('ptask').filter(x => x.auto === 'tests')) {
    const i = ps.findIndex(p => p.id === t.phase), nx = ps.slice(i + 1, i + 3);
    const done = !nx.some(p => cycleReady(p) && open.some(q => q.date >= p.start && q.date <= p.end && q.date >= D.today()));
    if (!!t.done !== done) { Store.put(t.id, 'ptask', { ...Store.data(t.id), done }, true); ch = true; }
  }
  // Wochen ohne Training (Ferien oder alles abgesagt) bekommen automatisch den Wochenschwerpunkt „frei“
  if (players().length) { const hol = holidays();
    for (const k of [...new Set(ps.flatMap(p => weeksOf(p).map(w => w.key)))]) { const w = weekData(k), nt = !!hol[k] || weekDays(k).every(d => ((w.days || {})[d] || {}).cancelled);
      if (!w.phase && nt) { Store.put('week:' + k, 'week', { ...w, phase: 'FREI', phaseAuto: true }, true); ch = true; }
      else if (w.phase === 'FREI' && w.phaseAuto && !nt) { const n = { ...w }; delete n.phase; delete n.phaseAuto; Store.put('week:' + k, 'week', n, true); ch = true; } } }
  Undo.off--; if (ch) Store.flushSoon();
}
function render() {
  const m = Store._mig; Store._mig = true; try { syncAutoTasks(); } catch (e) { console.error(e); } finally { Store._mig = m; } // Automatik verdrängt nie eine Eingabe
  const r = route(), sameRoute = lastHash === location.hash, y = window.scrollY;
  if (lastHash && !sameRoute) { if (NAV.back) NAV.back = false; else { NAV.stack.push(lastHash); if (NAV.stack.length > 40) NAV.stack.shift(); } }
  lastHash = location.hash;
  if (!location.hash.includes('periodisierung')) periodView._done = false;
  if (!location.hash.includes('kalender')) calView._done = false;
  $('#tabs').innerHTML = TABS.map(t => `<button data-a="tab" data-k="${t.k}" class="${t.k === (TAB_OF[r.tab] || r.tab) ? 'on' : ''}">${icon(t.k)}<span>${t.l}</span></button>`).join('') + sideX();
  let out;
  try { out = (VIEWS[r.tab] || VIEWS.heute)(r.parts); }
  catch (e) { console.error(e); out = { title: 'Fehler', html: `<div class="card">Da ist etwas schiefgelaufen: ${esc(e.message)}</div>` }; }
  $('#title').textContent = out.title || 'Coaching';
  $('#back').hidden = !(NAV.stack.length || out.back);
  $('#topActions').innerHTML = (out.actions || '') + `<button class="iconbtn" data-a="gSearch" aria-label="Suchen" title="Suchen (⌘K)">${icon('search')}</button><button class="teamchip" data-a="teamPick" title="Team wechseln">${esc(TEAMS[TEAM])}<svg viewBox="0 0 24 24"><path d="m7 10 5 5 5-5"/></svg></button>` + crestBtn(r.tab === 'mehr');
  document.body.classList.toggle('viewer', ROLE === 'viewer'); document.body.dataset.tab = r.tab === 'spiele' || r.tab === 'tests' ? 'saison' : r.tab;
  const main = !out.back;
  if (main && TABS.some(t => t.k === r.tab)) { LAST[r.tab] = location.hash || '#/' + r.tab; try { localStorage.setItem('ca_last', JSON.stringify(LAST)); } catch (_) { } }
  $('#view').innerHTML = out.html + (!main && out.fab ? `<button class="fab" data-a="${out.fab}" aria-label="Neu">${icon('plus')}</button>` : '');
  window.scrollTo(0, sameRoute ? y : 0);
  document.documentElement.style.setProperty('--toph', $('#top').offsetHeight + 'px');
  if (Modal.isOpen() && Modal.kind === 'todo') todoSheet(); else if (Modal.isOpen() && Modal.kind === 'so') soSheet();
  if (!$('#sheet').hidden && Sheet.kind === 'tday' && UI.tday) dayPopup(UI.tday.key, UI.tday.d);
  Sync.show();
  if (Live.open) Live.draw();
  Kal.soon(); Sp.soon(); nachholen();
  // Während eines Spiels hat der Live-Modus Vorrang, sonst fragt die App nach dem Training (jedes Training nur einmal pro App-Start)
  if (!Live.auto()) attAsk();
}
function attAsk() {
  if (EMBED || !Store.settled || !players().length || !phases().length || !$('#sheet').hidden || Modal.isOpen() || Live.open || liveGame() || route().tab !== 'heute') return; // nur in der Kabine und nie während eines Spiels
  const o = attOpen()[0], k = o && o.key + o.wd; if (!k || UI.attAsked === k || attGefragt(k) || attPause().length) return;
  clearTimeout(attAsk.t); attAsk.t = setTimeout(() => { if ($('#sheet').hidden && !Modal.isOpen() && !Live.open && route().tab === 'heute') { UI.attAsked = k; attMerk(k); attSheet(o.key, o.wd); } }, 600);
}

function renderResults() {
  const r = route(), tmp = document.createElement('div');
  tmp.innerHTML = (VIEWS[r.tab] || VIEWS.heute)(r.parts).html;
  const nr = $('#results', tmp), cr = $('#results');
  if (nr && cr) cr.replaceWith(nr); else render();
}
// Warnungen dürfen nicht vom nächsten „Gespeichert“ überdeckt werden
const warn = msg => { toast.hold = 0; toast(msg, 4000); toast.hold = Date.now() + 2500; };
const toast = (msg, ms = 1800) => { if (Date.now() < (toast.hold || 0)) return; const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), ms); };
const check = (on, label, attrs, sub = '') =>
  `<label class="check ${on ? 'on' : ''}"><input type="checkbox" ${on ? 'checked' : ''} ${attrs}><span class="box"></span><span class="ct">${esc(label)}${sub ? `<small>${sub}</small>` : ''}</span></label>`;
const badge = (txt, color) => `<span class="badge ${color ? 'c' : ''}" style="${color ? `background:${color}` : ''}">${esc(txt)}</span>`;
const sec = (title, right = '') => `<div class="sec"><span class="grow">${esc(title)}</span>${right}</div>`;
const chips = (items, cur, action, extra = '') => `<div class="chips ${extra}">${items.map(([v, l]) => `<button class="chip ${String(cur) === String(v) ? 'on' : ''}" data-a="${action}" data-v="${esc(v)}">${esc(l)}</button>`).join('')}</div>`;

// ───────────────────────── Pop-up & Formulare ─────────────────────────
// Sheet = Standard-Pop-up (seit 3.3 mittig wie „Zu erledigen“). Schließt nur über das X oder Zurück, damit beim Danebentippen nichts verloren geht.
const Sheet = {
  pushed: false, onClose: null,
  open(title, body, foot = '', mount) {
    this.kind = null;
    const el = $('#sheet'), prevBody = $('.sheet-body', el), keep = !el.hidden && prevBody && $('.sheet-head h2', el)?.textContent === title ? prevBody.scrollTop : 0;
    el.classList.remove('k-tday'); el.classList.toggle('still', !el.hidden); // schon offen: nur auffrischen, ohne Einblend-Bewegung
    el.innerHTML = `<div class="sheet-bg"></div><div class="sheet-panel" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="sheet-head"><h2>${esc(title)}</h2><button class="mdl-x" data-a="sheetClose" aria-label="Schließen">${icon('x')}</button></div>
      <div class="sheet-body">${body}</div>${foot ? `<div class="sheet-foot">${foot}</div>` : ''}</div>`;
    if (el.hidden) { el.hidden = false; document.body.classList.add('noscroll'); history.pushState({ sheet: 1 }, ''); this.pushed = true; }
    if (keep) $('.sheet-body', el).scrollTop = keep;
    mount && mount(el);
  },
  close() {
    return new Promise(res => {
      if ($('#sheet').hidden) return res();
      if (this.pushed) { this._res = res; this.pushed = false; history.back(); } else { this._hide(); res(); }
    });
  },
  _hide() { const k = this.kind; this.kind = null; UI.nt = null; const el = $('#sheet'); el.hidden = true; el.innerHTML = ''; nachholen(); if (!Modal.isOpen() && !Live.open) document.body.classList.remove('noscroll'); const r = this._res; this._res = null; r && r();
    if (k === 'tday') UI.tdayReturn = null; else if (UI.tdayReturn) { const t = UI.tdayReturn; UI.tdayReturn = null; setTimeout(() => { if ($('#sheet').hidden && !Modal.isOpen()) { dayPopup(t.key, t.d); } }, 30); } },
};
// Zentrales Pop-up (Version 3.0): liegt unter dem Sheet, schließt nur über das X (oder Zurück)
const Modal = {
  pushed: false, kind: null,
  el() { let m = $('#modal'); if (!m) { m = document.createElement('div'); m.id = 'modal'; m.hidden = true; document.body.appendChild(m); } return m; },
  isOpen() { const m = $('#modal'); return !!m && !m.hidden; },
  open(title, body, kind) {
    const m = this.el(), keep = this.isOpen() && this.kind === kind ? $('.mdl-b', m)?.scrollTop || 0 : 0; this.kind = kind;
    m.classList.toggle('still', !m.hidden);
    m.innerHTML = `<div class="mdl-bg"></div><div class="mdl" role="dialog" aria-label="${esc(title)}"><div class="mdl-h"><h2>${title}</h2><button class="mdl-x" data-a="modalClose" aria-label="Schließen">${icon('x')}</button></div><div class="mdl-b">${body}</div></div>`;
    if (m.hidden) { m.hidden = false; document.body.classList.add('noscroll'); history.pushState({ modal: 1 }, ''); this.pushed = true; }
    if (keep) $('.mdl-b', m).scrollTop = keep;
  },
  close() { return new Promise(res => { if (!this.isOpen()) return res(); if (this.pushed) { this._res = res; this.pushed = false; history.back(); } else { this._hide(); res(); } }); },
  _hide() { const m = $('#modal'); if (m) { m.hidden = true; m.innerHTML = ''; } this.kind = null; if ($('#sheet').hidden && !Live.open) document.body.classList.remove('noscroll'); const r = this._res; this._res = null; r && r(); },
};
window.addEventListener('popstate', () => { if (!$('#sheet').hidden) { Sheet.pushed = false; Sheet._hide(); if (Modal.isOpen()) document.body.classList.add('noscroll'); return; } if (Modal.isOpen()) { Modal.pushed = false; Modal._hide(); return; } const tb = $('#tboard'); if (tb && !tb.hidden) return tbClose(); if (Kb.open) return Kb.hide(); if (Live.open) Live.hide(); });
// Pop-ups bleiben über der Handy-Tastatur sichtbar
if (window.visualViewport) { const vv = () => { const v = window.visualViewport, d = document.documentElement.style; d.setProperty('--vvh', v.height + 'px'); d.setProperty('--vvt', v.offsetTop + 'px'); }; visualViewport.addEventListener('resize', vv); visualViewport.addEventListener('scroll', vv); vv(); }

let FORM = null;
function field(f, v) {
  const val = v[f.k] ?? f.def ?? '';
  const id = 'f_' + f.k;
  const lab = f.l ? `<label for="${id}">${esc(f.l)}</label>` : '';
  const hint = f.hint ? `<div class="hint">${esc(f.hint)}</div>` : '';
  switch (f.t) {
    case 'textarea': return `<div class="f">${lab}<textarea id="${id}" name="${f.k}" placeholder="${esc(f.ph || '')}">${esc(val)}</textarea>${hint}</div>`;
    case 'number': case 'date': case 'time': case 'email': case 'tel': case 'url':
      return `<div class="f">${lab}<input id="${id}" type="${f.t}" name="${f.k}" value="${esc(val)}" placeholder="${esc(f.ph || '')}">${hint}</div>`;
    case 'select': return `<div class="f">${lab}<select id="${id}" name="${f.k}">${f.opts.map(o => `<option value="${esc(o[0])}" ${String(o[0]) === String(val) ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select>${hint}</div>`;
    case 'toggle': return `<div class="f"><label class="toggle"><input type="checkbox" name="${f.k}" ${val ? 'checked' : ''}>${esc(f.l)}</label>${hint}</div>`;
    case 'seg': return `<div class="f"><div class="lab">${esc(f.l)}</div><div class="segf">${f.opts.map(o => `<label><input type="radio" name="${f.k}" value="${esc(o[0])}" ${String(o[0]) === String(val) ? 'checked' : ''}><span>${esc(o[1])}</span></label>`).join('')}</div>${hint}</div>`;
    case 'chips': { const arr = Array.isArray(val) ? val : [];
      return `<div class="f"><div class="lab">${esc(f.l)}</div><div class="segf">${f.opts.map(o => `<label><input type="checkbox" name="${f.k}" value="${esc(o[0])}" ${arr.includes(o[0]) ? 'checked' : ''}><span>${esc(o[1])}</span></label>`).join('')}</div>${hint}</div>`; }
    case 'multi': { const arr = Array.isArray(val) ? val : []; let grp = null, rows = '';
      const opts = f.opts.slice();
      if (f.selFirst) opts.sort((a, b) => (arr.includes(b.v) ? 1 : 0) - (arr.includes(a.v) ? 1 : 0));
      for (const o of opts) {
        if (!f.selFirst && o.g !== undefined && o.g !== grp) { grp = o.g; rows += `<div class="grp">${esc(grp)}</div>`; }
        rows += `<label data-q="${esc((o.l + ' ' + (o.s || '') + ' ' + (o.g || '')).toLowerCase())}"><input type="checkbox" name="${f.k}" value="${esc(o.v)}" ${arr.includes(o.v) ? 'checked' : ''}><span class="ml ${o.inline ? 'inl' : ''}">${o.dot ? `<span class="dot" style="background:${o.dot}"></span>` : ''}<b>${esc(o.l)}</b>${o.s ? (o.inline ? `<span class="mlpos">${o.s}</span>` : `<small>${esc(o.s)}</small>`) : ''}</span>${o.r || ''}</label>`;
      }
      return `<div class="f">${f.l ? `<div class="lab">${esc(f.l)}</div>` : ''}${opts.length > 8 ? `<input type="text" class="search" placeholder="Suchen…" data-filter="${f.k}">` : ''}
        <div class="multi" data-multi="${f.k}">${rows || '<div class="empty">Keine Einträge</div>'}</div><div class="multi-count" data-count="${f.k}" data-max="${f.max || ''}"></div>${hint}</div>`; }
    case 'fit': { const fit = val || {}; let b = '';
      for (let n = 1; n <= 21; n++) { const s = fit[n] || 0; b += `<button type="button" class="fit${s}" data-a="fitCycle" data-n="${n}">${n}</button>`; }
      return `<div class="f"><div class="lab">${esc(f.l)}</div><div class="fitgrid" data-fit="${f.k}" data-val='${esc(JSON.stringify(fit))}'>${b}</div>
        <div class="hint">Antippen wechselt: – → Möglich → Gut → Ideal</div></div>`; }
    case 'posv': { const pv = val || {}; let grp = null, b = '';
      for (const P of POSV) { if (P.g !== grp) { b += `<div class="pvg">${P.g}</div>`; grp = P.g; } const l = pv[P.k] || 0; b += `<button type="button" class="${l ? 'l' + l : ''}" data-a="posvCycle" data-p="${P.k}" title="${esc(P.f)}"><i class="pstar ${f.best === P.k ? 'on' : ''}" data-a="posvStar" data-p="${P.k}" title="Beste Position">★</i><b>${P.l}</b><span>${l ? POSVLV[l] : '–'}</span></button>`; }
      return `<div class="f"><div class="lab">${esc(f.l)}</div><div class="posgrid pv" data-posv="${f.k}" data-val='${esc(JSON.stringify(pv))}' data-best="${esc(f.best || '')}">${b}</div>
        <div class="hint">Antippen wechselt: – → Stamm → in Frage → –. „In Frage“ zählt eine Stufe tiefer. ★ = beste Position (bestimmt die Spalte im Kader).</div></div>`; }
    case 'timeu': { const u = !!v[f.k + 'U'];
      return `<div class="f"><div class="labrow"><label for="${id}">${esc(f.l)}</label><button type="button" class="unk ${u ? 'on' : ''}" data-a="unkToggle" data-k="${f.k}">unbekannt</button></div><input id="${id}" type="time" name="${f.k}" value="${u ? '' : esc(val)}" ${u ? 'disabled' : ''}></div>`; }
    case 'html': return f.html;
    default: return `<div class="f">${lab}<input id="${id}" type="text" name="${f.k}" value="${esc(val)}" placeholder="${esc(f.ph || '')}" ${f.auto ? 'autofocus' : ''}>${hint}</div>`;
  }
}
function openForm({ title, fields, value = {}, onSave, onDelete, saveLabel = 'Speichern', top = '' }) {
  FORM = { fields, value, onSave, onDelete };
  const body = top + fields.map(f => Array.isArray(f) ? `<div class="two">${f.map(x => field(x, value)).join('')}</div>` : field(f, value)).join('');
  const foot = `${onDelete ? `<button class="btn danger" data-a="formDelete">${icon('trash')}</button>` : ''}<button class="btn primary" data-a="formSave">${esc(saveLabel)}</button>`;
  Sheet.open(title, body, foot, el => { updateCounts(el); });
}
function updateCounts(el) {
  $$('[data-count]', el).forEach(c => {
    const n = $$(`[data-multi="${c.dataset.count}"] input:checked`, el).length, max = +c.dataset.max;
    c.textContent = max ? `${n} von max. ${max} ausgewählt` + (n > max ? ' – zu viele!' : '') : `${n} ausgewählt`;
    c.style.color = max && n > max ? 'var(--danger)' : '';
  });
}
function readForm() {
  const el = $('#sheet'), out = {};
  for (const f of FORM.fields.flat()) {
    if (!f.k) continue;
    if (f.t === 'toggle') out[f.k] = !!$(`[name="${f.k}"]`, el)?.checked;
    else if (f.t === 'chips' || f.t === 'multi') out[f.k] = $$(`[name="${f.k}"]:checked`, el).map(i => i.value);
    else if (f.t === 'seg') out[f.k] = $(`[name="${f.k}"]:checked`, el)?.value ?? '';
    else if (f.t === 'fit') out[f.k] = JSON.parse($(`[data-fit="${f.k}"]`, el).dataset.val);
    else if (f.t === 'posv') { const g = $(`[data-posv="${f.k}"]`, el); out[f.k] = JSON.parse(g.dataset.val); out.best = out[f.k][g.dataset.best] ? g.dataset.best : ''; }
    else if (f.t === 'html') continue;
    else if (f.t === 'timeu') { const u = $(`[data-a="unkToggle"][data-k="${f.k}"]`, el)?.classList.contains('on'); out[f.k + 'U'] = !!u; out[f.k] = u ? '' : ($(`[name="${f.k}"]`, el)?.value || ''); }
    else { const i = $(`[name="${f.k}"]`, el); if (i) out[f.k] = f.t === 'number' ? (i.value === '' ? '' : +i.value) : i.value.trim(); }
  }
  return out;
}
const confirmDel = what => confirm(`${what} wirklich löschen?`);

// ───────────────────────── Saison-Logik ─────────────────────────
const phases = () => Store.all('phase').sort((a, b) => a.start.localeCompare(b.start));
const phaseAt = d => phases().find(p => p.start <= d && d <= p.end);
const nextPhase = d => phases().find(p => p.start > d);
const phaseAfter = pid => { const p = Store.data(pid); return p ? phases().find(x => x.start > p.end) : null; };
const phaseName = p => `${MAKRO[p.makro] || p.makro} · ${p.label}`;
function weeksOf(p) { const o = []; let m = D.week(p.start).monday; while (m <= p.end) { o.push(D.week(m)); m = D.add(m, 7); } return o; }
const tasksOf = (pid, mode) => Store.all('ptask').filter(t => t.phase === pid && (t.mode || 'meso') === mode).sort(byOrder);
const weekData = key => Store.data('week:' + key) || {};
const gamesBetween = (a, b) => Store.all('game').filter(g => g.date >= a && g.date <= b).sort(byDate);
const weekGames = key => { const m = D.fromKey(key); return gamesBetween(m, D.add(m, 6)); };

// Zyklusaufgabe „Testspielplanung“: offene Termine in den nächsten zwei Zyklen (gleiche Rechnung wie beim automatischen Abhaken)
const testsOpen = t => { const ps = phases(), i = ps.findIndex(p => p.id === t.phase), nx = i < 0 ? [] : ps.slice(i + 1, i + 3).filter(cycleReady);
  return slots().filter(q => q.date >= D.today() && nx.some(p => q.date >= p.start && q.date <= p.end)).length; };
function taskRow(t, opts = {}) {
  if (t.auto === 'tests') { const n = testsOpen(t); return `<div class="checkwrap">${check(t.done, t.title, `data-a="todoGo" data-h="#/tests/termine"`, n ? `noch ${cap(n, 'Termin', 'Termine')} ohne Gegner – antippen zum Planen` : t.done ? 'alle Termine haben einen Gegner' : '')}${opts.snz ? snzBtn(opts.snz) : ''}</div>`; }
  const nx = opts.edit && (t.mode || 'meso') === 'meso' && !t.auto && !t.done && phaseAfter(t.phase);
  return `<div class="checkwrap">${check(t.done, t.title, `data-a="ptask" data-id="${esc(t.id)}"`, opts.sub || '')}${opts.edit && coaches().length ? whoChip(t.who, `data-a="ptaskWho" data-id="${esc(t.id)}"`) : ''}${opts.snz ? snzBtn(opts.snz) : ''}${nx ? `<button class="iconbtn" data-a="ptaskNext" data-id="${esc(t.id)}" aria-label="In den nächsten Zyklus schieben" title="In den nächsten Zyklus: ${esc(nx.label)}">${icon('skip')}</button>` : ''}${opts.edit ? `<button class="iconbtn" data-a="editPtask" data-id="${esc(t.id)}" aria-label="Bearbeiten">${icon('edit')}</button>` : ''}</div>`;
}
const weekOver = key => D.add(D.fromKey(key), 6) < D.today();
function weekTaskRows(p, key) {
  const tasks = tasksOf(p.id, 'mikro'), done = weekOver(key) ? Object.fromEntries(tasks.map(t => [t.id, true])) : (weekData(key).tasks || {});
  if (!tasks.length) return '<div class="mute small">Keine wöchentlichen Aufgaben für diese Phase.</div>';
  return `<div class="list checks">${tasks.map(t => check(!!done[t.id], t.title, `data-a="wtask" data-id="${esc(t.id)}" data-week="${key}"`)).join('')}</div>`;
}
const kickText = g => g.kickoffU ? 'Anstoß unbekannt' : g.kickoff ? g.kickoff + ' Uhr' : '';
const meetText = g => g.meetU ? 'Treffen unbekannt' : g.meet ? g.meet + ' Uhr' : '';
function gameLine(g) {
  const o = outcome(g), res = g.cancelled ? ' · abgesagt' : o ? ` · <b style="color:${OUT[o].c}">${esc(g.result)}</b>` : needsResult(g) ? ' · <b style="color:#7c3aed">Ergebnis fehlt</b>' : '';
  return `<div class="li" data-a="open" data-h="#/spiele/${encodeURIComponent(g.id)}"><div class="grow"><div class="t ell">${esc(g.opponent || 'Spiel')}</div>
    <div class="s">${g.tentative ? 'KW ' + D.week(g.date).week + ' · Tag offen' : D.long(g.date)}${g.kickoff ? ' · ' + esc(g.kickoff) : ''}${g.type ? ' · ' + esc(g.type) : ''}${res}</div></div>
    ${g.ha ? `<span class="ha ${g.ha}">${g.ha}</span>` : ''}${icon('chev', 'chev')}</div>`;
}
function trainingLineShort(key) {
  const w = weekData(key), days = weekDays(key);
  const ph = GP[w.phase];
  return (ph ? 'Wochenschwerpunkt ' + ph.s + ' · ' : '') + days.map(d => WD[d].slice(0, 2)).join(', ');
}
function trainingSummary(key, compact) {
  const w = weekData(key), mon = D.fromKey(key), days = weekDays(key);
  return days.map(d => {
    const dd = (w.days || {})[d] || {}, date = D.add(mon, d - 1), ph = phOf(key, d);
    const tops = (dd.topics || []).map(id => Store.data(id)?.title).filter(Boolean);
    const nEx = (dd.exercises || []).length + (dd.athletics || []).length;
    return `<div class="row" style="padding:6px 0"><span class="dot" style="background:${ph ? ph.c : '#cbd5e1'}"></span>
      <div class="grow small"><b>${D.wd(date)} ${D.short(date)}</b> · ${ph ? esc(ph.s + ' · ' + ph.l) : '<span class="mute">noch nicht geplant</span>'}
      ${!compact && tops.length ? `<div class="mute tiny ell">${esc(tops.join(', '))}</div>` : ''}</div>${nEx ? `<span class="badge">${nEx} Üb.</span>` : ''}</div>`;
  }).join('');
}

// ───────────────────────── Trainerteam, Zuständigkeiten, Termine (Version 3.0) ─────────────────────────
// Personen: staff:<id> { name, role, phone, mail, order } · Zuständigkeiten: setting:duties { who: { aufgabe: staffId } }
const STAFF_ROLES = ['Cheftrainer', 'Co-Trainer', 'Torwarttrainer', 'Athletiktrainer', 'Physio', 'Betreuer / Teammanager', 'Sportliche Leitung', 'Video-Analyst'];
const COACH_ROLES = ['Cheftrainer', 'Co-Trainer', 'Torwarttrainer', 'Athletiktrainer', 'Betreuer / Teammanager', 'Video-Analyst'];
const STAFF_C = ['#55468a', '#0e7490', '#b45309', '#be185d', '#15803d', '#475569', '#7c2d12'];
const staffAll = () => Store.all('staff').sort((a, b) => STAFF_ROLES.indexOf(a.role) - STAFF_ROLES.indexOf(b.role) || byOrder(a, b) || byName(a, b));
const coaches = () => staffAll().filter(x => COACH_ROLES.includes(x.role));
const staffColor = id => { if (id === 'team') return '#8a7bc4'; const i = staffAll().findIndex(x => x.id === id); return STAFF_C[(i < 0 ? 0 : i) % STAFF_C.length]; };
const firstName = id => { if (id === 'team') return 'Team'; const x = Store.data(id); return x ? String(x.name || '').split(' ')[0] : ''; };
// Zuständigkeiten im Trainerteam (gelten für die ganze Saison, im Spiel jeweils änderbar)
const DUTIES = [
  { g: 'Training', a: [['feldTraining', 'Feld aufbauen (Training)'], ['matTraining', 'Bälle & Material zum Training'], ['platz', 'Platzbelegung & Hallenzeiten']] },
  { g: 'Vor dem Spiel', a: [['verpfl', 'Spieltagsverpflegung einteilen'], ['teampunkt', 'Teampunkt pflegen (Treffpunkt, Infos)'], ['zusagen', 'Zusagen verwalten'], ['gegner', 'Mit Gegnertrainer sprechen'], ['bargeld', 'Bargeld Schiri + Spesenquittung'], ['video', 'Spiel aufzeichnen'], ['kader', 'Kader freigeben'], ['feldSpiel', 'Feld aufbauen (Spiel)']] },
  { g: 'Im Spiel', a: [['zeit', 'Zeit nehmen'], ['gegnerAna', 'Gegneranalyse'], ['eigenAna', 'Eigene Analyse'], ['tafel', 'Taktiktafel'], ['notiz', 'Notizen machen'], ['wechsel', 'Wechsel notieren']] },
  { g: 'Nach dem Spiel', a: [['ergebnis', 'Ergebnis melden'], ['bericht', 'Spielbericht ausfüllen'], ['sltel', 'Telefonat sportliche Leitung']] },
  { g: 'Organisation', a: [['eltern', 'Elternkommunikation'], ['erstehilfe', 'Erste-Hilfe-Tasche & Kühlakkus'], ['trikots', 'Trikots & Wäsche'], ['fotos', 'Fotos & Social Media']] }];
const DUTYL = Object.fromEntries(DUTIES.flatMap(g => g.a));
const dutyWho = k => ((Store.data('setting:duties') || {}).who || {})[k] || '';
// kleiner Trainer-Knopf: antippen = nächster Trainer (… → niemand)
const whoChip = (id, attrs, ph = 'Wer?') => { const n = id && firstName(id);
  return `<button class="whochip ${n ? 'set' : ''}" style="${n ? `--wc:${staffColor(id)}` : ''}" ${attrs} title="Wer übernimmt das? Antippen wechselt">${n ? `<i>${esc(n[0])}</i>${esc(n)}` : esc(ph)}</button>`; };
// Reihenfolge beim Antippen: Trainer … → Team (Mannschaft übernimmt) → niemand
const nextCoach = cur => { const cs = [...coaches().map(x => x.id), 'team']; const i = cs.indexOf(cur); return i < 0 ? cs[0] : i + 1 < cs.length ? cs[i + 1] : ''; };
// Termine in der Woche (week.events): { id, d, title, type, time, note }
const TERM = {
  event: { l: 'Event', c: '#c2410c', ph: 'z. B. Weihnachtsfeier, Fotoshooting' },
  trainer: { l: 'Trainermeeting', c: '#55468a', ph: 'z. B. Zyklus-Meeting' },
  sl: { l: 'Sportliche Leitung', c: '#0e7490', ph: 'z. B. Gespräch nach dem Spiel' },
  eltern: { l: 'Elterngespräch', c: '#b45309', ph: 'mit wem?' },
  spieler: { l: 'Spielergespräch', c: '#15803d', ph: 'mit wem?' },
  termin: { l: 'Termin', c: '#64748b', ph: 'Worum geht es?' } };
const termOf = e => TERM[e.type] || TERM.event;
const termTitle = e => e.title || termOf(e).l;
const allEvents = () => Store.all('week').flatMap(w => { const key = w.id.slice(5); if (!/^\d{4}-W\d\d$/.test(key)) return []; const m = D.fromKey(key);
  return (w.events || []).map(e => ({ ...e, key, date: D.add(m, e.d - 1) })); }).sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''));
// Trainingszeit: pro Wochentag in den Einstellungen, einzelner Tag kann abweichen
const trainTime = (key, d) => (((weekData(key).days || {})[d] || {}).time) || ((setting().trainTimes || {})[d]) || '';
const trainingPlanned = dd => dayBlocks(dd).some(b => (b.items || []).length || (b.k === 'video' && b.text));
const dayPlayers = dd => +dd.players || +setting().exPlayers || 16;
// ───────────────────────── Heute (Startseite) ─────────────────────────
const dayIdx = s => ((D.parse(s).getDay() + 6) % 7) + 1; // Mo=1 … So=7
// Trainingstage einer Woche: Standard-Tage aus den Einstellungen + Zusatztrainings dieser Woche
const weekDays = key => [...new Set([...(setting().trainingDays || [2, 4, 5]), ...((weekData(key).extraDays) || [])])].sort((a, b) => a - b);
const weekEvents = key => (weekData(key).events || []).slice().sort((a, b) => a.d - b.d);
const eventsOn = date => weekEvents(D.week(date).key).filter(e => e.d === dayIdx(date));
function trainingOn(date) {
  if (!weekDays(D.week(date).key).includes(dayIdx(date))) return null;
  const key = D.week(date).key, dd = ((weekData(key).days || {})[dayIdx(date)]) || {};
  return { date, key, wd: dayIdx(date), dd };
}
function nextTraining(from) { for (let i = 0; i < 21; i++) { const t = trainingOn(D.add(from, i)); if (t) return t; } return null; }
// Das Spiel, das als Nächstes ansteht (heute nur, solange noch kein Ergebnis eingetragen ist)
const upNext = () => Store.all('game').filter(g => !g.cancelled && g.date >= D.today() && !(g.date === D.today() && hasRes(g))).sort(byDate)[0];
const nextGame = from => Store.all('game').filter(g => !g.cancelled && g.date >= from).sort(byDate)[0];
const relDay = d => { const n = D.diff(D.today(), d); return n === 0 ? 'heute' : n === 1 ? 'morgen' : n === 2 ? 'übermorgen' : n === -1 ? 'gestern' : n > 0 ? `in ${n} Tagen` : `vor ${-n} Tagen`; };
function phaseLine(cur, t) {
  const weeks = weeksOf(cur), idx = weeks.findIndex(w => w.key === D.week(t).key);
  return `${MAKRO[cur.makro]} · ${esc(cur.label)} · Woche ${idx + 1}/${weeks.length}`;
}
// ── Spieltags-Aufgaben (Version 3.0): erscheinen in „Zu erledigen“ genau dann, wenn sie dran sind ──
// t: set = sobald das Spiel steht · pre = letzter Trainingstag vor dem Spiel (morgens) · eve = nach dem letzten Training (abends)
//    meet = am Spieltag zum Treffpunkt · post = nach dem Spiel. duty = Zuständigkeit aus dem Trainerteam
const GT = [
  { k: 'verpfl', t: 'set', l: 'Spieltagsverpflegung einteilen', s: 'Wer bringt Snacks & Getränke mit?', act: 'gSnacks', duty: 'verpfl' },
  { k: 'teampunkt', t: 'set', l: 'Spiel im Teampunkt eintragen', s: 'Treffpunkt, Anstoß, Ort, Trikots', duty: 'teampunkt' },
  { k: 'zusagen', t: 'set', l: 'Zusagen verwalten', duty: 'zusagen' },
  { k: 'slmeld', t: 'pre', l: 'Gespräch mit der sportlichen Leitung nach dem Spiel ansetzen', cond: isPflicht, duty: 'sltel' },
  { k: 'material', t: 'pre', l: 'Material einteilen', s: 'Welcher Spieler nimmt was mit?', act: 'gMat', duty: 'matTraining' },
  { k: 'video', t: 'pre', l: 'Spiel aufzeichnen?', s: 'Kamera/Handy organisieren – oder bewusst nicht', duty: 'video' },
  { k: 'rollen', t: 'pre', l: 'Traineraufgaben fürs Spiel verteilen', s: 'Zeit, Gegneranalyse, eigene Analyse, Taktiktafel, Notizen', act: 'gRoles' },
  { k: 'bargeld', t: 'pre', l: 'Bargeld für den Schiedsrichter + Spesenquittung', duty: 'bargeld' },
  { k: 'gegner', t: 'pre', l: 'Mit Gegnertrainer sprechen', s: 'Trikots · Platz · Aufwärmhälfte · Kabine', act: 'gOpp', duty: 'gegner' },
  { k: 'kader', t: 'eve', l: 'Kader freigeben', act: 'pickSquad', duty: 'kader' },
  { k: 'matinfo', t: 'eve', l: 'Material-Jungs informieren', act: 'gMatShare', duty: 'matTraining' },
  { k: 'feld', t: 'meet', l: 'Feld aufbauen', duty: 'feldSpiel' },
  { k: 'rollenbesp', t: 'meet', l: 'Traineraufgaben besprechen', s: 'Wer nimmt die Zeit, wer analysiert?' },
  { k: 'ergebnis', t: 'post', l: 'Ergebnis melden', only: 'H', duty: 'ergebnis' },
  { k: 'bericht', t: 'post', l: 'Spielbericht ausfüllen', s: 'nur nötig ohne Schiedsrichter', only: 'H', skip: 'Schiri war da', duty: 'bericht' },
  { k: 'reflex', t: 'post', l: 'Reflexionsgespräch im Trainerteam', s: 'Was lief gut, was nicht? Feedback untereinander' },
  { k: 'sltel', t: 'post', l: 'Telefonat mit der sportlichen Leitung', cond: isPflicht, duty: 'sltel' },
  { k: 'spgespr', t: 'post', l: 'Spielergespräche führen' }];
const GT_T = { set: 'Sobald das Spiel steht', pre: 'Letzter Trainingstag · morgens', eve: 'Nach dem Training · abends', meet: 'Am Spieltag · zum Treffpunkt', post: 'Nach dem Spiel' };
// Aufgaben im Spiel: wer macht was (Vorbelegung aus dem Trainerteam)
const GROLES = [['zeit', 'Zeit nehmen'], ['gegnerAna', 'Gegneranalyse'], ['eigenAna', 'Eigene Analyse'], ['tafel', 'Taktiktafel'], ['notiz', 'Notizen'], ['wechsel', 'Wechsel notieren']];
const GT_START = '2026-12-18'; // ab Version 3.0: ältere Spiele tauchen nicht mehr in „Zu erledigen“ auf
const gtList = g => gtAll(g); // feste + eigene Aufgaben je Spielart, siehe module/spieltag.js
const gtDone = (g, x) => !!(g.allDone || (g.checks || {})[x.k] || (g.gskip || {})[x.k]);
const gtWho = (g, k) => { const x = GT.find(y => y.k === k) || gtSet().custom.find(y => y.k === k); return ((g.who || {})[k] !== undefined ? g.who[k] : (x ? (x.duty ? dutyWho(x.duty) : x.who) : '')) || ''; };
const roleWho = (g, k) => ((g.who || {})['r:' + k] !== undefined ? g.who['r:' + k] : dutyWho(k)) || '';
// letzter Trainingstag vor dem Spiel (bis 7 Tage zurück), sonst der Vortag
function lastTrainBefore(g) { for (let i = 1; i <= 7; i++) { const d = D.add(g.date, -i), tr = trainingOn(d); if (tr && !tr.dd.cancelled) return d; } return D.add(g.date, -1); }
function gtStart(g, t) {
  const lt = lastTrainBefore(g);
  if (t === 'set') return new Date(D.add(g.date, -14) + 'T00:00');
  if (t === 'pre') return new Date(lt + 'T06:00');
  if (t === 'eve') return new Date(lt + 'T18:00');
  if (t === 'meet') return new Date(g.date + 'T00:00');
  const ko = /^\d\d:\d\d$/.test(g.kickoff || '') ? g.kickoff : '14:00', end = new Date(g.date + 'T' + ko); end.setMinutes(end.getMinutes() + 90); return end;
}
// fällige, offene Aufgaben eines Spiels
const gtDue = (g, now = new Date()) => g.cancelled || g.tentative || g.date < GT_START ? [] : gtList(g).filter(x => !gtDone(g, x) && now >= gtStart(g, x.t) && (x.t === 'post' || g.date >= D.today()) && D.diff(g.date, D.today()) <= 7);
function gamePrep(g) {
  const items = gtList(g).filter(x => x.t !== 'post'), done = items.filter(x => gtDone(g, x)).length;
  return { n: done, of: items.length };
}
// Kabine: Woche als Kacheln – Spiel (Ball), Training (Feld), Event, sonst frei. Antippen → Saison/Woche bzw. Spiel
function weekCal(t) {
  const wk = D.week(t), mon = wk.monday, games = weekGames(wk.key), cur = phaseAt(t), wph = GP[weekData(wk.key).phase];
  let h = `<div class="wcal"><div class="wc-h" data-a="open" data-h="#/saison/woche/${wk.key}"><div class="grow">
      <div class="wc-kw">KW ${wk.week} <span>${D.short(mon)}–${D.short(D.add(mon, 6))}</span></div>
      <div class="wc-sub">${cur ? phaseLine(cur, t) : 'keine Saisonphase'}</div></div>
      ${wph ? `<span class="phcode" style="--c:${wph.c}" title="Wochenschwerpunkt: ${esc(wph.l)}">${esc(wph.s)}</span>` : ''}<span class="link">Woche</span></div>
    ${cur ? `<div class="thinbar"><i style="width:${Math.min(100, Math.round((D.diff(cur.start, t) + 1) / (D.diff(cur.start, cur.end) + 1) * 100))}%;background:${PHC[cur.type]}"></i></div>` : ''}<div class="wstrip">`;
  for (let i = 0; i < 7; i++) {
    const d = D.add(mon, i), tr = trainingOn(d), gs = games.filter(x => x.date === d && !x.cancelled), ev = eventsOn(d);
    let m = '';
    for (const g of gs) m += `<i class="mg ${outcome(g) ? 'o' + outcome(g) : ''}" title="${esc(g.opponent)}">${icon('spiele')}</i>`;
    if (tr && !tr.dd.cancelled) m += `<i class="mt" style="--c:${wph ? wph.c : 'var(--accent)'}" title="Training${wph ? ' · ' + esc(wph.l) : ''}">${icon('feld')}</i>`;
    if (ev.length) m += `<i class="me" style="background:${ev.some(e => (e.type || 'event') === 'event') ? TERM.event.c : termOf(ev[0]).c}" title="${esc(ev.map(termTitle).join(', '))}">${ev.some(e => (e.type || 'event') === 'event') ? 'Event' : 'Termin'}</i>`;
    if (!m) m = `<small class="wfree">frei</small>`;
    h += `<button class="wd ${d === t ? 'now' : ''} ${d < t ? 'past' : ''}" data-a="open" data-h="${gs.length ? gameHref(gs[0]) : '#/saison/woche/' + wk.key}"><span class="wn">${D.wd(d)}</span><span class="wdt">${D.parse(d).getDate()}</span><span class="wm">${m}</span></button>`;
  }
  return h + `</div></div>`;
}
// Als Nächstes: nur was wirklich passiert (keine abgesagten Trainings, keine ???)
function agenda(t) {
  const ev = [];
  for (let i = 0; i < 14 && ev.length < 6; i++) {
    const d = D.add(t, i);
    for (const g of Store.all('game').filter(x => x.date === d && !x.cancelled).sort(byDate)) ev.push({ d, k: 'g', g, tm: g.kickoff || '' });
    const tr = trainingOn(d); if (tr && !tr.dd.cancelled) ev.push({ d, k: 't', tr, tm: trainTime(tr.key, tr.wd) });
    for (const e of eventsOn(d)) ev.push({ d, k: 'e', e, tm: e.time || '' });
    ev.sort((a, b) => a.d.localeCompare(b.d) || (a.tm || '99').localeCompare(b.tm || '99'));
  }
  if (!ev.length) return '';
  const tbox = tm => tm ? `<span class="ag-time"><b>${esc(tm)}</b>Uhr</span>` : '';
  const row = (e, href, cls, title, sub, right, st = '') => `<div class="ag ${cls}" ${st} data-a="${href.startsWith('#') ? 'open' : href}" data-h="${href}"><div class="ag-d"><span>${D.wd(e.d)}</span><b>${D.parse(e.d).getDate()}</b></div>
    <div class="grow"><div class="ag-t">${title}</div><div class="ag-s">${sub}</div></div>${right}</div>`;
  return `<div class="card agenda">${ev.slice(0, 6).map(e => {
    const when = relDay(e.d);
    if (e.k === 'g') { const g = e.g;
      return row(e, gameHref(g), 'g', `${esc(shortOpp(g.opponent))}${g.important ? ' ⭐' : ''}`,
        [when, g.ha === 'H' ? 'Heim' : g.ha === 'A' ? 'Auswärts' : '', g.type].filter(Boolean).join(' · '),
        g.kickoffU || !g.kickoff ? `<span class="ag-time q"><b>?</b>Anstoß</span>` : tbox(g.kickoff)); }
    if (e.k === 'e') { const T = termOf(e.e); return row(e, '#/saison/woche/' + D.week(e.d).key, 'e', esc(termTitle(e.e)), `${when} · ${esc(T.l)}`, tbox(e.e.time), `style="--tc:${T.c}"`); }
    const tr = e.tr, wph = GP[weekData(tr.key).phase], tf = tFocus(tr.dd), pl = trainingPlanned(tr.dd);
    const foc = tf.length ? esc(tf.slice(0, 2).join(', ')) : wph ? `<span class="phcode sm" style="--c:${wph.c}">${esc(wph.s)}</span> ${esc(wph.l)}` : '';
    return row(e, '#/training/woche/' + tr.key, 't', `Training${foc ? ' · ' + foc : ''}`, `${when}${pl ? ' · ' + cap(dayPlayers(tr.dd), 'Spieler', 'Spieler') + ' · ' + trainingDur(tr.dd) + ' Min' : ' · noch nicht geplant'}`, tbox(e.tm));
  }).join('')}</div>`;
}
// ───────────── Version 3.1: Trainings-Abfrage, Aufschieben, Countdown, WhatsApp-Text, Meeting-Agenda ─────────────
// Trainings-Abfrage nach dem Training: week.days[d] { att: true, absent: [playerIds], late: [playerIds] (waren da, aber zu spät), guests, players (= Anzahl im Training), rating }
const ATT_FROM = '2026-12-14';
function trainEnd(tr) {
  const [h, m] = String(trainTime(tr.key, tr.wd) || '17:30').split(':').map(Number), d = D.parse(tr.date);
  d.setHours(isNaN(h) ? 17 : h, (isNaN(m) ? 30 : m) + trainingDur(tr.dd), 0, 0); return d;
}
// Trainings der letzten 7 Tage, die vorbei, nicht abgesagt und noch nicht nachgetragen sind (neueste zuerst). Freie Tage ohne Planung zählen nicht
function attOpen() {
  const out = [], now = new Date(), t = D.today();
  for (let i = 0; i <= 7; i++) { const d = D.add(t, -i); if (d < ATT_FROM || d < (setupCfg().since || '')) break; const tr = trainingOn(d);
    if (!tr || tr.dd.cancelled || attNeun(tr) || !phaseAt(d) || trainEnd(tr) > now || (isHoliday(d) && !trainingPlanned(tr.dd))) continue; out.push(tr); }
  return out;
}
const attLine = dd => { if (!dd.att) return ''; const st = (dd.best || []).filter(id => Store.items.has(id)); const ab = (dd.absent || []).filter(id => Store.items.has(id)), n = dayPlayers(dd);
  return `${n} im Training${ab.length ? ' · gefehlt: ' + ab.map(playerName).join(', ') : ' · alle da'}${(dd.late || []).some(id => Store.items.has(id)) ? ' · zu spät: ' + dd.late.filter(id => Store.items.has(id)).map(playerName).join(', ') : ''}${+dd.guests ? ` · ${cap(+dd.guests, 'Gast', 'Gäste')}` : ''}${st.length ? ' · stark: ' + st.map(playerName).join(', ') : ''}`; };
function attSheet(key, wd) {
  const date = D.add(D.fromKey(key), wd - 1), dd = ((weekData(key).days || {})[wd]) || {}, ps = players();
  if (!UI.att || UI.att.k !== key + wd) UI.att = { k: key + wd, key, wd, step: dd.att ? ((dd.absent || []).length || (dd.late || []).length ? 'who' : 'all') : spAb(spTid(date)).length || (dd.vorab || []).length ? 'who' : '', absent: new Set(dd.att ? dd.absent || [] : [...spAb(spTid(date)), ...(dd.vorab || [])]), late: new Set(dd.late || []), guests: +dd.guests || 0, gn: dd.guestNames || '', rating: dd.rating || 0, best: [...(dd.best || [])], push: [...(dd.push || [])], mark: 'best' };
  const A = UI.att, n = ps.length - [...A.absent].filter(id => ps.some(p => p.id === id)).length + A.guests;
  let b = `<div class="att-top"><b>${WD[wd]}, ${D.short(date)}</b><span>${esc(relDay(date))}${trainTime(key, wd) ? ' · ' + esc(trainTime(key, wd)) + ' Uhr' : ''}</span></div>
    <button class="ztk" data-a="znOpen" data-week="${key}" data-day="${wd}">${icon('edit')}<span class="grow">Alles auf einmal vom Trainingszettel</span><b>Übertragen</b></button>
    <div class="att-q">Waren alle ${ps.length} Spieler da?</div>
    <div class="att-yn"><button class="${A.step === 'all' ? 'on' : ''}" data-a="attAll">Ja, alle da</button><button class="${A.step === 'who' ? 'on' : ''}" data-a="attNo">Nein, nicht alle</button></div>`;
  if (A.step === 'who') b += `<div class="att-sub">Wer hat gefehlt oder kam zu spät? <small>1× tippen = gefehlt, 2× = zu spät</small></div>
    <div class="att-chips">${ps.map(p => `<button class="attc ${A.absent.has(p.id) ? 'on' : A.late.has(p.id) ? 'late' : ''}" data-a="attTog" data-id="${esc(p.id)}">${A.late.has(p.id) ? icon('clock') : p.number ? `<i>${esc(p.number)}</i>` : ''}${esc(p.short || p.name)}</button>`).join('')}</div>`;
  if (A.step) b += `<div class="att-n"><span class="grow"><b>${n}</b> im Training${A.absent.size ? ` · ${A.absent.size} gefehlt` : ''}${A.late.size ? ` · ${A.late.size} zu spät` : ''}</span><span class="tiny mute">Gäste</span>
    <span class="stepper smini"><button data-a="attGuest" data-d="-1" aria-label="Weniger Gäste">−</button><b>${A.guests}</b><button data-a="attGuest" data-d="1" aria-label="Mehr Gäste">+</button></span></div>${A.guests ? `<div class="f" style="margin:8px 0 0"><input type="text" data-a="attGn" value="${esc(A.gn)}" placeholder="Namen der Gäste, mit Komma getrennt" aria-label="Namen der Gäste"></div>` : ''}`;
  b += `<div class="att-sub">Wie gut war das Training?</div><div class="rate att-rate">${[1, 2, 3, 4, 5].map(v => `<button class="${A.rating === v ? 'on' : ''}" style="--rc:${RATE[v].c}" data-a="attRate" data-v="${v}" aria-label="${v} von 5 – ${RATE[v].l}">${v}</button>`).join('')}</div>`;
  // Auffälligkeiten: je höchstens drei, freiwillig. Nur fürs Trainerteam, fließt ins Spielerprofil und in den Kadervorschlag ein
  if (A.step) { const there = ps.filter(p => !A.absent.has(p.id)); A.best = A.best.filter(id => !A.absent.has(id)); A.push = A.push.filter(id => !A.absent.has(id));
    b += `<div class="att-sub">Wer ist aufgefallen? <small>je bis zu 3, freiwillig</small></div><div class="att-mark">${[['best', '★ Stark heute', A.best], ['push', '↗ Braucht einen Impuls', A.push]].map(([k, l, a]) => `<button class="${k} ${A.mark === k ? 'on' : ''}" data-a="attMark" data-v="${k}">${l}<i>${a.length}/3</i></button>`).join('')}</div>
      <div class="att-chips marks">${there.map(p => { const i = A.best.indexOf(p.id), j = A.push.indexOf(p.id); return `<button class="attc pk ${i >= 0 ? 'best' : j >= 0 ? 'push' : ''}" data-a="attPick" data-id="${esc(p.id)}">${i >= 0 ? `<i>${i + 1}</i>` : j >= 0 ? '<i>↗</i>' : ''}${esc(p.short || p.name)}</button>`; }).join('')}</div>`; }
  if (A.step) b += tcAtt(A);
  Sheet.open('Training nachtragen', b, `<button class="btn" data-a="attLater">Später</button><button class="btn" data-a="attCancelled">Ausgefallen</button><button class="btn primary" data-a="attSave" ${A.step ? '' : 'disabled'}>Speichern</button>`);
}
// Gäste mit Namen landen im Scouting: neuer Eintrag oder Zusatz beim vorhandenen
function gastScout(txt, date) { let n = 0; for (const name of String(txt || '').split(',').map(x => x.trim()).filter(Boolean)) { const zeile = `Probetraining am ${D.full(date)}`, alt = Store.all('scout').find(x => (x.name || '').toLowerCase() === name.toLowerCase());
  if (alt) { if (!(alt.note || '').includes(zeile)) { Store.patch(alt.id, 'scout', { note: [alt.note, zeile].filter(Boolean).join('\n') }); n++; } } else { Store.put(uid('scout'), 'scout', { name, note: zeile }); n++; } } return n; }
function attNext() { const o = attOpen(); if (attPause().length) return void setTimeout(attPauseSheet, 250); if (o.length && !UI.attLater) setTimeout(() => attSheet(o[0].key, o[0].wd), 250); }
// Aufschieben in „Zu erledigen“: setting:snooze { items: { schlüssel: bis-Datum } }, Dauer in setting:main.snoozeDays (Standard 7)
const SNZ_OPTS = [[1, '1 Tag'], [3, '3 Tage'], [7, '1 Woche'], [30, '1 Monat']];
const snzDays = () => +setting().snoozeDays || 7;
const snzMap = () => (Store.data('setting:snooze') || {}).items || {};
const snoozed = k => !!k && (snzMap()[k] || '') > D.today();
const snzBtn = k => k ? `<button class="snz" data-a="snooze" data-k="${esc(k)}" aria-label="Aufschieben" title="Aufschieben (${esc(SNZ_OPTS.find(o => o[0] === snzDays())?.[1] || snzDays() + ' Tage')})">${icon('clock')}</button>` : '';
// Countdown-Kachel in der Kabine: nächstes Spiel + Schnellaktionen
// Am Spieltag wird die Kachel groß: Zeiten, Ort, Kader, offene Aufgaben für heute und der nächste Schritt (Live-Modus oder Ergebnis)
function spieltagTile(g) {
  const id = esc(g.id), sq = (g.squad || []).length, st = (g.start11 || []).length, due = gtDue(g), [h, m] = String(g.kickoffU ? '' : g.kickoff || '').split(':').map(Number), now = new Date(), ko = new Date(); ko.setHours(h || 0, m || 0, 0, 0);
  const vorbei = hasRes(g) || (g.kickoff && !g.kickoffU && now - ko > (g.type === 'Turnier' ? 360 : gameLen(g) + 20) * 60000) || !!(ttOf(g.date) && !ttNow(ttOf(g.date))), min = g.kickoff && !g.kickoffU ? Math.round((ko - now) / 60000) : null;
  const eye = vorbei ? 'Spiel vorbei' : min > 0 ? `Anstoß in ${min >= 60 ? Math.floor(min / 60) + ' Std. ' + (min % 60 ? min % 60 + ' Min.' : '') : min + ' Min.'}` : min != null ? g.type === 'Turnier' ? 'Das Turnier läuft' : 'Das Spiel läuft' : 'Heute ist Spieltag';
  const z = (l, v) => `<div><small>${l}</small><b>${esc(v || '–')}</b></div>`;
  return `<div class="spt"><div class="spt-top" data-a="open" data-h="${gameHref(g)}"><div class="spt-eye">${esc(eye)}</div><div class="spt-opp">${esc(shortOpp(g.opponent))}</div><div class="spt-sub">${esc([g.type, g.ha === 'H' ? 'Heimspiel' : g.ha === 'A' ? 'Auswärts' : '', g.kit ? 'Trikot ' + g.kit : ''].filter(Boolean).join(' · '))}</div>
    <div class="spt-z">${z('Treffpunkt', g.meet)}${z('Anstoß', g.kickoffU ? 'offen' : g.kickoff)}${hasRes(g) ? z('Ergebnis', resText(g)) : z('Kader', sq ? `${sq}${st ? ' · ' + st + ' Start' : ''}` : 'fehlt')}</div></div>
    ${g.venue ? `<a class="spt-ort" href="${esc(mapsUrl(g.venue))}" target="_blank" rel="noopener">${icon('link')}<span class="grow">${esc(g.venue)}</span><span class="link sm">Karte</span></a>` : ''}
    ${due.length ? `<div class="spt-due">${mehr('spt', 'Zum Abhaken', due.map(x => gtRow(g, x, { noWho: true })).join(''))}</div>` : ''}
    <div class="spt-go">${vorbei ? (hasRes(g) ? `<button class="btn" data-a="open" data-h="${gameHref(g)}">Zum Spiel</button>` : `<button class="btn primary" data-a="quickResult" data-id="${id}">Ergebnis eintragen</button>`) : ttOf(g.date) ? `<button class="btn primary" data-a="open" data-h="#/spiele/turnier/${g.date}">Turnierplan öffnen</button>` : g.type === 'Turnier' ? `<button class="btn primary" data-a="open" data-h="${gameHref(g)}">Zum Turnier</button>` : `<button class="btn primary" data-a="liveOpen" data-id="${id}">Live-Modus öffnen</button>`}</div>
    <div class="nx-acts"><button data-a="pickSquad" data-id="${id}">${icon('users')}<span>Kader</span></button><button data-a="pickStart" data-id="${id}">${icon('feld')}<span>Aufstellen</span></button><button data-a="oppCard" data-id="${id}">${icon('eye')}<span>Gegner</span></button><button data-a="waText" data-id="${id}">${icon('chat')}<span>WhatsApp</span></button></div></div>`;
}
function countdownTile(t) {
  const g = nextGame(t); if (!g) return '';
  if (g.date === t && !lvGroup(g)) return spieltagTile(g);
  const days = D.diff(t, g.date), lv = lvGroup(g);
  let big, unit;
  if (days > 1) { big = days; unit = 'Tage'; }
  else if (days === 1) { big = 'morgen'; unit = g.kickoff && !g.kickoffU ? g.kickoff + ' Uhr' : ''; }
  else { const k = g.kickoff && !g.kickoffU ? g.kickoff.split(':').map(Number) : null, now = new Date(), ko = new Date(); if (k) ko.setHours(k[0], k[1] || 0, 0, 0);
    const mins = k ? Math.round((ko - now) / 60000) : null;
    if (mins != null && mins > 0) { big = mins >= 60 ? Math.floor(mins / 60) + ':' + String(mins % 60).padStart(2, '0') : mins; unit = mins >= 60 ? 'Std. bis Anstoß' : 'Min. bis Anstoß'; } else { big = 'heute'; unit = 'Spieltag'; } }
  const id = esc(g.id);
  return `<div class="nxg"><div class="nx-top" data-a="open" data-h="${gameHref(g)}"><div class="nx-n ${isNaN(big) && !/\d/.test(big) ? 'w' : ''}"><b>${esc(big)}</b><small>${esc(unit)}</small></div>
    <div class="grow"><div class="nx-eye">Nächstes Spiel${g.type ? ' · ' + esc(g.type) : ''}</div><div class="nx-opp">${lv ? 'LV · ' + cap(lv.length, 'Spiel', 'Spiele') : esc(shortOpp(g.opponent))}${g.important ? ' ⭐' : ''}</div>
    <div class="nx-sub">${D.long(g.date)}${g.kickoff && !g.kickoffU ? ' · ' + esc(g.kickoff) + ' Uhr' : ''}${g.ha ? ' · ' + (g.ha === 'H' ? 'Heim' : 'Auswärts') : ''}</div></div>${icon('chev', 'chev')}</div>
    <div class="nx-acts"><button data-a="pickSquad" data-id="${id}">${icon('users')}<span>Kader ${(g.squad || []).length}</span></button><button data-a="pickStart" data-id="${id}">${icon('feld')}<span>Aufstellen</span></button>
      <button data-a="oppCard" data-id="${id}">${icon('eye')}<span>Gegner</span></button><button data-a="waText" data-id="${id}">${icon('chat')}<span>WhatsApp</span></button></div></div>`;
}
// WhatsApp-Text zum Spiel: Liste mit Häkchen, alles ist vorausgewählt – abgewählte Punkte fehlen im Text
const mapsUrl = q => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
function waParts(g) {
  const s = setting(), dc = s.dresscode || {}, mat = Object.entries(g.matBy || {}).filter(([, v]) => v);
  const head = `⚽ ${g.type === 'Liga' ? 'Ligaspiel' : g.type === 'Test' ? 'Testspiel' : g.type || 'Spiel'} ${g.ha === 'A' ? 'bei' : 'gegen'} ${g.opponent || '?'}\n📅 ${D.long(g.date)} ${D.parse(g.date).getFullYear()}${g.ha ? ' · ' + (g.ha === 'H' ? 'Heimspiel' : 'Auswärtsspiel') : ''}`;
  return [
    ['head', 'Spiel & Datum', head],
    ['meet', 'Treffen', g.meet && !g.meetU ? `🕒 Treffen: ${g.meet} Uhr` : ''],
    ['kickoff', 'Anstoß', g.kickoff && !g.kickoffU ? `🏁 Anstoß: ${g.kickoff} Uhr` : ''],
    ['venue', 'Ort mit Karten-Link', g.venue ? `📍 ${g.venue}\n${mapsUrl(g.venue)}` : ''],
    ['kit', 'Trikotsatz', g.kit ? `👕 Trikots: ${g.kit}` : ''],
    ['dress', 'Dresscode', dc['Zum Treffpunkt'] ? `🧥 Zum Treffpunkt: ${dc['Zum Treffpunkt']}` : ''],
    ['squad', 'Kader', (g.squad || []).length ? `👥 Kader (${g.squad.length}): ${g.squad.map(playerName).join(', ')}` : ''],
    ['snacks', 'Verpflegung', (g.snacks || []).length ? `🍎 Verpflegung bringen mit: ${g.snacks.map(playerName).join(', ')}` : ''],
    ['mat', 'Material', mat.length ? `🎒 Material:\n${mat.map(([k, v]) => `• ${playerName(v)}: ${GMAT.find(x => x[0] === k)?.[1] || k}`).join('\n')}` : ''],
    ['cars', 'Fahrten', carsText(g)],
    ['note', 'Eigener Zusatz', UI.wa && UI.wa.note ? UI.wa.note : ''],
  ];
}
// Absätze: Spiel · Organisation (Treffen, Anstoß, Ort, Trikots, Dresscode) · Kader/Verpflegung/Material · Zusatz
const WA_GRP = { head: 0, meet: 1, kickoff: 1, venue: 1, kit: 1, dress: 1, squad: 2, snacks: 2, mat: 2, cars: 2, note: 3 };
function waBuild(g) { const off = (UI.wa && UI.wa.off) || new Set(), gs = [[], [], [], []];
  for (const [k, , t] of waParts(g)) if (t && !off.has(k)) gs[WA_GRP[k]].push(t);
  return gs.filter(x => x.length).map(x => x.join('\n')).join('\n\n'); }
function waSheet(id) {
  const g = Store.get(id); if (!g) return;
  if (!UI.wa || UI.wa.id !== id) UI.wa = { id, off: new Set(), note: '' };
  const parts = waParts(g), txt = waBuild(g);
  const b = `<div class="infr">${inf(`Alles ist vorausgewählt. Häkchen weg = kommt nicht in die Nachricht.`)}</div>
    <div class="list checks wa-list">${parts.filter(([k, , t]) => t || k === 'note').map(([k, l, t]) => k === 'note' ? '' : check(!UI.wa.off.has(k), l, `data-a="waTog" data-k="${k}"`, esc(t.split('\n')[0].replace(/^\S+\s/, '').slice(0, 70)))).join('')}</div>
    ${parts.filter(([k, , t]) => !t && k !== 'note' && k !== 'head').length ? `<div class="tiny mute" style="margin:6px 2px">Noch nicht eingetragen: ${parts.filter(([k, , t]) => !t && k !== 'note' && k !== 'head').map(([, l]) => esc(l)).join(', ')}</div>` : ''}
    <div class="f" style="margin-top:10px"><label for="wa-note">Eigener Zusatz (optional)</label><textarea id="wa-note" data-a="waNote" placeholder="z. B. Bitte pünktlich, Schienbeinschoner nicht vergessen!" style="min-height:56px">${esc(UI.wa.note)}</textarea></div>
    <div class="sub">Vorschau – direkt änderbar</div><textarea class="wa-prev wa-edit" id="wa-prev" data-a="txEdit">${esc(UI.wa.custom ?? txt)}</textarea>
    `;
  Sheet.open('WhatsApp-Text', b, `<a class="btn" href="https://wa.me/?text=${encodeURIComponent(UI.wa.custom ?? txt)}" target="_blank" rel="noopener" id="wa-open">In WhatsApp öffnen</a><button class="btn primary" data-a="txShare">Teilen / Kopieren</button>`);
}
// Meeting-Agenda aus den Trainerteam-Themen
function meetAgenda() {
  const t = D.today(), ms = allEvents().filter(e => e.type === 'trainer'), next = ms.find(m => m.date >= t), last = ms.filter(m => m.date < t).pop();
  const since = last ? last.date : (phaseAt(t) || {}).start || D.add(t, -30);
  const played = Store.all('game').filter(g => !g.cancelled && g.date >= since && g.date < t && outcome(g)).sort(byDate), tot = { S: 0, U: 0, N: 0 }; played.forEach(g => tot[outcome(g)]++);
  const topics = Store.all('stopic').filter(x => !x.done).sort((a, b) => (a.created || '').localeCompare(b.created || ''));
  const cur = phaseAt(t), nxt = nextPhase(t), openT = cur ? tasksOf(cur.id, 'meso').filter(x => !x.done) : [];
  const up = Store.all('game').filter(g => !g.cancelled && g.date >= t).sort(byDate).slice(0, 3);
  const L = [`📋 Agenda Trainermeeting${next ? ' · ' + D.long(next.date) + (next.time ? ', ' + next.time + ' Uhr' : '') : ''}`, ''];
  let i = 1;
  L.push(`${i++}. Rückblick${last ? ' seit ' + D.short(last.date) : ''}: ${played.length ? `${cap(played.length, 'Spiel', 'Spiele')} · ${tot.S} S / ${tot.U} U / ${tot.N} N` : 'keine Spiele'}`);
  if (topics.length) { L.push(`${i++}. Themen aus dem Trainerteam:`); topics.forEach(x => L.push(`   • ${x.title}${x.by ? ' (' + firstName(x.by) + ')' : ''}${x.note ? ' – ' + x.note : ''}`)); }
  L.push(`${i++}. Spielerentwicklung: Auffälligkeiten, Baustellen, Gespräche`);
  if (openT.length) { L.push(`${i++}. Offene Zyklusaufgaben (${cur.label}):`); openT.slice(0, 8).forEach(x => L.push(`   • ${x.title}`)); }
  if (nxt) L.push(`${i++}. Planung ${phaseName(nxt)} (ab ${D.short(nxt.start)})`);
  if (up.length) { L.push(`${i++}. Nächste Spiele:`); up.forEach(g => L.push(`   • ${D.short(g.date)} ${shortOpp(g.opponent)}${g.type ? ' (' + g.type + ')' : ''}`)); }
  L.push(`${i++}. Aufgaben verteilen & nächster Termin`);
  return { text: L.join('\n'), topics: topics.length, next };
}
function agendaSheet() {
  const a = meetAgenda();
  Sheet.open('Meeting-Agenda', `<div class="infr">${inf(`Automatisch aus den offenen Trainerteam-Themen, den letzten Ergebnissen, offenen Zyklusaufgaben und den nächsten Spielen.${a.topics ? '' : ' <b>Noch keine offenen Themen</b> – unter „Themen“ sammeln.'}`)}</div>
    <textarea class="wa-prev wa-edit" id="wa-prev" data-a="txEdit">${esc(a.text)}</textarea><div class="tiny mute">Vorlage – direkt änderbar.</div>`, `<button class="btn" data-a="todoGo" data-h="#/mehr/team/themen">Themen bearbeiten</button><button class="btn primary" data-a="txShare">Teilen / Kopieren</button>`);
}
// Bearbeitbare Text-Vorlage (WhatsApp/Teilen)
function textSheet(title, txt, hint = '') {
  Sheet.open(title, `${hint ? `<div class="small mute" style="margin-bottom:8px">${hint}</div>` : ''}<textarea class="wa-prev wa-edit" id="wa-prev" data-a="txEdit">${esc(txt)}</textarea><div class="tiny mute">Vorlage – direkt änderbar.</div>`,
    `<a class="btn" href="https://wa.me/?text=${encodeURIComponent(txt)}" target="_blank" rel="noopener" id="wa-open">In WhatsApp öffnen</a><button class="btn primary" data-a="txShare">Teilen / Kopieren</button>`);
}
async function shareText(txt) { try { if (navigator.share) { await navigator.share({ text: txt }); return; } } catch (e) { if (e.name === 'AbortError') return; } try { await navigator.clipboard.writeText(txt); toast('Text kopiert'); } catch (e) { toast('Kopieren nicht möglich'); } }
// Testspieltermine zählen erst, wenn die Ligaspiele des Zyklus feststehen (Vorbereitung ohne Ligaspiele: sofort)
const knownLeague = g => g.type === 'Liga' && !g.cancelled && !g.tentative && !g.alt && !/offen|\?\?\?|^\s*\d+\.\s*spieltag/i.test(g.opponent || '');
function cycleReady(p) {
  if (!p) return true;
  const lg = Store.all('game').filter(g => g.type === 'Liga' && !g.cancelled && g.date >= p.start && g.date <= p.end);
  if (lg.some(g => !knownLeague(g))) return false;
  return p.type === 'wettk' ? lg.length > 0 : true;
}
const openSlots = () => { const t = D.today(); return slots().filter(q => q.date >= t && cycleReady(phaseAt(q.date))); };
// Zu erledigen – Gruppen (Farbcode: Spieltag Lavendel, Training Petrol, Woche Blau, Zyklus Violett, Testspiele Bernstein, Kader Türkis)
const TDG = { setup: { l: 'Einrichtung', c: '#0e7490', i: 'flag' }, erinn: { l: 'Erinnerungen', c: '#7a62c9', i: 'bell' }, spiel: { l: 'Spieltag', c: '#55468a', i: 'spiele' }, training: { l: 'Training & Entwicklung', c: '#14918a', i: 'training' }, woche: { l: 'Diese Woche', c: '#2457d6', i: 'saison' },
  zyklus: { l: 'Zyklus', c: '#5a3fc0', i: 'saison' }, tests: { l: 'Testspiele', c: '#b45309', i: 'tests' }, kader: { l: 'Kader', c: '#0e7490', i: 'kader' }, team: { l: 'Trainerteam', c: '#7c3aed', i: 'users' } };
const todoRow = (title, sub, attrs, right = '', skey = '') => `<div class="tdr" ${attrs}><div class="grow"><div class="t">${title}</div>${sub ? `<div class="s">${sub}</div>` : ''}</div>${snzBtn(skey)}${right || `<span class="tdgo">${icon('chev')}</span>`}</div>`;
function todoData() {
  const t = D.today(), cur = phaseAt(t), nxt = nextPhase(t), wk = D.week(t), G = Object.fromEntries(Object.keys(TDG).map(k => [k, { html: '', n: 0 }]));
  const add = (k, html, n = 1) => { G[k].html += html; G[k].n += n; };
  // Erinnerungen: fällig ab ihrem Tag, bleiben bis abgehakt
  { const due = rmDue().filter(x => !snoozed(`rm:${x.r.id}:${x.d}`)); if (due.length) add('erinn', `<div class="list checks">${due.map(x => rmRow(x, true)).join('')}</div>`, due.length); }
  // Spieltag: Ergebnisse + fällige Aufgaben je Spiel
  const nr = Store.all('game').filter(needsResult).sort(byDate);
  for (const x of nr) if (!snoozed('res:' + x.id)) add('spiel', todoRow(`Ergebnis: ${esc(shortOpp(x.opponent))}`, D.long(x.date), `data-a="quickResult" data-id="${esc(x.id)}"`, '<span class="link sm">Eintragen</span>', 'res:' + x.id));
  for (const g of Store.all('game').filter(x => !x.cancelled && D.diff(t, x.date) <= 14 && D.diff(x.date, t) <= 7).sort(byDate)) {
    const due = gtDue(g).filter(x => !snoozed(`gt:${g.id}:${x.k}`)); if (!due.length) continue;
    add('spiel', `<div class="tdgame" data-a="todoGo" data-h="${gameHref(g)}"><b>${esc(shortOpp(g.opponent))}</b><span>${D.long(g.date)} · ${relDay(g.date)}${g.kickoff && !g.kickoffU ? ' · ' + esc(g.kickoff) : ''}</span></div><div class="list checks">${due.map(x => gtRow(g, x, { snz: `gt:${g.id}:${x.k}` })).join('')}</div>`, due.length);
  }
  // Training dieser Woche planen (ab Montag)
  { const open = weekDays(wk.key).map(d => ({ d, date: D.add(wk.monday, d - 1), dd: ((weekData(wk.key).days || {})[d]) || {} })).filter(x => x.date >= t && !x.dd.cancelled && phaseAt(x.date));
    const un = open.filter(x => !trainingPlanned(x.dd));
    if (un.length && !snoozed('tp:' + wk.key)) add('training', todoRow(`Training KW ${wk.week} planen`, `${open.length - un.length} von ${open.length} geplant · offen: ${un.map(x => WD[x.d].slice(0, 2)).join(', ')}`, `data-a="todoGo" data-h="#/training/woche/${wk.key}"`, '', 'tp:' + wk.key)); }
  // Trainings-Abfrage: vergangene Trainings ohne Anwesenheit
  const pau = attPause(); if (pau.length && !snoozed('attp')) add('training', todoRow(attPauseL(pau.length), 'Nachtragen oder überspringen', 'data-a="attPause"', '', 'attp'));
  for (const tr of pau.length ? [] : attOpen()) { const k = 'att:' + tr.key + tr.wd; if (!snoozed(k)) add('training', todoRow(`Training ${WD[tr.wd].slice(0, 2)} ${D.short(tr.date)} nachtragen`, 'Wer war da, wie gut war es?', `data-a="attGo" data-week="${tr.key}" data-day="${tr.wd}"`, '<span class="link sm">Eintragen</span>', k)); }
  { const pk = periodKey(t), ps = players(), dn = ps.filter(p => devCheck(p.id, pk)).length, sg = ps.reduce((x, p) => x + devSuggest(p.id).length, 0);
    if (ps.some(p => !devP(p.id)) && ps.length && !snoozed('dev:start')) add('training', todoRow(`Start-Einstufung: ${ps.filter(p => devP(p.id)).length}/${ps.length}`, 'einmal je Spieler, danach reichen die Themen der Woche', `data-a="devStartGo"`, '', 'dev:start'));
    if (ROLE !== 'viewer' && phaseAt(t)) { const o = rdOffen(); if (o.length && !snoozed('rd:' + wk.key)) add('training', todoRow(`Themen der Woche: ${o.map(k => esc(thOf(k).l)).join(', ')}`, 'alle Spieler auf einen Blick, eine Minute pro Thema', `data-a="rdOpen" data-k="${o[0]}"`, '', 'rd:' + wk.key)); }
    if (ROLE !== 'viewer' && nutzDran() && !snoozed('nutz')) add('setup', todoRow('App-Nutzung auswerten', 'Was haben wir bis Ende April wirklich benutzt, was kann weg?', `data-a="todoGo" data-h="#/mehr/nutzung"`, '', 'nutz'));
    if (sg && !snoozed('lvl')) add('training', todoRow(`${cap(sg, 'Level-Vorschlag', 'Level-Vorschläge')} Spielerentwicklung`, 'bestätigen oder ablehnen', `data-a="todoGo" data-h="#/mehr/ziele/entw"`, '', 'lvl')); }
  if (cur) {
    const wt = tasksOf(cur.id, 'mikro'), wdn = weekData(wk.key).tasks || {}, openW = wt.filter(x => !wdn[x.id] && !snoozed(`wt:${wk.key}:${x.id}`));
    if (openW.length) add('woche', `<div class="list checks big">${openW.map(x => `<div class="checkwrap">${check(false, x.title, `data-a="wtask" data-id="${esc(x.id)}" data-week="${wk.key}"`)}${snzBtn(`wt:${wk.key}:${x.id}`)}</div>`).join('')}</div>`, openW.length);
    // Trainermeeting pro Zyklus
    if (!allEvents().some(e => e.type === 'trainer' && e.date >= cur.start && e.date <= cur.end) && !snoozed('meet:' + cur.id)) add('zyklus', todoRow(`Trainermeeting ${esc(cur.label)} ansetzen`, 'ein Meeting pro Zyklus – als Termin eintragen', `data-a="meetNew"`, '<span class="link sm">Eintragen</span>', 'meet:' + cur.id));
    const om = tasksOf(cur.id, 'meso').filter(x => !x.done && !snoozed('pt:' + x.id));
    if (om.length) add('zyklus', `<div class="list checks">${om.map(x => taskRow(x, { snz: 'pt:' + x.id })).join('')}</div>`, om.length);
  }
  if (nxt && D.diff(t, nxt.start) <= 14) { const on = tasksOf(nxt.id, 'meso').filter(x => !x.done).length;
    if (on && !snoozed('bald:' + nxt.id)) add('zyklus', todoRow(`Bald: ${esc(phaseName(nxt))}`, `startet ${relDay(nxt.start)} · ${cap(on, 'Aufgabe', 'Aufgaben')} vorbereiten`, `data-a="todoGo" data-h="#/saison/phase/${nxt.id}"`, '', 'bald:' + nxt.id)); }
  const os = openSlots();
  if (os.length && !snoozed('tests')) add('tests', `<div class="tdh2"><span class="grow">${cap(os.length, 'Termin', 'Termine')} ohne Gegner</span>${snzBtn('tests')}</div><div class="slotgrid">${os.map(x => `<button data-a="todoGo" data-h="#/tests/termine"><b>${D.wd(x.date)} ${D.short(x.date)}</b><small>KW ${D.week(x.date).week}</small></button>`).join('')}</div>`, 1);
  { const wenig = wenigSpielzeit(), k = 'min:' + D.week(t).key; if (wenig.length && !snoozed(k)) add('kader', todoRow(`Wenig Spielzeit: ${cap(wenig.length, 'Spieler', 'Spieler')}`, `${wenig.slice(0, 6).map(x => `${esc(x.p.short || x.p.name)} ${Math.round(x.avg * 100)} %`).join(', ')}${wenig.length > 6 ? ' …' : ''} – ${MINW} Spielwochen unter ${MINQ * 100} %`, `data-a="todoGo" data-h="#/kader/einsatz"`, '', k)); }
  const noNum = players().filter(p => !p.number);
  if (noNum.length && !snoozed('nonum')) add('kader', todoRow(`${cap(noNum.length, 'Spieler', 'Spieler')} ohne Rückennummer`, esc(noNum.map(p => p.short || p.name).join(', ')), `data-a="todoGo" data-h="#/kader/liste"`, '', 'nonum'));
  { const no = notesOpen(); if (no.length && ROLE !== 'viewer' && !snoozed('note')) add('team', todoRow(`${cap(no.length, 'Notiz', 'Notizen')} zuordnen`, esc(no[0].text.slice(0, 60)), `data-a="todoGo" data-h="#/mehr/notizen"`, '', 'note')); }
  if (ROLE !== 'viewer') { for (const m of Store.all('material').filter(matLate)) if (!snoozed('ml:' + m.id)) add('team', todoRow(`${esc(m.name)} zurückholen`, `bei ${esc(m.lent)} seit ${D.short(m.lentAt)}`, `data-a="todoGo" data-h="#/mehr/material"`, '', 'ml:' + m.id));
    if (inventurDue() && !snoozed('inv')) add('team', todoRow('Material durchzählen', `Inventur zum Start der ${MAKRO[phaseAt(t).makro]}`, `data-a="todoGo" data-h="#/mehr/material"`, '', 'inv')); }
  // Trainerteam: offene Beschlüsse aus den Meetings, fehlende Protokolle
  for (const m of protDue()) if (!snoozed('pr:' + m.id)) add('team', todoRow(`Protokoll: ${esc(termTitle(m))}`, `${D.long(m.date)} · Themen abhaken, Beschlüsse festhalten`, `data-a="protOpen" data-week="${m.key}" data-id="${esc(m.id)}"`, '<span class="link sm">Eintragen</span>', 'pr:' + m.id));
  { const mt = mtOpen().filter(x => !snoozed('mt:' + x.id)); if (mt.length) add('team', `<div class="list checks one">${mt.map(x => mtRow(x, true)).join('')}</div>`, mt.length); }
  // eingeplante Ideen, deren Tag vorbei ist
  for (const e of allEvents().filter(e => e.idea && e.date < t && D.diff(e.date, t) <= 14)) { const g = Store.data(e.idea); if (g && !g.done && !snoozed('id:' + e.id)) add('zyklus', `<div class="list checks"><div class="checkwrap">${check(false, `${g.title} gemacht?`, `data-a="ideaDone" data-id="${esc(e.idea)}"`, `war geplant für ${D.long(e.date)}`)}${snzBtn('id:' + e.id)}</div></div>`); }
  if (setupCfg().on && !snoozed('setup')) { const T = setupTasks(), op = T.filter(x => !x.ok); if (op.length) add('setup', op.slice(0, 5).map(x => todoRow(esc(x.l), esc(x.s), `data-a="suGo" data-to="${x.to}"`)).join('') + todoRow('Alle Schritte ansehen', `${T.length - op.length} von ${T.length} fertig`, 'data-a="todoGo" data-h="#/mehr/einrichtung"', '', 'setup'), op.length); }
  const groups = Object.entries(G).filter(([, v]) => v.n).map(([k, v]) => ({ k, ...TDG[k], ...v }));
  const sn = Object.values(snzMap()).filter(d => d > t).length;
  return { groups, n: groups.reduce((x, g) => x + g.n, 0), sn };
}
const CLEAN = ['Alles erledigt. Kopf frei – ab auf den Platz.', 'Nichts mehr offen. Sauber!', 'Liste leer. Durchatmen, Kaffee, weiter.', 'Alles abgehakt – heute gewinnt die Ruhe.', 'Clean. Hier gibt es gerade nichts zu tun.'];
const cleanMsg = () => CLEAN[D.parse(D.today()).getDate() % CLEAN.length];
function todoBig() {
  const { groups, n } = todoData();
  if (!n) return `<button class="todobig clean" data-a="todoSheet"><span class="tb-n">✓</span><span class="tb-l"><b>Alles erledigt</b><small>${esc(cleanMsg())}</small></span></button>`;
  return `<button class="todobig" data-a="todoSheet" aria-label="${n} Punkte zu erledigen"><span class="tb-n">${n}</span><span class="tb-l"><b>zu erledigen</b><span class="tb-bar">${groups.map(g => `<i style="flex:${g.n};--c:${g.c}" title="${esc(g.l)}: ${g.n}"></i>`).join('')}</span></span></button>`;
}
function todoSheet() {
  const { groups, n, sn } = todoData();
  const body = (n ? `<div class="tdgrid">${groups.map(g => `<section class="tdsec ${g.k}" style="--gc:${g.c}"><div class="tdh"><span class="tdi">${icon(g.i)}</span><b>${esc(g.l)}</b><span class="tdn">${g.n}</span></div><div class="tdb">${g.html}</div></section>`).join('')}</div>`
    : `<div class="cleanbox"><div class="cb-i">✓</div><b>${esc(cleanMsg())}</b></div>`)
    + (sn ? `<div class="snzfoot">${icon('clock')}<span class="grow">${cap(sn, 'Punkt', 'Punkte')} aufgeschoben</span><button class="link sm" data-a="snoozeClear">alle zurückholen</button></div>` : '');
  Modal.open(n ? `Zu erledigen <span class="mdl-n">${n}</span>` : 'Zu erledigen', body, 'todo');
}
function viewHeute() {
  if (!phases().length && !Store.all('game').length) return { title: 'Kabine', html: emptyState() };
  const t = D.today();
  let h = snFeld() + ttTile() + liveTile() + jetztKarte() + f5Karte() + spSignale() + weekCal(t) + '\u0001' + countdownTile(t);
  const ag = agenda(t);
  if (ag) h += sec('Als Nächstes') + ag;
  h += saisonZiele();


  // Form kompakt
  const played = ratedGames(Store.all('game').filter(x => x.date < t).sort(byDate)).sort(byDate);
  if (played.length) {
    const tot = { S: 0, U: 0, N: 0 }; played.forEach(x => tot[outcome(x)]++);
    const last5 = played.slice(-5), pts = { S: 3, U: 1, N: 0 }, avg = last5.reduce((s, x) => s + pts[outcome(x)], 0) / last5.length;
    const last = played.slice(-12), r = formRoll(played).slice(-12), W = 390, X = i => 22 + i * (W - 44) / Math.max(1, last.length - 1), Y = v => 14 + (3 - v) / 3 * 62, P = r.map((v, i) => [X(i), Y(v)]), ln = softPath(P);
    h += `<div class="card formx" data-a="open" data-h="#/spiele"><div class="fx-h"><div class="grow"><small>Form · ${tot.S} S · ${tot.U} U · ${tot.N} N</small><b class="n">${avg.toFixed(1).replace('.', ',')}<span>Punkte pro Spiel</span></b></div><div>${last5.map(x => `<span class="fdot" style="background:${OUT[outcome(x)].c}">${outcome(x)}</span>`).join('')}</div></div>
      <svg viewBox="0 0 ${W} 96" aria-hidden="true"><defs><linearGradient id="fxa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9077e6" stop-opacity=".5"/><stop offset="1" stop-color="#9077e6" stop-opacity="0"/></linearGradient><linearGradient id="fxl" x1="0" x2="1"><stop offset="0" stop-color="#b9a6f7"/><stop offset="1" stop-color="#5a43bd"/></linearGradient></defs>
      <path d="M0,${P[0][1].toFixed(1)}L${ln.slice(1)}L${W},${P[P.length - 1][1].toFixed(1)}L${W},96L0,96Z" fill="url(#fxa)" stroke="none"/><path d="M0,${P[0][1].toFixed(1)}L${ln.slice(1)}L${W},${P[P.length - 1][1].toFixed(1)}" fill="none" stroke="url(#fxl)" stroke-width="3.5" stroke-linecap="round"/>
      ${P.map((p, i) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${i === P.length - 1 ? 7 : 5}" fill="${OUT[outcome(last[i])].c}" style="stroke:var(--card)" stroke-width="2.5"/>`).join('')}</svg></div>`;
  }
  { const [l, r] = h.split('\u0001'); h = `<div class="kab"><div>${l}</div><div>${r}</div></div>`; }   // am Laptop zwei Spalten
  return { title: 'Kabine', html: h };
}

// ───────────────────────── Saison (Makro → Meso → Mikro) ─────────────────────────
function seasonTimeline(t, compact) {
  const ps = phases(); if (!ps.length) return '';
  const a = ps[0].start, b = ps[ps.length - 1].end, total = D.diff(a, b) + 1, pos = d => (D.diff(a, d) / total * 100);
  const now = t >= a && t <= b ? pos(t) : null;
  let segs = '', labels = '';
  for (const p of ps) segs += `<i class="seg-${p.type} ${p.end < t ? 'gone' : ''}" style="left:${pos(p.start)}%;width:${(D.diff(p.start, p.end) + 1) / total * 100}%;background:${TLC[p.type]}" data-a="open" data-h="#/saison/phase/${p.id}" title="${esc(phaseName(p))}"></i>`;
  for (const mk of ['HR', 'RR']) { const m = ps.filter(p => p.makro === mk); if (m.length) labels += `<span style="left:${pos(m[0].start)}%">${MAKRO[mk]}</span>`; }
  const pct = now != null ? Math.round(now) : null;
  if (compact) return `<div class="tline tlmini"><div class="tl-bar">${segs}${now != null ? `<b class="tl-now" style="left:${now}%"></b><span class="tl-past" style="width:${now}%"></span>` : ''}</div><div class="tl-lab">${labels}</div></div>`;
  return `<div class="card tline"><div class="tl-bar">${segs}${now != null ? `<b class="tl-now" style="left:${now}%"></b><span class="tl-past" style="width:${now}%"></span>` : ''}</div><div class="tl-lab">${labels}</div>
    <div class="legend">${[['vorb', 'Vorbereitung'], ['wettk', 'Wettkampf'], ['nachb', 'Nachbereitung']].map(([k, l]) => `<span><span class="dot" style="background:${TLC[k]};width:8px;height:8px"></span> ${l}</span>`).join('')}<span><b class="tl-key"></b> heute</span></div></div>`;
}
const TLC = { vorb: '#9581dc', nachb: '#b7a6ee', wettk: '#5a3fc0' };
const phaseDone = p => { const m = tasksOf(p.id, 'meso'); return { n: m.filter(x => x.done).length, of: m.length, all: m.length > 0 && m.every(x => x.done) }; };
function seasonHead(t, cur, nxt) {
  if (!cur) return nxt ? `<div class="shead pause"><div class="sh-eye">Saisonpause</div><div class="sh-title">${esc(nxt.label)} startet ${relDay(nxt.start)}</div><div class="sh-sub">${esc(phaseName(nxt))} · ${D.long(nxt.start)}</div></div>` : '';
  const weeks = weeksOf(cur), idx = weeks.findIndex(w => w.key === D.week(t).key), pd = phaseDone(cur);
  return `<div class="shead ${cur.type === 'wettk' ? 'hot' : ''}" data-a="open" data-h="#/saison/phase/${cur.id}">
    <div class="sh-top"><div class="grow"><div class="sh-eye">${MAKRO[cur.makro]}</div><div class="sh-title">${esc(cur.label)}</div></div>
      <div class="sh-wk"><b>${idx + 1}</b><span>/ ${weeks.length} Wo.</span></div></div>
    <div class="sh-weeks">${weeks.map((w, i) => `<i class="${i < idx ? 'done' : i === idx ? 'now' : ''}" title="KW ${w.week}"></i>`).join('')}</div>
    <div class="sh-foot"><span>${D.short(cur.start)}–${D.short(cur.end)} · ${pd.n}/${pd.of} Zyklusaufgaben</span>${nxt ? `<span>danach ${esc(nxt.label)} ${relDay(nxt.start)}</span>` : ''}</div></div>`;
}
function wtaskRows(p, key) {
  const tasks = tasksOf(p.id, 'mikro'), done = weekData(key).tasks || {};
  return tasks.map(t => `<div class="checkwrap">${check(!!done[t.id], t.title, `data-a="wtask" data-id="${esc(t.id)}" data-week="${key}"`)}<button class="iconbtn" data-a="editPtask" data-id="${esc(t.id)}" aria-label="Bearbeiten">${icon('edit')}</button></div>`).join('');
}
function viewSaison(parts) {
  if (parts[0] === 'phase') return viewPhase(parts[1]);
  if (!phases().length) return { title: 'Saison', html: emptyState() };
  const sub = ['kalender', 'periodisierung'].includes(parts[0]) ? 'periodisierung' : parts[0] === 'spiele' ? 'spiele' : parts[0] === 'woche' ? 'woche' : 'zyklen';
  const t = D.today(), cur = phaseAt(t), nxt = nextPhase(t), wk = D.week(t);
  const seg = `<div class="seg stick">${[['zyklen', 'Zyklen'], ['woche', 'Woche'], ['spiele', 'Spiele'], ['periodisierung', 'Periodisierung']].map(([v, l]) => `<button class="${sub === v ? 'on' : ''}" data-a="open" data-h="#/saison/${v}">${l}</button>`).join('')}</div>`;
  // Periodisierung: Zyklusbalken bleibt beim Scrollen oben stehen (kompakt), sonst verschwindet er mit dem Sprung zur aktuellen Woche
  // überall gleich: Zyklusbalken oben, darunter die fixierten Reiter
  let h = seasonTimeline(t) + seg;
  if (sub === 'woche') return { title: 'Saison', html: h + viewWeek(parts[1]) };
  if (sub === 'spiele') {
    const inner = parts[1] === 'tests' ? viewTests(parts.slice(2)) : viewSpiele([]);
    return { title: 'Saison', html: h + inner.html };
  }
  if (sub === 'periodisierung') {
    h += periodView();
    // kein automatischer Sprung mehr: oben bleibt wie bei den anderen Reitern der Zyklusbalken sichtbar
    return { title: 'Saison', html: h };
  }
  h += seasonHead(t, cur, nxt);
  if (cur) {
    // 1. Wochenaufgaben
    const wr = wtaskRows(cur, wk.key), wt = tasksOf(cur.id, 'mikro'), wdn = wt.filter(x => (weekData(wk.key).tasks || {})[x.id]).length;
    h += sec('Wochenaufgaben', `${wt.length ? `<span class="tiny">${wdn}/${wt.length}</span> ` : ''}${wt.length && wdn < wt.length ? `<button class="link" data-a="allWeek" data-week="${wk.key}" data-phase="${cur.id}">alle ✓</button> ` : ''}<button class="link" data-a="addPtask" data-phase="${cur.id}" data-mode="mikro">+ Aufgabe</button>`);
    h += `<div class="card">${wr ? `<div class="list checks one">${wr}</div>` : '<div class="mute small">Keine Wochenaufgaben in dieser Phase. Mit „+ Aufgabe“ anlegen.</div>'}</div>`;
    // 2. Zyklusaufgaben
    const meso = tasksOf(cur.id, 'meso'), open = meso.filter(x => !x.done);
    h += sec('Zyklusaufgaben', `<span class="tiny">${meso.length - open.length}/${meso.length}</span> ${open.some(x => !x.auto) ? `<button class="link" data-a="allMeso" data-phase="${cur.id}">alle ✓</button> ` : ''}<button class="link" data-a="addPtask" data-phase="${cur.id}" data-mode="meso">+ Aufgabe</button>`);
    h += `<div class="card">${open.length ? `<div class="list checks one">${open.slice(0, 8).map(x => taskRow(x, { edit: true })).join('')}</div>${open.length > 8 ? `<button class="link" data-a="open" data-h="#/saison/phase/${cur.id}">+ ${open.length - 8} weitere ansehen</button>` : ''}`
      : `<div class="alldone"><span>✓</span><div><b>Alle Zyklusaufgaben erledigt</b><small>Hier ist nichts mehr offen.</small></div></div>`}</div>`;
  }
  // 3. Bald
  if (nxt && D.diff(t, nxt.start) <= 21) {
    const on = tasksOf(nxt.id, 'meso').filter(x => !x.done);
    if (on.length) h += sec(`Bald: ${nxt.label} · ${relDay(nxt.start)}`, `<button class="link" data-a="open" data-h="#/saison/phase/${nxt.id}">Alle</button>`)
      + `<div class="card soon"><div class="list checks">${on.slice(0, 6).map(x => taskRow(x)).join('')}</div>${on.length > 6 ? `<div class="tiny mute" style="margin-top:6px">+ ${on.length - 6} weitere</div>` : ''}</div>`;
  }
  for (const mk of ['HR', 'RR']) {
    const ps = phases().filter(p => p.makro === mk); if (!ps.length) continue;
    h += sec(`${MAKRO[mk]}`, `<span class="tiny">${D.short(ps[0].start)} – ${D.full(ps[ps.length - 1].end)}</span>`);
    h += `<div class="mesolist2">${ps.map(p => mesoCard(p, p.end < t ? 'past' : p.start > t ? 'future' : 'now')).join('')}</div>`;
  }
  return { title: 'Saison', html: h };
}
function mesoCard(p, st) {
  const pd = phaseDone(p), weeks = weeksOf(p), nGames = gamesBetween(p.start, p.end).filter(g => !g.cancelled).length;
  const done = pd.all || (st === 'past' && !pd.of);
  const mark = done ? `<span class="mc-ok" title="Alles erledigt">✓</span>` : st === 'past' && pd.of - pd.n ? `<span class="mc-open">${pd.of - pd.n} offen</span>` : '';
  return `<div class="mcard ${st} ${done ? 'done' : ''}" style="--pc:${PHC[p.type]}" data-a="open" data-h="#/saison/phase/${p.id}">
    <span class="stripe"></span><div class="mc-in"><div class="mc-h"><b>${esc(p.label)}</b>${st === 'now' ? '<span class="mc-now">läuft</span>' : ''}</div>
    <div class="small mute">${D.short(p.start)} – ${D.short(p.end)} · ${cap(weeks.length, 'Woche', 'Wochen')} · ${cap(nGames, 'Spiel', 'Spiele')}</div>
    <div class="prog"><i style="width:${pd.of ? Math.round(pd.n / pd.of * 100) : (done ? 100 : 0)}%"></i></div>
    <div class="tiny mute" style="margin-top:4px">${done ? 'Alles erledigt – abgehakt' : `${pd.n}/${pd.of} Aufgaben erledigt`}</div></div>${mark}</div>`;
}
const FERIEN = { on: false };
function calPop(el) {
  const d = el.dataset.g, old = $('#calpop'); if (old) old.remove(); if (!d) return;
  const gs = Store.all('game').filter(g => g.date === d && !g.cancelled); if (!gs.length) return;
  const p = document.createElement('div'); p.id = 'calpop';
  p.innerHTML = gs.map(g => `<div class="cp-r"><b>${esc(shortOpp(g.opponent))}</b>${hasRes(g) ? `<span class="cp-res">${esc(resText(g))}</span>` : ''}</div>`).join('');
  document.body.appendChild(p);
  const r = el.getBoundingClientRect(), w = p.offsetWidth;
  p.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
  p.style.top = (r.top - p.offsetHeight - 6 > 60 ? r.top - p.offsetHeight - 6 : r.bottom + 6) + 'px';
}
document.addEventListener('mouseover', e => {
  if (!matchMedia('(hover:hover)').matches) return;
  const c = e.target.closest && e.target.closest('.cd[data-g]');
  if (c !== calPop._last) { calPop._last = c; const old = $('#calpop'); if (old) old.remove(); if (c) calPop(c); }
});
window.addEventListener('scroll', () => { const p = $('#calpop'); if (p) { p.remove(); calPop._last = null; } }, { passive: true });
// Kalender: alle Wochen der Saison untereinander, Mo–So wie in der Kabine
function calView() {
  const ps = phases(), t = D.today(), curKey = D.week(t).key, sl = slots(), hols = holidays();
  const games = Store.all('game').filter(g => !g.cancelled), alts = new Set(games.map(g => g.alt).filter(Boolean));
  let m = D.week(ps[0].start).monday, h = `<div class="calleg"><span><i class="cm-t">T</i> Training</span><span><i class="cm-g"></i> Spiel</span><span><i class="cm-e">E</i> Event</span><span><i class="cm-q">?</i> noch offen</span><span><i class="cm-bar"></i> Schwerpunkt</span><button class="ferbtn ${FERIEN.on ? 'on' : ''}" data-a="ferienMode">${FERIEN.on ? '✓ Fertig' : '+ Ferien'}</button></div>${FERIEN.on ? '<div class="ferhint">KW antippen = ganze Woche Ferien an/aus · einzelnen Tag antippen = nur dieser Tag (Ferien oder Feiertag). Danach „Fertig“.</div>' : ''}<div class="cal"><div class="cw head"><div class="cw-kw"></div><div class="cw-days">${["Mo","Di","Mi","Do","Fr","Sa","So"].map(x => `<span>${x}</span>`).join("")}</div></div>`, lastP = null;
  while (m <= ps[ps.length - 1].end) {
    const w = D.week(m), wd = weekData(w.key), wph = GP[wd.phase], p = phaseAt(m) || phaseAt(D.add(m, 6)), days = weekDays(w.key), evs = weekEvents(w.key), hol = hols[w.key];
    if (p && p !== lastP && (!lastP || p.id !== lastP.id)) { h += `<div class="cal-ph" style="--pc:${PHC[p.type]}"><b>${MAKRO[p.makro]} · ${esc(p.label)}</b> ${D.short(p.start)}–${D.short(p.end)}</div>`; lastP = p; }
    let cells = '';
    for (let i = 0; i < 7; i++) {
      const d = D.add(m, i), gs = games.filter(g => g.date === d), q = sl.filter(x => x.date === d), tr = days.includes(i + 1) && p && !(((wd.days || {})[i + 1] || {}).cancelled), alt = alts.has(d), ev = evs.filter(e => e.d === i + 1);
      let mk = gs.map(g => { const open = /offen|\?\?\?/i.test(g.opponent || ''); return `<i class="cm-g ${open ? 'qq' : ''}">${open ? '?' : ''}</i>`; }).join('');
      if (q.length) mk += `<i class="cm-q">???</i>`;
      if (alt) mk += `<i class="cm-q">?</i>`;
      if (tr) mk += `<i class="cm-t">T</i>`;
      if (ev.length) mk += `<i class="cm-e">E</i>`;
      // Antippen: Spiel → Spiel (bzw. LV), Trainingstag → Trainingswoche, offener Termin → Testspielplanung; sonst nichts
      const href = gs.length ? gameHref(gs[0]) : tr ? `#/training/woche/${w.key}` : q.length ? '#/tests/termine' : '';
      cells += `<button class="cd ${d === t ? 'today' : ''} ${d < t ? 'past' : ''} ${i >= 5 ? 'we' : ''} ${isHoliday(d) ? 'hol' : ''} ${!FERIEN.on && !href ? 'inert' : ''}" ${gs.length ? `data-g="${d}"` : ''} ${FERIEN.on ? 'data-a="ferienDay"' : href ? `data-a="open" data-h="${href}"` : ''} data-d="${d}"><span class="cdn">${D.parse(d).getDate()}</span><span class="cdm">${mk}</span></button>`;
    }
    h += `<div class="cw ${w.key === curKey ? 'now' : ''} ${D.add(m, 6) < t ? 'pastw' : ''} ${hol ? 'hol' : ''}" ${w.key === curKey ? 'id="cw-now"' : ''}>
      <div class="cw-kw" style="--c:${wph ? wph.c : 'var(--line)'}" ${FERIEN.on ? `data-a="ferienWeek" data-week="${w.key}"` : `data-a="open" data-h="#/training/woche/${w.key}"`} title="${wph ? 'Wochenschwerpunkt: ' + esc(wph.l) : 'Woche planen'}"><b>KW ${w.week}</b></div>
      <div class="cw-days">${cells}</div>
</div>`;
    m = D.add(m, 7);
  }
  return h + `</div>`;
}

function phaseAlert(p, title, intro) {
  const open = tasksOf(p.id, 'meso').filter(x => !x.done);
  if (!open.length) return '';
  return `<div class="card alert"><h3>${esc(title)}</h3><div class="small mute">${esc(intro)}</div>
    <div class="list checks">${open.slice(0, 6).map(x => taskRow(x)).join('')}</div>
    ${open.length > 6 ? `<button class="link" data-a="open" data-h="#/saison/phase/${p.id}">Alle ${open.length} Aufgaben ansehen</button>` : ''}</div>`;
}
function viewPhase(pid) {
  const p = Store.get(pid); if (!p) return notFound();
  const t = D.today(), curKey = D.week(t).key;
  const meso = tasksOf(p.id, 'meso'), mikro = tasksOf(p.id, 'mikro');
  let h = `<div class="phasecard" style="--pc:${PHC[p.type]}"><div class="pc-eye">${MAKRO[p.makro]} · Mesozyklus</div>
    <div class="pc-title">${esc(p.label)}</div><div class="pc-sub">${D.long(p.start)} – ${D.long(p.end)} · KW ${D.week(p.start).week}–${D.week(p.end).week}</div></div>`;
  if (p.start <= t) h += `<button class="btn sm" style="margin-bottom:10px" data-a="zyBericht" data-id="${esc(p.id)}">${icon('edit')} Bericht zum Zyklus</button>`;
  h += sec(`Zyklusaufgaben (${meso.filter(x => x.done).length}/${meso.length})`, `<button class="link" data-a="addPtask" data-phase="${p.id}" data-mode="meso">+ Aufgabe</button>`);
  h += `<div class="card">${meso.length ? `<div class="list checks one">${meso.map(x => taskRow(x, { edit: true })).join('')}</div>` : '<div class="mute small">Noch keine Aufgaben.</div>'}</div>`;
  h += sec('Wochenaufgaben', `<button class="link" data-a="addPtask" data-phase="${p.id}" data-mode="mikro">+ Aufgabe</button>`);
  h += `<div class="card">
    <div class="list">${mikro.map(x => `<div class="li" data-a="editPtask" data-id="${esc(x.id)}"><div class="grow">${esc(x.title)}</div>${icon('edit', 'chev')}</div>`).join('') || '<div class="mute small">Keine.</div>'}</div></div>`;
  h += sec('Wochen');
  h += `<div class="card list">${weeksOf(p).map(w => {
    const games = weekGames(w.key), wd = weekData(w.key), dn = weekOver(w.key) ? mikro.length : Object.values(wd.tasks || {}).filter(Boolean).length;
    const planned = Object.values(wd.days || {}).filter(d => (d.topics || []).length || (d.exercises || []).length || (d.athletics || []).length).length, wph = GP[wd.phase];
    return `<div class="weekrow ${w.key === curKey ? 'now' : ''}" data-a="open" data-h="#/saison/woche/${w.key}"><div class="kw">KW ${w.week}</div>
      <div class="grow" style="min-width:0"><div class="small"><b>${D.short(w.monday)}–${D.short(D.add(w.monday, 6))}</b>${w.key === curKey ? ' · <b style="color:var(--accent)">aktuell</b>' : ''}</div>
      <div class="tiny mute ell">${games.length ? games.map(g => esc(g.opponent)).join(' · ') : 'kein Spiel'}</div>
      <div class="tiny mute">${wph ? `<b style="color:${wph.c}">${esc(wph.s)}</b> · ` : ''}Training: ${planned ? planned + ' Tage geplant' : '–'} · Wochenaufgaben ${dn}/${mikro.length}</div></div>${icon('chev', 'chev')}</div>`;
  }).join('')}</div>`;
  return { title: phaseName(p), back: true, html: h, actions: `<button class="iconbtn" data-a="editPhase" data-id="${p.id}" aria-label="Bearbeiten">${icon('edit')}</button>` };
}
function weekNav(key, base) {
  const mon = D.fromKey(key), prev = D.week(D.add(mon, -7)).key, next = D.week(D.add(mon, 7)).key, p = phaseAt(mon) || phaseAt(D.add(mon, 6));
  return `<div class="navweek"><button class="iconbtn" data-a="open" data-h="${base}${prev}" aria-label="Vorherige Woche">${icon('left')}</button>
    <div class="grow"><b>KW ${D.week(mon).week} · ${D.short(mon)}–${D.short(D.add(mon, 6))}</b><span class="small mute">${p ? esc(phaseName(p)) : 'keine Saisonphase'}</span></div>
    <button class="iconbtn" data-a="open" data-h="${base}${next}" aria-label="Nächste Woche">${icon('right')}</button></div>`;
}
// Saison → Woche: Überblick über alles, was in der Woche ansteht (Training nur lesen → Planung in der Trainingswoche)
function trainingMini(key, d, dd) {
  const bl = dayBlocks(dd).filter(b => (b.items || []).length || (b.k === 'video' && b.text));
  if (!bl.length) return '';
  return `<div class="tmini">${bl.map(b => { const T = tphOf(b.k), names = b.k === 'video' ? [esc(b.text)] : (b.items || []).map(it => { const x = Store.get(it.id); return x ? esc(b.k === 'ath' ? x.name : exName(x)) + (it.min ? ` <small>${esc(it.min)}′</small>` : '') : ''; }).filter(Boolean);
    return `<div class="tm-r" style="--bc:${T.c}"><b>${esc(T.l)}</b><span>${names.join(' · ')}</span>${b.who ? `<em style="--wc:${staffColor(b.who)}">${[b.who, ...(b.co || [])].map(firstName).map(esc).join(' + ')}</em>` : ''}</div>`; }).join('')}</div>`;
}
const tFocus = dd => [...(dd.topics || []).map(id => Store.data(id)?.title).filter(Boolean), ...(dd.fun ? ['Spaß'] : [])];
function viewWeek(key) {
  key = key || D.week(D.today()).key;
  const mon = D.fromKey(key), p = phaseAt(mon) || phaseAt(D.add(mon, 6)), w = weekData(key), wp = GP[w.phase], t = D.today(), days = weekDays(key), evs = weekEvents(key);
  const inf7 = [1, 2, 3, 4, 5, 6, 7].map(d => { const date = D.add(mon, d - 1), dd = (w.days || {})[d] || {}; return { d, date, dd, gs: gamesBetween(date, date), tr: days.includes(d) && !!p && !(isHoliday(date) && !trainingPlanned(dd)), ev: evs.filter(e => e.d === d) }; });
  if (!UI.wday || UI.wday.key !== key) { const td = inf7.find(x => x.date === t), f = td || inf7.find(x => x.gs.length || (x.tr && !x.dd.cancelled) || x.ev.length) || inf7[0]; UI.wday = { key, d: f.d }; }
  const X = inf7[UI.wday.d - 1], prev = D.week(D.add(mon, -7)).key, next = D.week(D.add(mon, 7)).key;
  let h = `<div class="card wk7"><div class="wk7-n"><button class="iconbtn" data-a="open" data-h="#/saison/woche/${prev}" aria-label="Vorherige Woche">${icon('left')}</button><div class="grow"><b>KW ${D.week(mon).week} · ${D.short(mon)}–${D.short(D.add(mon, 6))}</b><small>${p ? esc(phaseName(p)) : 'keine Saisonphase'}</small></div><button class="iconbtn" data-a="open" data-h="#/saison/woche/${next}" aria-label="Nächste Woche">${icon('right')}</button></div>
    <div class="wk7-s">${inf7.map(x => { const g = x.gs.find(q => !q.cancelled), tr = x.tr && !x.dd.cancelled, e = x.ev[0], c = g ? 'g' : tr ? 't' + (trainingPlanned(x.dd) ? '' : ' open') : e ? 'e' : '';
      return `<button class="w7 ${c} ${x.d === UI.wday.d ? 'on' : ''} ${x.date === t ? 'now' : ''}" ${e && !g && !tr ? `style="--tc:${termOf(e).c}"` : ''} data-a="wdaySet" data-week="${key}" data-d="${x.d}" aria-pressed="${x.d === UI.wday.d}"><span>${D.wd(x.date)}</span><b>${D.parse(x.date).getDate()}</b><em>${esc(g ? (hasRes(g) ? resText(g) : g.kickoff || '?') : tr ? trainTime(key, x.d) : e ? e.time || '•' : '–')}</em></button>`; }).join('')}</div></div>`;
  h += `<button class="wfoc" style="--c:${wp ? wp.c : '#8f8aa8'}" data-a="phasePick" data-week="${key}">${wp ? `<span class="phcode">${esc(wp.s)}</span>` : ''}<span class="grow"><small>Wochenschwerpunkt</small><b>${wp ? esc(wp.l) : 'wählen'}</b></span>${icon('chev', 'chev')}</button>`;
  const wdn = `${WD[X.d]}, ${D.short(X.date)}`; let any = false;
  for (const g of X.gs) { any = true; const o = outcome(g);
    h += `<div class="card dcard g" data-a="open" data-h="${gameHref(g)}"><div class="dc-h"><div class="grow"><small>${wdn}${g.type ? ' · ' + esc(g.type) : ''}${g.ha ? ' · ' + (g.ha === 'H' ? 'Heim' : 'Auswärts') : ''}</small><b>${esc(shortOpp(g.opponent))}</b></div><span class="tm">${g.cancelled ? 'abgesagt' : o ? esc(resText(g)) : g.kickoffU ? '?' : esc(g.kickoff || '')}</span></div>
      <div class="dc-b"><div class="kp3"><div><small>Treffen</small><b>${g.meetU ? '?' : esc(g.meet || '–')}</b></div><div><small>Trikot</small><b>${esc(g.kit || '–')}</b></div><div><small>Kader</small><b>${(g.squad || []).length}<i>/ ${setting().squadMax || 17}</i></b></div></div></div></div>`; }
  if (X.tr && X.dd.cancelled) { any = true; h += `<div class="card dcard f" data-a="tdayOpen" data-week="${key}" data-day="${X.d}"><div class="dc-h"><div class="grow"><small>${wdn}</small><b>Training abgesagt</b></div></div></div>`; }
  else if (X.tr) { any = true; const dd = X.dd, pl = trainingPlanned(dd), tf = tFocus(dd), min = dayBlocks(dd).reduce((q, b) => q + blockMin(b), 0), bl = dayBlocks(dd).filter(b => (b.items || []).length || (b.k === 'video' && b.text));
    h += `<div class="card dcard" data-a="tdayOpen" data-week="${key}" data-day="${X.d}"><div class="dc-h"><div class="grow"><small>${wdn}</small><b>Training</b></div><span class="tm">${esc(trainTime(key, X.d))}</span></div>
      <div class="dc-b"><div class="kp3" style="--kc:#48c4ae"><div><small>Thema</small><b>${esc(tf[0] || '–')}</b></div><div><small>Spieler</small><b>${dayPlayers(dd)}${spZu(spTid(X.date)) !== '' ? `<i>${spZu(spTid(X.date))}</i>` : ''}</b></div><div><small>Minuten</small><b>${min}<i>/ ${trainingDur(dd)}</i></b></div></div>
      ${pl ? `<div class="tflow">${bl.map(b => `<i style="flex:${blockMin(b) || 10};--bc:${tphOf(b.k).c}"></i>`).join('')}</div>${bl.flatMap(b => b.k === 'video' ? [{ n: b.text, b, m: b.min }] : b.items.map(it2 => { const q = Store.get(it2.id); return q ? { n: b.k === 'ath' ? q.name : exName(q), b, m: it2.min } : null; }).filter(Boolean)).map(r => `<div class="tfr" style="--bc:${tphOf(r.b.k).c}"><i></i><div class="grow"><b class="ell">${esc(r.n)}</b><small>${esc(tphOf(r.b.k).l)}${r.b.who ? ' · ' + [r.b.who, ...(r.b.co || [])].map(firstName).map(esc).join(' + ') : ''}</small></div>${r.m ? `<em>${esc(r.m)} Min</em>` : ''}</div>`).join('')}` : ''}
      <div class="two2 ${spConfBtn(key, X.d, dd, X.date) ? '' : 'one'}"><button class="btn" data-a="tdayOpen" data-week="${key}" data-day="${X.d}">${pl ? 'Bearbeiten' : 'Planen'}</button>${spConfBtn(key, X.d, dd, X.date)}</div></div></div>`; }
  for (const e of X.ev) { any = true; const T = termOf(e);
    h += `<div class="card dcard e" style="--tc:${T.c}" data-a="termEdit" data-week="${key}" data-id="${esc(e.id)}"><div class="dc-h"><div class="grow"><small>${wdn}${T.l !== termTitle(e) ? ' · ' + esc(T.l) : ''}</small><b>${esc(termTitle(e))}</b></div><span class="tm">${esc(e.time || '')}</span></div>${e.note ? `<div class="dc-b">${esc(e.note)}</div>` : ''}</div>`; }
  if (!any) h += `<div class="card dcard f" style="cursor:default"><div class="dc-h"><div class="grow"><small>${wdn}</small><b>Frei</b></div></div></div>`;
  h += `<button class="addbox" data-a="termNew" data-week="${key}">${icon('plus')}<span><b>Termin oder Event</b></span></button>`;
  if (p) h += sec('Wochenaufgaben') + `<div class="card">${weekTaskRows(p, key)}</div>`;
  h += sec('Notizen') + `<div class="card"><div class="f" style="margin:0"><textarea data-a="weekField" data-week="${key}" data-f="note" placeholder="Abwesenheiten, Besonderheiten …">${esc(w.note || '')}</textarea></div></div>`;
  return h;
}
// Termin anlegen/ändern – auch aus der Trainingswoche (dort zusätzlich „Zusatztraining“)
function termForm(key, ev = {}, opts = {}) {
  const mon = D.fromKey(key), isNew = !ev.id;
  const types = [...(opts.training ? [['training', 'Zusatztraining']] : []), ...Object.entries(TERM).map(([k, v]) => [k, v.l])];
  openForm({ title: isNew ? 'Termin eintragen' : 'Termin', value: { type: ev.type || opts.type || 'event', d: ev.d ? String(ev.d) : (opts.d || ''), time: ev.time || '', title: ev.title || '', note: ev.note || '' },
    top: `<div class="small mute" style="margin-bottom:10px">KW ${D.week(mon).week} · ${D.short(mon)}–${D.short(D.add(mon, 6))}. Steht danach in der Woche, in der Kabine und im Kalender.</div>`,
    fields: [{ k: 'type', l: 'Was?', t: 'seg', opts: types },
      { k: 'd', l: 'Tag', t: 'seg', opts: [1, 2, 3, 4, 5, 6, 7].map(d => [String(d), `${WD[d].slice(0, 2)} ${D.parse(D.add(mon, d - 1)).getDate()}.`]) },
      [{ k: 'time', l: 'Uhrzeit (optional)', t: 'time' }, { k: 'title', l: 'Titel (optional)', ph: 'z. B. Weihnachtsfeier' }],
      { k: 'note', l: 'Notiz', t: 'textarea' }],
    onSave: async v => {
      const d = +v.d; if (!d) return toast('Bitte einen Tag wählen');
      const w = { ...weekData(key) };
      if (v.type === 'training') { if (weekDays(key).includes(d)) return toast('An dem Tag ist schon Training'); w.extraDays = [...(w.extraDays || []), d]; }
      else { const e = { id: ev.id || uid('ev'), d, type: v.type, title: v.title, time: v.time, note: v.note }; w.events = [...(w.events || []).filter(x => x.id !== e.id), e]; }
      Store.put('week:' + key, 'week', w); await Sheet.close(); toast(isNew ? 'Eingetragen' : 'Gespeichert'); render();
    },
    onDelete: isNew ? null : async () => { if (!confirmDel('Termin')) return; const w = { ...weekData(key) }; w.events = (w.events || []).filter(e => e.id !== ev.id); Store.put('week:' + key, 'week', w); await Sheet.close(); render(); },
  });
}

// ───────────────────────── Spiele & Spieltag ─────────────────────────
function parseResult(r) { const m = /^\s*(\d+)\s*[:\-]\s*(\d+)\s*$/.exec(r || ''); return m ? [+m[1], +m[2]] : null; }
// LV-Spieltag (Version 2.4): mehrere Spiele an einem Tag = ein LV. lvday:<datum> { split (einzeln anzeigen), place (Gesamtplatz), norate (nicht werten) }
const lvd = d => Store.data('lvday:' + d) || {};
const dayGames = d => Store.all('game').filter(g => g.date === d && !g.cancelled && !g.tentative).sort(byDate);
const lvGroup = g => { if (!g || g.cancelled || g.tentative) return null; const gs = dayGames(g.date); return gs.length > 1 && !lvd(g.date).split ? gs : null; };
// „nicht werten“: zählt nicht in Formkurve, Bilanz und Tor-Statistik, braucht kein Ergebnis (z. B. Hallenturniere)
const noRate = g => !!(g.norate || (lvGroup(g) && lvd(g.date).norate));
const hasRes = g => !!(parseResult(g.result) || hasPlace(g) || (lvGroup(g) && +lvd(g.date).place > 0));
// Gewertete Spiele für Form & Bilanz: LV ohne Einzelergebnisse zählt einmal mit dem Gesamtplatz
function ratedGames(list) {
  const out = [], seen = new Set();
  for (const g of list) {
    if (g.cancelled || noRate(g)) continue;
    const grp = lvGroup(g);
    if (grp && !parseResult(g.result)) {
      if (seen.has(g.date)) continue; seen.add(g.date);
      const L = lvd(g.date);
      if (+L.place > 0 && !grp.some(x => parseResult(x.result))) out.push({ ...g, opponent: 'LV · ' + grp.map(x => shortOpp(x.opponent)).join(', '), type: 'LV', place: L.place, result: '', lvDate: g.date });
      continue;
    }
    if (outcome(g)) out.push(g);
  }
  return out;
}
const gameHref = g => g.lvDate || lvGroup(g) ? '#/spiele/lv/' + (g.lvDate || g.date) : '#/spiele/' + encodeURIComponent(g.id);
const OUT = { S: { l: 'Sieg', c: '#16a34a' }, U: { l: 'Unentschieden', c: '#d4a106' }, N: { l: 'Niederlage', c: '#dc2626' } };
// Offene Punkte eines Spiels: nach dem Spiel Ergebnis + nicht abgehakte Checkliste
function openItems(g) {
  if (g.cancelled || g.date >= D.today()) return 0;
  return (hasRes(g) || noRate(g) ? 0 : 1) + (g.date >= GT_START ? gtList(g).filter(x => x.t === 'post' && !gtDone(g, x)).length : 0);
}
const gameDone = g => g.cancelled || (g.date < D.today() && hasRes(g));
const needsResult = g => !g.cancelled && g.date < D.today() && !hasRes(g) && !noRate(g);
const shortOpp = s => (s || 'Spiel').replace(/\s*\((?:U\d+|F)\)/gi, '').replace(/\s+U1\d(\/\d)?(-\d)?\b/g, '').trim();
// ───────────── Spiele: Platzierungen, Formkurve mit Sprechblase, Startelf auf dem Feld (Version 1.3) ─────────────
const PLACE_TYPES = ['LV', 'Turnier'];
const hasPlace = g => PLACE_TYPES.includes(g.type) && +g.place > 0;
function outcome(g) {
  const r = parseResult(g.result);
  if (r) return r[0] > r[1] ? 'S' : r[0] < r[1] ? 'N' : 'U';
  if (hasPlace(g)) return +g.place === 1 ? 'S' : +g.place <= 4 ? 'U' : 'N';
  return null;
}
const resText = g => parseResult(g.result) ? g.result : hasPlace(g) ? `Platz ${g.place}` : '';
function formCurve(games) {
  const gs = ratedGames(games).sort(byDate);
  if (gs.length < 2) return '';
  const W = 390, H = 168, pad = 24, n = gs.length, top = 16, bot = 118;
  const x = i => pad + i * (W - 2 * pad) / (n - 1), fg = formNachGegner(), roll = formRoll(gs, fg), y = v => top + (3 - v) / 3 * (bot - top);
  const P = roll.map((v, i) => [x(i), y(v)]), line = softPath(P), full = `M0,${P[0][1].toFixed(1)}L${line.slice(1)}L${W},${P[n - 1][1].toFixed(1)}`;
  const tot = { S: 0, U: 0, N: 0 }; let gf = 0, ga = 0;
  for (const g of gs) { tot[outcome(g)]++; const r = parseResult(g.result); if (r) { gf += r[0]; ga += r[1]; } }
  const last5 = gs.slice(-5), bh = { S: 26, U: 15, N: 6 }, step = (W - 2 * pad) / (n - 1), bw = Math.min(13, step * .55), hw = Math.max(6, step);
  const col = { S: ['#8dfbbb', '#1fae63'], U: ['#ffe9a0', '#e0a411'], N: ['#ffb3ab', '#e5413a'] };
  formCurve.games = gs;
  return `<div class="card form formb" id="formcard"><div class="fb-h"><div class="grow"><small>Formkurve · letzte 5</small><div class="big">${roll[n - 1].toFixed(1).replace('.', ',')}<span>pro Spiel</span></div></div>
      <div><div class="fb-l5">${last5.map(g => `<span class="fdot" style="background:${OUT[outcome(g)].c}">${outcome(g)}</span>`).join('')}</div><button class="fb-g ${fg ? 'on' : ''}" data-a="formG" aria-pressed="${fg}">nach Gegnerstärke</button></div>${inf('Jeder Punkt ist ein Spiel: antippen zeigt Gegner und Ergebnis. Die Linie ist der Punkteschnitt der letzten 5 Spiele. Bei LV und Turnier zählt Platz 1 als Sieg, Platz 2 bis 4 als Remis. „Nach Gegnerstärke“ wertet nach dem Niveau des Vereins (NLZ bis Sonderliga): ein Sieg gegen Starke zählt mehr, eine Niederlage gegen ein NLZ kostet kaum etwas.')}</div>
    <svg viewBox="0 0 ${W} ${H}" class="curve" role="img" aria-label="Formkurve"><defs>
      <linearGradient id="fcl" gradientUnits="userSpaceOnUse" x1="0" y1="${top}" x2="0" y2="${bot}"><stop offset="0" stop-color="#69f5a5"/><stop offset=".45" stop-color="#ffe07a"/><stop offset="1" stop-color="#ff6f66"/></linearGradient>
      <linearGradient id="fca" gradientUnits="userSpaceOnUse" x1="0" y1="${top}" x2="0" y2="${bot + 8}"><stop offset="0" stop-color="#69f5a5" stop-opacity=".42"/><stop offset=".5" stop-color="#ffe07a" stop-opacity=".2"/><stop offset="1" stop-color="#ff6f66" stop-opacity="0"/></linearGradient>
      ${Object.entries(col).map(([k, c]) => `<linearGradient id="fb${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset="1" stop-color="${c[1]}"/></linearGradient>`).join('')}
      <filter id="fgl" x="-10%" y="-40%" width="120%" height="180%"><feGaussianBlur stdDeviation="5"/></filter></defs>
      <line x1="${pad}" x2="${W - pad}" y1="${y(1.5)}" y2="${y(1.5)}" class="mid"/>
      <path d="${full}L${W},${bot + 8}L0,${bot + 8}Z" fill="url(#fca)" stroke="none"/>
      <path d="${full}" fill="none" stroke="url(#fcl)" stroke-width="7" opacity=".5" filter="url(#fgl)"/><path d="${full}" fill="none" stroke="url(#fcl)" stroke-width="3.6" stroke-linecap="round"/>
      ${gs.map((g, i) => { const o = outcome(g), l = i === n - 1; return `${l ? `<circle cx="${x(i).toFixed(1)}" cy="${y(roll[i]).toFixed(1)}" r="12" fill="#fff" stroke="none" opacity=".22"/>` : ''}<circle cx="${x(i).toFixed(1)}" cy="${y(roll[i]).toFixed(1)}" r="${l ? 7 : 5}" fill="${col[o][1]}" stroke="#fff" stroke-width="${l ? 3 : 2.2}"/>
        <rect x="${(x(i) - bw / 2).toFixed(1)}" y="${160 - bh[o]}" width="${bw.toFixed(1)}" height="${bh[o]}" rx="${Math.min(4, bh[o] / 2)}" fill="url(#fb${o})" stroke="none"/>
        <rect class="hit" data-fi="${i}" x="${(x(i) - hw / 2).toFixed(1)}" y="0" width="${hw.toFixed(1)}" height="${H}" rx="8"/>`; }).join('')}
    </svg><div class="bubble" id="fbubble" hidden></div>
    <div class="fb-t"><div class="s"><b>${tot.S}</b><small>Siege</small></div><div class="u"><b>${tot.U}</b><small>Remis</small></div><div class="n"><b>${tot.N}</b><small>Verloren</small></div><div><b>${gf}</b><small>Tore</small></div><div><b>${ga}</b><small>Gegentore</small></div></div></div>`;
}
function showBubble(i, rectEl) {
  const g = (formCurve.games || [])[i], card = $('#formcard'), b = $('#fbubble'); if (!g || !card || !b) return;
  const o = outcome(g);
  b.innerHTML = `<div class="bb-d">${D.long(g.date)} ${D.parse(g.date).getFullYear()}${g.type ? ' · ' + esc(g.type) : ''}</div>
    <div class="bb-o">${esc(shortOpp(g.opponent))}${g.ha ? ` <span class="ha ${g.ha}">${g.ha}</span>` : ''}</div>
    <div class="bb-r" style="color:${OUT[o].c}">${esc(resText(g))} · ${OUT[o].l}</div><button class="link" data-a="open" data-h="${gameHref(g)}">${g.lvDate ? 'LV öffnen' : 'Spiel öffnen'}</button>`;
  b.hidden = false;
  const cr = card.getBoundingClientRect(), rr = rectEl.getBoundingClientRect();
  const cx = rr.left + rr.width / 2 - cr.left, bw = b.offsetWidth;
  b.style.left = Math.max(6, Math.min(cr.width - bw - 6, cx - bw / 2)) + 'px';
  b.style.top = (rr.top - cr.top + 4) + 'px';
  b.style.setProperty('--ax', (cx - Math.max(6, Math.min(cr.width - bw - 6, cx - bw / 2))) + 'px');
  $$('#formcard .hit').forEach(h => h.classList.toggle('on', h === rectEl));
}
document.addEventListener('pointerover', e => { const h = e.target.closest && e.target.closest('#formcard .hit'); if (h && e.pointerType === 'mouse') showBubble(+h.dataset.fi, h); });
// Sprechblase verschwindet, sobald die Maus das Spiel (oder die Blase) verlässt, und beim Scrollen
const hideBubble = () => { const b = $('#fbubble'); if (b && !b.hidden) { b.hidden = true; $$('#formcard .hit.on').forEach(h => h.classList.remove('on')); } };
document.addEventListener('pointerout', e => { if (e.pointerType !== 'mouse') return; const from = e.target.closest && e.target.closest('#formcard .hit, #fbubble'), to = e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('#formcard .hit, #fbubble');
  if (from && !to) hideBubble(); });
window.addEventListener('scroll', hideBubble, { passive: true });
document.addEventListener('click', e => {
  const h = e.target.closest && e.target.closest('#formcard .hit');
  if (h) { showBubble(+h.dataset.fi, h); return; }
  if (!e.target.closest || !e.target.closest('#fbubble')) { const b = $('#fbubble'); if (b) b.hidden = true; }
}, true);
// Platzierung per Drehrad (wie iOS-Wecker)
function placeSheet(g) {
  const cur = +g.place || 1, IH = 40;
  Sheet.open(`Platzierung · ${shortOpp(g.opponent)}`, `<div class="small mute" style="margin-bottom:10px">${D.long(g.date)} · ${esc(g.type)} – auf welchem Platz seid ihr gelandet?</div>
    <div class="wheelwrap"><div class="wheel" id="wheel">${Array.from({ length: 30 }, (_, i) => `<div class="wi" data-v="${i + 1}">${i + 1}. Platz</div>`).join('')}</div><div class="wheel-band"></div></div>
    <div class="small mute" style="margin-top:10px;text-align:center">Platz 1 zählt als Sieg, 2–4 als Unentschieden, ab 5 als Niederlage.</div>
    <label class="toggle" style="margin-top:14px"><input type="checkbox" id="pcx" ${g.cancelled ? 'checked' : ''}>Ist ausgefallen / abgesagt</label>
    <button class="link" data-a="resultScore" data-id="${esc(g.id)}" style="margin-top:6px">Stattdessen ein Spielergebnis eintragen</button>`,
    `<button class="btn primary" data-a="placeSave" data-id="${esc(g.id)}">Speichern</button>`,
    el => {
      const w = $('#wheel', el); w.scrollTop = (cur - 1) * IH;
      const mark = () => { const i = Math.round(w.scrollTop / IH); $$('.wi', w).forEach((d, j) => d.classList.toggle('on', j === i)); };
      mark(); w.addEventListener('scroll', () => requestAnimationFrame(mark));
      w.addEventListener('click', e => { const it = e.target.closest('.wi'); if (it) w.scrollTo({ top: (+it.dataset.v - 1) * IH, behavior: 'smooth' }); });
    });
}
function lvPlaceSheet(date) {
  const cur = +lvd(date).place || 1, IH = 40;
  Sheet.open(`Gesamtplatz · LV ${D.short(date)}`, `<div class="small mute" style="margin-bottom:10px">${D.long(date)} · Auf welchem Platz seid ihr insgesamt gelandet?</div>
    <div class="wheelwrap"><div class="wheel" id="wheel">${Array.from({ length: 30 }, (_, i) => `<div class="wi" data-v="${i + 1}">${i + 1}. Platz</div>`).join('')}</div><div class="wheel-band"></div></div>
    <button class="link" data-a="lvPlaceClear" data-d="${date}" style="margin-top:10px">Gesamtplatz entfernen</button>`,
    `<button class="btn primary" data-a="lvPlaceSave" data-d="${date}">Speichern</button>`,
    el => {
      const w = $('#wheel', el); w.scrollTop = (cur - 1) * IH;
      const mark = () => { const i = Math.round(w.scrollTop / IH); $$('.wi', w).forEach((d, j) => d.classList.toggle('on', j === i)); };
      mark(); w.addEventListener('scroll', () => requestAnimationFrame(mark));
      w.addEventListener('click', e => { const it = e.target.closest('.wi'); if (it) w.scrollTo({ top: (+it.dataset.v - 1) * IH, behavior: 'smooth' }); });
    });
}
function resultForm(g, forceScore) {
  if (lvGroup(g)) forceScore = true;
  if (!forceScore && PLACE_TYPES.includes(g.type) && !parseResult(g.result)) return placeSheet(g);
  const ls = (g.tl || []).some(e => e.t === 'goal') || liveOn(g) ? liveScore(g) : null, r = parseResult(g.result) || (ls ? [ls.f, ls.a] : ['', '']);
  openForm({
    title: `Ergebnis · ${g.opponent}`, value: { us: r[0], them: r[1] },
    top: `<div class="small mute" style="margin-bottom:12px">${D.long(g.date)} · ${g.ha === 'A' ? 'auswärts' : g.ha === 'H' ? 'zuhause' : ''} – aus unserer Sicht</div>`,
    fields: [[{ k: 'us', l: 'FC Hennef', t: 'number' }, { k: 'them', l: shortOpp(g.opponent), t: 'number' }],
      { k: 'cancelled', l: 'Spiel ist ausgefallen / abgesagt', t: 'toggle' }],
    onSave: async v => {
      if (v.cancelled) { Store.patch(g.id, 'game', { cancelled: true, result: '' }); }
      else { if (v.us === '' || v.them === '') return toast('Bitte beide Tore eintragen'); Store.patch(g.id, 'game', { result: `${v.us}:${v.them}`, cancelled: false, ...(liveOn(g) ? { live: { ...g.live, st: 'done', acc: liveMs(g) } } : {}), ...(!g.goals && ls && ls.f === +v.us && ls.a === +v.them ? { goals: liveResult(g).goals } : {}) }); }
      await Sheet.close(); toast('Gespeichert'); render();
      if (!v.cancelled && (+v.us || +v.them)) { UI.gf = null; goalsForm(g.id); }
      else if (!v.cancelled) nachTore(g.id);
    },
  });
}
// Wie sind Tore und Gegentore gefallen? (nach Spielphase)
const GOAL_F = [['EBB', 'B+', 'aus Ballbesitz'], ['UBG', 'U+', 'nach Ballgewinn'], ['STD', 'S', 'Standard'], ['X', '?', 'Sonstiges']];
const GOAL_A = [['GBB', 'B−', 'gegn. Ballbesitz'], ['UBV', 'U−', 'nach Ballverlust'], ['STD', 'S', 'Standard'], ['X', '!', 'Fehler/Sonstiges']];
function goalsForm(gid) {
  const g = Store.get(gid), r = parseResult(g.result); if (!r) return toast('Erst das Ergebnis eintragen');
  const d = UI.gf && UI.gf.id === gid ? UI.gf : (UI.gf = { id: gid, f: { ...((g.goals || {}).f || {}) }, a: { ...((g.goals || {}).a || {}) } });
  const sum = o => Object.values(o).reduce((x, y) => x + (+y || 0), 0);
  const block = (side, list, tot, title) => `<div class="gfb"><div class="gfh"><b>${title}</b><span class="${sum(d[side]) === tot ? 'ok' : ''}">${sum(d[side])} / ${tot}</span></div>
    ${list.map(([k, s2, l]) => `<div class="gfr"><span class="gfc">${s2}</span><span class="grow">${l}</span><button class="iconbtn" data-a="gfAdj" data-side="${side}" data-k="${k}" data-d="-1">−</button><b>${d[side][k] || 0}</b><button class="iconbtn" data-a="gfAdj" data-side="${side}" data-k="${k}" data-d="1">+</button></div>`).join('')}</div>`;
  Sheet.open(`Tore · ${shortOpp(g.opponent)} ${esc(resText(g))}`, `<div class="infr">${inf(`In welcher Spielphase sind die Tore gefallen? Daraus kommt der Vorschlag für die nächste Trainingswoche.`)}</div>
    ${block('f', GOAL_F, +r[0], 'Unsere Tore')}${block('a', GOAL_A, +r[1], 'Gegentore')}`, `<button class="btn" data-a="sheetClose">Später</button><button class="btn primary" data-a="gfSave">Speichern</button>`);
}
function goalStats(games) {
  const gs = games.filter(g => g.goals && !g.cancelled && !noRate(g) && zaehlt(g.date)), f = {}, a = {};
  for (const g of gs) { for (const [k, v] of Object.entries(g.goals.f || {})) f[k] = (f[k] || 0) + v; for (const [k, v] of Object.entries(g.goals.a || {})) a[k] = (a[k] || 0) + v; }
  if (!gs.length) return '';
  const sum = o => Object.values(o).reduce((x, y) => x + y, 0), row = (list, o, cls) => { const mx = Math.max(...Object.values(o), 1); return list.filter(([k]) => o[k]).sort((x, y) => (o[y[0]] || 0) - (o[x[0]] || 0)).map(([k, s2, l]) => `<div class="gsr ${cls}" title="${l}"><span class="gfc" style="--c:${(GP[k] || { c: '#7b7793' }).c}">${s2}</span><span class="gsb"><i style="width:${o[k] / mx * 100}%"></i></span><b>${o[k]}</b></div>`).join(''); };
  return `<div class="card gstats"><h3><span class="grow">Tore nach Spielphase</span><span class="tiny mute">${cap(gs.length, 'Spiel', 'Spiele')}</span>${inf([...GOAL_F, ...GOAL_A.filter(x => !GOAL_F.some(y => y[1] === x[1]))].map(([, s2, l]) => `<b>${s2}</b> ${l}`).join('<br>'))}</h3>
    <div class="gs2"><div><div class="gs-t"><span>So treffen wir</span><b>${sum(f)}</b></div>${row(GOAL_F, f, 'for') || '<div class="tiny mute">–</div>'}</div><div><div class="gs-t"><span>So kassieren wir</span><b>${sum(a)}</b></div>${row(GOAL_A, a, 'kg') || '<div class="tiny mute">–</div>'}</div></div></div>`;
}
// Tore und Gegentore je Zyklus oder Monat, jeweils mit der häufigsten Spielphase
function goalTrend(games) {
  const gs = games.filter(g => g.goals && !g.cancelled && !noRate(g) && zaehlt(g.date)), mo = UI.gsMo, G = new Map(); if (gs.length < 2) return '';
  for (const g of [...gs].sort(byDate)) { const p = phaseAt(g.date), k = mo ? g.date.slice(0, 7) : p ? p.id : '-', o = G.get(k) || { l: mo ? D.parse(g.date).toLocaleDateString('de-DE', { month: 'long' }) : p ? p.label : 'ohne Zyklus', n: 0, f: {}, a: {} }; o.n++; for (const s of ['f', 'a']) for (const [x, v] of Object.entries(g.goals[s] || {})) o[s][x] = (o[s][x] || 0) + v; G.set(k, o); }
  const top = (o, list) => { const e = Object.entries(o).filter(([k, v]) => k !== 'X' && v).sort((a, b) => b[1] - a[1])[0], d = e && list.find(x => x[0] === e[0]); return d ? `<b>${e[1]}×</b> ${d[2]}` : '–'; }, sum = o => Object.values(o).reduce((x, y) => x + y, 0);
  return `<div class="card list gtrend"><div class="row"><b class="grow">Tore je ${mo ? 'Monat' : 'Zyklus'}</b><button class="link sm" data-a="gsMode">je ${mo ? 'Zyklus' : 'Monat'}</button></div>${[...G.values()].reverse().map(o => `<div class="li"><div class="grow"><div class="t">${esc(o.l)} <span class="tiny mute">${cap(o.n, 'Spiel', 'Spiele')}</span></div><div class="s">Tore meist: ${top(o.f, GOAL_F)}</div><div class="s">Gegentore meist: ${top(o.a, GOAL_A)}</div></div><b class="gtv">${sum(o.f)}:${sum(o.a)}</b></div>`).join('')}</div>`;
}
// Vorschlag Wochenschwerpunkt: Wechsel erst, wenn dasselbe in zwei der letzten drei Spiele auffiel, sonst zwei bis drei Wochen dranbleiben
const SP_WOCHEN = 3;
function weekSuggest(key) {
  const mon = D.fromKey(key), rs = fokusSuggest(mon) || mpSuggest(mon); if (rs) return rs;
  const l = Store.all('game').filter(x => !x.cancelled && x.date < mon && D.diff(x.date, mon) <= 42 && (x.goals || x.refl)).sort(byDate).slice(-5), n = {}, jungs = {}; for (const p of players()) { const q = ipAkt(p.id), th = q && thVon(q.ba); if (th) for (const k of th.ph) if (GP_MAIN.includes(k) || k === 'STD') jungs[k] = (jungs[k] || 0) + 1; }
  for (const g of l) { const a = (g.goals || {}).a || {}, s = new Set([...Object.keys(a).filter(k => a[k] && GP[k]), ...REFLQ.filter(q => q[2] && (g.refl || {})[q[0]] && g.refl[q[0]] <= 2).map(q => q[2])]); for (const k of s) { const o = n[k] ||= { k, n: 0, t: 0 }; o.n++; o.t += a[k] || 0; } }
  const o = Object.values(n).filter(x => x.n >= 2).sort((a, b) => b.n - a.n || b.t - a.t || (jungs[b.k] || 0) - (jungs[a.k] || 0))[0]; if (o) return { ph: o.k, why: `fiel in ${o.n} der letzten ${l.length} Spiele auf${jungs[o.k] >= 3 ? `, ${jungs[o.k]} Jungs arbeiten gerade daran` : ''}` };
  let ph = '', w = 0; for (let i = 1; i <= 5; i++) { const p = weekData(D.week(D.add(mon, -7 * i)).key).phase; if (!p || p === 'FREI') { if (w) break; continue; } if (!GP_MAIN.includes(p) && p !== 'STD') break; if (ph && p !== ph) break; ph = p; w++; }
  return ph && w < SP_WOCHEN ? { ph, why: `Schwerpunkt bleibt, das wäre Woche ${w + 1}` } : null;
}
// Startelf auf dem Spielfeld: Bank unten, Spieler aufs Feld ziehen
const SPOTS = [[50, 90], [16, 70], [38, 75], [62, 75], [84, 70], [50, 58], [30, 45], [70, 45], [16, 24], [50, 16], [84, 24]];
function lineupOf(g) {
  const lu = { ...(g.lineup || {}) };
  for (const id of g.start11 || []) if (!lu[id]) { const s = freeSpot(lu, Store.data(id)); lu[id] = { x: s[0], y: s[1] }; }
  for (const id of Object.keys(lu)) if (!Store.items.has(id)) delete lu[id];
  return lu;
}
function freeSpot(lu, p) {
  const taken = Object.values(lu), free = s => !taken.some(t => Math.hypot(t.x - s[0], t.y - s[1]) < 9);
  if (p && p.group === 'TW' && free(SPOTS[0])) return SPOTS[0];
  return SPOTS.slice(1).find(free) || SPOTS.find(free) || [50, 50];
}
function lineupSheet(gid) {
  const g = Store.get(gid); if (!g) return;
  const lu = lineupOf(g), on = Object.keys(lu);
  const pool = ((g.squad || []).length ? g.squad : players().map(p => p.id)).filter(id => Store.items.has(id));
  const bench = pool.filter(id => !on.includes(id)).map(id => Store.get(id)).sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group) || tierIdx(a) - tierIdx(b) || byName(a, b));
  const tok = (p, cls, st = '') => `<span class="ltok ${cls}" data-ltok="${esc(p.id)}" style="--tc:${tierOf(p.tier).c};${st}">${esc(p.short || p.name)}${p.number ? `<i>${esc(p.number)}</i>` : ''}</span>`;
  Sheet.open(`Startelf · ${shortOpp(g.opponent)}`, `<div class="row small" style="margin-bottom:8px"><b class="grow">${on.length}/11 auf dem Feld</b><button class="link" data-a="kvOpen" data-id="${esc(gid)}">Vorschlag</button><button class="link" data-a="luClear" data-id="${esc(gid)}">Leeren</button></div>
    ${pmStartelf(g, on)}<div class="lpitch" id="lpitch" data-gid="${esc(gid)}"><i class="lp-half"></i><i class="lp-circle"></i><i class="lp-box t"></i><i class="lp-box b"></i>
      ${on.map(id => { const p = Store.get(id); return p ? tok(p, 'onp', `left:${lu[id].x}%;top:${lu[id].y}%`) : ''; }).join('')}</div>
    <div class="benchlab small mute">Bank · ${bench.length} ${(g.squad || []).length ? 'aus dem Kader' : '(noch kein Kader gewählt – alle Spieler)'}</div>
    <div class="bench" id="bench">${bench.map(p => tok(p, 'onb')).join('') || '<span class="tiny mute">Alle Spieler stehen auf dem Feld.</span>'}</div>
    <div class="infr">${inf(`Spieler aufs Feld ziehen · antippen setzt ihn automatisch ein · auf dem Feld antippen oder zurück auf die Bank ziehen = raus.`)}</div>`,
    `${on.length ? `<button class="btn" data-a="luBoard" data-id="${esc(gid)}">${icon('board')} Auf die Taktiktafel</button>` : ''}<button class="btn primary" data-a="sheetClose">Fertig</button>`);
}
function saveLineup(gid, lu) {
  Store.patch(gid, 'game', { lineup: lu, start11: Object.keys(lu) });
  lineupSheet(gid); render();
}
const LDrag = { el: null, id: null, start: null, active: false, ghost: null, fromPitch: false };
document.addEventListener('pointerdown', e => {
  const el = e.target.closest && e.target.closest('[data-ltok]'); if (!el) return;
  e.preventDefault();
  Object.assign(LDrag, { el, id: el.dataset.ltok, start: [e.clientX, e.clientY], active: false, fromPitch: el.classList.contains('onp') });
});
document.addEventListener('pointermove', e => {
  if (!LDrag.el) return;
  if (!LDrag.active && Math.hypot(e.clientX - LDrag.start[0], e.clientY - LDrag.start[1]) > 6) {
    LDrag.active = true; LDrag.el.classList.add('lifted');
    const g = LDrag.el.cloneNode(true); g.className = 'ltok ghost'; document.body.appendChild(g); LDrag.ghost = g;
  }
  if (LDrag.active) { e.preventDefault(); LDrag.ghost.style.left = e.clientX + 'px'; LDrag.ghost.style.top = e.clientY + 'px'; }
});
document.addEventListener('pointerup', e => {
  if (!LDrag.el) return;
  const { id, active, fromPitch } = LDrag, pitch = $('#lpitch');
  if (LDrag.ghost) LDrag.ghost.remove();
  LDrag.el.classList.remove('lifted');
  Object.assign(LDrag, { el: null, ghost: null, active: false });
  if (!pitch) return;
  const gid = pitch.dataset.gid, g = Store.get(gid), lu = lineupOf(g);
  if (!active) { // Antippen
    if (fromPitch) delete lu[id];
    else { if (Object.keys(lu).length >= 11) return toast('Es stehen schon 11 auf dem Feld'); const s = freeSpot(lu, Store.data(id)); lu[id] = { x: s[0], y: s[1] }; }
    return saveLineup(gid, lu);
  }
  const r = pitch.getBoundingClientRect();
  const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  if (inside) {
    if (!lu[id] && Object.keys(lu).length >= 11) return toast('Es stehen schon 11 auf dem Feld');
    lu[id] = { x: Math.round(Math.max(6, Math.min(94, (e.clientX - r.left) / r.width * 100))), y: Math.round(Math.max(4, Math.min(96, (e.clientY - r.top) / r.height * 100))) };
  } else if (fromPitch) delete lu[id];
  else return;
  saveLineup(gid, lu);
});
document.addEventListener('pointercancel', () => { if (LDrag.ghost) LDrag.ghost.remove(); if (LDrag.el) LDrag.el.classList.remove('lifted'); Object.assign(LDrag, { el: null, ghost: null, active: false }); });
function gameTile(g) {
  const o = outcome(g), open = openItems(g), up = !g.cancelled && g.date >= D.today();
  const days = up ? D.diff(D.today(), g.date) : null;
  const nr = noRate(g);
  return `<div class="gtile ${o && !nr ? 'o' + o : ''} ${nr ? 'nr' : ''} ${g.cancelled ? 'cx' : ''} ${up ? 'up' : ''}" data-a="open" data-h="#/spiele/${encodeURIComponent(g.id)}">
    ${open ? `<span class="nbadge">${open}</span>` : ''}
    <div class="gd">${D.wd(g.date)} ${D.parse(g.date).getDate()}.${g.ha ? ` <span class="ha ${g.ha}">${g.ha}</span>` : ''}</div>
    <div class="go">${esc(shortOpp(g.opponent))}</div>
    <div class="gr">${g.cancelled ? 'abgesagt' : o ? esc(resText(g)) : up ? (g.kickoff ? esc(g.kickoff) : days === 0 ? 'heute' : 'in ' + days + ' T.') : nr ? 'ohne Wertung' : 'Ergebnis?'}</div>
    <div class="gt">${esc(g.type || '')}${g.important ? ' ⭐' : ''}</div></div>`;
}
// LV-Kachel: alle Spiele eines Tages zusammen
function lvSummary(date) {
  const gs = dayGames(date), L = lvd(date), rs = gs.map(g => parseResult(g.result)).filter(Boolean);
  const tot = { S: 0, U: 0, N: 0 }; let gf = 0, ga = 0; gs.forEach(g => { const r = parseResult(g.result); if (r) { tot[outcome(g)]++; gf += r[0]; ga += r[1]; } });
  return { gs, L, rs, tot, gf, ga, o: +L.place > 0 ? (+L.place === 1 ? 'S' : +L.place <= 4 ? 'U' : 'N') : rs.length ? (tot.S > tot.N ? 'S' : tot.N > tot.S ? 'N' : 'U') : null };
}
function lvTile(date) {
  const s = lvSummary(date), up = date >= D.today(), nr = !!s.L.norate, open = s.gs.reduce((n, g) => n + openItems(g), 0);
  const res = +s.L.place > 0 ? `Platz ${s.L.place}` : s.rs.length ? `${s.tot.S}S ${s.tot.U}U ${s.tot.N}N` : '';
  return `<div class="gtile lvt ${s.o && !nr ? 'o' + s.o : ''} ${nr ? 'nr' : ''} ${up ? 'up' : ''}" data-a="open" data-h="#/spiele/lv/${date}">
    ${open ? `<span class="nbadge">${open}</span>` : ''}
    <div class="gd">${D.wd(date)} ${D.parse(date).getDate()}.</div>
    <div class="go">LV · ${s.gs.length} Spiele</div>
    <div class="gr">${res ? esc(res) : up ? (s.gs[0].kickoff ? esc(s.gs[0].kickoff) : 'in ' + D.diff(D.today(), date) + ' T.') : nr ? 'ohne Wertung' : 'Ergebnis?'}</div>
    <div class="gt">${esc(s.gs.map(g => shortOpp(g.opponent)).join(' · '))}</div></div>`;
}
// LV-Spieltag: alle Spiele des Tages, Ergebnis + Tore je Spiel, Gesamtplatz, nicht werten, einzeln anzeigen
function viewLvDay(date) {
  const s = lvSummary(date), L = s.L; if (!s.gs.length) return notFound();
  const g0 = s.gs[0], past = date <= D.today();
  let h = `<div class="card ${s.o && !L.norate ? 'o' + s.o : ''}" style="${s.o && !L.norate ? `border-left:5px solid ${OUT[s.o].c}` : L.norate ? 'border-left:5px solid #9ca3af' : ''}">
    <div style="font-size:21px;font-weight:800">Leistungsvergleich</div>
    <div class="small mute">${D.long(date)} ${D.parse(date).getFullYear()} · ${cap(s.gs.length, 'Spiel', 'Spiele')}${g0.venue ? ' · ' + esc(g0.venue) : ''}</div>
    ${+L.place > 0 ? `<div class="bigres" style="color:${L.norate ? '#6b7280' : OUT[s.o].c}">Platz ${esc(L.place)} <span>${L.norate ? 'ohne Wertung' : 'gesamt'}</span></div>` : ''}
    ${s.rs.length ? `<div class="small" style="margin-top:6px"><b>${s.tot.S} S · ${s.tot.U} U · ${s.tot.N} N</b> · Tore ${s.gf}:${s.ga}</div>` : ''}
    <div class="row" style="margin-top:10px;gap:6px;flex-wrap:wrap">${past ? `<button class="btn sm primary" data-a="lvPlace" data-d="${date}">${+L.place > 0 ? 'Gesamtplatz ändern' : 'Gesamtplatz eintragen'}</button>` : ''}
      <button class="btn sm" data-a="lvSplit" data-d="${date}">Einzeln anzeigen</button>${date >= D.today() ? `<button class="btn sm" data-a="zvOpen" data-id="${esc(g0.id)}">Zeiten verschieben</button>` : ''}</div>
    <label class="toggle" style="margin-top:12px"><input type="checkbox" data-a="lvNoRate" data-d="${date}" ${L.norate ? 'checked' : ''}>Nicht werten (zählt nicht in Formkurve und Statistik, z. B. Hallenturnier)</label></div>`;
  h += ttLink(date, date >= D.today());
  h += sec('Spiele');
  h += `<div class="card list">${s.gs.map(g => { const r = parseResult(g.result), o = outcome(g);
    return `<div class="li lvrow"><div class="grow" data-a="open" data-h="#/spiele/${encodeURIComponent(g.id)}"><div class="t ell">${esc(g.opponent || 'Spiel')}</div>
      <div class="s">${g.kickoff ? esc(g.kickoff) + ' · ' : ''}${esc(g.type || '')}${g.goals && r ? ' · Tore ' + GOAL_F.filter(([k]) => (g.goals.f || {})[k]).map(([k, s2]) => s2 + ' ' + g.goals.f[k]).join(' ') + ' | Gegentore ' + GOAL_A.filter(([k]) => (g.goals.a || {})[k]).map(([k, s2]) => s2 + ' ' + g.goals.a[k]).join(' ') : ''}</div></div>
      ${r ? `<b class="lvres" style="color:${L.norate ? '#6b7280' : OUT[o].c}" data-a="lvResult" data-id="${esc(g.id)}">${esc(g.result)}</b>` : past ? `<button class="btn sm" data-a="lvResult" data-id="${esc(g.id)}">Ergebnis</button>` : ''}
      ${r && (r[0] || r[1]) ? `<button class="iconbtn" data-a="goalsEdit" data-id="${esc(g.id)}" aria-label="Tore nach Spielphase" title="Tore nach Spielphase">⚽</button>` : ''}</div>`; }).join('')}</div>`;
  h += `<div class="infr">${inf(`Ergebnisse je Spiel und Gesamtplatz gehen beide. Mit Einzelergebnissen zählt jedes Spiel einzeln in der Formkurve, sonst zählt der LV einmal mit dem Gesamtplatz.`)}</div>`;
  h += sec('Spieltag') + `<div class="card list"><div class="li" data-a="open" data-h="#/spiele/${encodeURIComponent(g0.id)}"><div class="grow"><div class="t">Kader, Startelf, Vorbereitung & Checkliste</div><div class="s">${esc(prepStatus(g0))}</div></div>${icon('chev', 'chev')}</div></div>`;
  return { title: 'LV · ' + D.short(date), back: true, html: h };
}
const spieleSeg = cur => `<div class="seg sub4">${[['all', 'Alle'], ['next', 'Kommend'], ['past', 'Gespielt']].map(([v, l]) => `<button class="${cur === v ? 'on' : ''}" data-a="gWhen" data-v="${v}">${l}</button>`).join('')}<button class="${cur === 'tests' ? 'on' : ''}" data-a="open" data-h="#/saison/spiele/tests">Testspielplanung</button></div>`;
function viewSpiele(parts) {
  if (parts[0] === 'lv' && parts[1]) return viewLvDay(parts[1]);
  if (parts[0] === 'turnier') return viewTurnier(parts[1]);
  if (parts[0] === 'naechstes') { const g = upNext(); if (g) return lvGroup(g) ? viewLvDay(g.date) : viewGame(g.id);
    return { title: 'Nächstes Spiel', back: true, html: `<div class="card"><h3>Kein Spiel geplant</h3><p class="small mute">Sobald ein Spiel eingetragen ist, steht hier immer das nächste.</p><button class="btn primary" data-a="newGame">Spiel eintragen</button></div>` }; }
  if (parts[0]) return viewGame(parts[0]);
  const t = D.today(), f = UI.games;
  let all = Store.all('game').sort(byDate);
  if (f.type) all = all.filter(g => (g.type || '') === f.type);
  const todo = all.filter(needsResult);
  let games = f.when === 'next' ? all.filter(g => !gameDone(g) && g.date >= t) : f.when === 'past' ? all.filter(g => g.date < t).reverse() : all;
  let h = spieleSeg(f.when);
  h += `<div class="chips"><button class="chip ${f.type ? '' : 'on'}" data-a="gType" data-v="" title="Alle Spielarten">Alle</button>${GTYPES.map(x => `<button class="chip ${f.type === x ? 'on' : ''}" data-a="gType" data-v="${x}">${x}</button>`).join('')}</div>`;
  h += formCurve(all.filter(g => g.date < t));
  { const cl = Store.all('club'), cb = cl.filter(c => anyTeamStat(c, 'pending')).length, dn = cl.filter(c => anyTeamStat(c, 'fix')).length;
    h += goalStats(all.filter(g => g.date < t)) + goalTrend(all.filter(g => g.date < t)) + spKurven(all.filter(g => g.date < t));
    h += `<div class="row" style="justify-content:flex-end;margin:0 4px 8px"><button class="link" data-a="newGame">+ Spiel eintragen</button></div>`; }
  if (todo.length) h += `<div class="card alert"><h3><span class="grow">Ergebnis eintragen</span><span class="nbadge static">${todo.length}</span></h3>
    <div class="list">${todo.map(g => `<div class="li" data-a="quickResult" data-id="${esc(g.id)}"><div class="grow"><div class="t ell">${esc(g.opponent)}</div><div class="s">${D.long(g.date)} · ${esc(g.type || 'Spiel')}</div></div><span class="link">Eintragen</span></div>`).join('')}</div></div>`;
  if (!games.length) h += '<div class="empty">Keine Spiele für diese Auswahl.</div>';
  let month = null;
  const qs = f.when === 'past' || (f.type && f.type !== 'Test') ? [] : slots().filter(x => x.date >= t);
  const lvSeen = new Set();
  const items = [...games.filter(g => { if (!lvGroup(g)) return true; if (lvSeen.has(g.date)) return false; lvSeen.add(g.date); return true; }).map(g => ({ d: g.date, g, lv: !!lvGroup(g) })), ...qs.map(q => ({ d: q.date, q }))];
  if (f.when !== 'past') items.sort((a, b) => a.d.localeCompare(b.d));
  for (const it of items) {
    const m = D.month(it.d);
    if (m !== month) { if (month) h += '</div>'; h += sec(m) + '<div class="gtiles">'; month = m; }
    h += it.lv ? lvTile(it.d) : it.g ? gameTile(it.g) :`<div class="gtile up qtile" data-a="open" data-h="#/tests/termine"><div class="gd">${D.wd(it.d)} ${D.parse(it.d).getDate()}.</div><div class="go">???</div><div class="gr">Gegner?</div><div class="gt">offen</div></div>`;
  }
  if (month) h += '</div>';
  h += `<div class="legend" style="margin:12px 4px">${Object.values(OUT).map(o => `<span><span class="dot" style="background:${o.c};width:9px;height:9px"></span> ${o.l}</span>`).join('')}<span><span class="nbadge static">1</span> offen</span></div>`;
  return { title: 'Spiele', html: h, fab: 'newGame' };
}
function prepStatus(g) {
  const pr = gamePrep(g);
  return `Kader ${(g.squad || []).length}/${setting().squadMax || 17} · Spieltag ${pr.n}/${pr.of}`;
}
const playerName = id => Store.data(id)?.short || Store.data(id)?.name || '?';
function startWarnings(g) {
  if (!g.important || !(g.start11 || []).length) return [];
  const prev = Store.all('game').filter(x => x.important && x.id !== g.id && x.date < g.date && (x.start11 || []).length).sort(byDate).slice(-2);
  if (prev.length < 2) return [];
  return g.start11.filter(p => prev.every(x => x.start11.includes(p)));
}
function viewGame(id) {
  const g = Store.get(id); if (!g) return notFound();
  const club = findClub(g.opponent), up = !g.cancelled && g.date >= D.today(), eid = esc(id);
  const prep = g.prep || {}, s = setting(), o = outcome(g), sq = g.squad || [], st0 = g.start11 || []; let nrT = '';
  const lvl = club && teamOf(club, gameJg(g)).level ? (LEVELS.find(l => l.k === teamOf(club, gameJg(g)).level)?.l || teamOf(club, gameJg(g)).level) + ' · ' + uOf(gameJg(g)) : club ? uOf(gameJg(g)) : '';
  let h = `<div class="ghero ${o && !noRate(g) ? 'o' + o : ''}"><div class="gh-t"><div class="grow"><small>${g.tentative ? 'KW ' + D.week(g.date).week + ' · Tag noch offen' : D.long(g.date)}${g.alt ? ' · evtl. ' + D.long(g.alt) : ''}${g.type ? ' · ' + esc(g.type) : ''}${g.ha ? ' · ' + (g.ha === 'H' ? 'Heim' : 'Auswärts') : ''}</small><div class="op">${esc(shortOpp(g.opponent))}</div></div>
      ${o ? `<div class="bigres">${esc(resText(g))}</div>` : g.cancelled ? '' : g.kickoffU ? '<div class="ko">?</div>' : g.kickoff ? `<div class="ko">${esc(g.kickoff)}</div>` : ''}</div>
    ${g.cancelled || g.important || lvl || g.source ? `<div class="badges">${g.cancelled ? badge('abgesagt') : ''}${g.important ? badge('★ wichtiges Spiel') : ''}${lvl ? badge(lvl) : ''}${g.source ? badge('fussball.de') : ''}</div>` : ''}
    <div class="kp3"><button data-a="editGame" data-id="${eid}"><small>Treffen</small><b>${g.meetU ? '?' : esc(g.meet || '–')}</b></button><button data-a="setKit" data-id="${eid}" data-v="${g.kit === 'rot' ? 'schwarz' : 'rot'}" aria-label="Trikotsatz wechseln"><small>Trikot</small><b>${g.kit ? `<i style="display:inline-block;width:13px;height:13px;border-radius:4px;margin:0 6px 0 0;vertical-align:-1px;box-shadow:0 0 0 1.5px rgba(255,255,255,.7);background:${g.kit === 'rot' ? '#d8342f' : '#1d1a29'}"></i>${esc(g.kit)}` : '–'}</b></button><button data-a="pickSquad" data-id="${eid}"><small>Kader</small><b>${sq.length}<i>/ ${s.squadMax || 17}</i></b></button></div>
    ${g.venue ? `<div class="gh-n"><a href="${mapsUrl(g.venue)}" target="_blank" rel="noopener">${esc(g.venue)} ↗</a></div>` : ''}${g.note ? `<div class="gh-n">${esc(g.note)}</div>` : ''}</div>`;
  const act = (a, ic, l, cls = '') => `<button class="${cls}" data-a="${a}" data-id="${eid}">${icon(ic)}<span>${l}</span></button>`;
  h += `<div class="gacts">${up ? act('kvOpen', 'trophy', 'Vorschlag') + act('waText', 'chat', 'WhatsApp') + act('gameIcs', 'cal', 'Kalender') + (g.date > D.today() ? act('liveDemo', 'play', 'Live-Probe') : act('liveOpen', 'play', 'Live', 'hot'))
    : act('quickResult', 'trophy', o ? 'Ergebnis' : 'Ergebnis', o ? '' : 'hot') + act('goalsEdit', 'spiele', 'Tore') + act('subsEdit', 'users', 'Wechsel') + act('editGame', 'edit', 'Spieldaten')}</div>`;
  let selten = ''; // selten gebraucht: steht unter „Mehr zum Spiel“
  if (up) selten += `<div class="row" style="gap:8px;margin-bottom:10px"><button class="btn sm grow" style="justify-content:center" data-a="editGame" data-id="${eid}">${icon('edit')} Spieldaten</button><button class="btn sm grow" style="justify-content:center" data-a="likeLast" data-id="${eid}">wie letztes ${({ Liga: 'Ligaspiel', Test: 'Testspiel', LV: 'LV', Turnier: 'Turnier' })[g.type] || 'Spiel'}</button></div>`;
  if (up && !g.tentative) selten += `<button class="btn sm" style="width:100%;justify-content:center;margin:-2px 0 10px" data-a="zvOpen" data-id="${eid}">${icon('clock')} Zeiten verschieben</button>`;
  if (!g.cancelled && !g.tentative && (PLACE_TYPES.includes(g.type) || lvGroup(g))) h += ttLink(g.date, up);
  { const grp = lvGroup(g), others = g.cancelled ? [] : dayGames(g.date);
    if (grp) h += `<div class="linkrow lvlink" data-a="open" data-h="#/spiele/lv/${g.date}"><span class="grow"><b>Teil des LV am ${D.short(g.date)}</b> · ${cap(grp.length, 'Spiel', 'Spiele')} – Gesamtplatz & alle Ergebnisse</span>${icon('chev', 'chev')}</div>`;
    if (!grp && others.length > 1) h += `<div class="linkrow" data-a="lvJoin" data-d="${g.date}"><span class="grow">${cap(others.length, 'Spiel', 'Spiele')} an diesem Tag – <b>als LV zusammenfassen</b></span>${icon('chev', 'chev')}</div>`;
    if (!grp) nrT = `<label class="toggle nrtoggle"><input type="checkbox" data-a="gNoRate" data-id="${esc(id)}" ${g.norate ? 'checked' : ''}>Nicht werten</label>`; }
  if (needsResult(g)) h += `<div class="linkrow" data-a="quickResult" data-id="${eid}"><span class="grow"><b>Ergebnis</b> eintragen</span>${icon('chev', 'chev')}</div>`;
  if (parseResult(g.result) && (!PLACE_TYPES.includes(g.type) || lvGroup(g))) h += `<div class="linkrow" data-a="goalsEdit" data-id="${esc(id)}"><span class="grow">${g.goals ? `Tore: ${GOAL_F.filter(([k]) => (g.goals.f || {})[k]).map(([k, s2]) => s2 + ' ' + g.goals.f[k]).join(' · ') || '–'} &nbsp;|&nbsp; Gegentore: ${GOAL_A.filter(([k]) => (g.goals.a || {})[k]).map(([k, s2]) => s2 + ' ' + g.goals.a[k]).join(' · ') || '–'}` : '<b>Wie sind die Tore gefallen?</b> eintragen'}</span>${icon('chev', 'chev')}</div>`;
  if (werMoeglich(g)) { if (hasRes(g) || g.wer || g.date < D.today()) h += werZeile(g); } else if (g.date <= D.today() && (g.squad || []).length && !g.cancelled) h += `<div class="linkrow" data-a="subsEdit" data-id="${esc(id)}"><span class="grow">${(g.subs || []).length ? `<b>Wechsel:</b> ${cap(g.subs.length, 'Wechsel', 'Wechsel')} · Spielzeiten verteilt` : (g.start11 || []).length ? '<b>Wechsel eintragen</b> – damit die Spielzeiten stimmen' : '<b>Wechsel & Spielzeiten</b> – erst Startelf aufstellen'}</span>${icon('chev', 'chev')}</div>`;
  h += gameLiveCard(g);
  if (!g.cancelled) { const v = vidOf(g), n = (v.scenes || []).length, past = g.date <= D.today(), z = `<div class="linkrow" data-a="open" data-h="#/mehr/video/${encodeURIComponent(id)}"><span class="grow"><b>${past ? 'Videoanalyse' : 'Gegner-Video'}</b> · ${past ? (n ? cap(n, 'Szene', 'Szenen') + (v.done ? ' · besprochen ✓' : '') : v.url ? 'Aufnahme da, noch keine Szenen' : 'Veo-Link eintragen') : v.opp ? 'Link ist eingetragen' : 'Link eintragen'}</span>${icon('chev', 'chev')}</div>`; if (v.url || v.opp || n) h += z; else selten += z; }

  h += spZaehlZeile({ ...g, id }) + spErsteKarte({ ...g, id });
  const squad = sq, start = st0, warn = startWarnings(g), lu = lineupOf(g), on = Object.keys(lu), bank = squad.filter(x => !on.includes(x) && !start.includes(x));
  h += sec('Startelf', `${g.allDone ? '<span class="okmark">✓</span> ' : ''}<span class="tiny">${start.length}/11</span><button class="link" data-a="pickStart" data-id="${esc(id)}">Aufstellen</button>`);
  h += `<div class="card" style="padding:10px 12px 12px"><div class="lpv" style="margin-top:0" data-a="pickStart" data-id="${esc(id)}"><i style="left:-2px;right:-2px;top:50%;border-width:2px 0 0"></i><i style="left:39%;top:50%;width:22%;aspect-ratio:1;border-radius:50%;transform:translateY(-50%)"></i><i style="left:25%;right:25%;height:15%;top:-2px"></i><i style="left:25%;right:25%;height:15%;bottom:-2px"></i>
      ${on.map(x => { const q = Store.get(x); return q ? `<div class="tk" style="left:${lu[x].x}%;top:${Math.min(91, lu[x].y)}%;--tc:${tierOf(q.tier).c}"><b>${esc(q.number || '')}</b><span>${esc(q.short || q.name)}</span></div>` : ''; }).join('')}${on.length ? '' : '<div style="position:absolute;inset:0;display:grid;place-items:center;color:#fff;font-weight:800">Aufstellen</div>'}</div>
    <div class="row" style="margin-top:11px"><b class="grow">Bank · ${bank.length}</b><button class="link" data-a="pickSquad" data-id="${esc(id)}">Kader wählen</button></div>
    <div>${bank.map(p => `<span class="pill">${esc(playerName(p))}</span>`).join('') || '<span class="mute small">–</span>'}</div>
    ${warn.length ? `<div class="warnbox">Drittes wichtiges Spiel in Folge in der Startelf: ${warn.map(p => esc(playerName(p))).join(', ')}</div>` : ''}</div>`;
  h += nkKarte({ ...g, id }) + roKarte({ ...g, id });
  h += mpKarte({ ...g, id }) + sdtZeile({ ...g, id }) + kbZeile({ ...g, id }) + frageKarte({ ...g, id }) + aufSpiel({ ...g, id });
  h += gameTasks(g);
  h += `<button class="alldonebtn ${g.allDone ? 'on' : ''}" data-a="gameAllDone" data-id="${esc(id)}">${g.allDone ? '✓ Alles erledigt – Spieltag abgehakt' : 'Alles abhaken'}</button>`;
  // Vor dem Spiel zählt nur, was oben steht. Lob und Reflexion kommen nach vorn, sobald das Ergebnis da ist oder der Tag vorbei
  const nach = hasRes(g) || g.date < D.today(), oben = h; h = nrT;
  if (!/offen|\?\?\?/i.test(g.opponent || '')) h += sec('Gegner') + oppTeaser(g);
  h += sec('Spielvorbereitung', `${g.allDone ? '<span class="okmark">✓</span> ' : ''}<button class="link" data-a="editPrep" data-id="${esc(id)}">Bearbeiten</button>`);
  const pr = [['Formation', prep.formation],
    ['Pressing', prep.pressing], ['Motivation', prep.motivation]].filter(x => x[1]);
  const st = [['Ecken links', prep.cornerL], ['Ecken rechts', prep.cornerR], ['Freistoß links', prep.fkL], ['Freistoß rechts', prep.fkR], ['Elfmeter', prep.penalty], ['Einwürfe', prep.throwin]].filter(x => x[1]);
  h += `<div class="card tap" data-a="editPrep" data-id="${esc(id)}">${pr.length || st.length ? `<dl class="kv">${pr.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
    ${st.length ? `<div class="sub">Standards</div><dl class="kv">${st.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` : ''}` : '<div class="mute small">Antippen zum Ausfüllen</div>'}</div>`;

  const wkKey = D.week(g.date).key, before = Store.all('game').filter(x => x.id !== g.id && !x.cancelled && x.date < g.date && sameClub(x.opponent, g.opponent)).sort(byDate).reverse();
  // Reflexion (früher Nachbereitung): was lief gut, was nehmen wir mit ins Training
  const unten = h; h = '';
  if (g.date <= D.today() && !g.cancelled && ((g.squad || []).length || players().length)) { const lob = g.lob || {}, ids = ((g.squad || []).length ? g.squad : players().map(p => p.id)).filter(x => Store.items.has(x));
    h += sec('Lob für Spieler', inf('Kurz notieren, was ein Spieler gut gemacht hat. Steht danach im Spielerprofil unter „Einsatz“ und hilft beim nächsten Gespräch.')) + `<div class="card"><div class="att-chips">${ids.map(x => `<button class="attc pk ${lob[x] ? 'best' : ''}" data-a="lobEdit" data-id="${esc(id)}" data-p="${esc(x)}">${lob[x] ? '★ ' : ''}${esc(playerName(x))}</button>`).join('')}</div>${Object.keys(lob).filter(x => Store.items.has(x) && lob[x]).map(x => `<div class="small loz"><b>${esc(playerName(x))}:</b> ${esc(lob[x])}</div>`).join('')}</div>`; }
  const lob = h; h = carsCard({ ...g, id });
  { const nl = noteList('gid', id); if (nl) h += `<div class="card">${nl.replace('margin-top:14px', 'margin-top:0')}</div>`; }
  const fahrt = h; h = fadenSpiel({ ...g, id }) + sec('Reflexion') + `<div class="card refl">${reflRows(g, id)}<div style="height:12px"></div><div class="f"><label>Was lief gut?</label><textarea data-a="gameField" data-id="${esc(id)}" data-f="review" placeholder="z. B. mutiges Aufbauspiel, gutes Gegenpressing">${esc(g.review || '')}</textarea></div>
    <div class="f" style="margin:0"><label>Was nehmen wir mit ins Training?</label><textarea data-a="gameField" data-id="${esc(id)}" data-f="reviewTrain" placeholder="z. B. Restverteidigung bei Ecken üben">${esc(g.reviewTrain || '')}</textarea></div></div>`;
  const refl = h; h = '';
  const tile = (attrs, ic, t, s2) => `<button class="lnk" ${attrs}><span class="lnk-i">${icon(ic)}</span><b>${t}</b><small>${s2}</small></button>`;
  h += sec('Verknüpft') + `<div class="lnkgrid">${tile(`data-a="open" data-h="#/training/woche/${wkKey}"`, 'training', 'Training', `KW ${D.week(g.date).week}`)}
    ${tile(`data-a="open" data-h="#/saison/woche/${wkKey}"`, 'saison', 'Woche', esc((phaseAt(g.date) || {}).label || '–'))}
    ${club ? tile(`data-a="openClub" data-id="${esc(club.id)}"`, 'tests', 'Verein', esc(shortOpp(club.name))) : tile(`data-a="clubFromGame" data-id="${esc(id)}"`, 'plus', 'Verein', 'anlegen')}
    ${before.map(x => tile(`data-a="open" data-h="${gameHref(x)}"`, 'spiele', hasRes(x) ? esc(resText(x)) : 'Spiel', `${D.short(x.date)} · ${esc(x.type || '')}`)).join('')}</div>`;
  h = oben + (nach ? lob + refl : '') + `<div class="spmehr">${mehr('spiel', 'Mehr zum Spiel', selten + unten + (nach ? '' : lob) + fahrt + (nach ? '' : refl) + h, 'Gegner, Vorbereitung, Fahrten')}</div>`;
  return { title: g.opponent || 'Spiel', back: true, html: h };
}
// Spieltag im Spiel: Aufgaben nach Zeitpunkt, je mit Trainer (Standard aus dem Trainerteam, antippen wechselt)
const gtRow = (g, x, opts = {}) => { const done = gtDone(g, x), skip = (g.gskip || {})[x.k], id = esc(g.id);
  return `<div class="gtrow ${done ? 'done' : ''}">${check(done, x.l, `data-a="gtask" data-id="${id}" data-k="${x.k}"`, esc(skip ? x.skip : x.s || ''))}
    <div class="gtr-r">${x.act && !done ? `<button class="link sm" data-a="${x.act}" data-id="${id}">${{ gSnacks: 'Einteilen', gMat: 'Einteilen', gRoles: 'Verteilen', gOpp: 'Notieren', pickSquad: 'Kader', gMatShare: 'Teilen' }[x.act] || 'Öffnen'}</button>` : ''}
    ${x.skip && !done ? `<button class="link sm mute" data-a="gSkip" data-id="${id}" data-k="${x.k}">${esc(x.skip)}</button>` : ''}
    ${x.k.startsWith('x:') && !opts.snz ? `<button class="iconbtn" data-a="gtXDel" data-id="${id}" data-k="${esc(x.k)}" aria-label="Aufgabe löschen">${icon('trash')}</button>` : ''}${coaches().length && !opts.noWho ? whoChip(gtWho(g, x.k), `data-a="gtWho" data-id="${id}" data-k="${x.k}"`) : ''}${opts.snz ? snzBtn(opts.snz) : ''}</div></div>`; };
function gameTasks(g) {
  const list = gtList(g), done = list.filter(x => gtDone(g, x)).length, lt = lastTrainBefore(g), id = esc(g.id), opp = g.opp || {};
  let h = sec(`Spieltag · ${done}/${list.length}`, `${g.date >= GT_START ? '' : '<span class="tiny">ältere Spiele: ohne Erinnerung</span>'}<button class="link" data-a="gtX" data-id="${id}">+ Aufgabe</button>`);
  h += `<div class="card gtcard">`; let first = 0;
  for (const t of ['set', 'pre', 'eve', 'meet', 'post']) {
    const xs = list.filter(x => x.t === t); if (!xs.length && t !== 'meet') continue;
    const when = t === 'pre' ? ` · ${D.long(lt)}` : t === 'eve' ? ` · ${D.long(lt)}` : t === 'meet' ? ` · ${D.long(g.date)}${g.meet && !g.meetU ? ' ' + esc(g.meet) : ''}` : '';
const dn = xs.filter(x => gtDone(g, x)).length, all = xs.length && dn === xs.length, key = g.id + t, op = UI.gto && UI.gto.has(key) ? true : UI.gto && UI.gto.has('-' + key) ? false : !all && !first; if (op) first = 1;
    h += `<details class="gtd" data-gto="${esc(key)}" ${op ? 'open' : ''}><summary><span class="ring ${all ? 'full' : ''}" style="--p:${xs.length ? dn / xs.length * 100 : 0}">${all ? '✓' : xs.length - dn}</span><span class="grow"><b>${GT_T[t]}</b><small>${when.replace(/^ · /, '') || (xs.length ? `${dn} von ${xs.length}` : '')}</small></span>${icon('chev', 'chev')}</summary><div class="list checks">${xs.map(x => gtRow(g, x)).join('')}</div>`;
    if (t === 'pre') {
      if (Object.values(opp).some(Boolean)) h += `<div class="oppinfo">${[['kit', 'Trikots Gegner'], ['pitch', 'Platz'], ['half', 'Aufwärmen'], ['cabin', 'Kabine']].filter(([k]) => opp[k]).map(([k, l]) => `<span><small>${l}</small>${esc(opp[k])}</span>`).join('')}</div>`;
      if ((g.matBy && Object.values(g.matBy).some(Boolean)) || (g.snacks || []).length) h += `<div class="oppinfo">${(g.snacks || []).length ? `<span><small>Verpflegung</small>${esc(g.snacks.map(playerName).join(', '))}</span>` : ''}${Object.entries(g.matBy || {}).filter(([, v]) => v).map(([k, v]) => `<span><small>${esc(GMAT.find(m => m[0] === k)?.[1] || k)}</small>${esc(playerName(v))}</span>`).join('')}</div>`;
    }
    if (t === 'meet') h += `<div class="gt-h"><span class="grow">Im Spiel · wer macht was?</span></div><div class="rolegrid">${GROLES.map(([k, l]) => `<div class="rolec"><small>${esc(l)}</small>${coaches().length ? whoChip(roleWho(g, k), `data-a="roleWho" data-id="${id}" data-k="${k}"`, 'offen') : '<span class="tiny mute">Trainerteam anlegen</span>'}</div>`).join('')}</div>`;
    h += '</details>';
  }
  return h + `</div>`;
}
document.addEventListener('toggle', e => { const k = e.target.dataset && e.target.dataset.gto; if (!k) return; const S = UI.gto || (UI.gto = new Set()); S.delete(k); S.delete('-' + k); S.add(e.target.open ? k : '-' + k); }, true);
// Material fürs Spiel: wer nimmt was mit
const GMAT = [['baelle', 'Ballsack'], ['leibchen', 'Leibchen'], ['huetchen', 'Hütchen'], ['tafel', 'Taktiktafel'], ['wasser', 'Trinkflaschen / Kiste'], ['erstehilfe', 'Erste-Hilfe-Tasche']];
function gMatSheet(gid) {
  const g = Store.get(gid), pool = ((g.squad || []).length ? g.squad : players().map(p => p.id)).filter(id => Store.items.has(id)).map(id => Store.get(id)).sort(byName);
  openForm({ title: `Material · ${shortOpp(g.opponent)}`, value: { ...(g.matBy || {}) },
    top: `<div class="small mute" style="margin-bottom:10px">Wer nimmt was zum Spiel mit? ${(g.squad || []).length ? 'Auswahl aus dem Kader.' : 'Noch kein Kader – alle Spieler.'}</div>`,
    fields: GMAT.map(([k, l]) => ({ k, l, t: 'select', opts: [['', '–'], ...pool.map(p => [p.id, (p.short || p.name) + (p.number ? ' #' + p.number : '')])] })),
    onSave: async v => { Store.patch(gid, 'game', { matBy: v, checks: { ...(g.checks || {}), material: true } }); await Sheet.close(); toast('Eingeteilt ✓'); render(); } });
}
// ── Spielzeiten (Version 3.0): Startelf + Wechsel → Minuten je Spieler ──
const gameLen = g => +g.len || (PLACE_TYPES.includes(g.type) ? 30 : +setting().gameLen || 70);
function minutesOf(g) {
  const len = gameLen(g), mins = {}, st = (g.start11 || []).filter(id => Store.items.has(id)), sq = (g.squad || []).filter(id => Store.items.has(id));
  // Vom Turniertag übernommen: gemessene Minuten gehen vor der Schätzung
  if (g.mins && !(g.subs || []).length) return { mins: Object.fromEntries(Object.entries(g.mins).filter(([id]) => Store.items.has(id))), est: !!g.wer, len: +g.minsLen || len, start: st };
  if (st.length) {
    const on = {}; st.forEach(id => on[id] = 0);
    for (const x of (g.subs || []).slice().sort((a, b) => a.min - b.min)) { if (x.out in on) { mins[x.out] = (mins[x.out] || 0) + x.min - on[x.out]; delete on[x.out]; } if (x.in) on[x.in] = x.min; }
    for (const [id, since] of Object.entries(on)) mins[id] = (mins[id] || 0) + len - since;
    for (const id of sq) if (!(id in mins)) mins[id] = 0;
    return { mins, est: !(g.subs || []).length && sq.length > st.length, len, start: st };
  }
  if (sq.length) { const each = Math.round(len * Math.min(11, sq.length) / sq.length); sq.forEach(id => mins[id] = each); return { mins, est: true, len, start: [] }; }
  return { mins, est: false, len, start: [] };
}
// Sind die Minuten bekannt? Startelf ohne Wechsel sagt nichts über die Bank, ein Kader ohne Startelf gar nichts
const minDa = g => !!(g.mins || (g.subs || []).length || ((g.start11 || []).length && (g.squad || []).length && g.squad.every(id => g.start11.includes(id))));
function subsSheet(gid) {
  const g = Store.get(gid); if (!g) return;
  const st = (g.start11 || []).filter(id => Store.items.has(id)), sq = (g.squad || []).filter(id => Store.items.has(id)), len = gameLen(g), subs = (g.subs || []).slice().sort((a, b) => a.min - b.min);
  if (!st.length) return Sheet.open(`Wechsel · ${shortOpp(g.opponent)}`, `<div class="mute small">Für die Spielzeiten braucht es erst die Startelf. Danach hier die Wechsel mit Minute eintragen.</div>`, `<button class="btn primary" data-a="pickStart" data-id="${esc(gid)}">Startelf aufstellen</button>`);
  const on = new Set(st); for (const x of subs) { on.delete(x.out); if (x.in) on.add(x.in); }
  const bench = sq.filter(id => !on.has(id)), m = minutesOf(g).mins, nm = id => esc(playerName(id));
  Sheet.open(`Wechsel · ${shortOpp(g.opponent)}`, `<div class="row small" style="margin-bottom:8px"><span class="grow mute">Spieldauer</span><span class="stepper smini"><button data-a="subLen" data-id="${esc(gid)}" data-d="-5">−</button><b>${len}′</b><button data-a="subLen" data-id="${esc(gid)}" data-d="5">+</button></span></div>
    <div class="card list">${subs.map((x, i) => `<div class="li subrow"><b class="submin">${x.min}′</b><div class="grow"><span class="sub-out">↓ ${nm(x.out)}</span> <span class="sub-in">↑ ${nm(x.in)}</span></div><button class="iconbtn" data-a="subDel" data-id="${esc(gid)}" data-i="${i}" aria-label="Wechsel löschen">${icon('trash')}</button></div>`).join('') || '<div class="mute small">Noch keine Wechsel.</div>'}</div>
    <div class="sub">Wechsel hinzufügen</div><div class="subadd"><label class="minf"><input id="sub-min" type="number" min="1" max="${len - 1}" inputmode="numeric" value="${UI.subMin || ''}" placeholder="Min"><span>′</span></label>
      <select id="sub-out"><option value="">↓ raus</option>${[...on].map(id => `<option value="${esc(id)}">${nm(id)}</option>`).join('')}</select>
      <select id="sub-in"><option value="">↑ rein</option>${bench.map(id => `<option value="${esc(id)}">${nm(id)}</option>`).join('')}</select>
      <button class="btn primary sm" data-a="subAdd" data-id="${esc(gid)}">+</button></div>
    <div class="sub">Spielzeiten</div><div class="mingrid">${sq.slice().sort((a, b) => (m[b] || 0) - (m[a] || 0)).map(id => `<span class="${st.includes(id) ? 'st' : ''}"><b>${m[id] || 0}′</b>${nm(id)}</span>`).join('')}</div>
    <div class="infr">${inf(`Fett umrandet = Startelf. Die Minuten landen im Spielerprofil unter „Einsatz“ (pro Woche).`)}</div>`,
    `<button class="btn primary" data-a="sheetClose">Fertig</button>`);
}
// Einsatz eines Spielers: Minuten pro Woche seit Saisonstart
function einsatzPlayer(pid) {
  const t = D.today(), ps = phases(), start = ps.length ? ps[0].start : `${seasonY()}-07-01`;
  const games = Store.all('game').filter(g => !g.cancelled && g.date >= start && zaehlt(g.date) && g.date < t && ((g.squad || []).length || (g.start11 || []).length)).sort(byDate);
  const rows = games.map(g => { const r = minutesOf(g); return { g, min: r.mins[pid], in: pid in r.mins, start: r.start.includes(pid), hs: r.start.length > 0, est: r.est, unb: !r.start.includes(pid) && !minDa(g), len: r.len }; });
  const mine = rows.filter(r => r.in), tot = mine.reduce((x, r) => x + (r.min || 0), 0), st = mine.filter(r => r.start).length;
  const weeks = []; for (let m = D.week(start).monday; m <= t; m = D.add(m, 7)) weeks.push(D.week(m));
  const wk = weeks.map(w => { const rs = rows.filter(r => D.week(r.g.date).key === w.key); return { w, team: rs.length, min: rs.reduce((x, r) => x + (r.min || 0), 0), est: rs.some(r => r.in && r.est), n: rs.filter(r => r.in).length }; });
  const teamWeeks = wk.filter(x => x.team).length;
  let b = `<div class="dvp-avg ein"><div style="--gc:#55468a"><b>${tot}</b><span>Minuten</span></div><div style="--gc:#0e7490"><b>${mine.length}<small>/${rows.length}</small></b><span>im Kader</span></div><div style="--gc:#15803d"><b>${st}</b><span>Startelf</span></div><div style="--gc:#b45309"><b>${teamWeeks ? Math.round(tot / teamWeeks) : 0}</b><span>⌀ Min/Woche</span></div></div>`;
  if (!rows.length) return b + `<div class="mute small" style="margin-top:10px">Noch keine Spiele mit Kader oder Startelf${statVon() ? ` seit ${D.long(statVon())}` : ' seit dem Sommer'}.</div>`;
  // Verlaufskurve: Minuten pro Woche (nicht summiert)
  const W = 320, H = 130, px = 26, py = 10, n = wk.length, mx = Math.max(90, ...wk.map(x => x.min)), hi = Math.ceil(mx / 30) * 30;
  const x = i => px + (n < 2 ? 0 : i * (W - px - 8) / (n - 1)), y = v => py + (hi - v) / hi * (H - 2 * py - 14);
  const pts = wk.map((q, i) => ({ q, i })).filter(o => o.q.team);
  const path = pts.map((o, j) => `${j ? 'L' : 'M'}${x(o.i).toFixed(1)},${y(o.q.min).toFixed(1)}`).join(' ');
  const grid = []; for (let v = 0; v <= hi; v += hi > 120 ? 60 : 30) grid.push(`<line x1="${px}" x2="${W - 8}" y1="${y(v)}" y2="${y(v)}" class="dc-g"/><text x="${px - 5}" y="${y(v) + 3}" class="dc-t" text-anchor="end">${v}</text>`);
  const months = []; let lm = -1; wk.forEach((q, i) => { const mo = D.parse(q.w.monday).getMonth(); if (mo !== lm) { lm = mo; months.push(`<text x="${x(i)}" y="${H - 2}" class="dc-t" text-anchor="middle">${D.parse(q.w.monday).toLocaleDateString('de-DE', { month: 'short' })}</text>`); } });
  b += `<div class="devchart"><div class="dv-gh" style="margin-top:12px">Spielzeit pro Woche seit ${esc(D.full(start))}</div>
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Spielzeit pro Woche">${grid.join('')}${months.join('')}
      ${pts.map(o => `<rect x="${(x(o.i) - 3).toFixed(1)}" y="${y(o.q.min).toFixed(1)}" width="6" height="${(y(0) - y(o.q.min)).toFixed(1)}" rx="2" fill="#55468a" opacity="${o.q.est ? .25 : .14}"/>`).join('')}
      <path d="${path}" fill="none" stroke="#55468a" stroke-width="2.4" stroke-linejoin="round"/>
      ${pts.map(o => `<circle cx="${x(o.i).toFixed(1)}" cy="${y(o.q.min).toFixed(1)}" r="${o.q.n > 1 ? 3.6 : 2.6}" fill="${o.q.est ? 'var(--card)' : '#55468a'}" stroke="#55468a" stroke-width="1.6"><title>KW ${o.q.w.week}: ${o.q.min} Min${o.q.n > 1 ? ' · ' + o.q.n + ' Spiele' : ''}${o.q.est ? ' (geschätzt)' : ''}</title></circle>`).join('')}</svg>
    <div class="legend"><span>Linie = Minuten je Woche (2 Spiele am Wochenende zählen zusammen)</span><span>○ und ≈ = ungefähr (geschätzt)</span></div></div>`;
  const lo = games.filter(g => (g.lob || {})[pid]).reverse(); if (lo.length) b += `<div class="dv-gh" style="margin-top:14px">Lob aus Spielen</div><div class="list einrows">${lo.slice(0, 8).map(g => `<div class="li"><div class="grow"><div class="t">★ ${esc(g.lob[pid])}</div><div class="s">${esc(shortOpp(g.opponent))} · ${D.long(g.date)}</div></div></div>`).join('')}</div>`;
  b += `<div class="dv-gh" style="margin-top:14px">Spiele</div><div class="list einrows">${mine.slice().reverse().map(r => `<div class="li" data-a="openGameFromSheet" data-h="${gameHref(r.g)}"><div class="grow"><div class="t">${esc(shortOpp(r.g.opponent))}</div><div class="s">${D.long(r.g.date)} · ${esc(r.g.type || 'Spiel')}${!r.hs ? ' · im Kader' : r.start ? ' · Startelf' : ' · Bank'}</div></div><b class="einmin ${r.est ? 'est' : ''}">${r.unb ? '?' : `${r.est ? '≈ ' : ''}${r.min || 0}′`}</b></div>`).join('')}</div>`;
  return b;
}
function gameForm(g = {}, isNew) {
  openForm({
    title: isNew ? 'Neues Spiel' : 'Spieldaten', value: { ...g, oppJg: gameJg(g) },
    fields: [
      { k: 'opponent', l: 'Gegner', auto: isNew },
      ...(TEAM === 'u14' ? [{ k: 'oppJg', l: 'Gegner-Jahrgang', t: 'seg', opts: JGS.map(j => [j, uOf(j)]) }] : []),
      [{ k: 'date', l: 'Datum', t: 'date' }, { k: 'result', l: 'Ergebnis (wir : Gegner)', ph: 'z. B. 3:1' }],
      [{ k: 'kickoff', l: 'Anstoß', t: 'timeu' }, { k: 'meet', l: 'Treffen', t: 'timeu' }],
      { k: 'ha', l: 'Heim / Auswärts', t: 'seg', opts: [['H', 'Heim'], ['A', 'Auswärts'], ['', 'offen']] },
      { k: 'type', l: 'Art', t: 'seg', opts: GTYPES.map(x => [x, x]) },
      [{ k: 'venue', l: 'Ort / Platz' }, { k: 'place', l: 'Platzierung (LV/Turnier)', t: 'number' }],
      { k: 'len', l: 'Spieldauer in Minuten (leer = Standard)', t: 'number', ph: String(setting().gameLen || 70) },
      { k: 'kit', l: 'Trikots', t: 'seg', opts: [['rot', 'rot'], ['schwarz', 'schwarz'], ['', 'offen']] },
      { k: 'important', l: 'Wichtiges Spiel', t: 'toggle' },
      { k: 'cancelled', l: 'Spiel abgesagt', t: 'toggle' },
      { k: 'tentative', l: 'Tag steht noch nicht fest', t: 'toggle' },
      { k: 'note', l: 'Notiz', t: 'textarea' }],
    onSave: async v => {
      if (!v.date) return toast('Bitte ein Datum wählen');
      if (v.result && !parseResult(v.result)) return toast('Ergebnis bitte als „3:1“ eintragen');
      const id = g.id || uid('game');
      Store.put(id, 'game', { ...(Store.data(id) || {}), ...v });
      await Sheet.close();
      if (isNew) go('#/spiele/' + encodeURIComponent(id)); else render();
    },
    onDelete: isNew ? null : async () => { if (!confirmDel('Spiel')) return; Store.remove(g.id); await Sheet.close(); go('#/spiele'); },
  });
}
// ───────────────────────── Kader ─────────────────────────
const players = () => Store.all('player').sort(byName);
// Mannschaftsteil aus der Stammposition: ★ beste Position > meiste Stammpositionen > eingetragener Mannschaftsteil
const PGRP = { Tor: 'TW', Abwehr: 'Abwehr', Mittelfeld: 'Mittelfeld', Angriff: 'Sturm' };
function pgroup(p) {
  if (p.best && posvOf(p.best) && (p.posv || {})[p.best]) return PGRP[posvOf(p.best).g];
  const st = POSV.filter(P => (p.posv || {})[P.k] === 1); if (!st.length) return p.group || '';
  const cnt = {}; st.forEach(P => { const g = PGRP[P.g]; cnt[g] = (cnt[g] || 0) + 1; });
  const mx = Math.max(...Object.values(cnt)), c = GROUPS.filter(g => cnt[g] === mx);
  return c.includes(p.group) ? p.group : c[0];
}
const tierIdx = p => { const i = TIER_RANK.indexOf(p.tier || ''); return i < 0 ? 9 : i; };
function posChips(p, max = 6) {
  const e = Object.entries(p.posv || {}).sort((a, b) => a[1] - b[1] || POSV.findIndex(x => x.k === a[0]) - POSV.findIndex(x => x.k === b[0]));
  return e.slice(0, max).map(([k, l]) => `<span class="pos l${l}">${posvOf(k)?.l || k}</span>`).join(' ') + (e.length > max ? ` <span class="tiny mute">+${e.length - max}</span>` : '');
}
const stammChips = p => POSV.filter(P => (p.posv || {})[P.k] === 1).sort((a, b) => (b.k === p.best) - (a.k === p.best)).map(P => `<span class="pos l1">${P.k === p.best ? '★ ' : ''}${esc(P.l)}</span>`).join(' ');
const posText = p => Object.entries(p.posv || {}).sort((a, b) => a[1] - b[1]).map(([k, l]) => (posvOf(k)?.l || k) + (l === 2 ? '?' : '')).join(' ');
function viewKader(parts) {
  const sub = parts[0] || 'tiers', top = ['liste', 'positionen', 'spieler'].includes(sub) ? 'spieler' : sub;
  let h = `<div class="seg kseg">${[['tiers', 'Tiers'], ['feld', 'Feld'], ['beteiligung', 'Beteiligung'], ['einsatz', 'Einsatz'], ['spieler', 'Spieler']].map(([v, l]) => `<button class="${top === v ? 'on' : ''}" data-a="open" data-h="#/kader/${v}">${l}</button>`).join('')}</div>`;
  // „Spieler“ = feste Stammdaten: Liste + Positionen
  if (top === 'spieler') h += chips([['spieler', 'Liste'], ['positionen', 'Positionen']], sub === 'positionen' ? 'positionen' : 'spieler', 'kSub');
  if (sub === 'feld') h += pitchView();
  else if (sub === 'beteiligung') h += beteiligungView();
  else if (sub === 'spieler') h += kaderListe();
  else if (sub === 'positionen') h += posMatrix();
  else if (sub === 'liste') h += kaderListe();
  else if (sub === 'einsatz') h += einsatzView();
  else h += tierBoard();
  return { title: 'Kader', html: h, fab: sub === 'liste' || sub === 'tiers' ? 'newPlayer' : null };
}
// ── Statistik-Neustart: ab diesem Tag wird neu gezählt. Gelöscht wird nichts, ein leeres Feld zählt wieder alles ──
const statCfg = () => Store.data('setting:statab') || {};
// Ein Neustart in der Zukunft blendet noch nichts aus: Bis zu diesem Tag zählt alles weiter
const statVon = () => { const f = statCfg().from; return f && f <= D.today() ? f : ''; };
const zaehlt = d => !statVon() || d >= statVon();
const statHin = () => { const f = statCfg().from; if (!f || (!statVon() && f > D.add(D.today(), 31))) return ''; return `<div class="tiny mute stathin" style="margin:0 4px 10px">${statVon() ? `Gezählt wird ab ${D.long(f)} Alles davor ist noch gespeichert.` : `Ab ${D.long(f)} zählt die Statistik neu. Gelöscht wird nichts.`} <a class="link" href="#/mehr/einstellungen">Ändern</a></div>`; };
const zaehltWoche = key => zaehlt(D.add(D.fromKey(key), 6));
// Trainingsbeteiligung: gezählt werden nur nachgetragene Trainings (Trainings-Abfrage), in denen mindestens ein Spieler war
function beteiligungData() {
  const ps = players(), tr = [];
  for (const w of Store.all('week')) { const key = w.id.slice(5); if (!/^\d{4}-W\d\d$/.test(key)) continue;
    for (const [d, dd] of Object.entries(w.days || {})) { if (!dd || !dd.att || dd.cancelled) continue; const ab = new Set(dd.absent || []);
      if (!ps.some(p => !ab.has(p.id)) || !zaehlt(D.add(D.fromKey(key), d - 1))) continue; tr.push({ key, d: +d, date: D.add(D.fromKey(key), d - 1), ab, late: dd.late || [], best: dd.best || [], push: dd.push || [] }); } }
  const rows = ps.map(p => { const n = tr.filter(x => !x.ab.has(p.id)).length; return { p, n, miss: tr.length - n, share: tr.length ? n / tr.length : 0 }; }).sort((a, b) => b.share - a.share || byName(a.p, b.p));
  const avg = rows.length ? rows.reduce((x, r) => x + r.share, 0) / rows.length : 0;
  return { tr: tr.sort((a, b) => a.date.localeCompare(b.date)), rows, avg };
}
// Je Wochentag und je Zyklus: Anteil der Spieler, die da waren
function beteiligungStat(tr) {
  const ids = players().map(p => p.id), q = a => a.length && ids.length ? a.reduce((x, y) => x + ids.filter(i => !y.ab.has(i)).length / ids.length, 0) / a.length : 0;
  const tage = [1, 2, 3, 4, 5, 6, 7].map(d => ({ l: WD[d], a: tr.filter(x => x.d === d) })), zyk = phases().map(p => ({ p, l: p.label, a: tr.filter(x => x.date >= p.start && x.date <= p.end) }));
  const f = l => l.filter(x => x.a.length).map(x => ({ ...x, n: x.a.length, q: q(x.a), voll: ids.filter(i => x.a.every(y => !y.ab.has(i))) }));
  return { tage: f(tage), zyk: f(zyk) };
}
const btZeile = x => `<div class="dt-row bt"><span>${esc(x.l)}</span><span class="dt-bar"><i style="width:${Math.round(x.q * 100)}%;background:${x.q >= .85 ? '#5a43bd' : x.q >= .7 ? '#9b8bd8' : '#c3b6e8'}"></i></span><b>${Math.round(x.q * 100)} %</b></div>`;
// Trainingsbewertungen: Schnitt je Wochenschwerpunkt
function bewertungStat() { const c = {}, all = []; for (const w of Store.all('week')) for (const [d, dd] of Object.entries(w.days || {})) { if (!dd || !+dd.rating || dd.cancelled || (/^week:\d{4}-W\d\d$/.test(w.id) && !zaehlt(D.add(D.fromKey(w.id.slice(5)), +d - 1)))) continue; all.push(+dd.rating); if (GP[w.phase]) (c[w.phase] ||= []).push(+dd.rating); }
  const q = a => a.reduce((x, y) => x + y, 0) / a.length; return { n: all.length, avg: all.length ? q(all) : 0, rows: Object.entries(c).map(([k, a]) => ({ k, n: a.length, q: q(a) })).sort((a, b) => b.q - a.q) }; }
function bewertungCard() { const s = bewertungStat(); if (s.n < 3 || !s.rows.length) return '';
  return sec('Bewertung je Wochenschwerpunkt', `<span class="tiny">Schnitt ${s.avg.toFixed(1).replace('.', ',')}</span>`) + `<div class="card">${s.rows.map(x => `<div class="dt-row bt"><span>${esc(GP[x.k].s)} <small class="mute">${x.n}×</small></span><span class="dt-bar"><i style="width:${x.q * 20}%;background:${GP[x.k].c}"></i></span><b>${x.q.toFixed(1).replace('.', ',')}</b></div>`).join('')}</div>`; }
const vollText = x => `💜 Voll dabei – ${x.l}\nBei allen ${x.n} Trainings da:\n${x.voll.map(playerName).join(', ')}\nStark, Jungs!`;
function beteiligungView() {
  const { tr, rows, avg } = beteiligungData();
  if (!tr.length) return statHin() + '<div class="empty">Noch keine nachgetragenen Trainings.</div>';
  const st = beteiligungStat(tr), low = st.tage.length > 1 && [...st.tage].sort((a, b) => a.q - b.q)[0], ehre = st.zyk.filter(x => x.n >= 3 && x.voll.length).reverse();
  const extra = (st.tage.length > 1 ? sec('Nach Wochentag') + `<div class="card">${st.tage.map(btZeile).join('')}<div class="tiny mute" style="margin-top:8px">${esc(low.l)} fehlen die meisten.</div></div>` : '')
    + (st.zyk.length ? sec('Nach Zyklus') + `<div class="card">${st.zyk.map(btZeile).join('')}</div>` : '')
    + (ehre.length ? sec('Voll dabei', inf('Spieler, die in einem Zyklus bei jedem nachgetragenen Training da waren (ab 3 Trainings).')) + `<div class="card list">${ehre.map(x => `<div class="li"><div class="grow"><div class="t">${esc(x.l)} · ${cap(x.voll.length, 'Spieler', 'Spieler')}</div><div class="s">${x.voll.map(i => esc(playerName(i))).join(', ')}</div></div><button class="btn sm" data-a="vollShare" data-id="${esc(x.p.id)}">Teilen</button></div>`).join('')}</div>` : '');
  return statHin() + sec(`${cap(tr.length, 'Training', 'Trainings')} seit ${D.short(tr[0].date)}`, `<span class="tiny">Schnitt ${Math.round(avg * 100)} %</span>${inf('Gezählt werden nur Trainings (keine Spiele), die nachgetragen wurden und in denen mindestens ein Spieler war. Der Strich ist der Mannschaftsschnitt. Kräftiges Lila = ab 85 %, heller = darunter. ★ = stark aufgefallen.')}`)
    + `<div class="card list einsatz">${rows.map(x => { const st = tr.filter(q => q.best.includes(x.p.id)).length; return `<div class="li" data-a="devPlayer" data-tab="training" data-id="${esc(x.p.id)}"><span class="num" style="background:${tierOf(x.p.tier).c}">${esc(x.p.number || '?')}</span>
    <div class="esx"><div class="t">${esc(x.p.short || x.p.name)}</div><div><div class="esb"><i style="width:${Math.round(x.share * 100)}%;--bc:${x.share >= 0.85 ? '#5a43bd' : x.share >= 0.7 ? '#9b8bd8' : '#c3b6e8'}"></i><b style="left:${Math.round(avg * 100)}%"></b></div><div class="s">${x.n} von ${tr.length}${st ? ` · <b class="tstar">★ ${st}</b>` : ''}</div></div><b class="esp">${Math.round(x.share * 100)}%</b></div></div>`; }).join('')}</div>` + extra + bewertungCard();
}
const tierLegend = () => `<div class="legend" style="margin:8px 4px 2px">${TIERS.slice(0, 4).map(t => `<span><span class="dot" style="background:${t.c};width:9px;height:9px"></span> ${esc(t.l)}</span>`).join('')}
  <span><span class="pos l1">Stamm</span></span><span><span class="pos l2">in Frage</span> = eine Stufe tiefer</span></div>`;
function eligible(posKey, maxRank = 2) {
  return players().map(p => ({ p, e: effTier(p, posKey) })).filter(x => x.e && x.e.rank <= maxRank)
    .sort((a, b) => a.e.rank - b.e.rank || a.e.lv - b.e.lv || tierIdx(a.p) - tierIdx(b.p) || byName(a.p, b.p));
}
function pchip(p, e) {
  const t = tierOf(e.tier);
  return `<span class="pchip ${e.lv === 2 ? 'frage' : ''}" style="--tc:${t.c};--tb:${t.bg}" title="${esc(POSVLV[e.lv])} · ${esc(t.l)}${p.number ? ' · #' + esc(p.number) : ''}">${esc(p.short || p.name)}</span>`;
}
function pitchView() {
  let h = `<div class="pitch3"><div class="pm pm-touch"></div><div class="pm pm-box top"></div><div class="pm pm-six top"></div>
    <div class="pm pm-box bot"></div><div class="pm pm-six bot"></div>`;
  const half = (rows, cls) => `<div class="phalf ${cls}">${rows.map(row => row.map(([k, a, b]) => {
    const P = posvOf(k), list = eligible(k);
    return `<div class="pbox" style="grid-column:${a}/${b}" data-a="posSheet" data-k="${k}" title="${esc(P.f)}">
      <div class="pl2"><b>${esc(P.l)}</b></div>
      <div class="pchips">${list.map(x => pchip(x.p, x.e)).join('') || '<span class="pnone">–</span>'}</div></div>`;
  }).join('')).join('')}</div>`;
  h += half(PITCH_TOP, 'top') + `<div class="halfway"><i class="hl"></i><i class="cc"></i><i class="cs"></i></div>` + half(PITCH_BOT, 'bot');
  h += `</div><div class="row" style="margin-top:8px;align-items:flex-start"><div class="grow">${tierLegend()}</div>${inf('Zu sehen ist jeder, der auf der Position mindestens „Okay“ ist. Position antippen, um Stamm oder in Frage zu ändern.').replace('<div>', '<div style="top:auto;bottom:28px">')}</div>`;
  const none = players().filter(p => !Object.keys(p.posv || {}).length);
  if (none.length) h += sec('Ohne Positionen') + `<div class="card">${none.map(p => `<span class="pill" data-a="editPlayer" data-id="${esc(p.id)}">${esc(p.name)}</span>`).join('')}</div>`;
  return h;
}
function posSheet(k) {
  const P = posvOf(k), ps = players().slice().sort((a, b) => tierIdx(a) - tierIdx(b) || byName(a, b));
  const row = p => {
    const lv = (p.posv || {})[k] || 0, e = effTier(p, k), t = tierOf(p.tier);
    return `<div class="li" style="padding:7px 2px"><span class="dot" style="background:${t.c}"></span><div class="grow"><div class="t">${esc(p.name)} <span class="tiny mute">${esc(t.l)}</span></div>
      <div class="s">${e ? (e.tier ? 'auf dieser Position: <b style="color:' + tierOf(e.tier).c + '">' + esc(tierOf(e.tier).l) + '</b>' : 'auf dieser Position: zu schwach') : '–'}</div></div>
      <div class="lvseg">${[[1, 'Stamm'], [2, 'in Frage'], [0, '–']].map(([v, l]) => `<button class="${lv === v ? 'on' : ''}" data-a="setPos" data-id="${esc(p.id)}" data-k="${k}" data-v="${v}">${l}</button>`).join('')}</div></div>`;
  };
  const on = ps.filter(p => (p.posv || {})[k]), off = ps.filter(p => !(p.posv || {})[k]);
  Sheet.open(`${P.l} · ${P.f}`, `<div class="card list">${on.map(row).join('') || '<div class="mute small">Noch niemand auf dieser Position.</div>'}</div>
    ${sec('Weitere Spieler')}<div class="card list">${off.map(row).join('')}</div>`);
}
function tierBoard() {
  const ps = players();
  let h = `<div class="board"><div style="display:grid;place-items:center">${inf('Spieler gedrückt halten und in eine andere Zeile ziehen, oder antippen und die Stufe wählen.').replace('<div>', '<div style="right:auto;left:0">')}</div>${GROUPS.map(g => `<div class="h">${GROUPL[g]} <span>${ps.filter(p => pgroup(p) === g).length}</span></div>`).join('')}`;
  for (const t of TIERS) {
    const row = ps.filter(p => (p.tier || '') === t.k);
    if (!t.k && !row.length) continue;
    h += `<div class="rl" style="background:${t.c}">${esc(t.s)}</div>`;
    for (const g of GROUPS) h += `<div class="cell" data-drop="1" data-tier="${t.k}" data-group="${g}" style="--tb:${t.bg};--tc:${t.c}">${row.filter(p => pgroup(p) === g).map(p => `<div class="nm" data-drag="${esc(p.id)}">${p.best ? '<b class="nst">★</b>' : ''}${esc(p.short || p.name)}${p.number ? `<i>${esc(p.number)}</i>` : ''}</div>`).join('')}</div>`;
  }
  const noGroup = ps.filter(p => !pgroup(p));
  h += `</div>${noGroup.length ? `<div class="small mute" style="margin-top:10px">Ohne Mannschaftsteil: ${noGroup.map(p => `<a class="link" data-a="quickTier" data-id="${esc(p.id)}">${esc(p.name)}</a>`).join(', ')}</div>` : ''}`;
  h += depthView();
  return h;
}
// Tiefe einer Position (1–5): 5 = 2 Top + 2 Gut · 4 = 1 Top + 2 Gut · 3 = 3 Gute · 2 = 2 Gute + 1 Okay · sonst 1 (0 = niemand). „In Frage“ zählt eine Stufe tiefer. 8,5 wird nicht bewertet.
const DEPTH = { 5: { c: '#16a34a', s: '✓' }, 4: { c: '#16a34a', s: '✓' }, 3: { c: '#ea8a0c', s: '!' }, 2: { c: '#dc2626', s: '!' }, 1: { c: '#dc2626', s: '!' }, 0: { c: '#dc2626', s: '!' } };
function depthInfo(k) {
  const el = eligible(k), T = el.filter(x => x.e.rank === 0).length, G = el.filter(x => x.e.rank === 1).length, O = el.filter(x => x.e.rank === 2).length, TG = T + G;
  if (k === 'ACHTFUENF') return { T, G, O, sc: -1, st: 'skip', msg: 'wird nicht bewertet' };
  const sc = T >= 2 && TG >= 4 ? 5 : T >= 1 && TG >= 3 ? 4 : TG >= 3 ? 3 : TG >= 2 && TG + O >= 3 ? 2 : TG + O ? 1 : 0;
  const next = { 4: 'für 5/5: 2 Top + 2 Gut', 3: 'für 4/5: 1 Top dazu', 2: 'für 3/5: noch 1 Guter', 1: 'für 2/5: 2 Gute + 1 Okay', 0: 'niemand eingeplant' }[sc] || 'top besetzt';
  return { T, G, O, sc, st: sc >= 4 ? 'top' : sc === 3 ? 'ok' : 'thin', msg: next };
}
function depthView() {
  const all = POSV.map(P => ({ P, ...depthInfo(P.k) })).sort((a, b) => a.sc - b.sc), grp = st => all.filter(x => x.st === st);
  const pips = sc => `<span class="pips">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= sc ? 'on' : ''}"></i>`).join('')}</span>`;
  const tile = x => { const d = DEPTH[x.sc] || { c: 'var(--mute)', s: '–' };
    return `<div class="dtile ${x.st}" style="--dc:${d.c}" data-a="posSheet" data-k="${x.P.k}"><div class="dt-h"><b>${esc(x.P.l)}</b><span class="dt-st">${d.s}</span></div>
    ${x.sc >= 0 ? `<div class="dt-sc">${pips(x.sc)}<span>${x.sc}/5</span></div>` : ''}
    <div class="dt-n">${[['T', 0, 'Top'], ['G', 1, 'Gut'], ['O', 2, 'Okay']].map(([f, r, l]) => `<span style="--tc:${TIERS[r].c}" class="${x[f] ? '' : 'zero'}"><b>${x[f]}</b>${l}</span>`).join('')}</div>
    <div class="dt-m">${esc(x.msg)}</div></div>`; };
  const thin = grp('thin'), ok = grp('ok'), top = grp('top'), skip = grp('skip');
  let h = sec('Tiefe pro Position', `<span class="tiny">${thin.length ? `<b class="tc" style="--tc:#dc2626">${thin.length} zu dünn</b>` : '<b class="tc" style="--tc:#16a34a">nichts zu dünn</b>'}</span>${inf('<b>5/5</b> 2 Top + 2 Gut<br><b>4/5</b> 1 Top + 2 Gut<br><b>3/5</b> 3 Gute<br><b>2/5</b> 2 Gute + 1 Okay<br>darunter 1/5. „In Frage“ zählt eine Stufe tiefer.')}`);
  h += '<div>';
  if (thin.length) h += `<div class="dgrp" style="color:#dc2626">Zu dünn · ${thin.length}</div><div class="dgrid">${thin.map(tile).join('')}</div>`;
  if (ok.length) h += `<div class="dgrp" style="color:#ea8a0c">Ausreichend · ${ok.length}</div><div class="dgrid">${ok.map(tile).join('')}</div>`;
  if (top.length) h += `<div class="dgrp" style="color:#16a34a">Sehr gut besetzt · ${top.length}</div><div class="dgrid">${top.map(tile).join('')}</div>`;
  if (skip.length) h += `<div class="dgrp">Ohne Bewertung</div><div class="dgrid">${skip.map(tile).join('')}</div>`;
  return h + '</div>';
}
function quickTier(id) {
  const p = Store.get(id); if (!p) return;
  Sheet.open(p.name, `<div class="lab small mute" style="margin-bottom:6px">Einstufung</div>
    <div class="tierbtns">${TIERS.map(t => `<button class="${(p.tier || '') === t.k ? 'on' : ''}" style="--tc:${t.c}" data-a="setTier" data-id="${esc(id)}" data-t="${t.k}">${esc(t.l)}</button>`).join('')}</div>
    <div class="lab small mute" style="margin:14px 0 6px">Mannschaftsteil</div>
    <div class="tierbtns">${GROUPS.map(g => `<button class="${p.group === g ? 'on' : ''}" style="--tc:var(--accent)" data-a="setGroup" data-id="${esc(id)}" data-g="${g}">${GROUPL[g]}</button>`).join('')}</div>
    <div class="lab small mute" style="margin:14px 0 6px">Positionen</div><div>${posChips(p, 15) || '<span class="tiny mute">keine</span>'}</div>`,
    `<button class="btn primary" data-a="editPlayer" data-id="${esc(id)}">${icon('edit')} Profil bearbeiten</button>`);
}
function posMatrix() {
  const ps = players().sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group) || tierIdx(a) - tierIdx(b) || byName(a, b));
  return `<div class="matrix"><table><thead><tr><th></th>${POSV.map(P => `<th title="${esc(P.f)}">${esc(P.l)}</th>`).join('')}</tr></thead><tbody>
    ${ps.map(p => `<tr><th><span class="dot" style="background:${tierOf(p.tier).c};width:8px;height:8px"></span> ${esc(p.short || p.name)}</th>${POSV.map(P => {
      const lv = (p.posv || {})[P.k] || 0, e = effTier(p, P.k), t = e && e.tier ? tierOf(e.tier) : null;
      return `<td class="mx l${lv}" data-a="mxCycle" data-id="${esc(p.id)}" data-k="${P.k}" style="${t ? `--tc:${t.c};--tb:${t.bg}` : ''}" title="${esc(P.f)}${lv ? ' · ' + POSVLV[lv] : ''}"></td>`;
    }).join('')}</tr>`).join('')}</tbody></table></div>`;
}
// Einsatzzeiten: Kader eines Spiels = gespielt. Liga ×3, Test/LV/Turnier ×1 – ×2, wenn es am Wochenende das einzige Spiel war
function einsatzWeight(g, all) {
  if ((g.type || '') === 'Liga') return 3;
  const wk = D.week(g.date).key; return all.filter(x => !x.cancelled && D.week(x.date).key === wk).length === 1 ? 2 : 1;
}
// Wenig Spielzeit: in den letzten 3 Spielwochen jeweils unter 30 % der möglichen Minuten. Wochen, in denen der Spieler ausfiel oder abgesagt hat, zählen nicht
const MINW = 3, MINQ = .3;
function wenigSpielzeit() {
  const t = D.today(), mon = D.week(t).key, wk = {};
  for (const g of Store.all('game')) { if (g.cancelled || g.date >= t || !zaehlt(g.date) || g.date < D.add(t, -70) || !minDa(g)) continue; const k = D.week(g.date).key; if (k !== mon) (wk[k] ||= []).push(g); }
  const keys = Object.keys(wk).sort().reverse(); if (keys.length < MINW) return [];
  const fehlt = {}, min = {}; for (const g of Object.values(wk).flat()) { min[g.id] = minutesOf(g); fehlt[g.id] = new Set([...(g.out || []), ...spAb(spGid(g))]); }
  return players().map(p => { const q = []; for (const k of keys) { const gs = wk[k].filter(g => !fehlt[g.id].has(p.id)); if (!gs.length) continue; const all = gs.reduce((x, g) => x + min[g.id].len, 0); q.push(all ? gs.reduce((x, g) => x + (min[g.id].mins[p.id] || 0), 0) / all : 0); if (q.length === MINW) break; }
    return { p, q, avg: q.reduce((a, b) => a + b, 0) / (q.length || 1) }; }).filter(x => x.q.length === MINW && x.q.every(v => v < MINQ)).sort((a, b) => a.avg - b.avg);
}
const spielzeitDa = () => { const t = D.today(), mon = D.week(t).key; return new Set(Store.all('game').filter(g => !g.cancelled && g.date < t && zaehlt(g.date) && g.date >= D.add(t, -70) && minDa(g)).map(g => D.week(g.date).key).filter(k => k !== mon)).size >= MINW; };
function einsatzData() {
  const t = D.today(), all = Store.all('game').filter(g => !g.cancelled && g.date < t && zaehlt(g.date)), base = all.filter(g => (g.squad || []).length);
  const ps = players().map(p => { let pts = 0, liga = 0, test = 0, max = 0;
    for (const g of base) { const w = einsatzWeight(g, all); max += w; if (g.squad.includes(p.id)) { pts += w; if ((g.type || '') === 'Liga') liga++; else test++; } }
    return { p, pts, liga, test, share: max ? pts / max : 0 }; }).sort((a, b) => b.pts - a.pts || byName(a.p, b.p));
  const avg = ps.length ? ps.reduce((x, y) => x + y.share, 0) / ps.length : 0;
  // Biologisches Alter: spät im Jahr geboren (Okt–Dez) und leicht unter Schnitt → evtl. Spätentwickler; wer deutlich drunter liegt, fällt nicht darunter
  for (const x of ps) x.late = x.p.bmonth >= 10 && x.share < avg - 0.02 && x.share >= avg - 0.25;
  return { all, base, ps, avg };
}
function einsatzView() {
  const { all, base, ps, avg } = einsatzData();
  if (!base.length) return statHin() + '<div class="empty">Noch keine Spiele mit Kader.</div>';
  const wenig = wenigSpielzeit();
  return statHin() + (wenig.length ? `<div class="card"><h3><span class="grow">Zuletzt wenig gespielt</span>${inf(`In den letzten ${MINW} Spielwochen jeweils unter ${MINQ * 100} % der möglichen Minuten. Wer ausgefallen ist oder abgesagt hat, wird für diese Woche nicht gezählt. Nur ein Hinweis – das Leistungsprinzip bleibt deine Entscheidung.`)}</h3><div class="att-chips">${wenig.map(x => `<button class="attc" data-a="devPlayer" data-tab="einsatz" data-id="${esc(x.p.id)}">${esc(x.p.short || x.p.name)} <i>${Math.round(x.avg * 100)} %</i></button>`).join('')}</div></div>` : '') + sec(`${cap(base.length, 'Spiel', 'Spiele')} mit Kader`, `<span class="tiny">Schnitt ${Math.round(avg * 100)} %</span>${inf(`Gezählt wird, wer im Kader eines vergangenen Spiels stand. Liga ×3, Testspiel ×1, Testspiel als einziges Spiel am Wochenende ×2.${all.length - base.length ? ` ${all.length - base.length} Spiele haben keinen Kader.` : ''} Der Strich ist der Mannschaftsschnitt. Grün = im Schnitt oder darüber, orange = etwas darunter, rot = deutlich darunter.`)}`)
    + `<div class="card list einsatz">${ps.map(x => `<div class="li" data-a="devPlayer" data-tab="einsatz" data-id="${esc(x.p.id)}"><span class="num" style="background:${tierOf(x.p.tier).c}">${esc(x.p.number || '?')}</span>
    <div class="esx"><div class="t">${esc(x.p.short || x.p.name)}</div><div><div class="esb"><i style="width:${Math.round(x.share * 100)}%;--bc:${x.share >= avg - 0.1 ? '#17935b' : x.share >= avg - 0.25 ? '#e08a16' : '#dc2f2f'}"></i><b style="left:${Math.round(avg * 100)}%"></b></div><div class="s">${x.liga} Liga · ${x.test} Test · ${x.pts} Pkt${x.late ? ` · <b class="latebio">spät geboren</b>` : ''}</div></div><b class="esp">${Math.round(x.share * 100)}%</b></div></div>`).join('')}</div>${spAusgleich()}`;
}
function kaderListe() {
  const f = UI.kader, T = devTeam();
  let ps = players();
  if (f.grp) ps = ps.filter(p => pgroup(p) === f.grp);
  if (f.q) ps = ps.filter(p => (p.name + ' ' + (p.short || '') + ' ' + (p.number || '')).toLowerCase().includes(f.q));
  let h = `<input class="search" type="search" placeholder="Spieler suchen…" value="${esc(f.q)}" data-a="kQ"><div id="results">`;
  h += chips([['', `Alle (${players().length})`], ...GROUPS.map(g => [g, GROUPL[g]])], f.grp, 'kGrp');
  for (const t of TIERS) {
    const list = ps.filter(p => (p.tier || '') === t.k).sort((a, b) => GROUPS.indexOf(pgroup(a)) - GROUPS.indexOf(pgroup(b)) || byName(a, b)); if (!list.length) continue;
    h += `<div class="sec"><span class="dot" style="background:${t.c}"></span><span class="grow">${esc(t.l)} · ${list.length}</span></div><div class="card list">`;
    h += list.map(p => `<div class="pl" data-a="devPlayer" data-id="${esc(p.id)}"><span class="num" style="background:${t.c}">${esc(p.number || '?')}</span>
      <div class="grow"><div class="t ell">${esc(p.name)}</div><div class="tiny mute" style="margin-top:2px">${esc(GROUPL[pgroup(p)] || 'keine Gruppe')}${p.stp ? ' · <b class="stp">Stützpunkt</b>' : ''}${playerFacts(p) ? ' · ' + esc(playerFacts(p)) : ''}${p.note ? ' · ' + esc(p.note) : ''}</div>
      <div style="margin-top:5px">${stammChips(p) || '<span class="tiny mute">keine Stammposition</span>'} ${devVsBadge(p.id, T)}</div></div>
      <button class="iconbtn" data-a="editPlayer" data-id="${esc(p.id)}" aria-label="Spieler bearbeiten">${icon('edit')}</button></div>`).join('');
    h += '</div>';
  }
  if (!ps.length) h += '<div class="empty">Keine Spieler gefunden.</div>';
  return h + '</div>';
}
const FOOT = { R: 'rechts', L: 'links', B: 'beidfüßig' };
const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const playerFacts = p => [p.foot && FOOT[p.foot] ? (p.foot === 'B' ? 'beidfüßig' : 'Fuß ' + FOOT[p.foot]) : '', p.bmonth >= 1 && p.bmonth <= 12 ? 'geb. im ' + MONTHS[p.bmonth - 1] : ''].filter(Boolean).join(' · ');
function playerForm(p = {}, isNew) {
  openForm({
    title: isNew ? 'Neuer Spieler' : p.name, value: { tier: '', group: '', ...p },
    fields: [
      [{ k: 'name', l: 'Vorname / Rufname', auto: isNew }, { k: 'number', l: 'Rückennummer', t: 'number' }],
      { k: 'tier', l: 'Einstufung', t: 'seg', opts: TIERS.map(t => [t.k, t.l]) },
      { k: 'group', l: 'Mannschaftsteil (nur wenn keine Stammposition)', t: 'seg', opts: [...GROUPS.map(g => [g, GROUPL[g]]), ['', 'keiner']] },
      { k: 'posv', l: 'Positionen', t: 'posv', best: p.best || '' },
      { k: 'foot', l: 'Starker Fuß', t: 'seg', opts: Object.entries(FOOT).map(([k, l]) => [k, l]).concat([['', 'offen']]) },
      { k: 'bmonth', l: 'Geburtsmonat (Zahl 1–12)', t: 'number', ph: 'z. B. 3', hint: p.bmonth ? 'Geboren im ' + MONTHS[p.bmonth - 1] : 'Zahl eintragen – der Monat wird ausgeschrieben angezeigt' },
      { k: 'stp', l: 'Stützpunkt', t: 'toggle' },
      { k: 'note', l: 'Notiz', t: 'textarea' }],
    onSave: async v => {
      if (!v.name) return toast('Bitte einen Namen eingeben');
      if (v.bmonth !== '' && !(v.bmonth >= 1 && v.bmonth <= 12)) return toast('Geburtsmonat bitte als Zahl von 1 bis 12');
      v.short = v.name;
      Store.put(p.id || uid('player'), 'player', { ...(p.id ? Store.data(p.id) : {}), ...v }); await Sheet.close(); render();
    },
    onDelete: isNew ? null : async () => { if (!confirmDel(p.name)) return; Store.remove(p.id); await Sheet.close(); render(); },
  });
}
// Ziehen & Ablegen im Tier-Board (Maus + Touch, Touch per langem Drücken)
const Drag = { el: null, id: null, ghost: null, timer: null, start: null, active: false };
function dragEnd(commit, x, y) {
  clearTimeout(Drag.timer);
  const wasActive = Drag.active, id = Drag.id;
  if (Drag.ghost) Drag.ghost.remove();
  $$('.cell.over').forEach(c => c.classList.remove('over'));
  Drag.el && Drag.el.classList.remove('lifted');
  Object.assign(Drag, { el: null, id: null, ghost: null, timer: null, start: null, active: false });
  if (!commit || !id) return;
  if (!wasActive) return quickTier(id);
  const t = document.elementFromPoint(x, y)?.closest('[data-drop]');
  if (!t) return;
  const p = Store.data(id); if (!p) return;
  const pg = pgroup(p), stamm = POSV.some(P => (p.posv || {})[P.k] === 1);
  if ((p.tier || '') === t.dataset.tier && pg === t.dataset.group) return;
  Store.patch(id, 'player', stamm ? { tier: t.dataset.tier } : { tier: t.dataset.tier, group: t.dataset.group });
  toast(stamm && pg !== t.dataset.group ? `${p.short || p.name} → ${tierOf(t.dataset.tier).l} · Spalte kommt aus der Stammposition` : `${p.short || p.name} → ${tierOf(t.dataset.tier).l}`); render();
}
function dragActivate(x, y) {
  Drag.active = true; Drag.el.classList.add('lifted');
  const g = Drag.el.cloneNode(true); g.className = 'nm ghost'; document.body.appendChild(g); Drag.ghost = g;
  dragMove(x, y); if (navigator.vibrate) navigator.vibrate(15);
}
function dragMove(x, y) {
  if (!Drag.ghost) return;
  Drag.ghost.style.left = x + 'px'; Drag.ghost.style.top = y + 'px';
  $$('.cell.over').forEach(c => c.classList.remove('over'));
  Drag.ghost.style.display = 'none'; const t = document.elementFromPoint(x, y)?.closest('[data-drop]'); Drag.ghost.style.display = '';
  t && t.classList.add('over');
}
document.addEventListener('pointerdown', e => {
  const el = e.target.closest('[data-drag]'); if (!el) return;
  Object.assign(Drag, { el, id: el.dataset.drag, start: [e.clientX, e.clientY], active: false, touch: e.pointerType !== 'mouse' });
  if (Drag.touch) Drag.timer = setTimeout(() => dragActivate(Drag.start[0], Drag.start[1]), 320);
});
document.addEventListener('pointermove', e => {
  if (!Drag.el) return;
  const dx = e.clientX - Drag.start[0], dy = e.clientY - Drag.start[1], far = Math.hypot(dx, dy) > 8;
  if (!Drag.active) { if (far) { if (Drag.touch) { dragEnd(false); } else dragActivate(e.clientX, e.clientY); } return; }
  e.preventDefault(); dragMove(e.clientX, e.clientY);
});
document.addEventListener('pointerup', e => { if (Drag.el) dragEnd(true, e.clientX, e.clientY); });
document.addEventListener('pointercancel', () => { if (Drag.el && !Drag.active) dragEnd(false); });
document.addEventListener('touchmove', e => {
  if (!Drag.active) return; e.preventDefault();
  const t = e.touches[0]; Drag.last = [t.clientX, t.clientY]; dragMove(t.clientX, t.clientY);
}, { passive: false });
document.addEventListener('touchend', e => { if (Drag.active) { const t = e.changedTouches[0]; dragEnd(true, t.clientX, t.clientY); } });
document.addEventListener('contextmenu', e => { if (e.target.closest('[data-drag]')) e.preventDefault(); });
// ───────────────────────── Training ─────────────────────────
// ───────────── Training: Trainingsphasen, Zeitplan, Periodisierung, Lexikon (Version 1.3) ─────────────
// Farbcode 3.0 – Trainingsablauf: Petrol-Verlauf (hell → dunkel wie der Ablauf), Zusatzblöcke mit eigenen Akzenten
const TPH = [{ k: 'akt', l: 'Aktivierung', c: '#2fb3a3' }, { k: 'uebung', l: 'Übungsform', c: '#14918a' }, { k: 'spiel', l: 'Spielform', c: '#0e6f6a' }, { k: 'abschluss', l: 'Abschluss', c: '#0b4b48' }];
const TPH_OPT = [{ k: 'ath', l: 'Athletik', c: '#475569' }, { k: 'extra', l: 'Extra-Training', c: '#b45309' }, { k: 'fun', l: 'Spaßtraining', c: '#db2777' }, { k: 'video', l: 'Videoanalyse', c: '#7c8798' }];
const tphOf = k => [...TPH, ...TPH_OPT].find(x => x.k === k) || { k, l: k, c: '#94a3b8' };
// Schwerpunkt einer Übung: Spielphasen + Aktivierung
const FOCUS = { ...Object.fromEntries(GP5.map(k => [k, GP[k]])), ATH: GP.ATH, AKT: { s: 'AKT', l: 'Aktivierung', c: '#2fb3a3' } };
const focusBadge = k => FOCUS[k] ? badge(FOCUS[k].s, FOCUS[k].c) : '';
function dayBlocks(dd) {
  if (Array.isArray(dd.blocks)) return dd.blocks;
  const b = TPH.map(t => ({ k: t.k, items: [] }));
  if ((dd.exercises || []).length) b[1].items = dd.exercises.map(id => ({ id, min: '' }));
  if ((dd.athletics || []).length) b.push({ k: 'ath', items: dd.athletics.map(id => ({ id, min: '' })) });
  return b;
}
const blockMin = b => (b.items || []).reduce((s, it) => s + (+it.min || 0), 0) + (+b.min || 0);
const blocksCopy = (k, d) => JSON.parse(JSON.stringify(dayBlocks(((weekData(k).days || {})[d]) || {})));
function saveBlocks(key, d, blocks) {
  const ex = [], ath = [];
  for (const b of blocks) for (const it of b.items || []) (b.k === 'ath' ? ath : ex).push(it.id);
  setDay(key, d, { blocks, exercises: [...new Set(ex)], athletics: [...new Set(ath)] });
}
function trainingDur(dd) { return +dd.duration || +setting().trainDuration || 90; }
function dayPlan(key, d, dd) {
  const blocks = dayBlocks(dd), total = blocks.reduce((s, b) => s + blockMin(b), 0), dur = trainingDur(dd);
  const st = total < dur ? 'under' : total === dur ? 'exact' : 'over';
  let h = '';
  blocks.forEach((b, i) => {
    const T = tphOf(b.k);
    const attrs = `data-week="${key}" data-day="${d}" data-b="${i}"`;
    h += `<div class="blk" style="--bc:${T.c}"><div class="blk-h">
      <span class="blk-t">${esc(T.l)}</span>${coaches().length ? `<span class="whos">${whoChip(b.who, `data-a="blkWho" ${attrs}`)}${(b.co || []).map((c, j) => whoChip(c, `data-a="blkWho" ${attrs} data-j="${j}"`)).join('')}${b.who && coaches().length > 1 + (b.co || []).length ? `<button class="whoplus" data-a="blkWhoAdd" ${attrs} aria-label="Weiteren Trainer hinzufügen" title="Weiterer Trainer">+</button>` : ''}</span>` : ''}<span class="blk-m">${blockMin(b) ? blockMin(b) + ' Min' : ''}</span>
      <button class="iconbtn" data-a="blkMove" ${attrs} data-d="-1" ${i === 0 ? 'disabled' : ''} aria-label="Nach oben">${icon('up')}</button>
      <button class="iconbtn" data-a="blkMove" ${attrs} data-d="1" ${i === blocks.length - 1 ? 'disabled' : ''} aria-label="Nach unten">${icon('down')}</button>
      <button class="iconbtn" data-a="blkDel" ${attrs} aria-label="Block entfernen">${icon('trash')}</button></div>`;
    if (b.k === 'video') {
      h += `<div class="blk-row"><input type="text" class="blk-text" data-a="blkText" ${attrs} value="${esc(b.text || '')}" placeholder="Was schauen wir uns an?"><label class="minf"><input type="number" min="0" inputmode="numeric" data-a="blkMin" ${attrs} value="${esc(b.min || '')}"><span>Min</span></label></div>`;
    } else {
      for (const [j, it] of (b.items || []).entries()) {
        const x = Store.get(it.id); if (!x) continue;
        h += `<div class="blk-row"><span class="blk-n" data-a="${b.k === 'ath' ? 'athOpen' : 'exOpen'}" data-id="${esc(it.id)}">${esc(b.k === 'ath' ? x.name : exName(x))}</span>
          <label class="minf"><input type="number" min="0" inputmode="numeric" data-a="itemMin" ${attrs} data-i="${j}" value="${esc(it.min || '')}"><span>Min</span></label>
          <button class="iconbtn x" data-a="itemDel" ${attrs} data-i="${j}" aria-label="Entfernen">×</button></div>${ztKnopf(key, d, dd, i, j)}`;
      }
      h += `<button class="link blk-add" data-a="blkPick" ${attrs}>+ ${b.k === 'ath' ? 'Athletikübung' : 'Übung'}</button>`;
    }
    h += `</div>`;
  });
  const missing = [...TPH, ...TPH_OPT].filter(o => !blocks.some(b => b.k === o.k));
  h += `<div class="blk-opt">${missing.map(o => `<button class="chip" data-a="blkAdd" data-week="${key}" data-day="${d}" data-k="${o.k}">+ ${esc(o.l)}</button>`).join('')}<button class="cxbtn" data-a="trCancel" data-week="${key}" data-day="${d}">abgesagt</button></div>`;
  h += `<div class="timebar ${st}"><span>Zeit</span><b>${total}</b><span>von</span><label class="minf"><input type="number" min="0" inputmode="numeric" data-a="dayDur" data-week="${key}" data-day="${d}" value="${dur}"><span>Min</span></label>
    <span class="grow tb-msg">${st === 'exact' ? 'passt genau' : st === 'over' ? (total - dur) + ' Min zu viel' : (dur - total) + ' Min frei'}</span></div>`;
  return h;
}
// Übungen für einen Block wählen: Spielerzahl kommt aus dem Training (nicht aus dem Übungs-Portfolio).
// Mit 2 Trainern: passende Kombinationen, die die Gruppe aufteilen (z. B. 16 = 10 + 6, beide ideal/gut, gleicher Schwerpunkt)
function blockCombos(b, n, ph) {
  if (b.k === 'ath' || b.k === 'video') return [];
  const fit = (e, x) => (e.fit || {})[x] || 0, match = e => b.k === 'extra' || b.k === 'fun' || (e.tphases || []).includes(b.k);
  const pool = Store.all('exercise').filter(e => match(e) && (!ph || (e.phases || []).includes(ph) || !(e.phases || []).length));
  const same = (a, c) => ph ? true : !(a.phases || []).length || !(c.phases || []).length || (a.phases || []).some(x => (c.phases || []).includes(x));
  const out = [];
  for (let x = Math.ceil(n / 2); x <= n - 3; x++) { const y = n - x;
    const A = pool.filter(e => fit(e, x) >= 2), B = pool.filter(e => fit(e, y) >= 2);
    for (const a of A) for (const c of B) if (a.id !== c.id && same(a, c)) out.push({ a, c, x, y, sc: fit(a, x) + fit(c, y) + ((a.phases || []).includes(ph) ? 1 : 0) + ((c.phases || []).includes(ph) ? 1 : 0) - Math.abs(x - y) / 20 }); }
  const seen = new Set();
  return out.sort((p, q) => q.sc - p.sc).filter(o => { const k = [o.a.id, o.c.id].sort().join('|'); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 6);
}
function blockPick(key, d, i, keepSel) {
  const blocks = blocksCopy(key, d), b = blocks[i], dd = ((weekData(key).days || {})[d]) || {}, sel = keepSel || (b.items || []).map(x => x.id);
  const w = weekData(key), n = dayPlayers(dd), ph = w.phase, nc = trainerZahl(d, dd);
  let opts, top = '';
  if (b.k === 'ath') opts = Store.all('athletic').sort(byOrder).map(a => ({ v: a.id, l: a.name, g: a.cat + (a.sub ? ' · ' + a.sub : ''), s: [a.area, a.dist, a.reps].filter(Boolean).join(' · ') }));
  else {
    const match = e => b.k === 'extra' || b.k === 'fun' || (e.tphases || []).includes(b.k);
    const rank = e => match(e) ? 0 : !(e.tphases || []).length ? 1 : 2;
    opts = Store.all('exercise').filter(e => rank(e) < 2 || sel.includes(e.id))
      .sort((a, c) => rank(a) - rank(c) || ((c.phases || []).includes(ph) - (a.phases || []).includes(ph)) || (((c.fit || {})[n] || 0) - ((a.fit || {})[n] || 0)) || byName(a, c))
      .map(e => ({ v: e.id, l: exName(e), g: rank(e) === 0 ? (['extra', 'fun'].includes(b.k) ? 'Alle Übungen' : tphOf(b.k).l) : 'Noch keiner Trainingsphase zugeordnet', s: [(e.phases || []).map(k => FOCUS[k]?.s).filter(Boolean).join(' '), e.intensity && 'Intensität ' + e.intensity, fitRange(e)].filter(Boolean).join(' · '), r: `<span class="fitb fit${(e.fit || {})[n] || 0}">${n}: ${FITL[(e.fit || {})[n] || 0]}</span>` }));
    const attrs = `data-week="${key}" data-day="${d}" data-b="${i}"`;
    top = `<div class="pickhead"><span class="ph-n"><b>${n}</b> Spieler</span><span class="grow"></span><span class="tiny mute">Trainer</span><div class="lvseg">${[1, 2].map(v => `<button class="${nc === v ? 'on' : ''}" data-a="pickCoaches" ${attrs} data-v="${v}">${v}</button>`).join('')}</div></div>`;
    if (nc === 2) { const cb = blockCombos(b, n, ph);
      top += `<div class="combos"><div class="sub">Für 2 Trainer · ${n} Spieler aufteilen${ph && GP[ph] ? ` · ${esc(GP[ph].s)}` : ''}</div>${cb.length ? cb.map(o => `<button class="combo" data-a="comboPick" data-ids="${esc(o.a.id)},${esc(o.c.id)}"><span><b>${esc(exName(o.a))}</b><span class="fitb fit${o.a.fit[o.x]}">${o.x}: ${FITL[o.a.fit[o.x]]}</span></span><i>+</i><span><b>${esc(exName(o.c))}</b><span class="fitb fit${o.c.fit[o.y]}">${o.y}: ${FITL[o.c.fit[o.y]]}</span></span></button>`).join('') : '<div class="tiny mute">Keine passende Kombination gefunden – bei den Übungen die Spielerzahlen (ideal/gut) eintragen.</div>'}</div>`; }
  }
  openForm({
    title: `${tphOf(b.k).l} · Übungen`, value: { sel }, fields: [{ k: 'sel', t: 'multi', opts }], saveLabel: 'Übernehmen', top,
    onSave: async v => {
      const old = Object.fromEntries((b.items || []).map(x => [x.id, x]));
      blocks[i] = { ...b, items: v.sel.map(id => old[id] || { id, min: '' }) };
      saveBlocks(key, d, blocks); await Sheet.close(); render();
    },
  });
}
// Periodisierung: alle Wochen der Saison, Schwerpunkt je Woche, Spiele daneben
function distBar(keys) {
  const cnt = {}; let total = 0;
  for (const k of keys) { const ph = weekData(k).phase; if (GP[ph] && ph !== 'FREI') { cnt[ph] = (cnt[ph] || 0) + 1; total++; } }
  if (!total) return `<div class="tiny mute">Noch keine Woche mit Wochenschwerpunkt.</div>`;
  const ks = Object.keys(GP).filter(k => cnt[k]);
  return `<div class="distbar">${ks.map(k => `<i style="width:${cnt[k] / total * 100}%;background:${GP[k].c}"></i>`).join('')}</div>
    <div class="legend">${ks.map(k => `<span><span class="dot" style="background:${GP[k].c};width:8px;height:8px"></span> ${esc(GP[k].s)} ${cnt[k]}× · ${Math.round(cnt[k] / total * 100)}%</span>`).join('')}</div>`;
}
// Periodisierungsplan: alle Wochen der Saison, gegliedert nach Monaten (Monat = Monat des Montags) und Saisonphasen.
// Pro Woche: Schwerpunkt, KW, nur die Tage mit Termin (Training ohne Absagen, Zusatztraining, Events), rechts Spiele/??? als Ovale.
// Periodisierung (Version 3.2): Wochen untereinander, links schmal die Monate, rechts schmal die Zyklen
function periodView() {
  const ps = phases(), t = D.today(), curKey = D.week(t).key;
  if (!ps.length) return '<div class="empty">Noch keine Saisonphasen angelegt.</div>';
  const hols = holidays(), sl = slots(), games = Store.all('game'), alts = games.filter(g => g.alt && !g.cancelled);
  let h = `<div class="pleg2"><span><i class="pw-sq tr">Di</i>Training</span><span><i class="pw-sq ev">Mo</i>Termin</span><span><i class="pw-sq fr">Fr</i>frei</span><span><i class="pwg q">???</i>offen</span><span class="grow"></span><button class="link sm" data-a="pwNow">↓ aktuelle Woche</button>
    <button class="ferbtn ${FERIEN.on ? 'on' : ''}" data-a="ferienMode">${FERIEN.on ? '✓ Fertig' : '+ Ferien'}</button></div>
    ${FERIEN.on ? '<div class="ferhint">KW antippen = ganze Woche Ferien an/aus · einzelnen Tag antippen = nur dieser Tag frei. Danach „Fertig“. <button class="link sm" data-a="feierNRW">Feiertage NRW eintragen</button></div>' : ''}${seasonHint()}`;
  const rows = [], months = [], cycles = [];
  let m = D.week(ps[0].start).monday, i = 0;
  while (m <= ps[ps.length - 1].end) {
    i++; const w = D.week(m), wd = weekData(w.key), ph = GP[wd.phase], p = phaseAt(m) || phaseAt(D.add(m, 6)), sun = D.add(m, 6), mon = +m.slice(5, 7) - 1;
    const lm = months[months.length - 1]; if (!lm || lm.mon !== mon) months.push({ mon, a: i, b: i }); else lm.b = i;
    const lc = cycles[cycles.length - 1]; if (p) { if (!lc || lc.p.id !== p.id) cycles.push({ p, a: i, b: i }); else lc.b = i; }
    const wdd = wd.days || {}, evs = weekEvents(w.key), items = [];
    for (const d of weekDays(w.key)) { const dd = wdd[d] || {}; if (dd.cancelled || !p) continue; items.push({ d, k: 'tr', r: RATE[dd.rating], rating: dd.rating }); }
    for (const e of evs) items.push({ d: e.d, k: 'ev', title: termTitle(e) });
    items.sort((x, y) => x.d - y.d || (x.k === 'tr' ? -1 : 1));
    const sq = items.map(x => { const date = D.add(m, x.d - 1);
      return x.k === 'ev' ? `<i class="pw-sq ev" title="${WD[x.d]} ${D.short(date)} · ${esc(x.title)}">${WD[x.d].slice(0, 2)}</i>`
        : `<i class="pw-sq tr ${x.r ? 'r' : date < t ? 'past' : ''}" style="${x.r ? `--rc:${x.r.c}` : ''}" title="${WD[x.d]} ${D.short(date)}${x.r ? ' · Bewertung ' + x.rating + '/5' : ''}">${WD[x.d].slice(0, 2)}</i>`; }).join('');
    const ovals = [...games.filter(g => g.date >= m && g.date <= sun).map(g => ({ d: g.date, g })), ...sl.filter(x => x.date >= m && x.date <= sun).map(q => ({ d: q.date, q })),
      ...alts.filter(g => g.alt >= m && g.alt <= sun).map(g => ({ d: g.alt, alt: g }))].sort((a, b) => a.d.localeCompare(b.d)).map(x => {
      if (x.q) return `<span class="pwg q" data-a="open" data-h="#/saison/spiele/tests/termine" title="Offener Termin ${D.wd(x.d)} ${D.short(x.d)}">???</span>`;
      if (x.alt) return `<span class="pwg q alt" data-a="open" data-h="${gameHref(x.alt)}" title="Spieltag evtl. ${D.wd(x.d)} ${D.short(x.d)}">?</span>`;
      const g = x.g, o = outcome(g), q = /offen|\?\?\?/i.test(g.opponent || '');
      return `<span class="pwg ${q ? 'q' : o ? 'o' + o : ''} ${g.cancelled ? 'cx' : ''}" data-a="pwGame" data-id="${esc(g.id)}" data-h="${gameHref(g)}" title="${esc(g.opponent)} · ${D.long(g.date)}${hasRes(g) ? ' · ' + esc(resText(g)) : ''}">${q ? '???' : esc(shortOpp(g.opponent))}</span>`; }).join('');
    const hol = hols[w.key], fr = hol ? [] : holSingles(m);
    const dayBtns = FERIEN.on ? `<div class="pw-days">${[0, 1, 2, 3, 4, 5, 6].map(x => { const d = D.add(m, x), on = isHoliday(d); return `<button class="${on ? 'on' : ''}" data-a="ferienDay" data-d="${d}" aria-pressed="${on}" title="${D.long(d)}${holName(d) ? ' · ' + esc(holName(d)) : ''}"><small>${D.wd(d)}</small>${D.parse(d).getDate()}</button>`; }).join('')}</div>` : '';
    rows.push(`<div class="pw ${FERIEN.on ? 'fer' : ''} ${w.key === curKey ? 'now' : ''} ${sun < t ? 'pastw' : ''} ${hol ? 'hol' : ''}" style="grid-row:${i}" ${w.key === curKey ? 'id="pw-now"' : ''}>
      <button class="pw-ph ${ph ? 'set' : ''}" style="--c:${ph ? ph.c : 'var(--line)'}" data-a="phasePick" data-week="${w.key}" aria-label="Wochenschwerpunkt wählen">${ph ? esc(ph.s) : '+'}</button>
      <div class="pw-mid" ${FERIEN.on ? `data-a="ferienWeek" data-week="${w.key}"` : `data-a="open" data-h="#/training/woche/${w.key}"`}><div class="pw-kw">KW ${w.week}</div><div class="tiny mute">${hol ? 'Ferien' : D.short(m) + '–' + D.short(sun)}</div></div>
      ${FERIEN.on ? dayBtns : `<div class="pw-sqs" data-a="open" data-h="#/training/woche/${w.key}">${sq || (fr.length ? '' : '<span class="tiny mute">–</span>')}${fr.map(d => `<i class="pw-sq fr" title="${D.long(d)} · ${esc(holName(d) || 'frei')}">${D.wd(d)}</i>`).join('')}</div>
      <div class="pw-games">${ovals}</div>`}</div>`);
    m = D.add(m, 7);
  }
  const nowI = rows.findIndex(r => r.includes('id="pw-now"')) + 1;
  return h + months.map(x => { const cs = cycles.filter(c => c.b >= x.a && c.a <= x.b), ks = []; for (let q = x.a; q <= x.b; q++) { const m = /pw-ph set" style="--c:([^"]+)"/.exec(rows[q - 1]); if (m) ks.push(m[1]); }
    return `<div class="card pmon ${nowI >= x.a && nowI <= x.b ? 'now' : ''}"><div class="pmon-h"><b>${MONTHS[x.mon]}</b>${ks.map(c => `<i style="background:${c}"></i>`).join('')}</div><div class="pgrid">${rows.slice(x.a - 1, x.b).map((r, i) => r.replace(/style="grid-row:\d+"/, `style="grid-row:${i + 1}"`)).join('')}${cs.map(c => { const A = Math.max(c.a, x.a) - x.a + 1, B = Math.min(c.b, x.b) - x.a + 2;
      return `<div class="pgc ${c.p.type}" style="grid-row:${A} / ${B};--pc:${PHC[c.p.type]}" data-a="open" data-h="#/saison/phase/${c.p.id}" title="${esc(phaseName(c.p))}"><span>${esc(B - A > 2 ? (c.p.makro === 'RR' ? 'RR' : 'HR') + ' · ' + c.p.label : B - A > 1 ? c.p.label : (c.p.makro === 'RR' ? 'RR' : 'HR'))}</span></div>`; }).join('')}</div></div>`; }).join('');
}
// Lexikon (unter dem Wappen): Mannschaftstaktik · Gruppentaktik · Individualtaktik · Individualtechnik – Athletik ist ein eigener Punkt
// Farbcode 3.0 – Trainingsschwerpunkte: Grün-Verlauf vom Team zum Einzelnen, Spaß = Pink
const LEXAREAS = [['mt', 'Mannschaftstaktik'], ['gt', 'Gruppentaktik'], ['it', 'Individualtaktik'], ['tech', 'Individualtechnik']];
const LEXL = Object.fromEntries(LEXAREAS);
const LEXC = { mt: '#1f5f3a', gt: '#2f8a4c', it: '#5f9a2b', tech: '#8f9f1c', fun: '#db2777' };
const TEAMCATS = ['Gruppentaktik', 'Mannschaftstaktik'];
const TECH_RX = /techni|dribbl|pass|annahme|ballan|mitnahme|schuss|schieß|abschluss|kopfball|flank|finte|jongl|ballführ|ballkontroll|fuß|kontakt|torschuss|volley|einwurf/i;
// Bereich eines Themas: gesetzt (area) oder aus der alten Kategorie abgeleitet
function topicArea(t) {
  if (t.area && LEXL[t.area]) return t.area;
  if (t.cat === 'Mannschaftstaktik' || t.cat === 'Grundlagen') return 'mt';
  if (t.cat === 'Gruppentaktik') return 'gt';
  if (t.cat === 'Individuelle Fähigkeiten') return 'tech';
  return TECH_RX.test(t.title || '') ? 'tech' : 'it';
}
function lexikonView(area) {
  area = LEXL[area] ? area : 'mt';
  let h = `<div class="seg sub4 lexseg">${LEXAREAS.map(([v, l]) => `<button class="${area === v ? 'on' : ''}" style="--ac:${LEXC[v]}" data-a="open" data-h="#/mehr/lexikon/${v}">${l.replace('taktik', '­taktik').replace('technik', '­technik')}</button>`).join('')}</div>`;
  const f = UI.topics, use = topicUse();
  let ts = Store.all('topic').filter(t => topicArea(t) === area).sort(byOrder);
  if (f.ph) ts = ts.filter(t => (t.phases || []).includes(f.ph) || (t.phases || []).includes('ALL'));
  h += chips([['', 'Alle'], ...GP5.map(k => [k, gpS(k)])], f.ph, 'topPh');
  h += `<div class="small row tc" style="margin:2px 4px 8px;--tc:${LEXC[area]};font-weight:750"><span class="grow">${esc(LEXL[area])} · ${cap(ts.length, 'Thema', 'Themen')}</span><button class="link sm" data-a="topOld">${f.old ? 'Normale Reihenfolge' : 'Lange nicht trainiert'}</button></div>`;
  if (f.old && ts.length) { const la = topicLastAll(), alle = Store.all('topic'), dran = alle.filter(x => la[x.id]).length; h += `<div class="card"><div class="row"><b class="grow">Diese Saison schon trainiert</b><span class="tiny">${dran} von ${alle.length} Themen</span></div><div class="prog" style="margin-top:8px"><i style="width:${alle.length ? dran / alle.length * 100 : 0}%"></i></div></div>`; ts.sort((a, b) => (la[a.id] || '').localeCompare(la[b.id] || '') || byOrder(a, b));
    h += `<div class="card list">${ts.map(t => `<div class="li" data-a="topicOpen" data-id="${esc(t.id)}"><span class="dot" style="background:${GP[(t.phases || [])[0]]?.c || LEXC[area]};width:9px;height:9px"></span><div class="grow"><div class="t">${esc(t.title)}</div></div><span class="tiny ${la[t.id] ? 'mute' : 'tnever'}">${la[t.id] ? agoText(la[t.id]) : 'noch nie'}</span></div>`).join('')}</div>`; }
  else h += ts.length ? `<div class="card">${ts.map(t => `<span class="topicchip" style="--ac:${LEXC[area]}" data-a="topicOpen" data-id="${esc(t.id)}">${(t.phases || []).filter(p => p !== 'ALL').map(p => `<span class="dot" style="background:${GP[p]?.c};width:7px;height:7px"></span>`).join('')}${esc(t.title)}${use[t.id] ? ` <span class="n">${use[t.id]}×</span>` : ''}${topicCues(t).length ? '<i class="hc" title="Coaching-Karte vorhanden">3</i>' : ''}</span>`).join('')}</div>` : '<div class="empty">Keine Themen in dieser Auswahl.</div>';
  h += `<div class="infr">${inf(`Antippen öffnet die Coaching-Karte mit drei Stichworten für den Platz. Punkte = Spielphasen, Zahl = so oft schon eingeplant, <i class="hc">3</i> = Karte vorhanden.`)}</div>`;
  { const no = Store.all('topic').filter(t => !topicCues(t).length && cueFor(t.title)).length; if (no) h += `<button class="addbox" data-a="cueAll">${icon('plus')}<span><b>${cap(no, 'Karte', 'Karten')} mit Vorschlägen füllen</b><small>Startpunkt zum Anpassen – vorhandene Karten bleiben, wie sie sind</small></span></button>`; }
  return h;
}
// Hinweis Saisonziele: Hauptschwerpunkte je ≥ 18 % der Wochen, 2 Spaßwochen
// Info Saisonziele (bis jetzt): jede Hauptphase soll über die Saison ≥ 18 % der Wochen ausmachen.
// Kein Zähler – nur ein Hinweis, wenn eine Phase in den bisherigen Wochen darunter liegt (Spaß: 2 pro Saison, anteilig)
function seasonHint() {
  const ps = phases(); if (!ps.length) return '';
  const t = D.today(), hols = holidays(), all = [...new Set(ps.flatMap(p => weeksOf(p).map(w => w.key)))].filter(k => !hols[k]);
  const sofar = all.filter(k => D.fromKey(k) <= t && weekData(k).phase && weekData(k).phase !== 'FREI'); if (sofar.length < 4) return '';
  const cnt = {}; for (const k of sofar) { const ph = weekData(k).phase; cnt[ph] = (cnt[ph] || 0) + 1; }
  const low = GP_MAIN.filter(k => (cnt[k] || 0) / sofar.length < GP_TARGET);
  const funDue = Math.floor(FUN_TARGET * sofar.length / all.length) > (cnt.FUN || 0);
  if (!low.length && !funDue) return '';
  const txt = [...low.map(k => `<b style="color:${GP[k].c}">${esc(GP[k].s)}</b> erst ${Math.round((cnt[k] || 0) / sofar.length * 100)} %`), ...(funDue ? [`noch keine <b style="color:${GP.FUN.c}">Spaßwoche</b>`] : [])];
  return `<div class="hintline">${txt.join(' · ')} · Ziel 18 %</div>`;
}
function viewTraining(parts) {
  let sub = parts[0] || 'woche';
  // Lexikon & Athletik liegen jetzt unter dem Wappen – alte Links leiten weiter
  if (sub === 'athletik' || (sub === 'lexikon' && parts[1] === 'athletik')) { setTimeout(() => go('#/mehr/athletik'), 0); return { title: 'Training', html: '' }; }
  if (sub === 'lexikon' || sub === 'themen') { setTimeout(() => go('#/mehr/lexikon'), 0); return { title: 'Training', html: '' }; }
  if (sub === 'periodisierung') { setTimeout(() => go('#/saison/periodisierung'), 0); return { title: 'Training', html: '' }; } // seit 5.0 nur noch in der Saison
  if (sub === 'plan') return planView(parts[1], parts[2]);
  if (sub === 'platz') return platzView(parts[1], parts[2]);
  if (sub === 'grundformen') return gfView();
  let h = `<div class="seg">${[['woche', 'Trainingswoche'], ['uebungen', 'Übungen']].map(([v, l]) => `<button class="${sub === v ? 'on' : ''}" data-a="open" data-h="#/training/${v}">${l}</button>`).join('')}</div>`;
  let fab = null;
  if (sub === 'uebungen') { h += exerciseList(); fab = 'newExercise'; }
  else h += trainingWeek(parts[1] || D.week(D.today()).key);
  return { title: 'Training', html: h, fab };
}
function makroDistribution(ps) {
  const cnt = {}; let total = 0;
  for (const p of ps) for (const w of weeksOf(p)) { const ph = weekData(w.key).phase; if (GP[ph] && ph !== 'FREI') { cnt[ph] = (cnt[ph] || 0) + 1; total++; } }
  const mk = ps[0] ? MAKRO[ps[0].makro] : '';
  if (!total) return `<div class="tiny mute">${esc(mk)}: noch keine Wochenschwerpunkte</div>`;
  const keys = Object.keys(GP).filter(k => cnt[k]);
  return `<div class="whd-h"><b>${esc(mk)}</b><span>${total} Wochen</span></div><div class="distbar">${keys.map(k => `<i style="width:${cnt[k] / total * 100}%;background:${GP[k].c}"></i>`).join('')}</div>
    <div class="legend">${keys.map(k => `<span><span class="dot" style="background:${GP[k].c};width:8px;height:8px"></span> ${gpS(k)} ${cnt[k]}×</span>`).join('')}</div>`;
}
function mesoDistribution(p) {
  const cnt = {}; let total = 0;
  for (const w of weeksOf(p)) { const ph = weekData(w.key).phase; if (GP[ph] && ph !== 'FREI') { cnt[ph] = (cnt[ph] || 0) + 1; total++; } }
  if (!total) return `<div class="tiny mute">In dieser Phase hat noch keine Woche einen Wochenschwerpunkt.</div>`;
  const keys = Object.keys(GP).filter(k => cnt[k]);
  return `<div class="distbar">${keys.map(k => `<i style="width:${cnt[k] / total * 100}%;background:${GP[k].c}"></i>`).join('')}</div>
    <div class="legend">${keys.map(k => `<span><span class="dot" style="background:${GP[k].c};width:8px;height:8px"></span> ${gpS(k)} ${cnt[k]}×</span>`).join('')}</div>`;
}
function rateRow(key, d, dd) {
  return `<div class="rate"><span>Wie war das Training?</span>${[1, 2, 3, 4, 5].map(n => `<button class="${dd.rating === n ? 'on' : ''}" style="--rc:${RATE[n].c}" data-a="rate" data-week="${key}" data-day="${d}" data-v="${n}" aria-label="${n} von 5 – ${RATE[n].l}">${n}</button>`).join('')}</div>
    <button class="attrow ${dd.att ? 'set' : ''}" data-a="attGo" data-week="${key}" data-day="${d}">${icon('users')}<span class="grow">${dd.att ? esc(attLine(dd)) : 'Anwesenheit eintragen – wer hat gefehlt?'}</span>${icon('chev', 'chev')}</button>`;
}
// Trainingswoche (Version 3.2): jedes Training und jeder Termin als Kachel – antippen öffnet das Pop-up zum Planen
const planState = dd => { const bl = dayBlocks(dd); if (!bl.length) return 'open'; const f = bl.filter(b => (b.items || []).length || (b.k === 'video' && b.text)).length; return f === 0 ? 'open' : f === bl.length ? 'full' : 'part'; };
const PLANL = { open: 'noch offen', part: 'teilweise geplant', full: 'vollständig geplant' };
const dayExNames = dd => dayBlocks(dd).flatMap(b => b.k === 'video' ? (b.text ? [b.text] : []) : (b.items || []).map(it => { const x = Store.get(it.id); return x ? (b.k === 'ath' ? x.name : exName(x)) : ''; })).filter(Boolean);
function trainTile(key, d, dd, date) {
  const t = D.today(), past = date < t, gs = gamesBetween(date, date), tm = trainTime(key, d), head = `<div class="tt-h"><b>${WD[d]}</b><span>${D.short(date)}${tm ? ' · ' + esc(tm) : ''}</span>${date === t ? '<i class="todaytag">heute</i>' : ''}</div>`;
  if (dd.cancelled) return `<button class="ttile cx" data-a="tdayOpen" data-week="${key}" data-day="${d}">${head}<div class="tt-cx">abgesagt</div></button>`;
  if (dd.rating) { const nm = dayExNames(dd);
    return `<button class="ttile rated" data-a="tdayOpen" data-week="${key}" data-day="${d}">${head}<div class="tt-rate"><b>${dd.rating}</b><span>/5 · ${esc(RATE[dd.rating]?.l || '')}</span></div><div class="tt-ex">${nm.map(esc).join(' <i>·</i> ') || '<span class="mute">keine Übungen eingetragen</span>'}</div></button>`; }
  const st = planState(dd), tf = tFocus(dd), bl = dayBlocks(dd);
  return `<button class="ttile ${st}" data-a="tdayOpen" data-week="${key}" data-day="${d}">${head}
    <div class="tt-meta"><span class="tt-st ${st}">${PLANL[st]}</span><span>${dayPlayers(dd)} Spieler${spZu(spTid(date)) !== '' ? ` <i class="spzu">${spZu(spTid(date))}</i>` : ''}</span>${spOn() && spConfState(dd, date) === 'ok' ? '<span>✓ bestätigt</span>' : ''}${gs.length ? `<span>Spiel: ${esc(shortOpp(gs[0].opponent))}</span>` : ''}</div>
    ${tf.length ? `<div class="tt-foc">${esc(tf.join(' · '))}</div>` : ''}
    <div class="tt-bl">${bl.map(b => { const n = (b.items || []).length, who = [b.who, ...(b.co || [])].filter(Boolean).map(firstName);
      return `<div class="tt-r ${n || (b.k === 'video' && b.text) ? '' : 'nada'}" style="--bc:${tphOf(b.k).c}"><span>${esc(tphOf(b.k).l)}</span><em>${b.k === 'video' ? (b.text ? '✓' : '–') : n ? (blockMin(b) ? blockMin(b) + '′' : n + ' Üb.') : '–'}</em><small>${who.length ? esc(who.join(' + ')) : ''}</small></div>`; }).join('')}</div>
    ${past ? '<div class="tt-hint">Bewertung nachtragen</div>' : ''}</button>`;
}
function termTile(key, e, date) { const T = termOf(e);
  return `<button class="ttile term" style="--tc:${T.c}" data-a="termEdit" data-week="${key}" data-id="${esc(e.id)}"><div class="tt-h"><b>${WD[e.d]}</b><span>${D.short(date)}${e.time ? ' · ' + esc(e.time) : ''}</span></div><div class="tt-type">${esc(T.l)}</div><div class="tt-ti">${esc(termTitle(e))}</div>${e.note ? `<div class="tt-ex">${esc(e.note)}</div>` : ''}</button>`; }
function trainingWeek(key) {
  const mon = D.fromKey(key), p = phaseAt(mon) || phaseAt(D.add(mon, 6)), w = weekData(key), days = weekDays(key), extra = w.extraDays || [];
  const prev = D.week(D.add(mon, -7)).key, next = D.week(D.add(mon, 7)).key, wp = GP[w.phase], cur = D.week(D.today()).key;
  let h = `<div class="weekhead"><div class="wh-nav"><button class="iconbtn" data-a="open" data-h="#/training/woche/${prev}" aria-label="Vorherige Woche">${icon('left')}</button>
    <div class="grow"><div class="wh-kw">KW ${D.week(mon).week}</div><div class="wh-dates">${D.short(mon)}–${D.short(D.add(mon, 6))}</div><div class="wh-sub">${p ? esc(phaseName(p)) : 'keine Saisonphase'}</div>
    <button class="wh-now ${key === cur ? 'on' : ''}" data-a="open" data-h="#/training/woche/${cur}" ${key === cur ? 'disabled' : ''}>akt. Woche</button></div>
    <button class="iconbtn" data-a="open" data-h="#/training/woche/${next}" aria-label="Nächste Woche">${icon('right')}</button></div>
    <button class="phpick wk ${wp ? 'set' : ''}" style="--c:${wp ? wp.c : 'var(--mute)'}" data-a="phasePick" data-week="${key}">
      <small>Wochenschwerpunkt</small><span class="wk-main">${wp ? `<span class="phcode">${esc(wp.s)}</span> ${esc(wp.l)}` : 'noch offen – antippen'}</span></button>
    ${(() => { const sg = weekSuggest(key); return sg && !w.phase ? `<button class="wsug" data-a="weekPhaseSet" data-week="${key}" data-v="${sg.ph}">Vorschlag: <b>${esc(gpS(sg.ph))} ${esc(GP[sg.ph].l)}</b><small>${esc(sg.why)}</small></button>` : ''; })()}${mnKarte(key)}${weekGoals(w.phase)}</div>`;
  h += fadenWoche(key) + pzWeek(key) + plKarte(key);
  if (p) h += seasonHint();
  const tiles = [...days.map(d => ({ d, o: 0, html: trainTile(key, d, (w.days || {})[d] || {}, D.add(mon, d - 1)) })),
    ...weekEvents(key).map(e => ({ d: e.d, o: 1, html: termTile(key, e, D.add(mon, e.d - 1)) }))].sort((a, b) => a.d - b.d || a.o - b.o);
  h += `<div class="ttgrid">${tiles.map(x => x.html).join('')}</div>`;
  h += tnWoche(key);
  h += `<button class="addbox" data-a="weekAdd" data-week="${key}">${icon('plus')}<span><b>Zusatztraining, Termin oder Event</b></span></button>`;
  return h;
}
// Pop-up für ein Training: alles zum Planen, Bewerten, Absagen
function dayPopup(key, d) {
  d = +d; const mon = D.fromKey(key), w = weekData(key), dd = (w.days || {})[d] || {}, date = D.add(mon, d - 1), extra = w.extraDays || [];
  UI.tday = { key, d };
  const isX = extra.includes(d) && !(setting().trainingDays || [2, 4, 5]).includes(d);
  let b;
  if (dd.cancelled) b = `<div class="cxinfo">Dieses Training ist abgesagt.</div><button class="btn" style="width:100%" data-a="trCancel" data-week="${key}" data-day="${d}">Doch stattfinden lassen</button>`;
  else {
    const tops = (dd.topics || []).map(id => Store.get(id)).filter(Boolean), games = gamesBetween(date, date);
    b = `<div class="pop-top"><span class="grow" style="font-weight:750">Spieler${spZu(spTid(date)) !== '' ? ` <span class="mute" style="font-weight:650">${spZu(spTid(date))}</span>` : ''}</span><div class="stepper smini dayn"><button data-a="dayN" data-week="${key}" data-day="${d}" data-d="-1" aria-label="Weniger Spieler">−</button><b>${dayPlayers(dd)}</b><button data-a="dayN" data-week="${key}" data-day="${d}" data-d="1" aria-label="Mehr Spieler">+</button></div></div>
      ${games.map(g => `<div class="gamelink" data-a="open" data-h="#/spiele/${encodeURIComponent(g.id)}">${icon('spiele', 'mini')} Spiel: <b>${esc(g.opponent)}</b>${g.kickoff ? ' · ' + esc(g.kickoff) : ''}${icon('chev', 'chev')}</div>`).join('')}
      <div class="sub"><span class="grow">Trainingsschwerpunkt</span><button class="link" data-a="pickDay" data-what="topics" data-week="${key}" data-day="${d}">+ wählen</button></div>
      <div>${tops.map(t => `<button class="topicchip" data-a="topicOpen" data-id="${esc(t.id)}">${esc(t.title)}${topicCues(t).length ? '<i class="hc">3</i>' : ''}</button>`).join('')}${dd.fun ? `<span class="topicchip">Spaß</span>` : ''}${tops.length || dd.fun ? '' : '<span class="tiny mute">Mannschafts-, Gruppen-, Individualtaktik, Technik oder Spaß</span>'}</div>
      ${taZeile(key, d, dd)}${trainerRow(key, d, dd)}${vorabRow(key, d, dd)}${talkRow(key, d)}${ivRow(key, d, dd)}${std10Row(key, d, dd)}${brZeile(dd)}${tcTagZeile(date)}${ktZeile(date)}${heuteRow(key, d, dd)}
      <div class="sub"><span class="grow">Ablauf</span>${plKnopf(key, d, dd, date)}</div>${platzKnopf(key, d, dd, date)}${dayPlan(key, d, dd)}${ppZeile(key, d, dd)}${ztZeile(key, d, dd)}${materialRow(dd)}
      <div class="f" style="margin:10px 0 0"><textarea data-a="dayNote" data-week="${key}" data-day="${d}" placeholder="Notiz zum Training…" style="min-height:52px">${esc(dd.note || '')}</textarea></div>
      ${spConfBtn(key, d, dd, date, 'block')}
      ${date <= D.today() ? rateRow(key, d, dd) + stTag(dd, date) : ''}
      ${ROLE === 'viewer' ? '' : picBox(key, d, dd)}
      ${isX ? `<button class="link sm" data-a="xDayDel" data-week="${key}" data-day="${d}" style="margin-top:8px">Zusatztraining entfernen</button>` : ''}`;
  }
  Sheet.open(`${WD[d]} ${D.short(date)}${trainTime(key, d) ? ' · ' + trainTime(key, d) : ''}`, b);
  Sheet.kind = 'tday'; $('#sheet').classList.add('k-tday');
}
const exName = e => e.name + (e.variant ? ' ' + e.variant : '');
function fitRange(e) { const ks = Object.keys(e.fit || {}).map(Number).filter(n => e.fit[n]); const a = Math.min(...ks), b = Math.max(...ks); return ks.length ? `${a === b ? a : a + '–' + b} Spieler` : ''; }
// Übungskategorien (wie im Trainingskatalog)
const EXCATS = ['Umschaltspiel', 'Zweikampf', 'Über-/Unterzahl', 'Torabschluss', 'Technik', 'Passspiel', 'Gruppentaktik', 'Positionsspiel'];
const catKey = s => String(s || '').toLowerCase().replace(/[^a-zäöüß]/g, '');
const normCat = s => EXCATS.find(c => catKey(c) === catKey(s)) || String(s || '').trim();
const exCats = () => [...new Set([...EXCATS, ...Store.all('exercise').map(e => e.cat).filter(Boolean)])];
const exLines = t => String(t || '').split('\n').map(s => s.replace(/^[•\-–*]\s*/, '').trim()).filter(Boolean);
const exText = e => [exName(e), e.cat, e.expl, e.setup, e.rules, e.focusTxt, e.coach, e.coachDef, e.provo, e.variations].filter(Boolean).join(' ').toLowerCase();
function exerciseList() {
  const f = UI.ex; if (f.n == null) f.n = setting().exPlayers || 16;
  const lv = x => LVL3.indexOf(x);
  const all = Store.all('exercise');
  let ex = all;
  if (f.cat) ex = ex.filter(e => f.cat === '-' ? !e.cat : e.cat === f.cat);
  if (f.diff) ex = ex.filter(e => e.diff === f.diff);
  if (f.int) ex = ex.filter(e => e.intensity === f.int);
  if (f.ph) ex = ex.filter(e => (e.phases || []).includes(f.ph));
  if (f.tph) ex = ex.filter(e => f.tph === '-' ? !(e.tphases || []).length : (e.tphases || []).includes(f.tph));
  if (f.q) ex = ex.filter(e => exText(e).includes(f.q));
  const fit = e => (e.fit || {})[f.n] || 0;
  const sorts = { fit: (a, b) => fit(b) - fit(a) || byName(a, b), name: byName, diff: (a, b) => lv(a.diff) - lv(b.diff), int: (a, b) => lv(b.intensity) - lv(a.intensity), rating: (a, b) => (b.rating || 0) - (a.rating || 0) };
  ex.sort(sorts[f.sort] || sorts.fit);
  if (f.sort === 'fit' && f.onlyFit) ex = ex.filter(e => fit(e) > 0);
  const cats = exCats().filter(c => all.some(e => e.cat === c));
  // aufgeräumt (3.2): Suche + Plus, darunter Spielerzahl, Filter-Knopf, Sortierung; Filter klappen auf
  const act = [['tph', f.tph, f.tph === '-' ? 'ohne Phase' : f.tph && tphOf(f.tph).l], ['ph', f.ph, f.ph && FOCUS[f.ph]?.s], ['cat', f.cat, f.cat === '-' ? 'ohne Kategorie' : f.cat], ['diff', f.diff, f.diff && 'Schwierigkeit ' + f.diff], ['int', f.int, f.int && 'Intensität ' + f.int]].filter(x => x[1]);
  const fchips = (k, opts) => `<div class="fgrp">${opts.map(([v, l]) => `<button class="chip ${String(f[k] || '') === String(v) ? 'on' : ''}" data-a="exSetF" data-f="${k}" data-v="${esc(v)}">${esc(l)}</button>`).join('')}</div>`;
  let h = `<div class="searchrow"><input class="search" type="search" placeholder="Übung suchen …" value="${esc(f.q)}" data-a="exQ"><button class="addsq" data-a="newExercise" aria-label="Neue Übung" title="Neue Übung">${icon('plus')}</button></div><div id="results">
    <div class="exbar"><div class="stepper" title="Spieler" aria-label="Spieler"><button data-a="exN" data-d="-1" aria-label="Weniger Spieler">−</button><b>${f.n}</b><button data-a="exN" data-d="1" aria-label="Mehr Spieler">+</button></div>
      <button class="fbtn ${f.open ? 'on' : ''}" data-a="exFilt">${icon('filter')}Filter${act.length ? ` <i>${act.length}</i>` : ''}</button>
      <select class="sortsel" data-a="exSel" data-f="sort" aria-label="Sortierung"><option value="fit" ${f.sort === 'fit' ? 'selected' : ''}>passend</option><option value="name" ${f.sort === 'name' ? 'selected' : ''}>A–Z</option><option value="diff" ${f.sort === 'diff' ? 'selected' : ''}>leicht ↑</option><option value="int" ${f.sort === 'int' ? 'selected' : ''}>intensiv ↓</option><option value="rating" ${f.sort === 'rating' ? 'selected' : ''}>★</option></select></div>
    ${f.open ? `<div class="card fpanel"><div class="fl">Trainingsphase</div>${fchips('tph', [...TPH.map(t => [t.k, t.l]), ['-', 'ohne']])}
      <div class="fl">Wochenschwerpunkt</div>${fchips('ph', Object.entries(FOCUS).map(([k, v]) => [k, v.s]))}
      ${cats.length ? `<div class="fl">Kategorie</div>${fchips('cat', [...cats.map(c => [c, c]), ...(all.some(e => !e.cat) ? [['-', 'ohne']] : [])])}` : ''}
      <div class="two"><div><div class="fl">Schwierigkeit</div>${fchips('diff', LVL3.map(x => [x, x]))}</div><div><div class="fl">Intensität</div>${fchips('int', LVL3.map(x => [x, x]))}</div></div>
      ${act.length ? `<button class="link sm" data-a="exClear">Alle Filter zurücksetzen</button>` : ''}</div>`
      : act.length ? `<div class="factive">${act.map(([k, , l]) => `<button class="chip on" data-a="exSetF" data-f="${k}" data-v="">${esc(l)} ×</button>`).join('')}</div>` : ''}
    <div class="tiny mute" style="margin:2px 4px 6px">${cap(ex.length, 'Übung', 'Übungen')}${f.sort === 'fit' ? ` · passend für ${f.n} Spieler zuerst` : ''}</div>`;
  if (!act.length && !f.q && !f.open) h += eoKarte();
  h += `<div class="card list exlist">${ex.map(e => { const s = fit(e); return `<div class="li" data-a="exOpen" data-id="${esc(e.id)}">${exPicSmall(e)}<div class="grow"><div class="t">${esc(exName(e))}</div>
    <div class="exmeta">${[(e.tphases || []).map(k => tphOf(k).l).join(', '), (e.phases || []).map(k => FOCUS[k]?.s).filter(Boolean).join(' '), e.cat].filter(Boolean).map(esc).join(' · ')}</div>
    <div class="tiny mute">${esc([e.players || fitRange(e), e.intensity && 'Intensität ' + e.intensity, e.rating && '★'.repeat(e.rating)].filter(Boolean).join(' · ') || 'Spielerzahl nicht hinterlegt')}</div></div><span class="fitb fit${s}">${FITL[s]}</span></div>`; }).join('') || '<div class="empty">Keine Übungen gefunden.</div>'}</div>`;
  const used = Img.used();
  h += `<button class="addbox" data-a="open" data-h="#/training/grundformen">${icon('board')}<span><b>${GF.length} Grundformen ansehen</b><small>Fertige Übungen mit Skizze, Regeln und Coaching-Punkten</small></span></button><button class="addbox" data-a="exImport">${icon('plus')}<span><b>Übungen aus PowerPoint übernehmen</b><small>Katalog (.pptx) wählen – Texte und Bilder landen direkt hier</small></span></button><button class="addbox" data-a="mdImport">${icon('plus')}<span><b>Übungen aus Notizen übernehmen</b><small>Obsidian-Vault, Markdown oder Text – mit Vorschau</small></span></button>`;
  h += `<div class="tiny mute" style="margin:4px">Bilder: ${fmtBytes(used)} von ${fmtBytes(IMG_QUOTA)} Speicher belegt (${Math.max(0.1, Math.round(used / IMG_QUOTA * 1000) / 10).toString().replace('.', ',')} %).</div></div>`;
  return h;
}
const fmtBytes = b => b >= 1024 ** 3 ? (b / 1024 ** 3).toFixed(1).replace('.', ',').replace(',0', '') + ' GB' : b >= 1024 ** 2 ? (b / 1024 ** 2).toFixed(1).replace('.', ',') + ' MB' : Math.round(b / 1024) + ' KB';
function exerciseDetail(id) {
  const e = Store.get(id); if (!e) return;
  const list = t => { const l = exLines(t); return l.length > 1 ? `<ul class="exul">${l.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : `<p class="exp">${esc(l[0])}</p>`; };
  const secs = [['Aufbau', e.setup], ['Regeln', e.rules], ['Schwerpunkt', e.focusTxt], ['Provokationsregeln', e.provo],
    ['Erklärung', e.expl], ['Material', e.material], ['Vorteile', e.pros], ['Nachteile', e.cons], ['Vorteile der Variation', e.varPros], ['Nachteile der Variation', e.varCons]].filter(x => exLines(x[1]).length);
  let fitg = ''; for (let n = 1; n <= 21; n++) { const s = (e.fit || {})[n] || 0; fitg += `<span class="fitb fit${s}" style="text-align:center">${n}</span>`; }
  const plannedIn = Store.all('week').filter(w => Object.values(w.days || {}).some(d => (d.exercises || []).includes(id))).length;
  const pics = (e.imgs || []).map((im, i) => `<button class="expic" data-a="exPic" data-id="${esc(id)}" data-i="${i}" style="aspect-ratio:${im.w || 4}/${im.h || 3}" aria-label="Bild groß anzeigen">${Img.tag(im.p, '', 'Übungsbild')}</button>`).join('');
  const gfS = !pics && e.gf && gfOf(e.gf) ? gfSvg(gfOf(e.gf)) + gfLeg : '';
  Sheet.open(exName(e), `${pics ? `<div class="expics">${pics}</div>` : gfS}<div class="kp3" style="margin:${pics || gfS ? 10 : 0}px 0 9px"><div><small>Spieler</small><b>${esc(e.players || fitRange(e).replace(' Spieler', '') || '–')}</b></div><div><small>Intensität</small><b>${esc(e.intensity || '–')}</b></div><div><small>Schwierigkeit</small><b>${esc(e.diff || '–')}</b></div></div><div class="badges" style="margin-top:0">${e.cat ? badge(e.cat, '#55468a') : ''}${(e.tphases || []).map(k => badge(tphOf(k).l, tphOf(k).c)).join('')}${(e.phases || []).filter(k => FOCUS[k]).map(k => badge(FOCUS[k].s + ' · ' + FOCUS[k].l, FOCUS[k].c)).join('')}</div>${stBox(e)}
    ${secs.length ? secs.map(([k, v]) => `<div class="exsec"><div class="sub">${esc(k)}</div>${k === 'Coaching' ? `<ol class="exnum">${exLines(v).map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : list(v)}</div>`).join('') : '<div class="mute small" style="margin-top:14px">Noch keine Beschreibung – über „Bearbeiten“ ergänzen.</div>'}
    ${ppUebung(e)}${ucDetail(e)}
    <div class="sub" style="margin-top:14px">Feldspieler (grün = ideal, hell = möglich)${e.players ? ` · laut Vorlage ${esc(e.players)}` : ''}</div><div class="fitgrid">${fitg}</div>
    ${e.link ? `<p><a class="link" href="${esc(e.link)}" target="_blank" rel="noopener">${icon('link')} Video / Link öffnen</a></p>` : ''}
    ${uebThemen(id)}${netzUebung(id)}${famHtml(e)}<div class="tiny mute" style="margin-top:12px">${plannedIn ? `In ${cap(plannedIn, 'Trainingswoche', 'Trainingswochen')} eingeplant.` : 'Noch in keiner Trainingswoche eingeplant.'}${exTrainings(id) ? ' ' + exTrainings(id) : ''}${e.src ? ` · Quelle: ${esc(e.src)}` : ''}</div>`,
    `<button class="btn primary" data-a="editExercise" data-id="${esc(id)}">${icon('edit')} Bearbeiten</button>`);
}
// Bilder im Formular: vorhandene {p,t,w,h,b} oder neue {blob, prev, w, h}
function exImgBox() {
  const L = FORM.imgs || [];
  return `${L.map((im, i) => `<div class="eximg"><img src="${esc(im.prev || Img.src(im.t || im.p))}" data-img="${esc(im.prev ? '' : im.t || im.p)}" alt="">
      <div class="eximg-b">${i ? `<button type="button" class="iconbtn" data-a="exImgFirst" data-i="${i}" title="Als Titelbild">★</button>` : '<span class="tiny mute">Titelbild</span>'}<button type="button" class="iconbtn" data-a="exImgDel" data-i="${i}" aria-label="Bild entfernen">${icon('trash')}</button></div></div>`).join('')}
    <label class="eximg add">${icon('plus')}<span>Bild hinzufügen</span><input type="file" accept="image/*" multiple hidden data-a="exImgAdd"></label>
    <button type="button" class="eximg add" data-a="exImgBoards">${icon('edit')}<span>Aus Taktiktafel</span></button>
    ${FORM.boardPick ? `<div class="exboards">${(Boards.list || []).length ? Boards.list.map(b => `<button type="button" class="tbthumb" data-a="exImgBoard" data-id="${esc(b.id)}"><img src="${esc(b.img || '')}" alt=""><span>${esc(b.title || 'Ohne Titel')}</span></button>`).join('') : `<div class="tiny mute">${Boards.list === null ? 'Lädt…' : 'Noch keine Bilder in der Taktiktafel gespeichert.'}</div>`}</div>` : ''}`;
}
const exImgRedraw = () => { const b = $('#exImgs'); if (b) b.innerHTML = exImgBox(); };
async function exImgFromBlob(blob) {
  const r = await Img.shrink(blob);
  FORM.imgs.push({ ...r, prev: URL.createObjectURL(r.thumb) }); exImgRedraw();
}
function exerciseForm(e = {}, isNew) {
  const cats = exCats();
  openForm({
    title: isNew ? 'Neue Übung' : 'Übung bearbeiten', value: e,
    fields: [[{ k: 'name', l: 'Name', auto: isNew }, { k: 'variant', l: 'Variante (z. B. 1, 2)' }],
      { k: 'cat', l: 'Kategorie', t: 'select', opts: [['', '– keine –'], ...cats.map(c => [c, c])] },
      { t: 'html', html: `<div class="f"><div class="lab">Bilder (werden automatisch verkleinert)</div><div class="eximgs" id="exImgs"></div></div>` },
      { k: 'setup', l: 'Aufbau', t: 'textarea', ph: 'Ein Punkt pro Zeile' },
      { k: 'rules', l: 'Regeln', t: 'textarea', ph: 'Ein Punkt pro Zeile' },
      { k: 'focusTxt', l: 'Schwerpunkt (Text)', t: 'textarea' },
      { k: 'phases', l: 'Schwerpunkt-Spielphase (für Filter und Wochenplanung)', t: 'chips', opts: Object.entries(FOCUS).map(([k, v]) => [k, v.s + ' · ' + v.l]) },
      { k: 'bau', l: 'Hilft bei diesen Baustellen (Spielerentwicklung)', t: 'chips', opts: Object.entries(DEVA).map(([k, v]) => [k, v.l]) },
      { k: 'coach', l: 'Coaching', t: 'textarea', ph: 'Ein Punkt pro Zeile' },
      { k: 'coachDef', l: 'Coaching Verteidiger', t: 'textarea' },
      { k: 'provo', l: 'Provokationsregeln', t: 'textarea', ph: 'Ein Punkt pro Zeile' },
      { k: 'tphases', l: 'Trainingsphase (wo wird die Übung eingesetzt?)', t: 'chips', opts: TPH.map(t => [t.k, t.l]) },
      { k: 'players', l: 'Spielerzahl laut Vorlage', ph: 'z. B. 10-16 Spieler' },
      { k: 'fit', l: 'Passt für … Feldspieler', t: 'fit' },
      { k: 'diff', l: 'Schwierigkeit', t: 'seg', opts: [...LVL3.map(x => [x, x]), ['', 'offen']] },
      { k: 'intensity', l: 'Intensität', t: 'seg', opts: LVL3.map(x => [x, x]), def: 'mittel' }, { k: 'sprint', l: 'Volle Sprints dabei', t: 'toggle' },
      { k: 'rating', l: 'Bewertung', t: 'seg', opts: [[0, '–'], [1, '★'], [2, '★★'], [3, '★★★'], [4, '★★★★'], [5, '★★★★★']] },
      { k: 'expl', l: 'Erklärung / Notiz', t: 'textarea' }, { k: 'material', l: 'Material' },
      { k: 'pros', l: 'Vorteile', t: 'textarea' }, { k: 'cons', l: 'Nachteile', t: 'textarea' },
      { k: 'variations', l: 'Variationen', t: 'textarea' }, [{ k: 'varPros', l: 'Vorteile Variation' }, { k: 'varCons', l: 'Nachteile Variation' }],
      { k: 'link', l: 'Link (Video, Instagram …)', t: 'url' }],
    onSave: async v => {
      if (!v.name) return toast('Bitte einen Namen eingeben');
      if (FORM.busy) return; FORM.busy = true;
      v.rating = +v.rating || 0; const id = e.id || uid('ex'), old = e.imgs || [], imgs = [];
      const btn = $('#sheet [data-a="formSave"]'); if (btn) btn.textContent = 'Speichert…';
      try {
        for (const im of FORM.imgs) imgs.push(im.p ? { p: im.p, t: im.t, w: im.w, h: im.h, b: im.b, ...(im.k ? { k: im.k } : {}) } : await Img.store(id, im));
      } catch (err) { FORM.busy = false; if (btn) btn.textContent = 'Speichern'; return alert(imgErr(err)); }
      const gone = old.filter(o => !imgs.some(n => n.p === o.p)); if (gone.length) Img.remove(gone.flatMap(o => [o.p, o.t]));
      Store.put(id, 'exercise', { ...(e.id ? Store.data(e.id) : {}), ...v, imgs }); FORM.busy = false; await Sheet.close(); render();
    },
    onDelete: isNew ? null : async () => { if (!confirmDel('Übung')) return; Img.remove((e.imgs || []).flatMap(o => [o.p, o.t])); Store.remove(e.id); await Sheet.close(); render(); },
  });
  FORM.imgs = (e.imgs || []).map(x => ({ ...x })); FORM.boardPick = false; exImgRedraw();
}
const imgErr = err => {
  const m = (err && (err.message || err.error)) || String(err);
  return /bucket/i.test(m) && /not found/i.test(m) ? 'Der Bilder-Speicher ist in Supabase noch nicht eingerichtet (Bucket „uebungen“ fehlt). Einmal das SQL aus der Anleitung ausführen, dann klappt es.'
    : /row-level security|policy|unauthorized|403/i.test(m) ? 'Supabase lehnt das Bild ab (Zugriffsregeln für den Bilder-Speicher fehlen). Einmal das SQL aus der Anleitung ausführen.'
      : 'Bild konnte nicht gespeichert werden: ' + m;
};

// ───────────────────────── Übungsbilder (Supabase Storage) ─────────────────────────
// Bilder liegen im privaten Bucket „uebungen“ unter <Eigentümer-ID>/<Team>/<Übung>/<zufall>.webp, dazu ein Vorschaubild (_t).
// In der Übung steht nur der Pfad: imgs [{p, t, w, h, b}] (b = Bytes, für die Speicheranzeige; k = 'import' bei Katalog-Bildern).
const IMG_BUCKET = 'uebungen', IMG_MAX = 1600, IMG_THUMB = 360, IMG_QUOTA = 1024 ** 3;
const blobToDataURL = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });
const Img = {
  urls: (() => { try { return JSON.parse(localStorage.getItem('ca_imgurls') || '{}'); } catch (_) { return {}; } })(),
  local: new Map(), pend: new Set(), waiting: false,
  owner() { return Store.owner || Store.user?.id || 'local'; },
  saveUrls() { try { const now = Date.now(); for (const k in this.urls) if (this.urls[k].x < now) delete this.urls[k]; localStorage.setItem('ca_imgurls', JSON.stringify(this.urls)); } catch (_) { } },
  // URL sofort (aus dem Zwischenspeicher) oder '' – dann wird sie nachgeladen und das Bild nachträglich gesetzt
  src(p) {
    if (!p) return '';
    if (!REMOTE) { if (!this.local.has(p)) { try { const d = localStorage.getItem('ca_img_' + p); if (d) this.local.set(p, d); } catch (_) { } } return this.local.get(p) || ''; }
    const u = this.urls[p]; if (u && u.x > Date.now() + 3600e3) return u.u;
    this.pend.add(p); this.kick(); return '';
  },
  kick() {
    if (this.waiting) return; this.waiting = true;
    setTimeout(async () => {
      const ps = [...this.pend]; this.pend.clear();
      try {
        for (let i = 0; i < ps.length; i += 100) {
          const { data, error } = await Store.sb.storage.from(IMG_BUCKET).createSignedUrls(ps.slice(i, i + 100), 7 * 86400);
          if (error) throw error;
          for (const r of data) if (r.signedUrl) this.urls[r.path] = { u: r.signedUrl, x: Date.now() + 7 * 86400e3 };
        }
        this.saveUrls(); this.fill();
      } catch (e) { console.warn('Bilder', e); }
      this.waiting = false; if (this.pend.size) this.kick();
    }, 30);
  },
  fill() { $$('img[data-img]').forEach(im => { if (im.dataset.img && !im.getAttribute('src')) { const s = this.src(im.dataset.img); if (s) im.src = s; } }); },
  tag(p, cls = '', alt = '') { const s = this.src(p); return `<img class="${cls}" data-img="${esc(p)}" ${s ? `src="${esc(s)}"` : ''} alt="${esc(alt)}" loading="lazy">`; },
  // Bild verkleinern (max. 1600 px) + Vorschaubild (360 px); WebP, wo der Browser es kann, sonst JPEG
  async shrink(src, crop) {
    let bmp;
    try { bmp = await createImageBitmap(src); }
    catch (_) { bmp = await new Promise((res, rej) => { const im = new Image(), u = URL.createObjectURL(src); im.onload = () => res(im); im.onerror = () => rej(new Error('Bildformat wird nicht unterstützt')); im.src = u; }); }
    const W = bmp.width, H = bmp.height, c = crop || { l: 0, t: 0, r: 0, b: 0 };
    const sx = W * c.l, sy = H * c.t, sw = W * (1 - c.l - c.r), sh = H * (1 - c.t - c.b);
    const draw = max => { const s = Math.min(1, max / Math.max(sw, sh)), cv = document.createElement('canvas'); cv.width = Math.round(sw * s); cv.height = Math.round(sh * s);
      const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.imageSmoothingQuality = 'high'; g.drawImage(bmp, sx, sy, sw, sh, 0, 0, cv.width, cv.height); return cv; };
    const enc = (cv, q) => new Promise(res => cv.toBlob(b => b && b.type === 'image/webp' ? res(b) : cv.toBlob(j => res(j), 'image/jpeg', q + 0.03), 'image/webp', q));
    const big = draw(IMG_MAX), small = draw(IMG_THUMB);
    const blob = await enc(big, 0.82), thumb = await enc(small, 0.75);
    bmp.close && bmp.close();
    return { blob, thumb, w: big.width, h: big.height };
  },
  async store(exId, r, kind) {
    const ext = r.blob.type === 'image/webp' ? '.webp' : '.jpg', base = `${this.owner()}/${TEAM}/${exId.replace(/[^a-z0-9_-]/gi, '_')}/${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const p = base + ext, t = base + '_t' + ext;
    await this.upload(p, r.blob); await this.upload(t, r.thumb);
    return { p, t, w: r.w, h: r.h, b: r.blob.size + r.thumb.size, ...(kind ? { k: kind } : {}) };
  },
  async upload(path, blob) {
    if (!REMOTE) { const d = await blobToDataURL(blob); this.local.set(path, d); try { localStorage.setItem('ca_img_' + path, d); } catch (_) { } return; }
    const { error } = await Store.sb.storage.from(IMG_BUCKET).upload(path, blob, { contentType: blob.type, cacheControl: '31536000', upsert: false });
    if (error) throw error;
  },
  async remove(paths) {
    paths = paths.filter(Boolean); if (!paths.length) return;
    paths.forEach(p => { this.local.delete(p); delete this.urls[p]; try { localStorage.removeItem('ca_img_' + p); } catch (_) { } }); this.saveUrls();
    if (REMOTE) { const { error } = await Store.sb.storage.from(IMG_BUCKET).remove(paths); if (error) console.warn('Bilder löschen', error); }
  },
  used() { return Store.all('exercise').reduce((s, e) => s + (e.imgs || []).reduce((a, i) => a + (i.b || 0), 0), 0) + trainingPics().reduce((s, x) => s + (x.dd.pic.b || 0), 0); },
};
function lightbox(src) {
  let lb = $('#lightbox'); if (!lb) { lb = document.createElement('div'); lb.id = 'lightbox'; lb.dataset.a = 'lbClose'; document.body.appendChild(lb); }
  lb.innerHTML = `<button class="lbx" data-a="lbClose" aria-label="Schließen">✕</button><img src="${esc(src)}" alt="">`; lb.hidden = false;
}

// ───────────────────────── Übungen aus PowerPoint (Trainingskatalog) ─────────────────────────
// Erwartet je Folie: Titel, Bild (Feld-Grafik) und Abschnitte „Aufbau:“, „Regeln:“, „Schwerpunkt:“, „Coaching:“ (darin „Verteidiger:“), „Provokationsregeln:“.
// Ein Inhaltsverzeichnis wie „Umschaltspiel S. 4-9“ wird als Kategorie übernommen.
const loadScript = src => new Promise((res, rej) => { if (loadScript[src]) return res(); const s = document.createElement('script'); s.src = src; s.onload = () => { loadScript[src] = 1; res(); }; s.onerror = () => rej(new Error('Programmteil konnte nicht geladen werden – Internetverbindung prüfen.')); document.head.appendChild(s); });
const PPT_HEADS = [[/^aufbau$/, 'setup'], [/^regeln?$/, 'rules'], [/^schwerpunkte?$/, 'focusTxt'], [/^coaching$/, 'coach'], [/^verteid(i)?ger$/, 'coachDef'], [/^provokations?regeln?$/, 'provo'], [/^material$/, 'material'], [/^variation(en)?$/, 'variations']];
async function pptxParse(file) {
  await loadScript('vendor/jszip.min.js');
  const zip = await window.JSZip.loadAsync(file);
  const xml = async p => { const f = zip.file(p); return f ? new DOMParser().parseFromString(await f.async('string'), 'application/xml') : null; };
  const rels = async p => { const d = await xml(p), m = {}; if (d) for (const r of d.getElementsByTagName('Relationship')) m[r.getAttribute('Id')] = r.getAttribute('Target'); return m; };
  const join = (base, t) => { const parts = base.split('/'); parts.pop(); for (const s of t.split('/')) { if (s === '..') parts.pop(); else if (s !== '.') parts.push(s); } return parts.join('/'); };
  const pres = await xml('ppt/presentation.xml'); if (!pres) throw new Error('Das ist keine PowerPoint-Datei (.pptx).');
  const prel = await rels('ppt/_rels/presentation.xml.rels');
  const files = [...pres.getElementsByTagName('p:sldId')].map(s => join('ppt/presentation.xml', prel[s.getAttribute('r:id')]));
  const slides = [], cats = [];
  for (let i = 0; i < files.length; i++) {
    const d = await xml(files[i]); if (!d) continue;
    const root = d.documentElement, hidden = root.getAttribute('show') === '0';
    const srel = await rels(files[i].replace(/slides\/(slide\d+\.xml)$/, 'slides/_rels/$1.rels'));
    let title = '', lines = [];
    for (const sp of d.getElementsByTagName('p:sp')) {
      const ph = sp.getElementsByTagName('p:ph')[0], isTitle = ph && /title/i.test(ph.getAttribute('type') || '');
      const ps = [...sp.getElementsByTagName('a:p')].map(p => [...p.getElementsByTagName('a:t')].map(t => t.textContent).join('').replace(/\s+/g, ' ').trim()).filter(Boolean);
      if (isTitle && !title) title = ps.join(' '); else lines.push(...ps);
    }
    let img = null, best = -1;
    for (const pic of d.getElementsByTagName('p:pic')) {
      const blip = pic.getElementsByTagName('a:blip')[0], rid = blip && blip.getAttribute('r:embed'); if (!rid || !srel[rid]) continue;
      const ext = pic.getElementsByTagName('a:ext')[0], area = ext ? (+ext.getAttribute('cx') || 0) * (+ext.getAttribute('cy') || 0) : 0;
      const sr = pic.getElementsByTagName('a:srcRect')[0], g = k => Math.max(0, (+(sr && sr.getAttribute(k)) || 0) / 100000);
      if (area > best) { best = area; img = { path: join(files[i], srel[rid]), crop: { l: g('l'), t: g('t'), r: g('r'), b: g('b') } }; }
    }
    for (const l of lines) { const m = l.match(/^(.+?)\s+S\.\s*(\d+)\s*(?:[-–]\s*(\d+))?$/); if (m) cats.push({ cat: normCat(m[1].replace(/\/\s+/g, '/')), from: +m[2], to: +(m[3] || m[2]) }); }
    slides.push({ no: i + 1, hidden, title, lines, img });
  }
  const out = [];
  for (const s of slides) {
    if (s.hidden) continue;
    const ex = {}; let key = null, title = s.title;
    for (const l of s.lines) {
      const head = l.replace(/^[^A-Za-zÄÖÜäöü]+/, '').replace(/\s*:\s*$/, '').trim().toLowerCase();
      const hit = l.length < 30 && /:\s*$/.test(l) && PPT_HEADS.find(([re]) => re.test(head));
      if (hit) { key = hit[1]; continue; }
      if (!key) { if (!title) title = l; continue; }
      ex[key] = (ex[key] ? ex[key] + '\n' : '') + l;
    }
    if (!title || !(ex.setup || ex.rules)) continue;
    const c = cats.find(c => s.no >= c.from && s.no <= c.to);
    const pl = (ex.setup || '').split('\n').find(l => /\d\s*Spieler/i.test(l)) || '';
    const fit = {}; let m;
    if ((m = pl.match(/(\d+)\s*(?:-|–|bis)\s*(\d+)\s*Spieler/i))) { for (let n = +m[1]; n <= Math.min(21, +m[2]); n++) fit[n] = 2; }
    else if ((m = pl.match(/((?:\d+\s*(?:,|oder|und)\s*)+\d+)\s*Spieler/i))) m[1].split(/\D+/).map(Number).filter(n => n >= 1 && n <= 21).forEach(n => { fit[n] = 2; });
    else if ((m = pl.match(/(\d+)\s*Spieler/i)) && +m[1] <= 21) fit[+m[1]] = 2;
    const ft = (ex.focusTxt || '') + ' ' + (c ? c.cat : ''), phases = [];
    if (/ballverlust|gegenpressing/i.test(ft)) phases.push('UBV');
    if (/ballgewinn/i.test(ft)) phases.push('UBG');
    if (!phases.length && /umschalt/i.test(ft)) phases.push('UBG', 'UBV');
    out.push({ ...ex, name: title, cat: c ? c.cat : '', players: (pl.match(/[\d\s,–\-]+(?:oder\s+\d+\s*)?Spieler/i) || [''])[0].trim(), fit, phases, img: s.img, slide: s.no });
  }
  return { zip, list: out, src: file.name.replace(/\.pptx?$/i, '').replace(/^[0-9a-f]{8}-/i, '').replace(/[_]+/g, ' ').trim() };
}
const PPT = { data: null, sel: new Set(), urls: [] };
function pptxSheet(msg = '') {
  const d = PPT.data;
  if (!d) {
    return Sheet.open('Übungen aus PowerPoint', `<p class="small">Wähle deinen Übungskatalog als <b>.pptx</b>. Jede Folie mit Titel, Bild und den Abschnitten <i>Aufbau, Regeln, Schwerpunkt, Coaching, Provokationsregeln</i> wird zu einer Übung – mit Bild, bearbeitbar wie jede andere Übung.</p>
      <p class="tiny mute">Die Bilder werden verkleinert (ca. 100–250 KB je Bild) und im Bilder-Speicher der Datenbank abgelegt. Die PowerPoint selbst wird nicht gespeichert.</p>
      ${msg ? `<div class="err">${esc(msg)}</div>` : ''}
      <label class="btn primary block" style="margin-top:12px">PowerPoint wählen<input type="file" accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation" hidden data-a="pptxFile"></label>`);
  }
  const have = new Map(Store.all('exercise').map(e => [catKey(e.name), e]));
  Sheet.open('Übungen aus PowerPoint', `<p class="small"><b>${d.list.length} Übungen</b> in „${esc(d.src)}“ gefunden. Häkchen = wird übernommen.</p>
    <div class="row" style="gap:8px;margin:6px 0 10px"><button class="chip" data-a="pptxAll" data-v="1">Alle</button><button class="chip" data-a="pptxAll" data-v="0">Keine</button><button class="chip" data-a="pptxAll" data-v="new">Nur neue</button></div>
    <div class="card list pptlist">${d.list.map((x, i) => { const ex = have.get(catKey(x.name)); return `<label class="li pptrow"><input type="checkbox" data-a="pptxPick" data-i="${i}" ${PPT.sel.has(i) ? 'checked' : ''}>
      ${x.prev ? `<img class="exth" src="${esc(x.prev)}" alt="">` : '<span class="exth"></span>'}<span class="grow"><span class="t">${esc(x.name)}</span>
      <span class="s">${esc([x.cat, x.players].filter(Boolean).join(' · ') || 'ohne Kategorie')}${ex ? ' · <b style="color:#b45309">schon vorhanden – wird aktualisiert</b>' : ''}</span></span></label>`; }).join('')}</div>
    <div id="pptProg" class="tiny mute"></div>`,
    `<button class="btn primary" data-a="pptxGo">${PPT.sel.size} Übungen übernehmen</button>`);
}
async function pptxFile(file) {
  if (!file) return;
  Sheet.open('Übungen aus PowerPoint', `<p class="small">Lese „${esc(file.name)}“…</p>`);
  try {
    PPT.urls.forEach(u => URL.revokeObjectURL(u)); PPT.urls = [];
    PPT.data = await pptxParse(file);
    if (!PPT.data.list.length) { PPT.data = null; return pptxSheet('Keine Übungen erkannt. Jede Übungsfolie braucht einen Titel und mindestens „Aufbau:“ oder „Regeln:“.'); }
    const have = new Set(Store.all('exercise').map(e => catKey(e.name)));
    PPT.sel = new Set(PPT.data.list.map((x, i) => have.has(catKey(x.name)) ? -1 : i).filter(i => i >= 0));
    for (const x of PPT.data.list) if (x.img) { const f = PPT.data.zip.file(x.img.path); if (f) { x.prev = URL.createObjectURL(await f.async('blob')); PPT.urls.push(x.prev); } }
    pptxSheet();
  } catch (e) { PPT.data = null; pptxSheet('Datei konnte nicht gelesen werden: ' + (e.message || e)); }
}
async function pptxGo() {
  const d = PPT.data; if (!d || PPT.busy) return; const idx = [...PPT.sel].sort((a, b) => a - b); if (!idx.length) return toast('Nichts ausgewählt');
  PPT.busy = true; const prog = $('#pptProg'), btn = $('#sheet [data-a="pptxGo"]'); if (btn) btn.disabled = true;
  const have = new Map(Store.all('exercise').map(e => [catKey(e.name), e]));
  let n = 0, fail = '';
  for (const i of idx) {
    const x = d.list[i], old = have.get(catKey(x.name)), id = old ? old.id : uid('ex');
    if (prog) prog.textContent = `Übung ${n + 1} von ${idx.length}: ${x.name} …`;
    let imgs = (old && old.imgs || []).filter(im => im.k !== 'import');
    try {
      if (x.img) { const f = d.zip.file(x.img.path); if (f) { const r = await Img.shrink(await f.async('blob'), x.img.crop); imgs = [await Img.store(id, r, 'import'), ...imgs]; } }
    } catch (e) { fail = imgErr(e); break; }
    if (old) Img.remove((old.imgs || []).filter(im => im.k === 'import').flatMap(o => [o.p, o.t]));
    const keep = old ? Store.data(id) : { tphases: [], diff: '', intensity: '', rating: 0 };
    const fields = { name: x.name, cat: x.cat || keep.cat || '', setup: x.setup || '', rules: x.rules || '', focusTxt: x.focusTxt || '', coach: x.coach || '', coachDef: x.coachDef || '', provo: x.provo || '', players: x.players || '', src: d.src };
    if (x.material) fields.material = x.material; if (x.variations) fields.variations = x.variations;
    Store.put(id, 'exercise', { ...keep, ...fields, fit: Object.keys(keep.fit || {}).length ? keep.fit : x.fit, phases: (keep.phases || []).length ? keep.phases : x.phases, imgs }, true);
    n++;
  }
  await Store.flush(); PPT.busy = false;
  if (fail) { if (btn) btn.disabled = false; if (prog) prog.innerHTML = `<div class="err">${esc(fail)}</div>${n ? `${n} Übungen wurden schon übernommen.` : ''}`; render(); return; }
  PPT.urls.forEach(u => URL.revokeObjectURL(u)); PPT.urls = []; PPT.data = null;
  await Sheet.close(); UI.ex.cat = ''; UI.ex.sort = 'name'; render(); toast(`${n} Übungen übernommen`);
}
const ATHCATS = ['Explosivität / Sprint', 'Kraft / Muskelaufbau', 'Sprungkraft', 'Ausdauer', 'Mobilisation / Dehnung'];
function athleticList() {
  const f = UI.ath;
  let list = Store.all('athletic').sort(byOrder);
  if (f.cat) list = list.filter(a => a.cat === f.cat);
  if (f.q) list = list.filter(a => (a.name + ' ' + a.expl + ' ' + a.area + ' ' + a.sub).toLowerCase().includes(f.q));
  let h = `<input class="search" type="search" placeholder="Athletikübung suchen…" value="${esc(f.q)}" data-a="athQ"><div id="results">`;
  h += chips([['', 'Alle'], ...ATHCATS.map(c => [c, c.split(' / ')[0]])], f.cat, 'athCat');
  let cur = null, open = false;
  for (const a of list) {
    const head = a.cat + (a.sub ? ' · ' + a.sub : '');
    if (head !== cur) { if (open) h += '</div>'; h += sec(head) + '<div class="card list">'; cur = head; open = true; }
    h += `<div class="li" data-a="athOpen" data-id="${esc(a.id)}"><div class="grow"><div class="t">${esc(a.name)}</div>
      <div class="s">${esc([a.area && a.area !== a.name ? a.area : '', a.mode, a.dist, a.reps].filter(Boolean).join(' · '))}</div>
      ${a.expl ? `<div class="tiny mute clamp2 prewrap" style="margin-top:3px">${esc(a.expl)}</div>` : ''}</div>${icon('chev', 'chev')}</div>`;
  }
  if (open) h += '</div>';
  if (!list.length) h += '<div class="empty">Keine Übungen gefunden.</div>';
  const sess = Store.all('athsession').sort(byDate);
  if (sess.length && !f.q) {
    h += sec('Athletik-Einheiten (Vorlagen)') + `<div class="card list">${sess.map(s => `<div class="li" data-a="sessOpen" data-id="${esc(s.id)}"><div class="grow"><div class="t">${esc(s.title)}</div><div class="s">${esc(s.focus || '')}${s.date ? ' · ' + D.full(s.date) : ''}</div></div>${icon('chev', 'chev')}</div>`).join('')}</div>`;
  }
  return h + '</div>';
}
function athleticForm(a = {}, isNew) {
  openForm({
    title: isNew ? 'Neue Athletikübung' : 'Athletikübung', value: { cat: UI.ath.cat || ATHCATS[0], ...a },
    fields: [{ k: 'name', l: 'Übung', auto: isNew }, { k: 'cat', l: 'Bereich', t: 'select', opts: ATHCATS.map(c => [c, c]) },
      [{ k: 'sub', l: 'Unterbereich', ph: 'z. B. Start / Antritt' }, { k: 'area', l: 'Körperregion', ph: 'z. B. Core' }],
      { k: 'expl', l: 'Erklärung', t: 'textarea' }, [{ k: 'dist', l: 'Distanz' }, { k: 'reps', l: 'Wiederholungen' }], { k: 'link', l: 'Link', t: 'url' }],
    onSave: async v => { if (!v.name) return toast('Bitte einen Namen eingeben'); Store.put(a.id || uid('ath'), 'athletic', { ...(a.id ? Store.data(a.id) : { order: 999 }), ...v }); await Sheet.close(); render(); },
    onDelete: isNew ? null : async () => { if (!confirmDel('Übung')) return; Store.remove(a.id); await Sheet.close(); render(); },
  });
}
function athDetail(id) {
  const a = Store.get(id); if (!a) return;
  const rows = [['Bereich', a.cat + (a.sub ? ' · ' + a.sub : '')], ['Körperregion', a.area], ['Art', a.mode], ['Distanz', a.dist], ['Wiederholungen', a.reps], ['Erklärung', a.expl]].filter(x => x[1]);
  Sheet.open(a.name, `<dl class="kv">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>${a.link ? `<p><a class="link" href="${esc(a.link)}" target="_blank" rel="noopener">${icon('link')} Link öffnen</a></p>` : ''}`,
    `<button class="btn primary" data-a="editAthletic" data-id="${esc(id)}">${icon('edit')} Bearbeiten</button>`);
}
const TOPICCATS = ['Grundlagen', 'Gruppentaktik', 'Mannschaftstaktik', 'Individualtaktik & Technik', 'Individuelle Fähigkeiten'];
// letztes Training je Thema (nur vergangene, nicht abgesagte Trainings) → Datum
function topicLastAll() { const c = {}, t = D.today(); for (const w of Store.all('week')) { const key = w.id.slice(5); if (!/^\d{4}-W\d\d$/.test(key)) continue;
  for (const [d, dd] of Object.entries(w.days || {})) { if (!dd || dd.cancelled) continue; const date = D.add(D.fromKey(key), d - 1); if (date > t) continue; for (const x of dd.topics || []) if (!c[x] || c[x] < date) c[x] = date; } } return c; }
function topicUse() { const c = {}; for (const w of Store.all('week')) for (const d of Object.values(w.days || {})) for (const t of d.topics || []) c[t] = (c[t] || 0) + 1; return c; }
function topicList() {
  const f = UI.topics, use = topicUse();
  let ts = Store.all('topic').sort(byOrder);
  if (f.ph) ts = ts.filter(t => (t.phases || []).includes(f.ph) || (t.phases || []).includes('ALL'));
  let h = `<div class="infr">${inf(`Dein Periodisierungsplan: Themen je Spielphase. Die Zahl zeigt, wie oft ein Thema schon im Training eingeplant ist.`)}</div>`;
  h += chips([['', 'Alle'], ...GP5.map(k => [k, gpS(k)])], f.ph, 'topPh');
  if (f.ph) h += `<div class="small" style="margin:0 4px 6px;color:${GP[f.ph].c};font-weight:700">${GP[f.ph].s} · ${GP[f.ph].l}</div>`;
  for (const cat of TOPICCATS) {
    const list = ts.filter(t => t.cat === cat); if (!list.length) continue;
    h += sec(cat) + `<div class="card">${list.map(t => `<span class="topicchip" data-a="editTopic" data-id="${esc(t.id)}">${(t.phases || []).filter(p => p !== 'ALL').map(p => `<span class="dot" style="background:${GP[p]?.c};width:7px;height:7px"></span>`).join('')}${esc(t.title)}${use[t.id] ? ` <span class="n">${use[t.id]}×</span>` : ''}</span>`).join('')}</div>`;
  }
  return h;
}
function topicForm(t = {}, isNew) {
  openForm({
    title: isNew ? 'Neues Thema' : 'Thema', value: { c0: (t.cues || [])[0], c1: (t.cues || [])[1], c2: (t.cues || [])[2], phases: UI.topics.ph ? [UI.topics.ph] : [], ...t, area: t.id ? topicArea(t) : (UI.lexArea || 'mt') },
    fields: [{ k: 'title', l: 'Thema', auto: isNew }, { k: 'area', l: 'Bereich', t: 'seg', opts: LEXAREAS },
      { t: 'html', html: '<div class="lab small mute" style="font-weight:700;margin-bottom:6px">Coaching-Karte: drei Stichworte für den Platz</div>' },
      ...[0, 1, 2].map(i => ({ k: 'c' + i, ph: `${i + 1}. ` + ((!topicCues(t).length && cueFor(t.title)) || ['z. B. Sofort drauf', 'z. B. Passwege zu', 'z. B. Sonst hinter den Ball'])[i] })),
      { k: 'phases', l: 'Spielphasen', t: 'chips', opts: [...GP5.map(k => [k, GP[k].s + ' · ' + GP[k].l]), ['ALL', 'alle Phasen']] }],
    onSave: async v => { if (!v.title) return toast('Bitte einen Titel eingeben'); v.cues = [v.c0, v.c1, v.c2].filter(Boolean); delete v.c0; delete v.c1; delete v.c2; Store.put(t.id || uid('topic'), 'topic', { ...(t.id ? Store.data(t.id) : { order: 999 }), ...v }); await Sheet.close(); render(); },
    onDelete: isNew ? null : async () => { if (!confirmDel('Thema')) return; Store.remove(t.id); await Sheet.close(); render(); },
  });
}
function pickDay(what, key, day) {
  const w = weekData(key), dd = (w.days || {})[day] || {}, sel = dd[what] || [];
  let opts, title;
  if (what === 'topics') {
    title = 'Trainingsschwerpunkt';
    const ph = w.phase || dd.phase, ai = t => LEXAREAS.findIndex(a => a[0] === topicArea(t)), fits = t => !ph || !GP[ph] || (t.phases || []).includes(ph) || (t.phases || []).includes('ALL');
    opts = [{ v: 'fun', l: 'Spaß', g: 'Spaß', s: 'Training mit Spaß als Schwerpunkt', dot: LEXC.fun },
      ...Store.all('topic').sort((a, b) => (fits(b) - fits(a)) || ai(a) - ai(b) || byOrder(a, b))
        .map(t => ({ v: t.id, l: t.title, dot: LEXC[topicArea(t)], g: (fits(t) ? (ph && GP[ph] ? GP[ph].s + ' · ' : '') : 'Andere Phasen · ') + LEXL[topicArea(t)], s: (t.phases || []).filter(x => x !== 'ALL').map(gpS).join(', ') }))];
    openForm({ title, value: { sel: [...sel, ...(dd.fun ? ['fun'] : [])] }, fields: [{ k: 'sel', t: 'multi', opts }], saveLabel: 'Übernehmen',
      onSave: async v => { setDay(key, day, { topics: v.sel.filter(x => x !== 'fun'), fun: v.sel.includes('fun') }); await Sheet.close(); render(); } });
    return;
  } else if (what === 'exercises') {
    title = 'Übungen'; const n = UI.ex.n || setting().exPlayers || 16, ph = w.phase || dd.phase;
    opts = Store.all('exercise').sort((a, b) => ((b.phases || []).includes(ph) - (a.phases || []).includes(ph)) || (((b.fit || {})[n] || 0) - ((a.fit || {})[n] || 0)) || byName(a, b))
      .map(e => ({ v: e.id, l: exName(e), s: [e.diff && 'Schwierigkeit ' + e.diff, e.intensity && 'Intensität ' + e.intensity, fitRange(e)].filter(Boolean).join(' · '), r: `<span class="fitb fit${(e.fit || {})[n] || 0}">${n}: ${FITL[(e.fit || {})[n] || 0]}</span>` }));
  } else {
    title = 'Athletik';
    opts = Store.all('athletic').sort(byOrder).map(a => ({ v: a.id, l: a.name, g: a.cat + (a.sub ? ' · ' + a.sub : ''), s: [a.area, a.dist, a.reps].filter(Boolean).join(' · ') }));
  }
  openForm({
    title, value: { sel }, fields: [{ k: 'sel', t: 'multi', opts }], saveLabel: 'Übernehmen',
    onSave: async v => { setDay(key, day, { [what]: v.sel }); await Sheet.close(); render(); },
  });
}
function setDay(key, day, part) {
  const w = { ...weekData(key) }; w.days = { ...(w.days || {}) }; w.days[day] = { ...(w.days[day] || {}), ...part };
  Store.put('week:' + key, 'week', w);
}

// ───────────────────────── Testspiele & Kontakte ─────────────────────────
const norm = s => ' ' + (s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
  .replace(/[^a-z0-9]+/g, ' ') + ' ';
const STOP = /\s(1|fc|sc|sv|tus|vfl|vfb|sg|fv|tsv|ev|u1\d|u\d|f|04|05|06|07|08|09|19|2012er|2013|e)(?=\s)/g;
const normC = s => norm(s).replace(STOP, ' ').replace(STOP, ' ').replace(/\s+/g, ' ').trim();
function sameClub(a, b) {
  const x = normC(a), y = normC(b); if (!x || !y) return false; if (x === y) return true;
  const [s, l] = x.length < y.length ? [x, y] : [y, x];
  return s.split(' ').length >= 2 && (' ' + l + ' ').includes(' ' + s + ' ');
}
const findClub = name => name ? Store.all('club').find(c => normC(c.name) === normC(name)) || Store.all('club').find(c => sameClub(c.name, name)) : null;
const contactsFor = name => name ? Store.all('contact').filter(c => c.club && sameClub(c.club, name)) : [];
const clubStatus = c => c.status || (c.done ? 'fix' : (c.requested || c.callback) ? 'pending' : 'none');
const TSTATUS = [
  { k: 'none', l: 'Nicht angefragt', s: 'offen', d: 'Kandidaten für die nächste Anfrage', c: '#5b4a8f' },
  { k: 'pending', l: 'Keine Rückmeldung', s: 'wartet', d: 'Angefragt – Antwort steht noch aus', c: '#d97706' },
  { k: 'fix', l: 'Fix', s: 'fix', d: 'Testspiel steht', c: '#15803d' }];
const LVC = { NLZ: '#312e81', Regio: '#7c3aed', VL: '#0e7490', BZL: '#15803d', SDL: '#a16207', '': '#94a3b8' };
const lvlRank = k => { const i = LEVELS.findIndex(l => l.k === (k || '')); return i < 0 ? 99 : i; };
// ── Gegner-Teams je Jahrgang (Saison 26/27: U14 = 2013) ──
const JGS = ['2013', '2012', '2011', '2010', '2009', '2008'];
const seasonY = () => { const t = D.today(); return +t.slice(5, 7) >= 7 ? +t.slice(0, 4) : +t.slice(0, 4) - 1; };
const uOf = jg => 'U' + (seasonY() + 1 - +jg);
const jgL = jg => `${uOf(jg)} · Jg. ${jg}`;
const curJg = () => JGS.includes(UI.jg) ? UI.jg : (UI.jg = '2013');
const teamOf = (c, jg) => { const t = (c.teams || {})[jg]; if (t) return t; if (jg === '2013' && !c.teams) return { level: c.level || '', status: clubStatus(c), result: c.result || '', trainer: c.trainer || '' }; return {}; };
const tStat = t => t.status || 'none';
const clubTeams = c => c.teams || (c.level || c.status || c.result || c.trainer ? { '2013': teamOf(c, '2013') } : {});
const setTeam = (id, jg, part) => { const c = Store.data(id), teams = { ...clubTeams(c) }; teams[jg] = { ...(teams[jg] || {}), ...part }; Store.patch(id, 'club', { teams }); };
const anyTeamStat = (c, s) => JGS.some(j => tStat(teamOf(c, j)) === s);
const gameJg = g => g.oppJg || '2013';
const gamesVs = (c, jg) => Store.all('game').filter(g => !g.cancelled && (normC(g.opponent) === normC(c.name) || sameClub(g.opponent, c.name)) && (!jg || gameJg(g) === jg)).sort(byDate);
const jgPhone = (c, jg) => contactsFor(c.name).some(x => x.phone && String(x.jahrgang || '') === jg);
const clubPlace = c => [c.verband, c.stadt].filter(Boolean).join(' · ');
const clubSortKey = c => { let nm = (c.name || '?').trim(); for (let k = 0; k < 3; k++) nm = nm.replace(/^(1\.|F\.C\.|FC|SC|SV|TuS|VfL|VfB|SG|TSV|JSG|JFS|SSV|SpVgg\.?|SpVg\.?|Spvg|Spfr|CfB|SuS|DSC|FV|JFV|TSC|DJK|SSVG|KFC|ETB|ASC|RSV|BV|TSG|FSV|SGV)\s+/i, '').replace(/^\d+([./]\d+)*\.?\s+/, ''); return nm; };
const byClubKey = (a, b) => clubSortKey(a).localeCompare(clubSortKey(b), 'de', { sensitivity: 'base' }) || byName(a, b);
const jgPicker = (cur, action) => `<div class="jgpick" role="group" aria-label="Jahrgang">${JGS.map(j => `<button class="${j === cur ? 'on' : ''}" data-a="${action}" data-v="${j}" title="Jahrgang ${j}">${uOf(j)}</button>`).join('')}</div>`;
const jgOvals = (c, cur, action, extra = '') => { const order = c && c.name ? [...JGS.filter(j => jgPhone(c, j)), ...JGS.filter(j => !jgPhone(c, j))] : JGS;
  return `<div class="jgovals">${order.map(j => { const lv = (c ? teamOf(c, j).level : '') || ''; return `<button type="button" class="jgo ${j === cur ? 'on' : ''}" style="--lc:${LVC[lv]}" data-a="${action}" data-v="${j}" ${extra}><b>${uOf(j)}</b><small>${j}</small><i>${esc(lv || '–')}</i>${c && c.name && jgPhone(c, j) ? '<em title="Nummer vorhanden">☎</em>' : ''}</button>`; }).join('')}</div>`; };
function viewTests(parts = []) {
  const sub = parts[0] === 'pool' ? 'pool' : 'termine', nq = slots().filter(x => x.date >= D.today()).length;
  const seg = spieleSeg('tests') + `<div class="seg subseg">${[['termine', `Offene Termine${nq ? ` (${nq})` : ''}`], ['pool', 'Gegnerpool']].map(([v, l]) => `<button class="${sub === v ? 'on' : ''}" data-a="open" data-h="#/saison/spiele/tests/${v}">${l}</button>`).join('')}</div>`;
  if (sub === 'termine') return { title: 'Testspielplanung', html: seg + termineView(), fab: 'newSlot' };
  const r = poolView(); r.html = seg + r.html; return r;
}
function slotCands(q) {
  const want = q.levels || [];
  return Store.all('club').filter(c => clubStatus(c) !== 'fix' && (!want.length || want.includes(c.level || '')))
    .sort((a, b) => (clubStatus(a) === 'pending' ? 0 : 1) - (clubStatus(b) === 'pending' ? 0 : 1) || lvlRank(a.level) - lvlRank(b.level) || byName(a, b));
}
function slotCard(q) {
  const n = D.diff(D.today(), q.date), id = esc(q.id), lv = q.levels || [];
  return `<div class="card qslot cq ${q.wip ? 'wip' : ''}"><div class="sl-h"><button class="sl-q" data-a="slotWip" data-id="${id}" data-date="${q.date}" aria-label="In Bearbeitung umschalten">???</button>
      <div class="grow"><div class="sl-d">${D.long(q.date)}</div><div class="tiny mute">${relDay(q.date)}${phaseAt(q.date) ? ' · ' + esc(phaseAt(q.date).label) : ''}</div></div>
      <span class="sl-days ${n <= 21 && !q.wip ? 'soon' : ''}">${n} T.</span><button class="sl-free" data-a="slotSet" data-id="${id}" data-date="${q.date}" data-f="free" data-v="1">spielfrei</button></div>
    <div class="sl-body"><div class="sl-row">${LEVELS.filter(l => l.k).map(l => `<button class="sl-lv ${lv.includes(l.k) ? 'on' : ''}" style="--lc:${LVC[l.k]}" data-a="slotSet" data-id="${id}" data-date="${q.date}" data-f="levels" data-v="${l.k}">${l.k}</button>`).join('')}</div>
    <div class="sl-row"><span class="sl-ha">${[['', 'egal'], ['H', 'Heim'], ['A', 'Ausw.']].map(([v, l]) => `<button class="${(q.ha || '') === v ? 'on' : ''}" data-a="slotSet" data-id="${id}" data-date="${q.date}" data-f="ha" data-v="${v}">${l}</button>`).join('')}</span>
      <input class="sl-time" type="time" value="${esc(q.kickoff || '')}" data-a="slotTime" data-id="${id}" data-date="${q.date}" aria-label="Uhrzeit">
      <button class="sl-res ${q.reserved ? 'on' : ''}" data-a="slotSet" data-id="${id}" data-date="${q.date}" data-f="reserved" data-v="1">${q.reserved ? '✓ ' : ''}Platz reserviert</button></div>
    <button class="btn primary sm sl-found" data-a="slotFound" data-id="${id}" data-date="${q.date}">Gegner gefunden</button>
    ${q.wip ? `<div class="sl-wip" data-a="slotWip" data-id="${id}" data-date="${q.date}"><b>In Bearbeitung</b><small>antippen, um es wieder zu öffnen</small></div>` : ''}</div></div>`;
}
function termineView() {
  const t = D.today(), up = slots().filter(x => x.date >= t).sort((a, b) => (a.wip ? 1 : 0) - (b.wip ? 1 : 0) || byDate(a, b)), past = Store.all('slot').filter(x => x.date < t && !x.free && !slotTaken(x)), fr = freeSlots();
  let h = `<div class="row" style="margin:0 4px 8px;gap:8px"><b class="grow" style="font-size:15.5px">${cap(up.length, 'offener Termin', 'offene Termine')}</b><button class="link" data-a="newSlot">+ anderer Tag</button>${inf('Jedes Wochenende außerhalb der Ferien ohne Spiel steht hier. Auf <b>???</b> tippen = in Bearbeitung.')}</div>`;
  h += up.length ? up.map(slotCard).join('') : `<div class="cleanbox"><div class="cb-i">✓</div><b>Alle Termine vergeben.</b><span>Kein ??? mehr – hier ist alles clean.</span></div>`;
  if (fr.length) h += sec(`Spielfrei · ${fr.length}`) + `<div class="card list">${fr.map(x => `<div class="li"><div class="grow"><div class="t">${D.long(x.date)}</div></div><button class="link" data-a="slotSet" data-id="${esc(x.id)}" data-date="${x.date}" data-f="free" data-v="0">wieder öffnen</button></div>`).join('')}</div>`;
  if (past.length) h += sec('Vorbei, ohne Gegner') + `<div class="card list">${past.map(x => `<div class="li" data-a="editSlot" data-id="${esc(x.id)}"><div class="grow"><div class="t">${D.long(x.date)}</div><div class="s">${esc(x.note || 'kein Spiel eingetragen')}</div></div>${icon('edit', 'chev')}</div>`).join('')}</div>`;
  return h;
}
function slotForm(q = {}, isNew) {
  openForm({
    title: isNew ? 'Offener Termin' : 'Termin bearbeiten', value: { ha: '', levels: [], ...q },
    fields: [{ k: 'date', l: 'Datum', t: 'date' }, { k: 'kickoff', l: 'Uhrzeit (optional)', t: 'time' },
      { k: 'ha', l: 'Heim / Auswärts', t: 'seg', opts: [['', 'egal'], ['H', 'Heim'], ['A', 'Auswärts']] },
      { k: 'levels', l: 'Gesuchtes Niveau', t: 'chips', opts: LEVELS.filter(l => l.k).map(l => [l.k, l.k]) },
      { k: 'note', l: 'Notiz', t: 'textarea', ph: 'z. B. starker Gegner, ab 13 Uhr' }],
    onSave: async v => { if (!v.date) return toast('Bitte ein Datum wählen'); Store.put(q.id || 'slot:' + v.date + ':' + uid('s').slice(-4), 'slot', { ...(q.id ? Store.data(q.id) : {}), ...v }); await Sheet.close(); render(); },
    onDelete: isNew ? null : async () => { if (!confirmDel('Termin')) return; Store.remove(q.id); await Sheet.close(); render(); },
  });
}
function poolView() {
  const f = UI.tests; if (!(f.lvls instanceof Set)) f.lvls = new Set();
  if (!['', 'none', 'pending', 'fix'].includes(f.st)) f.st = '';
  const jg = curJg(), lv = c => teamOf(c, jg).level || '';
  let cl = Store.all('club');
  if (f.q) cl = cl.filter(c => [c.name, c.stadt, c.kreis, c.verband, teamOf(c, jg).trainer].join(' ').toLowerCase().includes(f.q));
  if (f.lvls.size) cl = cl.filter(c => f.lvls.has(lv(c)));
  cl.sort((a, b) => lvlRank(lv(a)) - lvlRank(lv(b)) || byClubKey(a, b));
  const tg = Store.all('game').filter(g => g.type === 'Test' && !g.cancelled && g.date >= D.today()).sort(byDate);
  let h = `<div class="linkrow" data-a="gTest">${icon('spiele', 'mini')}<span class="grow">Testspiele im Spielplan${tg.length ? ` · nächstes: <b>${esc(shortOpp(tg[0].opponent))}</b> ${D.short(tg[0].date)}` : ' · keins geplant'}</span>${icon('chev', 'chev')}</div>
    <div class="jgbar"><span class="grow tiny mute jglab">Gegner<br><b>Jg. ${jg}</b></span>${jgPicker(jg, 'setJg')}</div>
    <input class="search" type="search" placeholder="Verein, Stadt, Kreis suchen…" value="${esc(f.q)}" data-a="tQ"><div id="results">`;
  h += `<div class="chips wrapchips"><button class="chip ${f.lvls.size ? '' : 'on'}" data-a="tLvl" data-v="*" title="Alle Niveaus">Alle</button>${LEVELS.filter(l => l.k).map(l => `<button class="chip ${f.lvls.has(l.k) ? 'on' : ''}" data-a="tLvl" data-v="${l.k}">${esc(l.k)}</button>`).join('')}</div>`;
  h += `<div class="chips wrapchips"><button class="chip ${f.st ? '' : 'on'}" data-a="tSt" data-v="" title="Jeder Status">Alle</button>${TSTATUS.map(s => `<button class="chip ${f.st === s.k ? 'on' : ''}" data-a="tSt" data-v="${s.k}">${esc(s.l)}</button>`).join('')}</div>`;
  for (const S of TSTATUS) {
    if (f.st && f.st !== S.k) continue;
    const list = cl.filter(c => tStat(teamOf(c, jg)) === S.k); if (!list.length) continue;
    h += `<div class="sec"><span class="dot" style="background:${S.c}"></span><span class="grow">${esc(S.l)} · ${list.length}</span></div><div class="tiny mute" style="margin:-4px 4px 6px">${esc(S.d)} (${esc(uOf(jg))})</div>
      <div class="ctiles">${list.map(c => clubTile(c, jg)).join('')}</div>`;
  }
  if (!cl.length) h += '<div class="empty">Keine Vereine für diese Auswahl.</div>';
  h += '</div>';
  return { title: 'Testspielplanung', html: h, fab: 'newClub' };
}
function clubTile(c, jg = curJg()) {
  const t = teamOf(c, jg), lvl = t.level || '', st = tStat(t), n = contactsFor(c.name).filter(x => x.phone && String(x.jahrgang || '') === jg).length;
  const gs = gamesVs(c, jg), g = gs.find(x => x.date >= D.today()), played = gs.filter(x => x.date < D.today()).length;
  return `<div class="ctile" data-a="openClub" data-id="${esc(c.id)}" style="--lc:${LVC[lvl]}">
    <div class="row" style="gap:6px"><span class="lvb">${esc(lvl || '–')}</span>${n ? `<span class="tiny mute">${icon('phone', 'mini')}${n}</span>` : ''}${t.result ? `<span class="tiny" style="margin-left:auto;font-weight:700">${esc(t.result)}</span>` : played ? `<span class="tiny mute" style="margin-left:auto">${played}× gespielt</span>` : ''}</div>
    <div class="cn">${esc(c.name)}</div><div class="cp">${g ? `<b class="cgame">${icon('spiele', 'mini')}${D.short(g.date)}</b> ` : ''}${esc(clubPlace(c) || c.kreis || '')}</div>
    <div class="cflags">${TSTATUS.map(S => `<button class="flagbtn st-${S.k} ${st === S.k ? 'on' : ''}" style="--sc:${S.c}" data-a="clubSt" data-id="${esc(c.id)}" data-jg="${jg}" data-v="${S.k}">${esc(S.s)}</button>`).join('')}</div></div>`;
}
// Vollständigkeit eines Vereins (Ort-Angaben + mindestens eine Nummer)
function clubMissing(c) {
  const m = [], cs = contactsFor(c.name);
  if (!cs.some(x => x.phone)) m.push('Nummer');
  if (!c.stadt) m.push('Stadt'); if (!c.kreis) m.push('Kreis'); if (!c.verband) m.push('Verband'); if (!c.bundesland) m.push('Bundesland');
  return m;
}
function viewVereine() {
  const f = UI.vereine || (UI.vereine = { q: '', inc: false }), jg = curJg();
  let cl = Store.all('club').sort(byClubKey);
  const incAll = cl.filter(c => clubMissing(c).length).length;
  if (f.q) cl = cl.filter(c => [c.name, c.stadt, c.kreis, c.verband].join(' ').toLowerCase().includes(f.q));
  if (f.inc) cl = cl.filter(c => clubMissing(c).length);
  let h = `<div class="jgbar"><span class="grow tiny mute jglab">Niveau<br><b>Jg. ${jg}</b></span>${jgPicker(jg, 'setJg')}</div>
    <input class="search" type="search" placeholder="Verein, Stadt, Kreis suchen…" value="${esc(f.q)}" data-a="vQ"><div id="results">
    <div class="chips"><button class="chip ${f.inc ? '' : 'on'}" data-a="vInc" data-v="0">Alle (${Store.all('club').length})</button><button class="chip ${f.inc ? 'on' : ''}" data-a="vInc" data-v="1">Unvollständig (${incAll})</button></div>`;
  let letter = null, open = false;
  for (const c of cl) {
    const k = clubSortKey(c), L = /[a-zäöü]/i.test(k[0]) ? k[0].toUpperCase().replace('Ä', 'A').replace('Ö', 'O').replace('Ü', 'U') : '#';
    if (L !== letter) { if (open) h += '</div>'; h += `<div class="abc">${L}</div>` + '<div class="card list cl-list">'; letter = L; open = true; }
    const miss = clubMissing(c), lvl = teamOf(c, jg).level || '';
    h += `<div class="li cl" data-a="openClub" data-id="${esc(c.id)}"><span class="lvb" style="background:${LVC[lvl]}">${esc(lvl || '–')}</span>
      <div class="grow"><div class="t ell">${esc(c.name)}</div><div class="s ell">${esc(clubPlace(c) || c.kreis || '–')}</div></div>${miss.length ? `<span class="nbadge static" title="fehlt: ${esc(miss.join(', '))}">${miss.length}</span>` : ''}</div>`;
  }
  if (open) h += '</div>';
  if (!cl.length) h += '<div class="empty">Keine Vereine gefunden.</div>';
  return { title: 'Vereine', back: true, html: h + '</div>', fab: 'newClub' };
}
// Rückgängig: merkt sich die letzten Änderungen gruppiert pro Aktion
const Undo = {
  stack: [], cur: null, off: 0,
  record(id, prev) {
    if (this.off) return;
    if (!this.cur) { this.cur = new Map(); this.stack.push(this.cur); if (this.stack.length > 40) this.stack.shift(); setTimeout(() => { this.cur = null; this.btn(); }, 0); }
    if (!this.cur.has(id)) this.cur.set(id, prev ? JSON.parse(JSON.stringify(prev)) : null);
  },
  after(id, data) { if (this.off || !this.cur || !this.cur.has(id)) return; (this.cur.nach = this.cur.nach || {})[id] = JSON.stringify(data); },
  async undo() {
    const g = this.stack.pop(); this.btn();
    if (!g) return toast('Nichts zum Rückgängigmachen');
    this.off++;
    for (const [id, prev] of g) { if (prev) Store.put(id, prev.kind, this.zurueck(prev.data, g.nach?.[id], Store.data(id))); else Store.remove(id); }
    this.off--;
    if (!$('#sheet').hidden) await Sheet.close();
    toast(g.size > 1 ? `Rückgängig: ${g.size} Änderungen` : 'Rückgängig gemacht'); render(); this.btn();
  },
  // nur die eigene Änderung zurücknehmen; was ein anderes Gerät danach eingetragen hat, bleibt
  zurueck: (alt, nach, jetzt) => nach && jetzt ? misch([JSON.parse(nach)], alt, jetzt, { streit: [], ich: false }) : alt,
  btn() { const b = $('#undo'); if (b) b.disabled = !this.stack.length; },
};
function clubDetail(id, jg) {
  const c = Store.get(id); if (!c) return;
  jg = jg || curJg();
  const t = teamOf(c, jg), st = tStat(t), L = LEVELS.find(l => l.k === (t.level || '')), miss = clubMissing(c);
  const allC = contactsFor(c.name), cs = allC.filter(x => String(x.jahrgang || '') === jg), other = allC.filter(x => String(x.jahrgang || '') !== jg);
  const games = gamesVs(c, jg), otherG = gamesVs(c).filter(g => gameJg(g) !== jg);
  const list = rows => `<div class="card list" style="margin:0">${rows.join('')}</div>`;
  const b = `<div class="cd-loc"><b>${esc(clubPlace(c) || 'Ort noch nicht eingetragen')}</b><span>${esc([c.kreis && 'Kreis ' + c.kreis, c.bundesland].filter(Boolean).join(' · '))}</span>${miss.length ? `<span class="missing">fehlt: ${esc(miss.join(', '))}</span>` : ''}</div>
    ${jgOvals(c, jg, 'clubJg', `data-id="${esc(id)}"`)}
    <div class="card cd-team" style="--lc:${LVC[t.level || '']}">
      <div class="row"><span class="lvb big">${esc(L && L.k ? L.l : 'Niveau offen')}</span><span class="grow"></span><b class="small">${esc(jgL(jg))}</b></div>
      <div class="cflags cd-st">${TSTATUS.map(S => `<button class="flagbtn st-${S.k} ${st === S.k ? 'on' : ''}" style="--sc:${S.c}" data-a="clubSt" data-id="${esc(id)}" data-jg="${jg}" data-v="${S.k}">${esc(S.l)}</button>`).join('')}</div>
      ${t.result || t.trainer ? `<dl class="kv" style="margin-top:10px">${t.trainer ? `<dt>Trainer</dt><dd>${esc(t.trainer)}</dd>` : ''}${t.result ? `<dt>Ergebnis / Termin</dt><dd>${esc(t.result)}</dd>` : ''}</dl>` : ''}</div>
    <div class="sub" style="margin-top:14px">Kontakte ${esc(uOf(jg))}</div>${cs.length ? list(cs.map(contactRow)) : `<div class="tiny mute">Kein Kontakt für ${esc(jgL(jg))} gespeichert.</div>`}
    ${other.length ? `<div class="sub" style="margin-top:14px">Weitere Kontakte im Verein</div>${list(other.map(contactRow))}` : ''}
    <div class="sub" style="margin-top:14px">Spiele gegen die ${esc(uOf(jg))}</div>${games.length ? list(games.map(gameLine)) : `<div class="tiny mute">Noch keins gegen ${esc(jgL(jg))}.</div>`}
    ${otherG.length ? `<div class="tiny mute" style="margin-top:6px">Gegen andere Jahrgänge: ${otherG.map(g => esc(uOf(gameJg(g)) + ' am ' + D.short(g.date))).join(' · ')}</div>` : ''}
    ${c.note ? `<div class="sub" style="margin-top:14px">Notiz</div><div class="small" style="white-space:pre-wrap">${esc(c.note)}</div>` : ''}`;
  Sheet.open(c.name, b, `<button class="btn" data-a="editClub" data-id="${esc(id)}" data-jg="${jg}">${icon('edit')} Bearbeiten</button><button class="btn primary" data-a="clubToGame" data-id="${esc(id)}" data-jg="${jg}">Als Spiel eintragen</button>`);
  Sheet.kind = 'club:' + id;
}
let CLUBFORM = null;
const CLUB_F = ['name', 'stadt', 'kreis', 'verband', 'bundesland', 'note'], TEAM_F = ['level', 'status', 'result', 'trainer'];
function clubFormCollect(v) {
  const F = CLUBFORM; for (const k of CLUB_F) if (k in v) F.d.club[k] = v[k];
  F.d.teams[F.jg] = { ...(F.d.teams[F.jg] || {}), ...Object.fromEntries(TEAM_F.map(k => [k, v[k] ?? ''])) };
}
function clubForm(c = {}, isNew, jg, draft) {
  jg = jg || curJg();
  const d = draft || { club: Object.fromEntries(CLUB_F.map(k => [k, c[k] || ''])), teams: Object.fromEntries(JGS.map(j => [j, { ...teamOf(c, j) }])) };
  const t = d.teams[jg] || {};
  CLUBFORM = { c, isNew, jg, d };
  const shown = { ...c, teams: d.teams, name: d.club.name || c.name };
  openForm({
    title: isNew ? 'Neuer Verein' : 'Verein bearbeiten',
    top: `<div class="f"><label>Über welchen Jahrgang reden wir?</label>${jgOvals(shown, jg, 'clubFormJg')}</div>`,
    value: { ...d.club, level: t.level || '', status: tStat(t), result: t.result || '', trainer: t.trainer || '' },
    fields: [{ k: 'level', l: `Niveau ${uOf(jg)}`, t: 'seg', opts: LEVELS.map(l => [l.k, l.k || '–']) },
      { k: 'status', l: `Status ${uOf(jg)}`, t: 'seg', opts: TSTATUS.map(x => [x.k, x.l]) },
      [{ k: 'trainer', l: `Trainer ${uOf(jg)}` }, { k: 'result', l: 'Ergebnis / Termin' }],
      { k: 'name', l: 'Verein', auto: isNew }, [{ k: 'stadt', l: 'Stadt' }, { k: 'kreis', l: 'Kreis' }], [{ k: 'verband', l: 'Verband' }, { k: 'bundesland', l: 'Bundesland' }],
      { k: 'note', l: 'Notiz (Verein)', t: 'textarea' }],
    onSave: async v => {
      clubFormCollect(v); const F = CLUBFORM;
      if (!F.d.club.name) return toast('Bitte einen Namen eingeben');
      const teams = Object.fromEntries(Object.entries(F.d.teams).filter(([, x]) => x && (x.level || x.result || x.trainer || (x.status && x.status !== 'none'))));
      const id = c.id || uid('club');
      Store.put(id, 'club', { ...(c.id ? Store.data(c.id) : {}), ...F.d.club, teams });
      await Sheet.close(); render(); if (c.id) clubDetail(id, F.jg);
    },
    onDelete: isNew ? null : async () => { if (!confirmDel(c.name)) return; Store.remove(c.id); await Sheet.close(); render(); },
  });
}
const telHref = p => 'tel:' + (p || '').replace(/[^\d+]/g, '');
const waHref = p => 'https://wa.me/' + (p || '').replace(/\D/g, '').replace(/^0/, '49');
function contactRow(c) {
  return `<div class="li"><div class="grow" data-a="editContact" data-id="${esc(c.id)}"><div class="t ell">${esc([c.first, c.last].filter(Boolean).join(' '))}</div>
    <div class="s ell">${esc([c.role, c.club, c.jahrgang && 'Jg. ' + c.jahrgang, c.team && c.team !== c.jahrgang && !/^\d{4}$/.test(c.team) ? c.team : ''].filter(Boolean).join(' · '))}</div></div>
    <div class="actions">${c.phone ? `<a href="${telHref(c.phone)}" aria-label="Anrufen">${icon('phone')}</a><a href="${waHref(c.phone)}" target="_blank" rel="noopener" aria-label="WhatsApp">${icon('chat')}</a>` : ''}${c.email ? `<a href="mailto:${esc(c.email)}" aria-label="E-Mail">${icon('mail')}</a>` : ''}</div></div>`;
}
function viewKontakte() {
  const f = UI.contacts;
  let cs = Store.all('contact').sort((a, b) => (a.club || 'zzz').localeCompare(b.club || 'zzz', 'de') || (a.first || '').localeCompare(b.first || '', 'de'));
  const jgs = [...new Set(cs.map(c => String(c.jahrgang || '')).filter(Boolean))].sort().reverse();
  if (f.jg) cs = cs.filter(c => f.jg === '-' ? !c.jahrgang : String(c.jahrgang) === f.jg);
  if (f.q) cs = cs.filter(c => [c.first, c.last, c.club, c.role, c.team, c.jahrgang].join(' ').toLowerCase().includes(f.q));
  let h = `<input class="search" type="search" placeholder="Name, Verein, Funktion…" value="${esc(f.q)}" data-a="cQ">`;
  if (jgs.length) h += chips([['', 'Alle'], ...jgs.map(j => [j, 'Jg. ' + j]), ['-', 'ohne Jg.']], f.jg || '', 'cJg');
  h += `<div id="results">`;
  let club = null, open = false;
  for (const c of cs) {
    const k = c.club || 'Ohne Verein';
    if (k !== club) { if (open) h += '</div>'; h += sec(k) + '<div class="card list">'; club = k; open = true; }
    h += contactRow(c);
  }
  if (open) h += '</div>';
  if (!cs.length) h += '<div class="empty">Keine Kontakte gefunden.</div>';
  h += '</div>';
  return { title: 'Kontakte', back: true, html: h, fab: 'newContact' };
}
function contactForm(c = {}, isNew) {
  openForm({
    title: isNew ? 'Neuer Kontakt' : 'Kontakt', value: { since: D.today(), ...c },
    fields: [[{ k: 'first', l: 'Vorname', auto: isNew }, { k: 'last', l: 'Nachname' }], [{ k: 'role', l: 'Funktion', ph: 'Trainer, Scout…' }, { k: 'jahrgang', l: 'Jahrgang', t: 'number', ph: 'z. B. 2013' }], { k: 'team', l: 'Team', ph: 'z. B. U14, U15 II' },
      { k: 'club', l: 'Verein' }, { k: 'phone', l: 'Handynummer', t: 'tel' }, { k: 'email', l: 'E-Mail', t: 'email' }, { k: 'social', l: 'Instagram etc.' },
      { k: 'since', l: 'Stand', t: 'date' }, { k: 'note', l: 'Notiz', t: 'textarea' }],
    onSave: async v => { if (!v.first && !v.last) return toast('Bitte einen Namen eingeben'); v.jahrgang = v.jahrgang === '' || v.jahrgang == null ? '' : String(v.jahrgang); Store.put(c.id || uid('contact'), 'contact', { ...(c.id ? Store.data(c.id) : {}), ...v }); await Sheet.close(); render(); },
    onDelete: isNew ? null : async () => { if (!confirmDel('Kontakt')) return; Store.remove(c.id); await Sheet.close(); render(); },
  });
}

// ───────────────────────── Ziele (Kompass) ─────────────────────────
const ZAREAS = [
  { k: 'training', l: 'Training', d: 'Was wir im Training erreichen wollen' },
  { k: 'spiel', l: 'Spiel', d: 'Was man am Wochenende sehen soll' },
  { k: 'platz', l: 'Neben dem Platz', s: 'Umfeld', d: 'Team, Kultur, Rituale, Eltern' },
  { k: 'entw', l: 'Entwicklung', d: 'Spieler und Trainer werden besser' },
  { k: 'ideen', l: 'Ideen', d: 'Multisport & Teamevents' }];
const ZPULSE = {
  more: { l: 'Mehr davon', s: 'läuft – weiter reingehen', c: '#16a34a' },
  ok: { l: 'Passt', s: 'auf Kurs', c: '#7c74a8' },
  new: { l: 'Neuer Impuls', s: 'braucht frische Ideen', c: '#d97706' }};
const IDEA_SUBS = ['Multisportiv', 'Teamevent'];
const goals = area => Store.all('goal').filter(g => !area || g.area === area).sort((a, b) => (a.ord ?? 99) - (b.ord ?? 99) || byName(a, b));
const goalTasks = g => { const kw = (g.kw || []).map(x => x.toLowerCase()).filter(Boolean); if (!kw.length) return []; const m = new Map(); for (const t of Store.all('ptask')) { const ti = (t.title || '').trim(); if (!kw.some(k => ti.toLowerCase().includes(k))) continue; const o = m.get(ti); m.set(ti, { title: ti, done: o ? o.done && !!t.done : !!t.done }); } return [...m.values()].slice(0, 5); };
const lastReview = () => Store.data('setting:zreview')?.date || '';
const goalMeasure = g => { const v = goalAuto(g); return g.measure || v ? `<div class="gl-ms"><span class="gl-mi">📏</span><span class="grow">${v ? `<b>${esc(v)}</b>` : ''}${g.measure ? `<small>${esc(g.measure)}</small>` : ''}</span></div>` : ''; };
function goalCard(g) {
  const pu = ZPULSE[g.pulse], tk = goalTasks(g);
  return `<div class="card goal" style="--gc:${pu ? pu.c : 'var(--line)'}" data-a="editGoal" data-id="${esc(g.id)}">
    <div class="gl-h"><b class="grow">${goalOk(g) ? '<span class="gl-ok">✓</span> ' : ''}${esc(g.title)}</b>${pu ? `<span class="gl-p" style="--gc:${pu.c}">${esc(pu.l)}</span>` : ''}</div>
    ${g.text ? `<div class="gl-t">${esc(g.text)}</div>` : ''}
    ${(g.dev || []).length ? (() => { const a = attrTeamAvg(g.dev); return a ? `<div class="gl-m"><span>Team-Schnitt</span><span class="dt-bar"><i style="width:${a * 10}%;background:${a >= DEV_TARGET ? '#16a34a' : '#d97706'}"></i><b style="left:${DEV_TARGET * 10}%"></b></span><b>${a.toFixed(1).replace('.', ',')}</b><small>Ziel ${DEV_TARGET}</small></div>` : `<div class="gl-m"><small>wird gemessen, sobald Spieler eingestuft sind (Ziel: Team-Schnitt ${DEV_TARGET})</small></div>`; })() : ''}
    ${goalMeasure(g)}${zkZeile(g)}${goalWeeks(g)}
    ${g.impulse ? `<div class="gl-i">${icon('right')}<span>${esc(g.impulse)}</span></div>` : ''}
    ${tk.length ? `<div class="gl-k">${tk.map(t => `<span class="${t.done ? 'done' : ''}">${t.done ? '✓' : '○'} ${esc(t.title)}</span>`).join('')}</div>` : ''}
    ${g.href ? `<button class="link sm" data-a="open" data-h="${esc(g.href)}">${esc(g.hrefL || 'öffnen')} ›</button>` : ''}</div>`;
}
function viewZiele(parts) {
  const ZT = [{ k: 'alle', l: 'Alle', d: 'Alle Ziele auf einen Blick' }, ...ZAREAS];
  const area = ZT.some(a => a.k === parts[1]) ? parts[1] : (UI.ziele || 'alle'); UI.ziele = area;
  const A0 = ZT.find(a => a.k === area), all = Store.all('goal').filter(g => g.area !== 'ideen' && (area === 'alle' || area === 'ideen' || g.area === area));
  let h = `<div class="seg sub3 zt">${ZT.map(a => `<button class="${area === a.k ? 'on' : ''}" data-a="open" data-h="#/mehr/ziele/${a.k}">${esc(a.s || a.l)}</button>`).join('')}</div>`;
  const lr = lastReview(), cnt = k => all.filter(g => g.pulse === k).length;
  h += `<div class="card kompass"><div class="km-h"><div class="grow"><b>Kompass</b><small>${lr ? `zuletzt durchgegangen ${relDay(lr)}` : 'noch nie durchgegangen'}</small></div>
      <button class="btn primary sm" data-a="zReview">Durchgehen</button></div>
    ${area === 'alle' ? '' : `<div class="km-p">${Object.entries(ZPULSE).map(([k, p]) => `<span style="--gc:${p.c}"><b>${cnt(k)}</b>${esc(p.l)}</span>`).join('')}<span style="--gc:var(--mute)"><b>${all.filter(g => !ZPULSE[g.pulse]).length}</b>offen</span></div>`}</div>`;
  h += `<div class="tiny mute" style="margin:2px 4px 10px">${esc(A0.d)}</div>`;
  if (area === 'alle') {
    h += zkKarte();
    for (const a of ZAREAS.filter(x => x.k !== 'ideen')) { const list = goals(a.k); if (!list.length) continue; h += sec(a.l, `<button class="link" data-a="open" data-h="#/mehr/ziele/${a.k}">öffnen</button>`) + list.map(goalCard).join(''); }
    return { title: 'Ziele', back: true, html: h, fab: 'newGoal' };
  }
  if (area === 'entw') h += rdKarte() + `<div class="card list"><div class="li" data-a="open" data-h="#/mehr/weg"><span class="pai" style="--c:#15803d">${icon('flag')}</span><div class="grow"><div class="t">Entwicklungspläne</div><div class="s">Sechs Wochen, eine Stärke, eine Baustelle je Spieler</div></div>${icon('chev', 'chev')}</div></div>` + devTeamCard() + teamBauCard() + devCard();
  if (area === 'ideen') {
    for (const sub of IDEA_SUBS) {
      const list = goals('ideen').filter(g => (g.sub || 'Multisportiv') === sub), open = list.filter(g => !g.done), done = list.filter(g => g.done);
      h += sec(`${sub} · ${open.length} offen`) + `<div class="card list">${[...open, ...done].map(g => `<div class="idea ${g.done ? 'done' : ''}">
        <label class="ib"><input type="checkbox" ${g.done ? 'checked' : ''} data-a="ideaDone" data-id="${esc(g.id)}"><span class="box"></span></label>
        <div class="grow" data-a="editGoal" data-id="${esc(g.id)}"><div class="t">${esc(g.title)}</div>${(e => e ? `<div class="s"><b>${e.date >= D.today() ? 'geplant' : 'war geplant'}: ${D.long(e.date)}</b></div>` : '')(!g.done && ideaEvents(g.id).pop())}${g.text || g.doneAt ? `<div class="s">${g.done && g.doneAt ? 'gemacht ' + esc(D.short(g.doneAt)) + (g.text ? ' · ' : '') : ''}${esc(g.text || '')}</div>` : ''}</div>${g.done ? '' : `<button class="btn sm" data-a="ideaPlan" data-id="${esc(g.id)}">${icon('cal')} Einplanen</button>`}</div>`).join('') || '<div class="empty">Noch keine Ideen.</div>'}</div>`;
    }
    return { title: 'Ziele', back: true, html: h, fab: 'newGoal' };
  }
  const list = goals(area), subs = [...new Set(list.map(g => g.sub || ''))];
  for (const sub of subs) { if (sub) h += sec(sub); h += list.filter(g => (g.sub || '') === sub).map(goalCard).join(''); }
  if (!list.length) h += '<div class="empty">Noch keine Ziele. Mit + anlegen.</div>';
  if (area === 'entw') h += `<details class="devtips"><summary>Übungen für Baustellen <span class="tiny mute">– antippen zum Bearbeiten</span></summary>${devTipsView()}</details>`;
  return { title: 'Ziele', back: true, html: h, fab: 'newGoal' };
}
function goalForm(g = {}, isNew) {
  const idea = (g.area || UI.ziele) === 'ideen';
  if (!g.area && (!UI.ziele || UI.ziele === 'alle')) g = { ...g, area: 'training' };
  openForm({
    title: isNew ? (idea ? 'Neue Idee' : 'Neues Ziel') : (idea ? 'Idee' : 'Ziel'), value: { area: UI.ziele || 'training', ...g, phases: goalPhases(g), kw: (g.kw || []).join(', ') },
    fields: idea ? [
      { k: 'title', l: 'Idee', t: 'text', ph: 'z. B. Bouldern' },
      { k: 'sub', l: 'Art', t: 'seg', opts: IDEA_SUBS.map(x => [x, x]) },
      { k: 'text', l: 'Notiz', t: 'textarea', ph: 'Wo, wer organisiert, Kosten …' },
      { k: 'done', l: 'Schon gemacht', t: 'toggle' }] : [
      { k: 'title', l: 'Ziel', t: 'text' },
      { k: 'area', l: 'Bereich', t: 'select', opts: ZAREAS.filter(a => a.k !== 'ideen').map(a => [a.k, a.l]) },
      { k: 'sub', l: 'Gruppe (optional)', t: 'text', ph: 'z. B. Spieler · Gesundheit' },
      { k: 'text', l: 'Worum geht es?', t: 'textarea' },
      { k: 'pulse', l: 'Wie läuft es?', t: 'seg', opts: [...Object.entries(ZPULSE).map(([k, p]) => [k, p.l]), ['', 'offen']] },
      { k: 'measure', l: 'Wie messen wir das?', t: 'textarea', ph: 'z. B. Gegentore nach Standards pro Spiel' },
      { k: 'impulse', l: 'Nächster Impuls', t: 'textarea', ph: 'Was probieren wir als Nächstes?' },
      { k: 'phases', l: 'Passt zu welchem Wochenschwerpunkt?', t: 'chips', opts: Object.entries(GP).filter(([x]) => x !== 'FREI').map(([x, v]) => [x, v.s]), hint: 'Dann steht das Ziel in der Trainingswoche.' },
      { k: 'kw', l: 'Aufgaben verknüpfen (Stichworte)', t: 'text', ph: 'z. B. Blutbild, Ernährung', hint: 'Saisonaufgaben mit diesen Wörtern erscheinen beim Ziel.' }],
    onSave: async v => {
      if (!v.title) return toast('Bitte einen Titel eingeben');
      const prev = g.id ? Store.data(g.id) : {}, d = { ...prev, ...v, kw: String(v.kw || '').split(',').map(x => x.trim()).filter(Boolean) };
      if (idea) { d.area = 'ideen'; if (d.done && !prev.done) d.doneAt = D.today(); if (!d.done) d.doneAt = ''; }
      Store.put(g.id || uid('goal'), 'goal', d); await Sheet.close(); render();
    },
    onDelete: isNew ? null : async () => { if (!confirmDel(idea ? 'Idee' : 'Ziel')) return; Store.remove(g.id); await Sheet.close(); render(); },
  });
}
// Durchgehen: ein Ziel nach dem anderen bewerten
function zReviewStep() {
  const R = UI.zrev, g = R && Store.get(R.ids[R.i]);
  if (!g) { Store.put('setting:zreview', 'setting', { date: D.today() }); UI.zrev = null; Sheet.close().then(() => { toast('Durchgang fertig ✓'); render(); }); return; }
  const ar = ZAREAS.find(a => a.k === g.area), tk = goalTasks(g);
  Sheet.open('Ziele durchgehen', `<div class="zr">
    <div class="zr-p"><span>${R.i + 1} / ${R.ids.length}</span><span class="grow"><i style="width:${Math.round((R.i + 1) / R.ids.length * 100)}%"></i></span></div>
    <div class="tiny mute" style="text-transform:uppercase;font-weight:800;letter-spacing:.4px">${esc(ar ? ar.l : '')}${g.sub ? ' · ' + esc(g.sub) : ''}</div>
    <h3>${esc(g.title)}</h3>${g.text ? `<p>${esc(g.text)}</p>` : ''}${goalMeasure(g)}
    ${tk.length ? `<div class="gl-k">${tk.map(t => `<span class="${t.done ? 'done' : ''}">${t.done ? '✓' : '○'} ${esc(t.title)}</span>`).join('')}</div>` : ''}
    <div class="zr-b">${Object.entries(ZPULSE).map(([k, p]) => `<button class="${g.pulse === k ? 'on' : ''}" style="--gc:${p.c}" data-a="zRate" data-v="${k}"><b>${esc(p.l)}</b><small>${esc(p.s)}</small></button>`).join('')}</div>
    <div class="f"><label for="zr-imp">Nächster Impuls (optional)</label><textarea id="zr-imp" placeholder="Was probieren wir als Nächstes?">${esc(g.impulse || '')}</textarea></div>
    </div>`, `<button class="btn" data-a="zRate" data-v="skip">Überspringen</button>`);
}
const ZIELE_SEED = [
  ['training', '', 'Spielprinzipien einstudieren', 'Die Prinzipien aus der Spielidee sind das, was wir im Training einüben: jede Woche ein Schwerpunkt, Übungen danach auswählen.', ['spielidee'], '#/mehr/lexikon/mt', 'Lexikon Mannschaftstaktik'],
  ['training', '', 'Spaß haben', 'Die Jungs kommen gerne – Wettbewerb, Lachen, Erfolgserlebnisse. Wenn die Stimmung kippt: Spielform statt Übung.', ['spaß']],
  ['training', '', 'Hohe Intensität', 'Viele Ballkontakte, viele Zweikämpfe, wenig Warten. Spielformen mit Zählen und Gewinnern.'],
  ['training', '', 'Abwechslung & Multisport', 'Nicht immer das Gleiche: ab und zu andere Sportarten für Koordination, Athletik und Motivation.', ['multisport'], '#/mehr/ziele/ideen', 'Ideenliste'],
  ['training', '', 'Athletik als fester Baustein', 'Laufschule, Stabilität, Schnelligkeit – kurz, regelmäßig, altersgerecht.', ['athletik'], '#/training/lexikon/athletik', 'Lexikon Athletik'],
  ['spiel', '', 'Mutig & offensiv denken', 'Kreativität über Sicherheit in der Kreativzone, Effizienz über Schönheit in der Angriffszone.'],
  ['spiel', '', 'Aus dem Druck heraus spielen', 'Offene Stellung, Pass in den offenen Fuß, jeder Ball bekommt ein Kommando, kein 1 gegen 1 im eigenen Drittel.'],
  ['spiel', '', 'Sofort umschalten', '6-Sekunden-Regel nach Ballverlust, auf direktem Weg hinter den Ball. Nach Ballgewinn schnell in die Tiefe.'],
  ['spiel', '', 'Kompakt gegen den Ball', 'Mittelfeldpressing als Grundordnung, Angriffspressing als Waffe.'],
  ['spiel', '', 'Standards als Waffe', 'Ecken, Freistöße, Einwürfe einstudiert – einfache Abläufe, die jeder kennt.'],
  ['spiel', '', 'Gut vorbereitet in jedes Spiel', 'Treffpunkt, Kader, Formation, Prematch-Routine – damit die Jungs sich nur aufs Spiel konzentrieren.', ['spielvorbereitung']],
  ['platz', '', 'Rituale', 'Gemeinsame Abläufe geben Halt: Stutzen gemeinsam in der Kabine, Kreis vor dem Spiel, Abklatschen danach.', ['ritual']],
  ['platz', '', 'Regeln & Verantwortung', 'Regelkatalog, Kapitän und Mannschaftsrat – die Jungs übernehmen selbst Verantwortung.', ['regel', 'kapitän', 'mannschaftsrat']],
  ['platz', '', 'Teamgeist durch Events', 'Regelmäßig etwas zusammen erleben – nicht nur Fußball.', ['teamevent', 'teambuilding'], '#/mehr/ziele/ideen', 'Ideenliste'],
  ['platz', '', 'Eltern mitnehmen', 'Elternabend, Elterngespräche, klare Infos – Eltern als Unterstützer, nicht als Zuschauer am Rand.', ['eltern']],
  ['platz', '', 'Spielergespräche', 'Jeder Spieler weiß, wo er steht und woran er arbeitet.', ['spielergespräch']],
  ['entw', 'Spieler', 'Laufstil verbessern', 'Lauf-ABC, Armeinsatz, Fußaufsatz – sauber laufen ist schneller laufen.', ['lauf']],
  ['entw', 'Spieler', 'Kräftiger werden', 'Rumpf und Stabilität zuerst, mit Körpergewicht – Grundlage für Zweikämpfe und Verletzungsschutz.', ['kraft']],
  ['entw', 'Spieler', 'Ausdauer & Schnelligkeit', 'Spielnahe Intervalle, Antritt, Richtungswechsel.'],
  ['entw', 'Spieler', 'Technisch besser', 'Ballgefühl, beidfüßig, erster Kontakt – viele Wiederholungen mit Ball.'],
  ['entw', 'Spieler', 'Mental stärker', 'Mut, Umgang mit Fehlern, Selbstvertrauen, Konzentration über 70 Minuten.', ['mental']],
  ['entw', 'Spieler', 'Gesundheit, Ernährung & Schlaf', 'Die Gesundheit jedes Spielers ist wichtig: Blutbild, bessere Ernährung, genug Schlaf.', ['blutbild', 'ernährung', 'schlaf']],
  ['entw', 'Trainer', 'Spielidee überprüfen & schärfen', 'Regelmäßig reflektieren: Passt die Spielidee noch zur Mannschaft? Saisonfazit ziehen.', ['spielidee', 'reflexion', 'fazit']],
  ['entw', 'Trainer', 'Neue Impulse holen', 'Hospitieren (z. B. im NLZ), Fortbildungen, Bücher, Podcasts, Austausch mit anderen Trainern.', ['fortbildung']],
  ['entw', 'Trainer', 'Trainerteam stärken', 'Aufgaben im Trainerteam klar verteilen, Feedback untereinander.', ['trainerteam']]];
const IDEEN_SEED = [
  ['Multisportiv', 'Bouldern / Klettern'], ['Multisportiv', 'Basketball'], ['Multisportiv', 'Handball'], ['Multisportiv', 'Hockey'], ['Multisportiv', 'Rugby / Tag-Rugby'],
  ['Multisportiv', 'Ringen & Raufen (Zweikampf)'], ['Multisportiv', 'Leichtathletik: Sprint & Sprung'], ['Multisportiv', 'Schwimmen / Wassertraining'], ['Multisportiv', 'Tanz / Rhythmus-Koordination'],
  ['Multisportiv', 'Yoga / Mobility'], ['Multisportiv', 'Badminton / Tischtennis (Reaktion)'], ['Multisportiv', 'Frisbee / Ultimate'], ['Multisportiv', 'Trampolinhalle'],
  ['Teamevent', 'Stadionbesuch'], ['Teamevent', 'Grillen mit Eltern'], ['Teamevent', 'Weihnachtsfeier'], ['Teamevent', 'Kinoabend'], ['Teamevent', 'Kanu- oder Fahrradtour'],
  ['Teamevent', 'Escape Room / Lasertag'], ['Teamevent', 'Kochabend: Ernährung für Fußballer'], ['Teamevent', 'Übernachtung im Vereinsheim'], ['Teamevent', 'Elternteam vs. Mannschaft'],
  ['Teamevent', 'Training bei den Kleinen helfen'], ['Teamevent', 'Schiri-Workshop'], ['Teamevent', 'NLZ-Training anschauen'], ['Teamevent', 'Saisonabschluss']];
// Version 2.4: jedes Ziel bekommt eine Messung (Text) und wo möglich einen automatischen Wert aus den App-Daten (auto)
const ZIELE_MESS = {
  s01: ['Anteil der Wochen mit Spielidee-Schwerpunkt, dazu Schnitt der Trainingsbewertung', 'weeks'], s02: ['Kurzbewertung Stimmung im Training · später Spieler-Feedback „Spaß“ ≥ 4/5'],
  s03: ['Anteil Spielformen pro Einheit · später Anstrengung aus dem Spieler-Feedback'], s04: ['Multisport-Events pro Makrozyklus (Ziel: 1)', 'ideas:Multisportiv'],
  s05: ['Einheiten mit Athletik-Übung pro Woche (Ziel: 2)', 'ath'], s06: ['Tore pro Spiel', 'gpg'], s07: ['Gegentore nach Ballverlust (U−)', 'ubv'],
  s08: ['Tore nach Ballgewinn (U+) gegen Gegentore nach Ballverlust (U−)', 'trans'], s09: ['Gegentore pro Spiel und Spiele zu null', 'ga'], s10: ['Tore und Gegentore nach Standards', 'std'],
  s11: ['Anteil der Spieltage mit vollständig abgehakter Vorbereitung', 'prep'], s12: ['Haken „Ritual gemacht“ in der Spieltag-Checkliste'], s13: ['Treffen des Mannschaftsrats pro Makrozyklus (Aufgabe erledigt)'],
  s14: ['Teamevents pro Makrozyklus (Ziel: 1)', 'ideas:Teamevent'], s15: ['Elternabend und Elterngespräche pro Makrozyklus erledigt'], s16: ['Anteil der Spieler mit Gespräch im Makrozyklus (Ziel: 100 %)'],
  s17: ['Team-Schnitt Antritt und Geschwindigkeit in der Entwicklung'], s18: ['Team-Schnitt Kraft (Ziel 7)'], s19: ['Team-Schnitt Antritt, Geschwindigkeit, Ausdauer (Ziel 7)'], s20: ['Team-Schnitt Technik (Ziel 7)'], s21: ['Team-Schnitt Mental (Ziel 7)'],
  s22: ['Anteil der Spieler mit erledigtem Blutbild · später Verletzungstage'], s23: ['Reflexion pro Makrozyklus erledigt'], s24: ['Fortbildungen und Hospitationen pro Halbserie (Ziel: 2)'],
  s25: ['Feedbackrunde im Trainerteam pro Makrozyklus'], s26: ['Anzahl Turniere pro Halbserie', 'turniere'] };
const ZIELE_NEU = [
  ['spiel', '', 'Sportliches Saisonziel', 'Tabellenplatz / Klassenerhalt / Aufstieg, Ergebnisse gegen stärkere Gegner.', [], 'Punkte pro Ligaspiel · später Ergebnisse gegen stärkere Gegner (Vereinsstärke)', 'ppg'],
  ['spiel', '', 'Torwart ins Spiel einbinden', 'Aufbau mit dem Torwart, Torwart als Feldspieler und Kommandogeber.', [], 'Kurzbewertung nach dem Spiel: Aufbau mit dem Torwart (1–5)'],
  ['spiel', '', 'Kommunikation auf dem Platz', 'Kommandos, sich gegenseitig coachen, „Zeit“ / „Mann“ rufen.', [], 'Kurzbewertung nach dem Spiel: Kommandos und Coaching untereinander (1–5)'],
  ['spiel', '', 'Zweikampfstärke & Körpersprache', 'Zweikämpfe annehmen, nach einem Gegentor Köpfe oben.', [], 'Kurzbewertung nach dem Spiel: Zweikämpfe und Reaktion nach Gegentor (1–5)'],
  ['spiel', '', 'Letztes Drittel', 'Torgefahr, Abschluss, Durchschlagskraft.', [], 'Tore pro Spiel · Kurzbewertung Durchschlagskraft', 'gpg'],
  ['spiel', '', 'Fairplay & Umgang mit dem Schiri', 'Keine Diskussionen, wenig Karten wegen Meckern.', ['fairplay'], 'Karten wegen Meckerns pro Saison (Ziel: 0)'],
  ['spiel', '', 'Auf verschiedene Szenarien reagieren', 'Mentalität, Schlussphase, Rückstand – wir haben einen Plan B.', [], 'Punkte nach Rückstand, Tore in den letzten 15 Minuten'],
  ['training', '', 'Trainingsbeteiligung', 'Über 85 % Anwesenheit, Absagen rechtzeitig. Erst messbar, wenn Spieler einen eigenen Zugang haben.', ['anwesenheit'], 'Anwesenheitsquote ≥ 85 % (braucht Spielerzugang)'],
  ['training', '', 'Pünktlichkeit & Selbstständigkeit', 'Aufbau und Abbau, Material – die Jungs kümmern sich selbst.', ['material'], 'Haken „Aufbau/Material ok“ pro Training'],
  ['training', '', 'Positionsspezifisches Training', 'Eigene Inhalte für Torwart, Abwehr, Mittelfeld und Sturm.', [], 'Einheiten mit Positionsblock pro Zyklus (Übungen nach Position markieren)'],
  ['training', '', 'Torwarttraining regelmäßig', 'Die Torhüter bekommen jede Woche ihr eigenes Training.', ['torwart'], 'Torwart-Einheiten pro Woche (Ziel: 1)'],
  ['platz', '', 'Einsatzzeiten', 'Jeder bekommt Spielminuten – aber Leistungssport: Wer 0 Minuten hat, ist selbst verantwortlich.', [], 'Verteilung der Einsätze (Kader → Einsatz), Hinweis bei Spielern deutlich unter Schnitt', 'einsatz', '#/kader/einsatz', 'Einsatzzeiten'],
  ['platz', '', 'Schule & Fußball vereinbaren', 'Rücksicht auf Klausurphasen, Schule geht vor.', ['schule', 'klausur'], 'Klausurphasen im Kalender markiert und Belastung angepasst'],
  ['platz', '', 'Zusammenarbeit mit anderen Teams', 'Kontakt zu anderen Teams im Verein, Vorbild für die Kleinen.', ['kleinen'], 'Gemeinsame Events oder Einsätze bei den Kleinen pro Halbserie'],
  ['entw', 'Spieler', 'Pubertät & biologisches Alter', 'Früh- und Spätentwickler fair bewerten, Belastung anpassen. Wer leicht unter Schnitt spielt und spät im Jahr geboren ist, bekommt gezielt mehr Einsatz – wer kaum Spielzeit hat, hat eher kein biologisches Problem.', [], 'Spielzeit der spät Geborenen gegen den Schnitt (braucht den Geburtsmonat im Profil)', 'bmonth'],
  ['entw', 'Spieler', 'Beidfüßigkeit', 'Der schwache Fuß wird zur Waffe.', [], 'Team-Schnitt „Schwacher Fuß“ und seine Entwicklung der letzten Monate'],
  ['entw', 'Spieler', 'Spielverständnis', 'Situationen erkennen, selbst entscheiden.', [], 'Team-Schnitt Übersicht, Entscheidungsfindung, Stellungsspiel'],
  ['entw', 'Spieler', 'Übergang in die nächste Altersklasse', 'Großfeld, 11 gegen 11, Abseits frühzeitig vorbereiten.', [], 'Einheiten und Spiele auf Großfeld (11 gegen 11) in der Rückrunde'],
  ['entw', 'Spieler', 'Eigenverantwortung', 'Spieler setzen sich eigene Ziele.', [], 'Anteil der Spieler mit eigenem Ziel (braucht Spielerzugang)'],
  ['entw', 'Trainer', 'Trainerlizenz', 'Nächste Lizenzstufe (z. B. B-Lizenz) mit Zieltermin.', ['lizenz'], 'Etappen bis zum Zieltermin abgehakt'],
  ['entw', 'Trainer', 'Videoanalyse', 'Spiele filmen, Szenen mit den Jungs besprechen.', ['video'], 'Anteil gefilmter Spiele, Videositzungen pro Zyklus'],
  ['entw', 'Trainer', 'Feedback von Spielern & Eltern', 'Einmal pro Halbserie Rückmeldung holen.', ['elterngespräch'], 'Erfüllt, wenn die Elterngespräche im Makrozyklus abgehakt sind']];
const ZDEV_NEU = { 'Beidfüßigkeit': ['wf'], 'Spielverständnis': ['vis', 'dec', 'posb', 'posn'] };
const avgOf = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
// „Feedback von Spielern & Eltern“: erfüllt, sobald im laufenden Makrozyklus Elterngespräche waren (Termin vorbei oder Zyklusaufgabe abgehakt)
function feedbackGoal() {
  const t = D.today(), cur = phaseAt(t) || phases().filter(p => p.end < t).pop(); if (!cur) return { ok: false, text: null };
  const ps = phases().filter(p => p.makro === cur.makro), a = ps[0].start, b = ps[ps.length - 1].end, ev = allEvents().filter(e => e.type === 'eltern' && e.date >= a && e.date <= b), was = ev.filter(e => e.date <= t).length, task = Store.all('ptask').filter(x => /eltern(gespräch|abend)/i.test(x.title || '') && ps.some(p => p.id === x.phase)), dn = task.some(x => x.done);
  return { ok: was > 0 || dn, text: was > 0 || dn ? `Erfüllt ✓ – ${was ? cap(was, 'Elterngespräch', 'Elterngespräche') : 'Elterngespräche abgehakt'} in der ${MAKRO[cur.makro]}` : ev.length ? `Geplant: ${D.long(ev[0].date)}` : `In der ${MAKRO[cur.makro]} noch keine Elterngespräche` };
}
const goalOk = g => /feedback/i.test(g.title || '') && /eltern/i.test(g.title || '') && feedbackGoal().ok;
// Automatischer Wert zu einem Ziel – nur aus Daten, die die App schon hat
function goalAuto(g) {
  const k = g.auto || (/feedback/i.test(g.title || '') && /eltern/i.test(g.title || '') ? 'feedback' : ''), rg = reflGoal(g); if (!k || (rg && !g.auto)) return rg;
  if (k === 'feedback') return feedbackGoal().text;
  const t = D.today(), past = Store.all('game').filter(x => x.date < t && !x.cancelled && !noRate(x) && zaehlt(x.date));
  const scored = past.filter(x => parseResult(x.result)), withG = scored.filter(x => x.goals);
  const sumG = (side, key) => withG.reduce((s, x) => s + (+((x.goals[side] || {})[key]) || 0), 0);
  if (k === 'gpg' && scored.length) return `${(scored.reduce((s, x) => s + parseResult(x.result)[0], 0) / scored.length).toFixed(1).replace('.', ',')} Tore pro Spiel · ${cap(scored.length, 'Spiel', 'Spiele')}`;
  if (k === 'ga' && scored.length) return `${(scored.reduce((s, x) => s + parseResult(x.result)[1], 0) / scored.length).toFixed(1).replace('.', ',')} Gegentore pro Spiel · ${scored.filter(x => parseResult(x.result)[1] === 0).length}× zu null`;
  if (k === 'ubv' && withG.length) return `${sumG('a', 'UBV')} Gegentore nach Ballverlust in ${cap(withG.length, 'Spiel', 'Spielen')}`;
  if (k === 'trans' && withG.length) return `U+ ${sumG('f', 'UBG')} Tore · U− ${sumG('a', 'UBV')} Gegentore (${cap(withG.length, 'Spiel', 'Spiele')})`;
  if (k === 'std' && withG.length) return `Standards: ${sumG('f', 'STD')} Tore · ${sumG('a', 'STD')} Gegentore`;
  if (k === 'ppg') { const lg = scored.filter(x => x.type === 'Liga'); if (lg.length) return `${(lg.reduce((s, x) => s + ({ S: 3, U: 1, N: 0 })[outcome(x)], 0) / lg.length).toFixed(2).replace('.', ',')} Punkte pro Ligaspiel · ${cap(lg.length, 'Spiel', 'Spiele')}`; }
  if (k === 'prep') { const ps = Store.all('game').filter(x => x.date < t && !x.cancelled && zaehlt(x.date)); if (ps.length) { const ok = ps.filter(x => x.allDone || gtList(x).every(i => gtDone(x, i))).length; return `${ok} von ${ps.length} Spieltagen komplett vorbereitet (${Math.round(ok / ps.length * 100)} %)`; } }
  if (k.startsWith('ideas:')) { const sub = k.slice(6), cur = phaseAt(t), mk = cur && cur.makro, ps = phases().filter(p => p.makro === mk), a = ps[0] && ps[0].start, b = ps.length && ps[ps.length - 1].end;
    const n = Store.all('goal').filter(x => x.area === 'ideen' && (x.sub || 'Multisportiv') === sub && x.done && zaehlt(x.doneAt || '') && (!a || (x.doneAt >= a && x.doneAt <= b))).length; return `${n} gemacht${mk ? ' in der ' + MAKRO[mk] : ''} (Ziel: 1)`; }
  if (k === 'turniere') { const n = Store.all('game').filter(x => x.type === 'Turnier' && !x.cancelled && zaehlt(x.date)).length; return `${cap(n, 'Turnier', 'Turniere')} in der Saison`; }
  if (k === 'ath') { const ws = Store.all('week').filter(w => w.id.slice(5) <= D.week(t).key && zaehltWoche(w.id.slice(5))); let n = 0, wk = 0; for (const w of ws) { const days = Object.values(w.days || {}).filter(d => !d.cancelled); if (!days.length) continue; wk++; n += days.filter(d => (d.athletics || []).length || (d.exercises || []).some(e => (Store.data(e) || {}).phases?.includes?.('ATH'))).length; } if (wk) return `${(n / wk).toFixed(1).replace('.', ',')} Einheiten mit Athletik pro Woche (Ziel: 2)`; }
  if (k === 'weeks') { const ws = Store.all('week').filter(w => w.id.slice(5) <= D.week(t).key && zaehltWoche(w.id.slice(5)) && w.phase && GP5.includes(w.phase)); return ws.length ? `${cap(ws.length, 'Woche', 'Wochen')} mit Spielidee-Schwerpunkt` : null; }
  if (k === 'bmonth') { const ps = players(), n = ps.filter(p => p.bmonth).length; if (n < ps.length) return `${n}/${ps.length} Geburtsmonate eingetragen`; const late = einsatzData().ps.filter(x => x.late); return late.length ? `Mögliche Spätentwickler mit etwas wenig Einsatz: ${late.map(x => x.p.short || x.p.name).join(', ')}` : 'Kein spät Geborener deutlich unter Schnitt'; }
  if (k === 'einsatz') { const E = einsatzData(); if (!E.base.length) return null; const low = E.ps.filter(x => x.share < E.avg - 0.25); return `Schnitt ${Math.round(E.avg * 100)} % · ${low.length ? cap(low.length, 'Spieler', 'Spieler') + ' deutlich darunter' : 'niemand deutlich darunter'}`; }
  return null;
}
function migrate24() {
  if (!Store.data('setting:migr24') && Store.all('goal').length) {
    for (const [id, [m, auto]] of Object.entries(ZIELE_MESS)) { const g = Store.data('goal:' + id); if (g && !g.measure) Store.put('goal:' + id, 'goal', { ...g, measure: m, auto: auto || '' }, true); }
    const have = new Set(Store.all('goal').map(g => (g.title || '').toLowerCase()));
    ZIELE_NEU.forEach(([area, sub, title, text, kw, measure, auto, href, hrefL], i) => {
      if (have.has(title.toLowerCase())) return;
      Store.seed('goal:n' + String(i + 1).padStart(2, '0'), 'goal', { area, sub, title, text, kw, measure, auto: auto || '', href: href || '', hrefL: hrefL || '', pulse: '', impulse: '', ord: 50 + i, ...(ZDEV_NEU[title] ? { dev: ZDEV_NEU[title] } : {}) });
    });
    Store.seed('setting:migr24', 'setting', { done: D.today() });
  }
  if (!Store.data('setting:migr24c') && Store.all('contact').length) {
    for (const c of Store.all('contact')) { if (c.jahrgang) continue; const m = /\b(19|20)\d{2}\b/.exec(c.team || ''); if (m) Store.put(c.id, 'contact', { ...Store.data(c.id), jahrgang: m[0] }, true); }
    Store.seed('setting:migr24c', 'setting', { done: D.today() });
  }
}
// Startziele: nur wenn es noch gar keine Ziele gibt. Gibt es welche, wird nur vermerkt, dass nichts mehr anzulegen ist.
function seedZiele() {
  if (Store.data('setting:migr15')) return;
  if (!Store.all('goal').length) {
    ZIELE_SEED.forEach(([area, sub, title, text, kw, href, hrefL], i) => Store.seed('goal:s' + String(i + 1).padStart(2, '0'), 'goal', { area, sub, title, text, kw: kw || [], href: href || '', hrefL: hrefL || '', pulse: '', impulse: '', ord: i }));
    IDEEN_SEED.forEach(([sub, title], i) => Store.seed('goal:i' + String(i + 1).padStart(2, '0'), 'goal', { area: 'ideen', sub, title, text: '', done: false, ord: i }));
  }
  Store.seed('setting:migr15', 'setting', { done: D.today() });
}

// ───────────────────────── Spielerentwicklung: Level 1–10 + Check am 1. und 16. (Version 2.1) ─────────────────────────
const DEVG = [
  { k: 'ath', l: 'Athletik', c: '#0e7490', a: [['acc', 'Antritt'], ['spd', 'Geschwindigkeit'], ['end', 'Ausdauer'], ['str', 'Kraft'], ['mob', 'Beweglichkeit']] },
  { k: 'tech', l: 'Technik', c: '#2563eb', a: [['fs', 'Starker Fuß'], ['wf', 'Schwacher Fuß'], ['sp', 'Kurzer Pass'], ['lp', 'Langer Pass'], ['fin', 'Abschluss'], ['dist', 'Distanzschuss'], ['mark', 'Deckung'], ['tack', 'Tackling'], ['d1', '1 gegen 1 defensiv'], ['o1', '1 gegen 1 offensiv'], ['ctrl', 'Erster Kontakt / Mitnahme']] },
  { k: 'ment', l: 'Mental', c: '#7c3aed', a: [['mut', 'Mut'], ['nerv', 'Nervenstärke'], ['lead', 'Führungsqualität'], ['conc', 'Konzentration'], ['eff', 'Einsatzbereitschaft'], ['com', 'Kommunikation'], ['react', 'Reaktion'], ['vis', 'Übersicht'], ['posb', 'Stellungsspiel mit Ball'], ['posn', 'Stellungsspiel ohne Ball'], ['dec', 'Entscheidungsfindung'], ['learn', 'Lernfähigkeit']] }];
// Torhüter: statt 7 Feldspieler-Merkmalen (Abschluss, Distanzschuss, Deckung, Tackling, 1v1 def./off., Stellungsspiel ohne Ball) 7 Torwart-Merkmale
const DEVG_TW = [
  DEVG[0],
  { k: 'tech', l: 'Technik', c: '#2563eb', a: [['fs', 'Starker Fuß'], ['wf', 'Schwacher Fuß'], ['sp', 'Kurzer Pass'], ['lp', 'Langer Pass'], ['kick', 'Abschlag'], ['throw', 'Abwurf / Abrollen'], ['drib', 'Andribbeln'], ['ctrl', 'Erster Kontakt / Mitnahme'], ['gk1', '1 gegen 1 (Torwart)'], ['high', 'Hohe Bälle'], ['refl', 'Reflexe']] },
  { k: 'ment', l: 'Mental', c: '#7c3aed', a: [['mut', 'Mut'], ['nerv', 'Nervenstärke'], ['lead', 'Führungsqualität'], ['conc', 'Konzentration'], ['eff', 'Einsatzbereitschaft'], ['com', 'Kommunikation'], ['react', 'Reaktion'], ['vis', 'Übersicht'], ['posb', 'Stellungsspiel'], ['anti', 'Antizipation'], ['dec', 'Entscheidungsfindung'], ['learn', 'Lernfähigkeit']] }];
const DEVA = Object.fromEntries([...DEVG, ...DEVG_TW].flatMap(g => g.a.map(([k, l]) => [k, { l, g: g.k, c: g.c }])));
const DEVK = DEVG.flatMap(g => g.a.map(([k]) => k));
const devIsTW = pid => { const p = Store.get(pid); return !!p && pgroup(p) === 'TW'; };
const devG = pid => devIsTW(pid) ? DEVG_TW : DEVG;
const devK = pid => devG(pid).flatMap(g => g.a.map(([k]) => k));
const DEV_TW_ONLY = DEVG_TW.flatMap(g => g.a).filter(([k]) => !DEVK.includes(k));
const lvColor = n => n >= 9 ? '#2563eb' : n >= 7 ? '#16a34a' : n >= 5 ? '#eab308' : n >= 3 ? '#f2711c' : '#dc2626';
const DEV_TIPS = {
  fs: ['Wandpässe 50× mit Innenseite und Spann', 'Jonglieren (Ziel: neuer Rekord)', 'Torschüsse aus 16 m', 'Flanken in eine Zielzone'],
  wf: ['Kleiner Kreis: Ballmitnahme nur mit dem schwachen Fuß', 'Großer Kreis: Passen nur mit dem schwachen Fuß', 'Wandpässe 100× nur schwacher Fuß', 'Jonglieren nur schwacher Fuß', 'Dribbelparcours nur schwacher Fuß', 'Spielform: Tore mit dem schwachen Fuß zählen doppelt'],
  sp: ['Wandpässe direkt (1 Kontakt)', 'Rondo 4 gegen 1 / 5 gegen 2', 'Passdreieck mit Nachlaufen', 'Spielform mit 2-Kontakt-Regel'],
  lp: ['Diagonalbälle 30–40 m zum Partner', 'Chipbälle in eine Zielzone', 'Spielverlagerung in 8 gegen 8 mit Zonen'],
  fin: ['Abschluss nach Dribbling', '1 gegen 1 aufs Tor', 'Direktabschluss nach Querpass', '3 gegen 3 auf kleine Tore'],
  dist: ['Schüsse aus 18–25 m', 'Spann-Technik an der Wand', 'Abpraller verwerten'],
  mark: ['Schattendecken in Spielformen', 'Spielform mit fester Manndeckung', 'Ballorientiertes Verschieben 4 gegen 4'],
  tack: ['Tackling-Timing auf weichem Boden', '1 gegen 1 im Korridor', 'Gegner zur Seite drängen'],
  d1: ['1 gegen 1 im Korridor', 'Körper schräg stellen, nicht springen', '1 gegen 1 nach Zuspiel des Gegners'],
  o1: ['5 Grundfinten je 20×', '1 gegen 1 auf zwei Mini-Tore', 'Tempodribbling mit Richtungswechsel', 'Straßenfußball 1 gegen 1'],
  ctrl: ['Ballannahme an der Wand mit Richtungswechsel', 'Annahme in offener Stellung', 'Annahme aus der Luft', 'Rondo mit 2 Kontakten'],
  acc: ['Sprints 5–10 m auf Signal', 'Starts aus Liegen/Sitzen/Rückwärts', 'Bergsprints'],
  spd: ['Fliegende Sprints 20–30 m', 'Lauf-ABC', 'Steigerungsläufe'],
  end: ['4 gegen 4 im Intervall', '15/15-Läufe', '20–30 min lockerer Dauerlauf'],
  str: ['Rumpf-Zirkel (Plank, Seitstütz)', 'Kniebeugen und Ausfallschritte', 'Liegestütze', 'Leichte Nordic Hamstrings'],
  mob: ['10 min Mobility-Routine', 'Hüftöffner', 'Dehnen nach dem Training'],
  mut: ['Auftrag: „Fordere jeden Ball“', 'Dribbel-Aufträge im Spiel', 'Mutige Fehler bewusst loben'],
  nerv: ['Elfmeter unter Druck (mit Wette)', 'Spielformen mit Punkten', 'Atemroutine vor dem Spiel'],
  lead: ['Eine Übung als Kapitän leiten', 'Aufwärmen anleiten', 'Mitspieler positiv coachen'],
  conc: ['Spielformen mit wechselnden Regeln', 'Farbsignale/Reaktionsaufgaben', 'Ein Ziel pro Training merken'],
  eff: ['Persönliches Ziel pro Training', 'Sprints/Ballgewinne zählen', 'Einsatz loben'],
  com: ['Kommando-Pflicht („Hintermann“, „Zeit“)', 'Coach-Rolle in der Spielform', 'Stummes Spiel, danach Vergleich'],
  react: ['Ballfallen-Spiel', 'Farb-/Lichtsignale', 'Torwart-Reflexe als Feldspieler'],
  vis: ['Schulterblick vor der Annahme (Finger zählen)', 'Rondo mit Farbaufgaben', 'Spielformen mit 4 Toren'],
  posb: ['Freilaufen zwischen den Linien', 'Positionsspiel 4 gegen 4 + 3', 'Dreiecke bilden'],
  posn: ['Ballorientiert verschieben', 'Schattenspiel', 'Gegenpressing-Spielform (6 Sekunden)'],
  dec: ['Spielformen in Über-/Unterzahl', 'Videoszenen: „Was war die beste Option?“', 'Nach jeder Aktion kurz nachfragen'],
  learn: ['Wochenziel festlegen und prüfen', 'Selbsteinschätzung nach dem Training', 'Kurzes Video-Feedback'],
  kick: ['Abschläge in eine Zielzone (30–50 m)', 'Volley- und Dropkick aus der Hand', 'Abstoß flach und hoch im Wechsel'],
  throw: ['Abwurf über 20–30 m auf den Flügel', 'Abrollen flach in den Lauf', 'Schnelles Umschalten nach dem Fangen'],
  drib: ['Andribbeln und Pass unter Druck', 'Aufbauspiel 4+TW gegen 2', 'Ballmitnahme in den freien Raum'],
  gk1: ['1 gegen 1 aus 16 m: Winkel verkürzen', 'Spreizen/Blocken üben', 'Timing des Rauslaufens'],
  high: ['Flanken fangen am höchsten Punkt', 'Fausten unter Gegnerdruck', 'Kommando „Torwart!“ beim Rauskommen'],
  refl: ['Reaktionsschüsse aus kurzer Distanz', 'Abpraller-Ball / Reaktionsball', 'Schüsse durch Hindernisse (Sichtbehinderung)'],
  anti: ['Stellungsspiel zur Ballposition', 'Steilpässe hinter die Abwehr ablaufen', 'Videoszenen: Wohin geht der Ball?']};
const devTips = k => ((Store.data('setting:devtips') || {})[k]) || DEV_TIPS[k] || [];
// Check-Termine: am 1. und am 16. jedes Monats
// Erster Entwicklungs-Check: 1. Dezember 2026 – alle Termine davor gelten als erledigt (Start-Einstufung Stand 1. Oktober)
const DEV_FIRST_CHECK = '2026-12-01';
const devDue = pk => pk >= DEV_FIRST_CHECK;
const periodKey = (d = D.today()) => d.slice(0, 8) + (+d.slice(8, 10) < 16 ? '01' : '16');
const periodName = pk => `${+pk.slice(8)}. ${new Date(pk + 'T12:00').toLocaleDateString('de-DE', { month: 'long' })}`;
const devP = pid => Store.data('devp:' + pid);
const devChecks = pid => Store.all('devc').filter(c => c.player === pid).sort((a, b) => a.period.localeCompare(b.period));
const devCheck = (pid, pk) => Store.data(`devc:${pid}:${pk}`);
// Verlauf eines Merkmals seit der letzten Level-Änderung: voller Bogen (devc) und Themen der Woche (devr) zusammen
const devMarks = (pid, a) => { const p = devP(pid), since = (p && p.since && p.since[a]) || ''; return [...devChecks(pid).filter(c => c.period > since).map(c => ({ d: c.period, v: (c.t || {})[a] || 's' })), ...rdMarks(pid, a, since)].sort((x, y) => x.d.localeCompare(y.d)).map(x => x.v); };
// Vorschlag: in den letzten 4 Checks seit der letzten Level-Änderung ≥3× ↑ und kein ↓ → +1 (umgekehrt −1)
function devSuggest(pid) {
  const p = devP(pid); if (!p) return [];
  return devK(pid).map(a => { const lv = (p.lv || {})[a]; if (!lv) return null; const z = devZahl(pid, a);
    if (z >= 2 && lv < 10) return { a, dir: 1, from: lv }; if (z <= -2 && lv > 1) return { a, dir: -1, from: lv }; return null; }).filter(Boolean);
}
const devManual = pid => { const ip = ipAkt(pid); if (ip) return [ip.ba]; const c = devChecks(pid); return (c.length && c[c.length - 1].focus) || []; };
// Wie oft wurde ein Merkmal in den letzten 4 Checks als Baustelle angeklickt?
const bauCount = (pid, k) => devChecks(pid).slice(-4).filter(c => (c.focus || []).includes(k)).length + ipOf(pid).filter(x => x.ba === k).length;
// Baustellen (Version 3.0): nur was beim letzten Check von Hand markiert wurde. 3× in den letzten 4 Checks → rot, sonst orange
function devBau(pid) {
  const p = devP(pid), lv = (p && p.lv) || {}, man = devManual(pid);
  return devK(pid).filter(k => man.includes(k)).map(k => { const n = bauCount(pid, k); return { k, sev: n >= 3 ? 'red' : 'orange', lv: lv[k], n }; })
    .sort((a, b) => (a.sev === b.sev ? 0 : a.sev === 'red' ? -1 : 1) || b.n - a.n);
}
const devFocus = pid => devBau(pid).map(x => x.k);
const devAvgP = pid => { const p = devP(pid); if (!p) return 0; const v = devK(pid).map(k => (p.lv || {})[k]).filter(Boolean); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0; };
function devTeam() {
  const ps = players().filter(p => devP(p.id)), grp = {};
  for (const g of DEVG) { const v = []; for (const p of ps) for (const [k] of devG(p.id).find(x => x.k === g.k).a) { const x = (devP(p.id).lv || {})[k]; if (x) v.push(x); } grp[g.k] = v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0; }
  const all = ps.map(p => devAvgP(p.id)).filter(Boolean);
  return { n: ps.length, grp, avg: all.length ? all.reduce((a, b) => a + b, 0) / all.length : 0 };
}
const attrTeamAvg = keys => { const v = []; for (const p of players()) { const lv = (devP(p.id) || {}).lv || {}; for (const k of keys) if (lv[k]) v.push(lv[k]); } return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0; };
// Vergleich mit dem Mannschaftsschnitt: ±0,2 = im Schnitt
function devVs(pid, team = devTeam()) { const a = devAvgP(pid); if (!a || !team.avg) return null; const d = a - team.avg; return { a, d, cls: d > 0.2 ? 'up' : d < -0.2 ? 'dn' : 'eq', l: d > 0.2 ? 'über Schnitt' : d < -0.2 ? 'unter Schnitt' : 'im Schnitt' }; }
const devVsBadge = (pid, team) => { const v = devVs(pid, team); return v ? `<span class="vsb ${v.cls}">⌀ ${v.a.toFixed(1).replace('.', ',')} · ${v.l}</span>` : ''; };
const DEV_TARGET = 7;
// Häufigste Baustellen im Team (aus dem jeweils letzten Check): [{ k, ids }], erst ab 2 Spielern
function teamBau() { const c = {}; for (const p of players()) for (const k of devFocus(p.id)) (c[k] ||= []).push(p.id);
  return Object.entries(c).filter(([k, ids]) => DEVA[k] && ids.length > 1).map(([k, ids]) => ({ k, ids })).sort((a, b) => b.ids.length - a.ids.length || DEVA[a.k].l.localeCompare(DEVA[b.k].l)); }
function teamBauCard() { const l = teamBau().slice(0, 5), n = players().length; if (!l.length) return '';
  return `<div class="card"><h3><span class="grow">Häufigste Baustellen im Team</span>${inf('Aus dem letzten Entwicklungs-Check jedes Spielers. Antippen zeigt die Spieler und passende Übungen – gut als Trainingsschwerpunkt für die nächsten Wochen.')}</h3>${l.map(x => `<button class="tbau" data-a="teamBau" data-k="${esc(x.k)}"><span>${esc(DEVA[x.k].l)}</span><span class="dt-bar"><i style="width:${x.ids.length / n * 100}%;background:${DEVA[x.k].c}"></i></span><b>${x.ids.length}</b></button>`).join('')}</div>`; }
function teamBauSheet(k) { const x = teamBau().find(q => q.k === k); if (!x) return; const tips = devTips(k);
  Sheet.open(DEVA[k].l, `<div class="att-sub">${cap(x.ids.length, 'Spieler', 'Spieler')} mit dieser Baustelle</div><div class="att-chips">${x.ids.map(id => `<button class="attc" data-a="devPlayer" data-id="${esc(id)}">${esc(playerName(id))}</button>`).join('')}</div>${tips.length ? `<div class="att-sub">Übungen dafür</div><ul class="tbtips">${tips.map(q => `<li>${esc(q)}</li>`).join('')}</ul>` : ''}${bauUebList(k)}`, `<button class="btn primary" data-a="sheetClose">Fertig</button>`); }
function devTeamCard() {
  const T = devTeam(); if (!T.n) return `<div class="card devteam"><b>Team-Zusammenfassung</b><div class="tiny mute" style="margin-top:4px">Sobald Spieler eingestuft sind, steht hier der Mannschaftsschnitt.</div></div>`;
  const bar = (v, c) => `<span class="dt-bar"><i style="width:${v * 10}%;background:${c}"></i><b style="left:${DEV_TARGET * 10}%"></b></span>`;
  return `<div class="card devteam"><div class="km-h"><div class="grow"><b>Team-Zusammenfassung</b><small>${T.n} Spieler eingestuft · Ziel: Schnitt ${DEV_TARGET}</small></div><div class="dt-avg" style="color:${lvColor(Math.round(T.avg))}">${T.avg.toFixed(1).replace('.', ',')}</div></div>
    ${DEVG.map(g => `<div class="dt-row"><span>${g.l}</span>${bar(T.grp[g.k], g.c)}<b>${T.grp[g.k] ? T.grp[g.k].toFixed(1).replace('.', ',') : '–'}</b></div>`).join('')}</div>`;
}
function devCard() {
  const T = devTeam(), pk = periodKey(), ps = players(), base = ps.filter(p => devP(p.id)).length, done = ps.filter(p => devCheck(p.id, pk)).length, sug = ps.reduce((n, p) => n + devSuggest(p.id).length, 0);
  if (!devDue(pk)) return `<div class="card devcard"><div class="km-h"><div class="grow"><b>Entwicklungs-Check · nächster am ${esc(periodName(DEV_FIRST_CHECK))}</b><small>frühere Termine gelten als erledigt · jeden 1. und 16. · ↑ ↓ oder bleibt</small></div></div>
    ${sug ? `<div class="devsug-note">${cap(sug, 'Level-Vorschlag', 'Level-Vorschläge')} offen – Spieler antippen</div>` : ''}
    <div class="devlist">${ps.map(p => { const f = devFocus(p.id), s = devSuggest(p.id).length;
      return `<button class="devp" data-a="devPlayer" data-id="${esc(p.id)}"><b>${esc(p.short || p.name)}${s ? ` <em>${s}↕</em>` : ''}</b>${devVsBadge(p.id, T)}<span>${!devP(p.id) ? 'noch keine Einstufung' : f.length ? cap(f.length, 'Baustelle', 'Baustellen') : 'keine Baustelle'}</span></button>`; }).join('')}</div></div>`;
  return `<div class="card devcard"><div class="km-h"><div class="grow"><b>Alle Spieler</b><small>Die Themen der Woche reichen, der volle Bogen ist freiwillig${done ? ` (${done}/${ps.length})` : ''}</small></div>
    <button class="btn sm" data-a="devStart">Voller Bogen</button></div>

    ${sug ? `<div class="devsug-note">${cap(sug, 'Level-Vorschlag', 'Level-Vorschläge')} offen – Spieler antippen</div>` : ''}
    <div class="devlist">${ps.map(p => { const f = devFocus(p.id), s = devSuggest(p.id).length, ok = devCheck(p.id, pk);
      return `<button class="devp ${ok ? 'ok' : ''}" data-a="devPlayer" data-id="${esc(p.id)}"><b>${esc(p.short || p.name)}${s ? ` <em>${s}↕</em>` : ''}</b>${devVsBadge(p.id, T)}<span>${!devP(p.id) ? 'noch keine Einstufung' : f.length ? cap(f.length, 'Baustelle', 'Baustellen') : 'keine Baustelle'}</span>${ok ? '<i>✓</i>' : ''}</button>`; }).join('')}</div></div>`;
}
function devStep() {
  const R = UI.dev, ps = players(), p = R && ps[R.i];
  if (!p) { UI.dev = null; Sheet.close().then(() => { toast('Check fertig ✓'); render(); }); return; }
  const pk = periodKey(), dp = devP(p.id), base = R.mode === 'base' || !dp;
  if (R.sug) return devSugStep(p);
  const head = `<div class="zr-p"><span>${R.one ? '' : `${R.i + 1} / ${ps.length}`}</span><span class="grow"><i style="width:${R.one ? 100 : Math.round((R.i + 1) / ps.length * 100)}%"></i></span></div>
    <div class="dv-head"><b>${esc(p.short || p.name)}</b><span>${p.number ? '#' + p.number + ' · ' : ''}${esc(GROUPL[pgroup(p)] || '')}</span></div>`;
  if (base) {
    const d = R.draft || (R.draft = { lv: { ...((dp && dp.lv) || {}) } });
    Sheet.open('Start-Einstufung 1–10', `<div class="dv">${head}<div class="dv-hint">Einmalig: Wo steht ${esc(p.short || p.name)} heute? (1 = Anfang, 10 = top)</div>
      ${devG(p.id).map(g => `<div class="dv-g" style="--gc:${g.c}"><div class="dv-gh">${g.l}</div>${g.a.map(([k, l]) => `<div class="dv-row lv"><span class="dv-l">${esc(l)}</span><span class="dv-10">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => `<button class="${d.lv[k] === n ? 'on' : ''}" style="--rc:${lvColor(n)}" data-a="devLvSet" data-k="${k}" data-v="${n}">${n}</button>`).join('')}</span></div>`).join('')}</div>`).join('')}</div>`,
      `<button class="btn" data-a="devSkip">Überspringen</button><button class="btn primary" data-a="devBaseSave">Speichern${R.one ? '' : ' → weiter'}</button>`);
  } else {
    const cur = devCheck(p.id, pk), d = R.draft || (R.draft = { t: { ...((cur && cur.t) || {}) }, focus: [...((cur && cur.focus) || [])], note: (cur && cur.note) || '' });
    // nichts ist vormarkiert: Trend wählen, Baustelle nur antippen, wenn sie noch eine ist. Die Zahl zeigt, wie oft sie zuletzt markiert war
    const row = ([k, l]) => { const v = d.t[k] || 's', before = devChecks(p.id).filter(c => c.period !== pk).slice(-3).filter(c => (c.focus || []).includes(k)).length, on = d.focus.includes(k), sev = on && before + 1 >= 3 ? 'red' : 'orange';
      return `<div class="dv-row"><span class="dv-l">${esc(l)}</span>
        <span class="dv-ud">${[['d', '↓'], ['s', '='], ['u', '↑']].map(([x, s]) => `<button class="${x} ${v === x ? 'on' : ''}" data-a="devTrend" data-k="${k}" data-v="${x}">${s}</button>`).join('')}</span>
        <button class="dv-f ${on ? 'on ' + sev : ''}" data-a="devFocus" data-k="${k}" title="Noch eine Baustelle?">🔧${before ? `<sup>${before}</sup>` : ''}</button></div>`; };
    Sheet.open(`Check · ${periodName(pk)}`, `<div class="dv">${head}
      <button class="btn sm dv-same" data-a="devAllSame">Alles bleibt → weiter</button>
      <div class="dv-hint">Hat sich etwas verbessert oder verschlechtert? ↑ besser · = bleibt · ↓ schlechter. 🔧 antippen, wenn es noch eine Baustelle ist – 3× in Folge wird sie rot (kleine Zahl = so oft zuletzt markiert).</div>
      ${devG(p.id).map(g => `<div class="dv-g" style="--gc:${g.c}"><div class="dv-gh">${g.l}</div>${g.a.map(row).join('')}</div>`).join('')}
      <div class="f"><label for="dv-note">Notiz (optional)</label><textarea id="dv-note" placeholder="Kurz: was ist aufgefallen?">${esc(d.note || '')}</textarea></div></div>`,
      `<button class="btn" data-a="devSkip">Überspringen</button><button class="btn primary" data-a="devSave">Speichern${R.one ? '' : ' → weiter'}</button>`);
  }
  if (R.pid !== p.id + (base ? 'b' : 'c')) { R.pid = p.id + (base ? 'b' : 'c'); const sb = $('.sheet-body'); if (sb) sb.scrollTop = 0; }
}
function devSugStep(p) {
  const list = devSuggest(p.id);
  if (!list.length) { UI.dev.sug = false; return A.devNext(); }
  Sheet.open('Level-Vorschlag', `<div class="dv"><div class="dv-head"><b>${esc(p.short || p.name)}</b><span>zwei Pfeile in dieselbe Richtung</span></div>
    ${list.map(s => `<div class="sugrow"><div class="grow"><b>${esc(DEVA[s.a].l)}</b><span>${devMarks(p.id, s.a).slice(-4).map(x => x === 'u' ? '↑' : x === 'd' ? '↓' : '=').join(' ')}</span>
      <div class="sugq">Siehst du ${esc(p.short || p.name)} jetzt auf <b style="color:${lvColor(s.from + s.dir)}">Level ${s.from + s.dir}</b> von 10? (bisher ${s.from})</div></div>
      <div class="sugb"><button class="btn sm primary" data-a="devLvOk" data-id="${esc(p.id)}" data-k="${s.a}" data-dir="${s.dir}">Ja</button><button class="btn sm" data-a="devLvNo" data-id="${esc(p.id)}" data-k="${s.a}">Nein</button></div></div>`).join('')}</div>`,
    `<button class="btn primary" data-a="devSugDone">Weiter</button>`);
}
function devPlayerView(pid, tab) {
  const p = Store.get(pid); if (!p) return;
  if (tab) UI.ptab = tab; tab = ['einsatz', 'training'].includes(UI.ptab) ? UI.ptab : 'entw';
  const dp = devP(pid), pk = periodKey(), sug = devSuggest(pid), bau = devBau(pid), f = bau.map(x => x.k), vs = devVs(pid);
  const tabs = `<div class="seg ptabs">${[['entw', 'Entwicklung'], ['training', 'Training'], ['einsatz', 'Einsatz']].map(([v, l]) => `<button class="${tab === v ? 'on' : ''}" data-a="pTab" data-id="${esc(pid)}" data-v="${v}">${l}</button>`).join('')}</div>`;
  const top = `<div class="pcardx" style="--tc:${tierOf(p.tier).c}"><span class="no">${esc(p.number || '–')}</span><div class="grow"><div class="f">${esc(GROUPL[pgroup(p)] || '')}${p.stp ? ' · Stützpunkt' : ''}${playerFacts(p) ? ' · ' + esc(playerFacts(p)) : ''}</div>${stammChips(p)}</div>${vs ? `<div class="av"><b>${vs.a.toFixed(1).replace('.', ',')}</b><small>${vs.l}</small></div>` : ''}<button class="iconbtn" data-a="editPlayerFromDev" data-id="${esc(pid)}" aria-label="Spieler bearbeiten">${icon('edit')}</button></div>` + tabs;
  if (tab === 'training') return Sheet.open(p.short || p.name, top + `<div class="dvp">${trainPlayer(pid)}${gsProfil(pid)}${spProfil(pid)}${noteList('pid', pid)}</div>`);
  if (tab === 'einsatz') return Sheet.open(p.short || p.name, top + `<div class="dvp">${einsatzPlayer(pid)}${raumHtml(pid)}<button class="btn sm" style="margin-top:14px" data-a="paOpen" data-k="steck" data-v="${esc(pid)}">${icon('users')} Steckbrief als PDF</button></div>`);
  let b = `<div class="dvp">${dp ? ipKarte(pid) : ''}${msZeile(pid)}`;
  if (!dp) b += `<div class="mute small" style="margin-bottom:10px">Noch keine Start-Einstufung für ${esc(p.short || p.name)}.</div>`;
  else {
    if (sug.length) b += `<div class="devsug-note">${cap(sug.length, 'Level-Vorschlag', 'Level-Vorschläge')}</div>` + sug.map(s => `<div class="sugrow"><div class="grow"><b>${esc(DEVA[s.a].l)}</b><div class="sugq">Auf <b>Level ${s.from + s.dir}</b> setzen? (bisher ${s.from})</div></div><div class="sugb"><button class="btn sm primary" data-a="devLvOk" data-id="${esc(pid)}" data-k="${s.a}" data-dir="${s.dir}">Ja</button><button class="btn sm" data-a="devLvNo" data-id="${esc(pid)}" data-k="${s.a}">Nein</button></div></div>`).join('');
    b += `<div class="dvp-avg">${devG(pid).map(g => { const v = g.a.map(([k]) => (dp.lv || {})[k]).filter(Boolean), a = v.length ? v.reduce((x, y) => x + y, 0) / v.length : 0; return `<div style="--gc:${g.c}"><b>${a ? a.toFixed(1).replace('.', ',') : '–'}</b><span>${g.l}</span></div>`; }).join('')}</div>`;
    if (f.length) b += `<div class="bau"><b>Baustellen</b>${bau.map(({ k, sev, lv, n }) => `<details class="gtd"><summary><span class="grow"><b>${esc(DEVA[k]?.l || k)}</b><small>Level ${lv || '–'} · ${n}× markiert</small></span><span class="dvp-bar10" style="width:96px">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(i => `<i class="${lv && i <= lv ? 'on' : ''}" style="--rc:${sev === 'red' ? '#dc2f2f' : '#ef7d1a'}"></i>`).join('')}</span>${icon('chev', 'chev')}</summary><ul style="margin:0 0 10px;padding-left:20px;font-size:13.5px">${devTips(k).map(t => `<li>${esc(t)}</li>`).join('')}</ul>${bauUebList(k)}</details>`).join('')}
      <button class="btn primary" style="width:100%;margin-top:8px;justify-content:center" data-a="devShare" data-id="${esc(pid)}">Übungen an ${esc(p.short || p.name)} schicken</button></div>`;
    b += devG(pid).map(g => `<div class="dv-g" style="--gc:${g.c}"><div class="dv-gh">${g.l}</div>${g.a.map(([k, l]) => { const v = (dp.lv || {})[k], m = devMarks(pid, k).slice(-4);
      const bz = bau.find(x => x.k === k);
      return `<div class="dvp-r"><span>${esc(l)}${bz ? ` <i class="bz ${bz.sev}" title="${bz.n}× in den letzten 4 Checks markiert">🔧</i>` : ''}</span><span class="dvp-bar10">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => `<i class="${v && n <= v ? 'on' : ''}" style="--rc:${v ? lvColor(v) : 'transparent'}"></i>`).join('')}</span><b>${v || '–'}</b><small class="dv-hist">${m.map(x => x === 'u' ? '↑' : x === 'd' ? '↓' : '·').join('')}</small></div>`; }).join('')}</div>`).join('');
    b += devChart(pid);
    const n = devChecks(pid).filter(c => c.note).pop(); if (n) b += `<div class="small" style="margin-top:10px"><b>Notiz (${esc(periodName(n.period))}):</b> ${esc(n.note)}</div>`;
  }
  b += akMehr(pid);
  b += `<div class="row" style="gap:6px;margin-top:12px"><button class="btn grow" data-a="devOne" data-id="${esc(pid)}" data-mode="base">${dp ? 'Level bearbeiten' : 'Start-Einstufung'}</button>${dp ? `<button class="btn primary grow" data-a="devOne" data-id="${esc(pid)}" data-mode="check">${devCheck(pid, pk) ? 'Check ändern' : 'Check ' + esc(periodName(pk))}</button>` : ''}</div></div>`;
  b = top + b;
  Sheet.open(p.short || p.name, b);
}
// Entwicklungsverlauf: Level-Stände aus den Änderungen (hist: {date, a, from, to}) rückwärts rekonstruiert
function devTimeline(pid) {
  const dp = devP(pid); if (!dp || !dp.lv) return [];
  const ab = statCfg().dev || '', ch = (dp.hist || []).filter(x => x.a && x.date && x.date >= ab).sort((a, b) => a.date.localeCompare(b.date));
  const erst = dp.start || (dp.hist || []).map(x => x.date).filter(Boolean).sort()[0] || D.today(), start = erst < ab ? ab : erst;
  let lv = { ...dp.lv }; const pts = [{ date: D.today(), lv: { ...lv } }];
  for (const x of [...ch].reverse()) { pts.unshift({ date: x.date, lv: { ...lv } }); lv = { ...lv, [x.a]: x.from }; }
  pts.unshift({ date: start < (pts[0] || {}).date ? start : pts[0].date, lv: { ...lv } });
  const out = []; for (const p of pts) { if (out.length && out[out.length - 1].date === p.date) out[out.length - 1] = p; else out.push(p); }
  return out;
}
// Sagt an Ort und Stelle, dass Älteres nur ausgeblendet ist
function devHin(pid) { const ab = statCfg().dev || '', dp = devP(pid) || {}; return ab && [dp.start, ...(dp.hist || []).map(h => h.date)].some(d => d && d < ab) ? `<div class="tiny mute stathin" style="margin:12px 4px 0">Verlauf ab ${D.long(ab)} Alles davor ist noch gespeichert. <a class="link" href="#/mehr/einstellungen">Ändern</a></div>` : ''; }
function devChart(pid) {
  const pts = devTimeline(pid), G = devG(pid); if (pts.length < 2 || pts[0].date === pts[pts.length - 1].date) return devHin(pid);
  const avg = (lv, keys) => { const v = keys.map(k => lv[k]).filter(Boolean); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const all = G.flatMap(g => g.a.map(([k]) => k)), ser = [{ l: 'Gesamt', c: 'var(--ink)', w: 2.6, v: pts.map(p => avg(p.lv, all)) }, ...G.map(g => ({ l: g.l, c: g.c, w: 1.6, v: pts.map(p => avg(p.lv, g.a.map(([k]) => k))) }))];
  const vals = ser.flatMap(s => s.v).filter(x => x != null), lo = Math.floor(Math.min(...vals) - 0.3), hi = Math.ceil(Math.max(...vals) + 0.3);
  const W = 320, H = 130, px = 26, py = 10, t0 = D.parse(pts[0].date), t1 = D.parse(pts[pts.length - 1].date), span = (t1 - t0) || 1;
  const x = d => px + (D.parse(d) - t0) / span * (W - px - 8), y = v => py + (hi - v) / (hi - lo) * (H - 2 * py - 14);
  const path = s => pts.map((p, i) => s.v[i] == null ? '' : `${i ? 'L' : 'M'}${x(p.date).toFixed(1)},${y(s.v[i]).toFixed(1)}`).join(' ');
  const grid = []; for (let v = lo; v <= hi; v++) grid.push(`<line x1="${px}" x2="${W - 8}" y1="${y(v)}" y2="${y(v)}" class="dc-g"/><text x="${px - 6}" y="${y(v) + 3}" class="dc-t" text-anchor="end">${v}</text>`);
  const months = []; for (let m = new Date(t0.getFullYear(), t0.getMonth() + 1, 1); m <= t1; m.setMonth(m.getMonth() + 1)) { const d = D.iso(m); months.push(`<text x="${x(d)}" y="${H - 2}" class="dc-t" text-anchor="middle">${m.toLocaleDateString('de-DE', { month: 'short' })}</text>`); }
  const d0 = avg(pts[0].lv, all), d1 = avg(pts[pts.length - 1].lv, all);
  return devHin(pid) + `<div class="devchart"><div class="dv-gh" style="margin-top:12px">Verlauf seit ${esc(D.full(pts[0].date))} <span class="dc-delta ${d1 >= d0 ? 'up' : 'dn'}">${d1 >= d0 ? '+' : ''}${(d1 - d0).toFixed(1).replace('.', ',')}</span></div>
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Entwicklungsverlauf">${grid.join('')}${months.join('')}${ser.map(s => `<path d="${path(s)}" fill="none" stroke="${s.c}" stroke-width="${s.w}" stroke-linejoin="round"/>`).join('')}</svg>
    <div class="legend">${ser.map(s => `<span><span class="dot" style="background:${s.c};width:8px;height:8px"></span> ${esc(s.l)} ${s.v[s.v.length - 1] != null ? s.v[s.v.length - 1].toFixed(1).replace('.', ',') : ''}</span>`).join('')}</div>
    <div class="dc-ch">${(devP(pid).hist || []).filter(h => h.a && h.date >= (statCfg().dev || '')).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6).map(h => `<span class="${h.to > h.from ? 'up' : 'dn'}">${esc(D.short(h.date))} ${esc(DEVA[h.a]?.l || h.a)} ${h.from}→${h.to}</span>`).join('')}</div></div>`;
}
function devShareText(pid) {
  const p = Store.get(pid), f = devFocus(pid); if (!f.length) return '';
  return `Hi ${p.short || p.name}! Daran arbeiten wir gerade:\n` + f.map(k => `\n• ${DEVA[k]?.l || k}:\n` + devTips(k).map(t => `  – ${t}`).join('\n')).join('\n') + `\n\nDu schaffst das! 💪`;
}
function devTipsView() {
  return [...DEVG, { k: 'tw', l: 'Nur Torhüter', c: '#0f766e', a: DEV_TW_ONLY }].map(g => `<div class="sub tc" style="--tc:${g.c}">${g.l}</div><div class="card list">${g.a.map(([k, l]) => `<div class="li" data-a="devTipEdit" data-k="${k}"><div class="grow"><div class="t">${esc(l)}</div><div class="s">${esc(devTips(k).join(' · '))}</div></div>${icon('edit', 'chev')}</div>`).join('')}</div>`).join('');
}

// ───────────────────────── Taktiktafel (Version 2.4) ─────────────────────────
// Bilder werden NICHT im normalen Speicher gehalten (sonst wird der lokale Zwischenspeicher zu groß), sondern nur beim Öffnen geladen.
const BOARD_MAX = 50;
const Boards = {
  list: null, loading: false, err: '',
  key: () => 'ca_boards' + (TEAM === 'u14' ? '' : '_' + TEAM),
  // direkt aus der Datenbank; wirft einen Fehler, wenn das nicht vollständig klappt
  async fetch() {
    if (!REMOTE) return JSON.parse(localStorage.getItem(this.key()) || '[]');
    if (!Store.ident) throw new Error('Rolle noch nicht geladen');
    await Store.session();
    const pre = tPre(), { data, error, count } = await Store.sb.from('items').select('id,data', { count: 'exact' }).eq('kind', 'board').eq('user_id', Store.owner || Store.user.id).order('id');
    if (error) throw error;
    if (data.length !== count) throw new Error('Taktiktafeln unvollständig geladen');
    await Store.session();
    return data.filter(r => pre ? r.id.startsWith(pre) : !r.id.includes('|')).map(r => ({ id: r.id.slice(pre.length), ...r.data }));
  },
  async load() {
    if (this.loading) return; this.loading = true; this.err = '';
    try {
      const l = await this.fetch();
      this.list = l.sort((a, b) => (b.updated || '').localeCompare(a.updated || ''));
    } catch (e) { this.err = e.message || String(e); this.list = this.list || []; }
    this.loading = false; if (route().parts[0] === 'taktik') render();
  },
  async save(id, data) {
    if (!Store.canWrite()) throw new Error('Rolle noch nicht geladen');
    if (!REMOTE) { const l = (this.list || []).filter(x => x.id !== id); l.unshift({ id, ...data }); this.list = l; localStorage.setItem(this.key(), JSON.stringify(l)); return; }
    const { error } = await Store.sb.from('items').upsert([{ user_id: Store.owner || Store.user.id, id: tPre() + id, kind: 'board', data, updated_at: new Date().toISOString() }], { onConflict: 'user_id,id' });
    if (error) throw error;
    this.list = [{ id, ...data }, ...(this.list || []).filter(x => x.id !== id)];
  },
  async remove(id) {
    if (REMOTE) { const { error } = await Store.sb.from('items').delete().eq('user_id', Store.owner || Store.user.id).eq('id', tPre() + id).eq('kind', 'board'); if (error) throw error; }
    this.list = (this.list || []).filter(x => x.id !== id); if (!REMOTE) localStorage.setItem(this.key(), JSON.stringify(this.list));
  },
};
function viewTaktik() {
  if (Boards.list === null) Boards.load();
  const L = Boards.list || [];
  let h = `<div class="card"><div class="row"><div class="grow"><b>Taktiktafel</b><div class="tiny mute">Aufs Feld malen, Spieler setzen, als Bild speichern (max. ${BOARD_MAX}) und an die Jungs schicken.</div></div>
    <button class="btn primary sm" data-a="tbNew">+ Neue Tafel</button></div></div>`;
  if (Boards.err) h += `<div class="warnbox">Bilder konnten nicht geladen werden: ${esc(Boards.err)}</div>`;
  if (Boards.list === null) h += '<div class="empty">Lade gespeicherte Bilder…</div>';
  else if (!L.length) h += '<div class="empty">Noch keine gespeicherten Bilder. Mit „+ Neue Tafel“ loslegen.</div>';
  else h += sec(`Gespeichert · ${L.length}/${BOARD_MAX}`) + `<div class="tbgrid">${L.map(b => `<button class="tbthumb" data-a="tbOpen" data-id="${esc(b.id)}"><img src="${esc(b.img || '')}" alt=""><span>${esc(b.title || 'Ohne Titel')}</span><small>${b.updated ? esc(D.short(b.updated.slice(0, 10))) : ''}</small></button>`).join('')}</div>`;
  return { title: 'Taktiktafel', back: true, html: h };
}
// Editor: Formen in 0..1-Koordinaten (x quer, y längs), damit das Bild in jeder Größe gleich aussieht
const TB = { el: null, shapes: [], tool: 'pen', color: '#ffffff', field: 'full', title: '', id: null, cur: null, drag: null, num: { r: 0, b: 0 } };
const TB_COL = ['#ffffff', '#facc15', '#ef4444', '#3b82f6', '#111827'];
function tbRatio() { return TB.field === 'half' ? 68 / 52.5 : 105 / 68; }
function tbDrawPitch(c, W, H) {
  const half = TB.field === 'half', L = half ? 52.5 : 105, n = half ? 6 : 12;
  for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? '#2f8f46' : '#34a04f'; c.fillRect(i * W / n, 0, W / n + 1, H); }
  const m = W * 0.02, sx = (W - 2 * m) / L, sy = (H - 2 * m) / 68, X = v => m + v * sx, Y = v => m + v * sy;
  c.strokeStyle = 'rgba(255,255,255,.9)'; c.fillStyle = '#fff'; c.lineWidth = Math.max(1.5, W / 420);
  const rect = (x, y, w, h) => c.strokeRect(X(x), Y(y), w * sx, h * sy);
  const end = right => { // Strafraum, Torraum, Elfmeterpunkt, Teilkreis, Tor
    rect(right ? L - 16.5 : 0, 13.85, 16.5, 40.3); rect(right ? L - 5.5 : 0, 24.85, 5.5, 18.3);
    const px = right ? L - 11 : 11; c.beginPath(); c.arc(X(px), Y(34), Math.max(1.5, W / 400), 0, 7); c.fill();
    c.beginPath(); c.arc(X(px), Y(34), 9.15 * sx, right ? Math.PI - 0.93 : -0.93, right ? Math.PI + 0.93 : 0.93); c.stroke();
    c.strokeRect(right ? X(L) : X(0) - 1.6 * sx, Y(30.34), 1.6 * sx, 7.32 * sy); };
  rect(0, 0, L, 68);
  if (half) { c.beginPath(); c.arc(X(0), Y(34), 9.15 * sx, -Math.PI / 2, Math.PI / 2); c.stroke(); end(true); }
  else { c.beginPath(); c.moveTo(X(L / 2), Y(0)); c.lineTo(X(L / 2), Y(68)); c.stroke(); c.beginPath(); c.arc(X(L / 2), Y(34), 9.15 * sx, 0, 7); c.stroke(); end(false); end(true); }
}
function tbArrow(c, a, b, col, lw) {
  c.strokeStyle = col; c.fillStyle = col; c.lineWidth = lw; c.lineCap = 'round';
  c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), hl = lw * 4.2;
  c.beginPath(); c.moveTo(b[0], b[1]); c.lineTo(b[0] - hl * Math.cos(ang - 0.45), b[1] - hl * Math.sin(ang - 0.45)); c.lineTo(b[0] - hl * Math.cos(ang + 0.45), b[1] - hl * Math.sin(ang + 0.45)); c.closePath(); c.fill();
}
function tbRender(c, W, H) {
  tbDrawPitch(c, W, H); const lw = Math.max(2.5, W / 230), R = Math.max(10, W / 48);
  for (const s of TB.shapes) {
    if (s.t === 'pen') { c.strokeStyle = s.c; c.lineWidth = lw; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); s.p.forEach(([x, y], i) => i ? c.lineTo(x * W, y * H) : c.moveTo(x * W, y * H)); c.stroke(); }
    else if (s.t === 'arrow') tbArrow(c, [s.a[0] * W, s.a[1] * H], [s.b[0] * W, s.b[1] * H], s.c, lw);
    else if (s.t === 'tok') {
      const x = s.x * W, y = s.y * H;
      if (s.k === 'ball') { c.beginPath(); c.arc(x, y, R * 0.55, 0, 7); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#111'; c.stroke(); }
      else if (s.k === 'cone') { c.beginPath(); c.moveTo(x, y - R * 0.7); c.lineTo(x + R * 0.6, y + R * 0.5); c.lineTo(x - R * 0.6, y + R * 0.5); c.closePath(); c.fillStyle = '#f97316'; c.fill(); }
      else { c.beginPath(); c.arc(x, y, R, 0, 7); c.fillStyle = s.k === 'r' ? '#dc2626' : '#2563eb'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#fff'; c.stroke();
        if (s.n) { c.fillStyle = '#fff'; c.font = `800 ${Math.round(R * 1.05)}px system-ui,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(s.n), x, y + 1); }
        if (s.nm) { c.font = `700 ${Math.round(R * 0.85)}px system-ui,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; const w = c.measureText(s.nm).width + R * .6, ty = y + R * 1.75; c.fillStyle = 'rgba(10,25,15,.72)'; c.beginPath(); c.roundRect ? c.roundRect(x - w / 2, ty - R * .62, w, R * 1.24, R * .4) : c.rect(x - w / 2, ty - R * .62, w, R * 1.24); c.fill(); c.fillStyle = '#fff'; c.fillText(s.nm, x, ty + 1); } }
    }
  }
}
function tbDraw() {
  const cv = $('#tbcv'); if (!cv) return; const r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); tbRender(c, r.width, r.height);
}
function tbSize() {
  const cv = $('#tbcv'), wrap = $('#tbwrap'); if (!cv || !wrap) return;
  const W = wrap.clientWidth, H = wrap.clientHeight, ra = tbRatio(); let w = W, h = W / ra; if (h > H) { h = H; w = H * ra; }
  cv.style.width = w + 'px'; cv.style.height = h + 'px'; tbDraw();
}
function tbOpen(b) {
  Object.assign(TB, { shapes: b ? JSON.parse(JSON.stringify(b.shapes || [])) : [], field: (b && b.field) || 'full', title: (b && b.title) || '', id: (b && b.id) || null, game: null, tool: 'pen', color: '#ffffff', cur: null, drag: null });
  tfAuf(b); TB.num = { r: TB.shapes.filter(s => s.k === 'r').length, b: TB.shapes.filter(s => s.k === 'b').length };
  let el = $('#tboard'); if (!el) { el = document.createElement('div'); el.id = 'tboard'; document.body.appendChild(el); }
  el.hidden = false; document.body.classList.add('noscroll'); history.pushState({ tboard: 1 }, ''); tbUi();
}
function tbUi() {
  const el = $('#tboard'); if (!el) return; const ti = $('#tbtitle'); if (ti) TB.title = ti.value;
  const tools = [['pen', '✏️', 'Stift'], ['arrow', '➜', 'Pfeil'], ['r', '●', 'Rot'], ['b', '●', 'Blau'], ['ball', '⚽', 'Ball'], ['cone', '▲', 'Hütchen'], ['erase', '⌫', 'Löschen']];
  el.innerHTML = `<div class="tb-top"><button class="link" data-a="tbClose">Schließen</button><input id="tbtitle" placeholder="Titel, z. B. Pressing 4-4-2" value="${esc(TB.title)}"><button class="btn primary sm" data-a="tbSave">Speichern</button></div>
    <div class="tb-tools">${tools.map(([k, s, l]) => `<button class="tbt ${TB.tool === k ? 'on' : ''} t-${k}" data-a="tbTool" data-v="${k}" title="${l}"><b>${s}</b><small>${l}</small></button>`).join('')}
      <span class="tb-sep"></span>${TB_COL.map(c => `<button class="tbc ${TB.color === c ? 'on' : ''}" style="--c:${c}" data-a="tbColor" data-v="${c}" aria-label="Farbe"></button>`).join('')}</div>
    <div id="tbwrap"><canvas id="tbcv"></canvas></div>${tfLeiste()}
    <div class="tb-foot"><button class="btn sm" data-a="tbUndo">↶ Zurück</button><button class="btn sm" data-a="tbClear">Leeren</button><button class="btn sm" data-a="tbField">${TB.field === 'half' ? 'Ganzes Feld' : 'Halbes Feld'}</button>${TB.game ? '<button class="btn sm" data-a="tbToGame">In Startelf übernehmen</button>' : ''}
      <span class="grow"></span>${TB.id ? `<button class="btn sm danger" data-a="tbDelete">${icon('trash')}</button>` : ''}<button class="btn sm primary" data-a="tbShare">Teilen / Bild</button></div>`;
  tbSize();
}
const tbMark = () => { $$('#tboard .tbt').forEach(b => b.classList.toggle('on', b.dataset.v === TB.tool)); $$('#tboard .tbc').forEach(b => b.classList.toggle('on', b.dataset.v === TB.color)); };
function tbClose() { const el = $('#tboard'); if (el) { el.hidden = true; el.innerHTML = ''; } document.body.classList.remove('noscroll'); if (route().parts[0] === 'taktik') render(); }
window.addEventListener('resize', () => { if ($('#tbcv')) tbSize(); });
const tbPos = e => { const r = $('#tbcv').getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))]; };
const tbHit = ([x, y]) => { const cv = $('#tbcv'), r = cv.getBoundingClientRect(), R = Math.max(10, r.width / 48) * 1.05;
  for (let i = TB.shapes.length - 1; i >= 0; i--) { const s = TB.shapes[i]; if (s.t === 'tok' && Math.hypot((s.x - x) * r.width, (s.y - y) * r.height) <= R) return i; }
  return -1; };
const tbNear = ([x, y]) => { const r = $('#tbcv').getBoundingClientRect(), d = (a, b) => Math.hypot((a[0] - b[0]) * r.width, (a[1] - b[1]) * r.height);
  for (let i = TB.shapes.length - 1; i >= 0; i--) { const s = TB.shapes[i];
    if (s.t === 'tok' && d([s.x, s.y], [x, y]) < 24) return i;
    if (s.t === 'pen' && s.p.some(p => d(p, [x, y]) < 14)) return i;
    if (s.t === 'arrow') { for (let k = 0; k <= 10; k++) { const p = [s.a[0] + (s.b[0] - s.a[0]) * k / 10, s.a[1] + (s.b[1] - s.a[1]) * k / 10]; if (d(p, [x, y]) < 14) return i; } } }
  return -1; };
document.addEventListener('pointerdown', e => {
  if (e.target.id !== 'tbcv') return; e.preventDefault(); if (TF.raf) return tfStop(); e.target.setPointerCapture(e.pointerId);
  const p = tbPos(e), hit = tbHit(p);
  if (TB.tool === 'erase') { const i = tbNear(p); if (i >= 0) { TB.shapes.splice(i, 1); tbDraw(); } return; }
  if (hit >= 0) { TB.drag = { i: hit, moved: false }; return; }
  if (TB.tool === 'pen') { TB.cur = { t: 'pen', c: TB.color, p: [p] }; TB.shapes.push(TB.cur); }
  else if (TB.tool === 'arrow') { TB.cur = { t: 'arrow', c: TB.color, a: p, b: p }; TB.shapes.push(TB.cur); }
  else { const k = TB.tool, s = { t: 'tok', k, x: p[0], y: p[1] }; if (k === 'r' || k === 'b') { TB.num[k] = (TB.num[k] || 0) + 1; s.n = TB.num[k]; } TB.shapes.push(s); }
  tbDraw();
});
document.addEventListener('pointermove', e => {
  if (!$('#tbcv') || (!TB.cur && !TB.drag)) return; const p = tbPos(e);
  if (TB.drag) { const s = TB.shapes[TB.drag.i]; s.x = p[0]; s.y = p[1]; TB.drag.moved = true; }
  else if (TB.cur.t === 'pen') { const l = TB.cur.p[TB.cur.p.length - 1]; if (Math.hypot(l[0] - p[0], l[1] - p[1]) > 0.003) TB.cur.p.push(p); }
  else TB.cur.b = p;
  tbDraw();
});
document.addEventListener('pointerup', () => { if (TB.cur && TB.cur.t === 'arrow' && Math.hypot(TB.cur.a[0] - TB.cur.b[0], TB.cur.a[1] - TB.cur.b[1]) < 0.01) { TB.shapes.pop(); tbDraw(); } TB.cur = null; TB.drag = null; });
function tbImage(w = 1400) {
  const h = Math.round(w / tbRatio()), cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c = cv.getContext('2d'); tbRender(c, w, h);
  if (TB.title) { c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(0, 0, w, Math.round(w / 22)); c.fillStyle = '#fff'; c.font = `700 ${Math.round(w / 40)}px system-ui,sans-serif`; c.textBaseline = 'middle'; c.fillText(TB.title, w / 60, w / 44); }
  return cv;
}
// ───────────────────────── Mehr: Material, Scouting, Einstellungen ─────────────────────────
function viewMehr(parts) {
  const sub = parts[0];
  if (sub === 'kontakte') return viewKontakte();
  if (sub === 'vereine') return viewVereine();
  if (sub === 'ziele') return viewZiele(parts);
  if (sub === 'taktik') return viewTaktik();
  if (sub === 'material') return viewMaterial();
  if (sub === 'team') return viewTeam(parts[1]);
  if (sub === 'erinnerungen') return viewReminders();
  if (sub === 'notizen') return viewNotizen(parts);
  if (sub === 'ich') return viewIch(parts[1]);
  if (sub === 'mitreden') return viewMitreden(parts[1]);
  if (sub === 'archiv') return viewArchiv();
  if (sub === 'neu') return viewNeu();
  if (sub === 'prinzipien') return viewPrinzipien();
  if (sub === 'gespraeche') return viewGespraeche();
  if (sub === 'kabine') return viewKabine();
  if (sub === 'sonntag') return viewSonntag();
  if (sub === 'papiere') return viewPapiere();
  if (sub === 'weg') return viewWeg();
  if (sub === 'standards') return viewStandards(parts[1]);
  if (sub === 'nutzung') return viewNutzung();
  if (sub === 'raetsel') return { title: 'Taktik-Rätsel', back: true, html: '<iframe class="raet" src="raetsel.html#kabine" title="Zehn Taktik-Rätsel zum Aufbau unter Druck"></iframe><p class="small mute" style="margin:8px 4px">Zehn erfundene Szenen. „Kabine“ für den Beamer: Die Jungs zeigen, du tippst ihre Antworten an, dann deckst du auf. „Üben“ für einen allein.</p>' };
  if (sub === 'turnierplan') return viewTplan(parts[1]);
  if (sub === 'werkstatt') return viewWerkstatt(parts[1]);
  if (sub === 'lexikon') { UI.lexArea = LEXL[parts[1]] ? parts[1] : 'mt'; return { title: 'Lexikon', back: true, html: lexikonView(parts[1]), fab: 'newTopic' }; }
  if (sub === 'athletik') return { title: 'Athletik', back: true, html: msListe() + athleticList(), fab: 'newAthletic' };
  if (sub === 'messen') return viewMessen();
  if (sub === 'scouting') return viewScouting();
  if (sub === 'video') return viewVideo(parts[1]);
  if (sub === 'einstellungen') return viewSettings();
  if (sub === 'kalender') return viewKalender();
  if (sub === 'spieler') return viewSpieler(parts);
  if (sub === 'spieltag') return viewSpieltag();
  if (sub === 'einrichtung') return viewSetup();
  const html = `${menuView()}${neuLink()}
    ${!EMBED && WIDE() ? `<div class="card list"><div class="li" data-a="heimOn"><span class="actions"><a>${icon('heute')}</a></span><div class="grow"><div class="t">Vereinsheim-Modus</div><div class="s">Am Laptop durchs Vereinsheim laufen – zurück über „Normale App“ im Menü</div></div>${icon('chev', 'chev')}</div></div>` : ''}
    ${EMBED && !window.VH_DEMO ? `<div class="card list"><div class="li" data-a="heimOff"><span class="actions"><a>${icon('heute')}</a></span><div class="grow"><div class="t">Normale App</div><div class="s">Vereinsheim verlassen und ohne 3D weiterarbeiten</div></div>${icon('chev', 'chev')}</div></div>` : ''}
    <div class="card small"><div class="row"><span class="grow">${REMOTE ? `Angemeldet als <b>${esc(Store.user?.email || '')}</b>${ROLE === 'viewer' ? '<div class="tiny mute" style="margin-top:4px">Co-Trainer: ändern bei Spielen, Testspielen, Training und Übungen – alles andere ist gesperrt (🔒), löschen darf nur der Trainer.</div>' : ''}` : '<b>Lokaler Testmodus</b> – Daten nur in diesem Browser'}</span></div>
    ${REMOTE ? `<button class="btn sm" data-a="logout" style="margin-top:10px">Abmelden</button>` : ''}</div>
    <div class="tiny mute" style="text-align:center">Coaching-App · Version ${VERSION}</div>`;
  return { title: 'Mehr', back: true, html };
}
// ───────────────────────── Erinnerungen (Version 3.2) ─────────────────────────
// reminder:<id> { title, date, time, repeat: '' | week | month | training | pregame, note, done: { datum: true }, created }
// Fällige Erinnerungen stehen ab ihrem Tag in „Zu erledigen“ (Gruppe Erinnerungen) und bleiben, bis sie abgehakt sind.
const RM_REP = [['', 'einmalig'], ['week', 'jede Woche'], ['month', 'jeden Monat'], ['training', 'an jedem Trainingstag'], ['pregame', 'am Tag vor jedem Spiel']];
const RM_REPL = Object.fromEntries(RM_REP);
const reminders = () => Store.all('reminder');
// Termine einer Erinnerung zwischen a und b
function rmDates(r, a, b) {
  const out = [], st = r.date || D.today();
  if (!r.repeat) return st >= a && st <= b ? [st] : [];
  if (r.repeat === 'week') { let d = st; while (d < a) d = D.add(d, 7); for (; d <= b; d = D.add(d, 7)) out.push(d); }
  else if (r.repeat === 'month') { const day = +st.slice(8, 10); let y = +st.slice(0, 4), m = +st.slice(5, 7);
    for (let i = 0; i < 40; i++) { const last = new Date(y, m, 0).getDate(), d = `${y}-${String(m).padStart(2, '0')}-${String(Math.min(day, last)).padStart(2, '0')}`; if (d > b) break; if (d >= a && d >= st) out.push(d); m++; if (m > 12) { m = 1; y++; } } }
  else if (r.repeat === 'training') { for (let d = a < st ? st : a; d <= b; d = D.add(d, 1)) { const tr = trainingOn(d); if (tr && !tr.dd.cancelled && phaseAt(d)) out.push(d); } }
  else if (r.repeat === 'pregame') { for (const g of Store.all('game')) { if (g.cancelled) continue; const d = D.add(g.date, -1); if (d >= a && d <= b && d >= st) out.push(d); } }
  return [...new Set(out)].sort();
}
// fällig: einmalige ab ihrem Tag (ohne Grenze), wiederkehrende der letzten 14 Tage
function rmDue() {
  const t = D.today(), out = [];
  for (const r of reminders()) { const ds = r.repeat ? rmDates(r, D.add(t, -14), t) : (r.date || t) <= t ? [r.date || t] : [];
    for (const d of ds) if (!(r.done || {})[d]) out.push({ r, d }); }
  return out.sort((x, y) => x.d.localeCompare(y.d) || (x.r.time || '99').localeCompare(y.r.time || '99'));
}
const rmWhen = d => { const t = D.today(); return d === t ? 'heute' : d < t ? `offen seit ${D.wd(d)} ${D.short(d)}` : relDay(d); };
const rmRow = ({ r, d }, todo) => `<div class="checkwrap rmrow">${check(false, r.title, `data-a="rmDone" data-id="${esc(r.id)}" data-d="${d}"`, esc([rmWhen(d), r.time ? r.time + ' Uhr' : '', r.repeat ? '↻ ' + RM_REPL[r.repeat] : '', r.note].filter(Boolean).join(' · ')))}${todo ? snzBtn(`rm:${r.id}:${d}`) : ''}<button class="iconbtn" data-a="rmEdit" data-id="${esc(r.id)}" aria-label="Bearbeiten">${icon('edit')}</button></div>`;
const nextTrainingDate = () => { const t = D.today(); for (let i = 0; i < 21; i++) { const d = D.add(t, i), tr = trainingOn(d); if (tr && !tr.dd.cancelled && phaseAt(d) && (i > 0 || new Date().getHours() < 17)) return d; } return D.add(t, 1); };
const nextGameEve = () => { const g = Store.all('game').filter(x => !x.cancelled && x.date > D.add(D.today(), 1)).sort(byDate)[0]; return g ? D.add(g.date, -1) : D.add(D.today(), 1); };
const RM_QUICK = [['today', 'Heute', () => D.today()], ['tomorrow', 'Morgen', () => D.add(D.today(), 1)], ['training', 'Nächstes Training', nextTrainingDate], ['game', 'Vor dem nächsten Spiel', nextGameEve], ['week', 'In 1 Woche', () => D.add(D.today(), 7)]];
function viewReminders() {
  const t = D.today(), due = rmDue(), up = [];
  for (const r of reminders()) for (const d of rmDates(r, D.add(t, 1), D.add(t, 30)).slice(0, r.repeat ? 3 : 1)) if (!(r.done || {})[d]) up.push({ r, d });
  up.sort((a, b) => a.d.localeCompare(b.d));
  let h = `<div class="card rmadd"><input id="rm-q" type="text" placeholder="Woran soll ich dich erinnern?" autocomplete="off">
    <div class="rmq">${RM_QUICK.map(([k, l, f]) => `<button class="chip" data-a="rmQuick" data-w="${k}">${esc(l)}<small>${D.wd(f())} ${D.short(f())}</small></button>`).join('')}<button class="chip" data-a="rmQuick" data-w="pick">Datum…</button></div></div>`;
  h += sec(`Fällig · ${due.length}`) + `<div class="card rmlist">${due.length ? `<div class="list checks">${due.map(x => rmRow(x)).join('')}</div>` : '<div class="mute small">Nichts fällig. 👌</div>'}</div>`;
  if (up.length) { let last = '', b = '';
    for (const x of up) { if (x.d !== last) { b += `<div class="rmday">${D.wd(x.d)} ${D.short(x.d)} <span>${relDay(x.d)}</span></div>`; last = x.d; } b += `<div class="li rmup" data-a="rmEdit" data-id="${esc(x.r.id)}"><span class="rmdot"></span><div class="grow"><div class="t">${esc(x.r.title)}</div><div class="s">${esc([x.r.time ? x.r.time + ' Uhr' : '', x.r.repeat ? '↻ ' + RM_REPL[x.r.repeat] : ''].filter(Boolean).join(' · '))}</div></div></div>`; }
    h += sec('Kommende 30 Tage') + `<div class="card list">${b}</div>`; }
  const rep = reminders().filter(r => r.repeat);
  if (rep.length) h += sec('Wiederkehrend') + `<div class="card list">${rep.map(r => `<div class="li" data-a="rmEdit" data-id="${esc(r.id)}"><span class="rmrep">↻</span><div class="grow"><div class="t">${esc(r.title)}</div><div class="s">${esc(RM_REPL[r.repeat])} · ab ${D.short(r.date)}${r.time ? ' · ' + r.time + ' Uhr' : ''}</div></div>${icon('chev', 'chev')}</div>`).join('')}</div>`;
  const done = reminders().filter(r => !r.repeat && (r.done || {})[r.date]).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  if (done.length) h += sec('Erledigt') + `<div class="card list">${done.map(r => `<div class="li rmdone" data-a="rmEdit" data-id="${esc(r.id)}"><span class="rmok">✓</span><div class="grow"><div class="t">${esc(r.title)}</div><div class="s">${D.short(r.date)}</div></div></div>`).join('')}</div>`;
  h += `<div class="infr">${inf(`Erinnerungen erscheinen an ihrem Tag in „Zu erledigen“ und bleiben dort, bis du sie abhakst oder mit der Uhr aufschiebst.`)}</div>`;
  return { title: 'Erinnerungen', back: true, html: h, fab: 'rmNew' };
}
function rmForm(r = {}, isNew) {
  openForm({ title: isNew ? 'Neue Erinnerung' : 'Erinnerung', value: { repeat: '', date: D.today(), ...r },
    fields: [{ k: 'title', l: 'Woran?', auto: isNew && !r.title }, [{ k: 'date', l: 'Tag (bzw. ab wann)', t: 'date' }, { k: 'time', l: 'Uhrzeit (optional)', t: 'time' }],
      { k: 'repeat', l: 'Wiederholen', t: 'seg', opts: RM_REP }, { k: 'note', l: 'Notiz', t: 'textarea' }],
    onSave: async v => { if (!v.title) return toast('Bitte eingeben, woran'); if (!v.date) v.date = D.today(); Store.put(r.id || uid('reminder'), 'reminder', { done: {}, created: D.today(), ...(r.id ? Store.data(r.id) : {}), ...v }); await Sheet.close(); toast('Erinnerung gesetzt'); render(); },
    onDelete: isNew ? null : async () => { if (!confirmDel('Erinnerung')) return; Store.remove(r.id); await Sheet.close(); render(); } });
}
// ───────────────────────── Trainerteam (Version 3.0) ─────────────────────────
function viewTeam(sub) {
  sub = ['team', 'aufgaben', 'meetings', 'themen'].includes(sub) ? sub : 'team';
  let h = `<div class="seg sub4">${[['team', 'Team'], ['aufgaben', 'Aufgaben'], ['meetings', 'Meetings'], ['themen', 'Themen']].map(([v, l]) => `<button class="${sub === v ? 'on' : ''}" data-a="open" data-h="#/mehr/team/${v}">${l}</button>`).join('')}</div>`;
  const t = D.today();
  if (sub === 'team') {
    const st = staffAll();
    h += `<div class="card list">${STAFF_ROLES.map(r => { const ps = st.filter(x => x.role === r);
      if (!ps.length) return ['Cheftrainer', 'Co-Trainer', 'Physio', 'Sportliche Leitung'].includes(r) ? `<div class="li staffrow unset" data-a="newStaff" data-role="${esc(r)}"><span class="sav">+</span><div class="grow"><div class="t">${esc(r)}</div><div class="s">unbesetzt – antippen zum Eintragen</div></div></div>` : '';
      return ps.map(x => `<div class="li staffrow" data-a="editStaff" data-id="${esc(x.id)}"><span class="sav" style="background:${staffColor(x.id)}">${esc((x.name || '?')[0])}</span><div class="grow"><div class="t">${esc(x.name)}</div><div class="s">${esc(r)}${x.phone ? ' · ' + esc(x.phone) : ''}</div></div>
        ${x.phone ? `<a class="iconbtn" href="tel:${esc(x.phone)}" aria-label="Anrufen">${icon('phone')}</a>` : ''}${icon('chev', 'chev')}</div>`).join(''); }).join('')}</div>
      <button class="addbox" data-a="newStaff">${icon('plus')}<span><b>Person hinzufügen</b><small>Torwarttrainer, Athletiktrainer, Betreuer, Physio …</small></span></button>`;
    const cnt = {}; for (const g of DUTIES) for (const [k] of g.a) { const w = dutyWho(k); if (w) cnt[w] = (cnt[w] || 0) + 1; }
    if (st.length) h += sec('Wer macht wie viel?') + `<div class="card">${st.filter(x => COACH_ROLES.includes(x.role)).map(x => `<div class="dt-row"><span>${esc(firstName(x.id))}</span><span class="dt-bar"><i style="width:${Math.min(100, (cnt[x.id] || 0) / Object.keys(DUTYL).length * 100 * 2.2)}%;background:${staffColor(x.id)}"></i></span><b>${cnt[x.id] || 0}</b></div>`).join('')}</div>`;
    const notes = Store.data('setting:teamnotes')?.text || '';
    h += sec('Absprachen im Trainerteam') + `<div class="card"><div class="f" style="margin:0"><textarea data-a="teamNotes" placeholder="z. B. Wer coacht von der Linie? Wie geben wir Feedback? Handyregeln …" style="min-height:90px">${esc(notes)}</textarea></div></div>`;
  } else if (sub === 'aufgaben') {
    h += `<div class="infr">${inf(`Wer ist für die Saison zuständig? Antippen wechselt die Person. Beim einzelnen Spiel und Training lässt sich das jederzeit ändern.`)}</div>`;
    if (!coaches().length) h += `<div class="warnbox">Erst unter „Team“ die Trainer eintragen.</div>`;
    h += `<button class="addbox" data-a="open" data-h="#/mehr/spieltag">${icon('spiele')}<span><b>Spieltags-Aufgaben anpassen</b><small>eigene Aufgaben, Vorlagen für Liga, Test, LV, Turnier</small></span></button>`;
    h += DUTIES.map(g => sec(g.g) + `<div class="card list">${g.a.map(([k, l]) => `<div class="li duty"><div class="grow"><div class="t">${esc(l)}</div></div>${whoChip(dutyWho(k), `data-a="dutyWho" data-k="${k}"`, 'offen')}</div>`).join('')}</div>`).join('');
  } else if (sub === 'meetings') {
    const ms = allEvents().filter(e => ['trainer', 'sl'].includes(e.type)), cur = phaseAt(t);
    h += `<div class="card"><div class="row"><div class="grow"><b>Pro Zyklus ein Trainermeeting</b><div class="tiny mute">Rückblick, Planung des nächsten Zyklus, Spielerentwicklung, Aufgaben im Team.</div></div></div>
      <div class="cyclechips">${phases().map(p => { const ok = ms.some(m => m.type === 'trainer' && m.date >= p.start && m.date <= p.end); return `<span class="cyc-c ${ok ? 'ok' : p.end < t ? 'miss' : ''} ${cur && cur.id === p.id ? 'now' : ''}" title="${esc(phaseName(p))}">${ok ? '✓ ' : ''}${esc(p.label)}</span>`; }).join('')}</div></div>`;
    h += `<button class="addbox" data-a="meetNew">${icon('plus')}<span><b>Meeting eintragen</b><small>Trainermeeting oder Gespräch mit der sportlichen Leitung</small></span></button>`;
    h += `<button class="addbox agbtn" data-a="agenda">${icon('chat')}<span><b>Agenda fürs nächste Meeting</b><small>automatisch aus Themen, Ergebnissen und offenen Aufgaben – zum Teilen</small></span></button>`;
    h += `<button class="addbox agbtn" data-a="slMsg">${icon('chat')}<span><b>Nachricht an die Sportliche Leitung</b><small>Ergebnisse, nächste Spiele, Training – fertiger Text zum Anpassen</small></span></button><button class="addbox agbtn" data-a="spick">${icon('eye')}<span><b>Spickzettel fürs Telefonat</b><small>Dasselbe in großer Schrift zum Ablesen</small></span></button>`;
    const up = ms.filter(m => m.date >= t), past = ms.filter(m => m.date < t).reverse();
    const row = m => `<div class="li" data-a="termEdit" data-week="${m.key}" data-id="${esc(m.id)}"><span class="ag-d sm" style="background:${termOf(m).c};color:#fff"><span>${D.wd(m.date)}</span><b>${D.parse(m.date).getDate()}</b></span><div class="grow"><div class="t">${esc(termTitle(m))}</div><div class="s">${esc([D.full(m.date), m.time ? m.time + ' Uhr' : '', termOf(m).l].filter(Boolean).join(' · '))}</div>${m.note ? `<div class="tiny mute prewrap">${esc(m.note)}</div>` : ''}${m.prot ? `<div class="tiny mute">${[cap((m.prot.topics || []).length, 'Thema', 'Themen') + ' besprochen', cap(mtasks().filter(x => x.meet === m.id).length, 'Beschluss', 'Beschlüsse')].join(' · ')}</div>` : ''}</div>${m.type === 'trainer' && m.date <= t ? `<button class="btn sm ${m.prot ? '' : 'primary'}" data-a="protOpen" data-week="${m.key}" data-id="${esc(m.id)}">Protokoll</button>` : icon('chev', 'chev')}</div>`;
    { const mo = mtOpen(); if (mo.length) h += sec(`Offene Beschlüsse · ${mo.length}`) + `<div class="card list checks one">${mo.map(x => mtRow(x)).join('')}</div>`; }
    h += sec('Kommend') + `<div class="card list">${up.map(row).join('') || '<div class="mute small">Kein Meeting geplant.</div>'}</div>`;
    if (past.length) h += sec('Vergangen') + `<div class="card list">${past.slice(0, 12).map(row).join('')}</div>`;
  } else {
    const ts = Store.all('stopic').sort((a, b) => (a.done - b.done) || (b.created || '').localeCompare(a.created || ''));
    h += `<div class="infr">${inf(`Themen für das nächste Trainermeeting sammeln – abhaken, wenn besprochen.`)}</div><button class="addbox agbtn" data-a="agenda">${icon('chat')}<span><b>Agenda erstellen</b><small>${cap(Store.all('stopic').filter(x => !x.done).length, 'offenes Thema', 'offene Themen')} + Rückblick, Zyklusaufgaben, nächste Spiele</small></span></button>`;
    h += `<div class="card">${ts.length ? `<div class="list checks">${ts.map(x => `<div class="checkwrap">${check(x.done, x.title, `data-a="stopicDone" data-id="${esc(x.id)}"`, esc([x.by ? firstName(x.by) : '', x.note].filter(Boolean).join(' · ')))}<button class="iconbtn" data-a="editStopic" data-id="${esc(x.id)}">${icon('edit')}</button></div>`).join('')}</div>` : '<div class="mute small">Noch keine Themen.</div>'}</div>`;
  }
  return { title: 'Trainerteam', back: true, html: h, fab: sub === 'themen' ? 'newStopic' : sub === 'team' ? 'newStaff' : null };
}
function staffForm(x = {}, isNew) {
  openForm({ title: isNew ? 'Neue Person' : x.name, value: { role: 'Co-Trainer', ...x },
    fields: [{ k: 'name', l: 'Name', auto: isNew }, { k: 'role', l: 'Aufgabe im Team', t: 'seg', opts: STAFF_ROLES.map(r => [r, r]) }, [{ k: 'phone', l: 'Telefon', t: 'tel' }, { k: 'mail', l: 'E-Mail', t: 'email' }], { k: 'days', l: 'Kann an diesen Trainingstagen', t: 'chips', opts: (setting().trainingDays || [2, 4, 5]).map(d => [String(d), WD[d]]) }, { k: 'note', l: 'Notiz', t: 'textarea' }],
    onSave: async v => { if (!v.name) return toast('Bitte einen Namen eingeben'); Store.put(x.id || uid('staff'), 'staff', { ...(x.id ? Store.data(x.id) : { order: Date.now() % 1e7 }), ...v }); await Sheet.close(); render(); },
    onDelete: isNew ? null : async () => { if (!confirmDel(x.name)) return; Store.remove(x.id); await Sheet.close(); render(); } });
}
function stopicForm(x = {}, isNew) {
  openForm({ title: isNew ? 'Neues Thema' : 'Thema', value: x,
    fields: [{ k: 'title', l: 'Thema', auto: isNew }, { k: 'by', l: 'Eingebracht von', t: 'select', opts: [['', '–'], ...staffAll().map(p => [p.id, p.name])] }, { k: 'note', l: 'Notiz', t: 'textarea' }],
    onSave: async v => { if (!v.title) return toast('Bitte ein Thema eingeben'); Store.put(x.id || uid('stopic'), 'stopic', { done: false, created: D.today(), ...(x.id ? Store.data(x.id) : {}), ...v }); await Sheet.close(); render(); },
    onDelete: isNew ? null : async () => { Store.remove(x.id); await Sheet.close(); render(); } });
}
// Material (Version 3.0): eine Liste – je Zeile „brauchen“ und „haben“ als Zähler. Haben ≥ brauchen = abgehakt.
const MATGRP = ['Hütchen', 'Leibchen', 'Coaching', 'Bälle & Markierung', 'Sonstiges'];
const MAT_SEED = [
  ...['rot', 'weiß', 'schwarz', 'blau', 'gelb'].map(c => ['Hütchen ' + c, 'Hütchen', 20]),
  ['Leibchen gelb', 'Leibchen', 20], ...['blau', 'weiß', 'rot', 'schwarz'].map(c => ['Leibchen ' + c, 'Leibchen', 10]),
  ['Taktiktafel klein', 'Coaching', 1], ['Taktiktafel groß', 'Coaching', 1], ['Coaching-Mappe', 'Coaching', 1], ['Coaching-Block', 'Coaching', 1],
  ...['schwarz', 'grün', 'rot', 'blau'].map(c => ['Marker ' + c, 'Coaching', 1]), ['Bleistifte', 'Coaching', 3], ['Radierer', 'Coaching', 1],
  ['Bälle', 'Bälle & Markierung', 0, 'balls'], ['Markierungsstreifen rot', 'Bälle & Markierung', 20], ['Plättchen', 'Bälle & Markierung', 30, '', 'egal welche Farbe']];
const matNeed = m => m.auto === 'balls' && m.need === undefined ? players().length + 3 : +m.need || 0;
const matUse = m => Math.max(0, (+m.have || 0) - (+m.defect || 0));   // Defektes zählt nicht zu „haben“
const matOk = m => matUse(m) >= matNeed(m);
const matLate = m => !!m.lent && !!m.lentAt && D.diff(m.lentAt, D.today()) > 7;   // länger als eine Woche verliehen
const matInfo = m => [m.lent ? `<b class="mlent ${matLate(m) ? 'late' : ''}">bei ${esc(m.lent)}${m.lentAt ? ' seit ' + D.short(m.lentAt) : ''}</b>` : '', +m.defect ? `<b class="mdef">${+m.defect} defekt</b>` : ''].filter(Boolean).join(' · ');
// Inventur: zum Start von Hin- und Rückrunde einmal alles durchzählen. setting:inventur { last }
function inventurDue() { const cur = phaseAt(D.today()); if (!cur || ROLE === 'viewer' || !Store.all('material').length) return false;
  const s = phases().filter(p => p.makro === cur.makro).map(p => p.start).sort()[0]; return D.diff(s, D.today()) <= 28 && ((Store.data('setting:inventur') || {}).last || '') < s; }
function viewMaterial() {
  const all = Store.all('material').sort(byOrder), ok = all.filter(matOk).length;
  let h = `<div class="card matsum"><div class="row"><div class="grow"><b>${ok} von ${all.length} vollständig</b><div class="tiny">${all.length - ok} fehlen noch</div></div><span class="matpct">${all.length ? Math.round(ok / all.length * 100) : 0}%</span></div>
    <div class="prog" style="margin-top:8px"><i style="width:${all.length ? ok / all.length * 100 : 0}%"></i></div></div>`;
  const grps = [...MATGRP, ...new Set(all.map(m => m.grp).filter(g => g && !MATGRP.includes(g)))];
  const inv = (Store.data('setting:inventur') || {}).last, away = all.filter(m => m.lent);
  if (inventurDue()) h += `<div class="card row"><div class="grow"><b>Inventur zum Start der ${MAKRO[phaseAt(D.today()).makro]}</b><div class="tiny mute">Einmal alles durchzählen und „haben“ anpassen.</div></div><button class="btn sm primary" data-a="invDone">Fertig gezählt</button></div>`;
  else if (inv) h += `<div class="tiny mute" style="margin:6px 4px 0">Zuletzt durchgezählt: ${D.long(inv)}</div>`;
  if (away.length) h += sec(`Verliehen · ${away.length}`) + `<div class="card list">${away.map(m => `<div class="li" data-a="editMat" data-id="${esc(m.id)}"><div class="grow"><div class="t">${esc(m.name)}</div><div class="s">${matInfo(m)}</div></div><button class="btn sm" data-a="matBack" data-id="${esc(m.id)}">Zurück</button></div>`).join('')}</div>`;
  for (const g of grps) {
    const list = all.filter(m => (m.grp || 'Sonstiges') === g); if (!list.length) continue;
    h += `<div class="sec"><span class="grow">${esc(g)}</span><span class="tiny">${list.filter(matOk).length}/${list.length}</span></div><div class="card list matlist"><div class="mathead"><span class="grow"></span><span>brauchen</span><span>haben</span><span></span></div>${list.map(m => { const need = matNeed(m), have = +m.have || 0, okk = matOk(m);
      return `<div class="matrow ${okk ? 'ok' : ''}"><div class="grow" data-a="editMat" data-id="${esc(m.id)}"><div class="t">${esc(m.name)}</div>${m.note || m.auto === 'balls' ? `<div class="s">${esc(m.note || (m.need === undefined ? 'automatisch: Spieler + 3' : 'von Hand festgelegt'))}</div>` : ''}${matInfo(m) ? `<div class="s">${matInfo(m)}</div>` : ''}</div>
        <span class="stepper smini"><button data-a="matAdj" data-id="${esc(m.id)}" data-f="need" data-d="-1" aria-label="Weniger brauchen">−</button><b>${need}</b><button data-a="matAdj" data-id="${esc(m.id)}" data-f="need" data-d="1" aria-label="Mehr brauchen">+</button></span>
        <span class="stepper smini have"><button data-a="matAdj" data-id="${esc(m.id)}" data-f="have" data-d="-1" aria-label="Weniger haben">−</button><b>${have}</b><button data-a="matAdj" data-id="${esc(m.id)}" data-f="have" data-d="1" aria-label="Mehr haben">+</button></span>
        <span class="matok">${okk ? '✓' : need - matUse(m)}</span></div>`; }).join('')}</div>`;
  }
  if (!all.length) h += `<div class="empty">Noch kein Material. Mit + hinzufügen.</div>`;
  const notes = Store.data('setting:material-notes')?.text || '';
  h += sec('Gedanken zum Material') + `<div class="card"><div class="f" style="margin:0"><textarea data-a="matNotes" style="min-height:96px">${esc(notes)}</textarea></div></div>`;
  return { title: 'Material', back: true, html: h, fab: 'newMat' };
}
function matForm(m = {}, isNew) {
  openForm({
    title: isNew ? 'Material' : m.name, value: { grp: 'Sonstiges', ...m, need: m.id ? matNeed(m) : (m.need ?? 1), have: m.have ?? 0 },
    fields: [{ k: 'name', l: 'Was?', auto: isNew }, { k: 'grp', l: 'Bereich', t: 'seg', opts: MATGRP.map(g => [g, g]) }, [{ k: 'need', l: 'Brauchen', t: 'number' }, { k: 'have', l: 'Haben', t: 'number' }], [{ k: 'defect', l: 'Davon defekt', t: 'number' }, { k: 'lent', l: 'Verliehen an' }], { k: 'lentAt', l: 'Verliehen seit', t: 'date' }, { k: 'note', l: 'Notiz' }],
    onSave: async v => { if (!v.name) return toast('Bitte eingeben, was'); const old = m.id ? Store.data(m.id) : { order: Date.now() % 1e7 }, d = { ...old, ...v, need: +v.need || 0, have: +v.have || 0, defect: Math.max(0, +v.defect || 0), lentAt: v.lent ? v.lentAt || D.today() : '' };
      if (old.auto === 'balls' && matNeed({ ...old, id: m.id }) === d.need && old.need === undefined) delete d.need; Store.put(m.id || uid('mat'), 'material', d); await Sheet.close(); render(); },
    onDelete: isNew ? null : async () => { Store.remove(m.id); await Sheet.close(); render(); },
  });
}
// Einmalig: alte Brauchen/Haben-Listen zusammenführen + Standardliste anlegen
function migrateMaterial() {
  if (Store.data('setting:migr30mat') || !players().length) return;
  Undo.off++;
  for (const m of Store.all('material')) { if (m.auto || m.need !== undefined && m.have !== undefined) continue; const q = +m.qty || 0;
    const d = m.list === 'have' ? { need: q, have: q } : { need: q || 1, have: m.done ? (q || 1) : 0 }; Store.put(m.id, 'material', { ...Store.data(m.id), grp: m.grp || 'Sonstiges', ...d }, true); }
  const have = new Set(Store.all('material').map(m => (m.name || '').toLowerCase().trim()));
  MAT_SEED.forEach(([name, grp, need, auto, note], i) => { if (have.has(name.toLowerCase())) return; const d = { name, grp, have: 0, order: i }; if (note) d.note = note; if (/^Marker /.test(name)) d.note = 'Whiteboard'; if (auto) d.auto = auto; else d.need = need; Store.seed('mat:std' + i, 'material', d); });
  Store.seed('setting:migr30mat', 'setting', { done: D.today() });
  Undo.off--;
}
const PRIOS = ['hoch', 'mittel', 'niedrig', 'unauffällig'];
function viewScouting() {
  const f = UI.scout, sT = UI.scT || 'liste'; if (sT !== 'liste') return { title: 'Scouting', back: true, html: scTab() + (sT === 'board' ? scBoard() : scPosView()), fab: 'newScout' };
  let ss = Store.all('scout');
  if (f.prio) ss = ss.filter(s => s.prio === f.prio);
  if (f.q) ss = ss.filter(s => [s.name, s.club, s.pos].join(' ').toLowerCase().includes(f.q));
  ss.sort((a, b) => (PRIOS.indexOf(a.prio) + 1 || 9) - (PRIOS.indexOf(b.prio) + 1 || 9) || byName(a, b));
  const pc = { hoch: '#15803d', mittel: '#ca8a04', niedrig: '#64748b', unauffällig: '#94a3b8' };
  let h = scTab() + `<input class="search" type="search" placeholder="Name, Verein, Position…" value="${esc(f.q)}" data-a="sQ"><div id="results">`;
  h += chips([['', 'Alle'], ...PRIOS.map(p => [p, p])], f.prio, 'sPrio');
  h += `<div class="card list">${ss.map(s => `<div class="li" data-a="editScout" data-id="${esc(s.id)}"><div class="grow"><div class="t">${esc(s.name)}</div><div class="s">${esc([s.club, s.pos].filter(Boolean).join(' · '))}${s.requested ? ' · angefragt' : ''}</div></div>${s.prio ? badge(s.prio, pc[s.prio]) : ''}</div>`).join('') || '<div class="empty">Keine Einträge.</div>'}</div></div>`;
  return { title: 'Scouting', back: true, html: h, fab: 'newScout' };
}
function scoutForm(s = {}, isNew) {
  openForm({
    title: isNew ? 'Neuer Scouting-Eintrag' : s.name, value: s, top: isNew ? '' : `<button class="btn sm" style="margin-bottom:12px" data-a="akWieder" data-id="${esc(s.id)}">${s.wieder ? 'Wird in einem halben Jahr wieder gezeigt' : 'In einem halben Jahr neu ansehen'}</button>`,
    fields: [{ k: 'name', l: 'Name', auto: isNew }, [{ k: 'club', l: 'Verein' }, { k: 'pos', l: 'Position(en)' }],
      { k: 'prio', l: 'Priorität', t: 'seg', opts: [...PRIOS.map(p => [p, p]), ['', 'offen']] },
      { k: 'st', l: 'Stand', t: 'select', opts: [['', 'Beobachten'], ...Object.entries(SCB).filter(([k]) => k !== 'beob').map(([k, x]) => [k, x[0]])] },
      { k: 'requested', l: 'Angefragt', t: 'toggle' }, { k: 'answered', l: 'Antwort erhalten', t: 'toggle' },
      { k: 'strengths', l: 'Stärken', t: 'textarea' }, { k: 'weaknesses', l: 'Schwächen', t: 'textarea' }, { k: 'note', l: 'Bericht / Notiz', t: 'textarea' }],
    onSave: async v => { if (!v.name) return toast('Bitte einen Namen eingeben'); Store.put(s.id || uid('scout'), 'scout', { ...(s.id ? Store.data(s.id) : {}), ...v }); await Sheet.close(); render(); },
    onDelete: isNew ? null : async () => { if (!confirmDel('Eintrag')) return; Store.remove(s.id); await Sheet.close(); render(); },
  });
}
// ───────────────────────── Videoanalyse (Version 4.2) ─────────────────────────
// Liegt beim Spiel: game.video = { url, opp, done, scenes: [{ id, at, title, phase, kind, players, url, note }] }
// url = eigene Aufnahme (z. B. Veo), opp = Video vom Gegner, at = Zeit im Video. Weil es am Spiel hängt, darf auch der Co-Trainer mitarbeiten.
const VKIND = { gut: { l: 'Gut gemacht', c: '#15803d' }, besser: { l: 'Verbessern', c: '#b45309' }, gegner: { l: 'Gegner', c: '#475569' } };
const vidOf = g => (g && g.video) || {};
const webUrl = u => { u = String(u || '').trim(); if (u && !/^[a-z][a-z0-9+.-]*:/i.test(u) && /^[\w-]+(\.[\w-]+)+/.test(u)) u = 'https://' + u; return /^https?:\/\//i.test(u) ? u : ''; };
const vidSec = at => { if (!at) return 1e9; const p = String(at || '').split(':').map(Number); return p.some(isNaN) ? 1e9 : p.reduce((a, b) => a * 60 + b, 0) * (p.length === 1 ? 60 : 1); };
const vidGames = () => Store.all('game').filter(g => !g.cancelled && g.date <= D.today() && (g.date < D.today() || hasRes(g) || vidOf(g).url)).sort(byDate).reverse();
// noch zu besprechen: Aufnahme oder Szenen da, aber nicht abgehakt (letzte 4 Wochen)
const vidOpen = () => vidGames().filter(g => (vidOf(g).url || (vidOf(g).scenes || []).length) && !vidOf(g).done && D.diff(g.date, D.today()) <= 28);
const vidPatch = (id, part) => { const g = Store.data(id); Store.patch(id, 'game', { video: { ...vidOf(g), ...part } }); };
function viewVideo(id) {
  if (id) return viewVideoGame(id);
  const all = vidGames(), open = vidOpen(), nx = upNext(), club = webUrl((Store.data('setting:video') || {}).club), rest = all.filter(g => !open.some(x => x.id === g.id)), n = UI.vidAll ? 200 : 12;
  const row = g => { const v = vidOf(g), sc = (v.scenes || []).length, o = outcome(g);
    return `<div class="li" data-a="open" data-h="#/mehr/video/${encodeURIComponent(g.id)}"><span class="viddot ${v.done ? 'ok' : v.url || sc ? 'da' : ''}">${icon('video')}</span><div class="grow"><div class="t ell">${esc(shortOpp(g.opponent))}${o ? ` <span class="vidres" style="color:${OUT[o].c}">${esc(resText(g))}</span>` : ''}</div>
      <div class="s">${D.wd(g.date)} ${D.short(g.date)} · ${v.done ? 'besprochen' + (sc ? ` · ${cap(sc, 'Szene', 'Szenen')}` : '') : sc ? cap(sc, 'Szene', 'Szenen') : v.url ? 'Aufnahme da, noch keine Szenen' : 'noch kein Video'}</div></div>${icon('chev', 'chev')}</div>`; };
  let h = `<div class="row" style="gap:8px;margin:0 0 10px;flex-wrap:wrap">${club ? `<a class="btn sm" href="${esc(club)}" target="_blank" rel="noopener">${icon('link')} Veo öffnen</a>` : ''}${canEdit('setting') ? `<button class="btn sm" data-a="vidClub">${club ? 'Veo-Adresse ändern' : `${icon('link')} Veo-Adresse eintragen`}</button>` : ''}</div>`;
  if (nx) { const v = vidOf(nx); h += sec('Nächster Gegner') + `<div class="card list"><div class="li" data-a="open" data-h="#/mehr/video/${encodeURIComponent(nx.id)}"><span class="viddot ${v.opp ? 'da' : ''}">${icon('eye')}</span><div class="grow"><div class="t ell">${esc(shortOpp(nx.opponent))}</div><div class="s">${D.wd(nx.date)} ${D.short(nx.date)} · ${v.opp ? 'Gegner-Video ist da' : 'noch kein Gegner-Video'}</div></div>${icon('chev', 'chev')}</div></div>`; }
  if (open.length) h += sec(`Noch besprechen · ${open.length}`) + `<div class="card list">${open.map(row).join('')}</div>`;
  h += sec(open.length ? 'Weitere Spiele' : 'Spiele') + `<div class="card list">${rest.slice(0, n).map(row).join('') || '<div class="empty">Noch keine gespielten Spiele.</div>'}</div>`;
  if (rest.length > n) h += `<button class="btn sm block" data-a="vidMore">Alle ${rest.length} Spiele zeigen</button>`;
  const sc = all.flatMap(g => (vidOf(g).scenes || []).map(x => x.phase)).filter(Boolean);
  if (sc.length > 4) { const mx = Math.max(...GP5.map(k => sc.filter(x => x === k).length), 1); h += sec('Szenen nach Spielphase') + `<div class="card">${GP5.map(k => { const c = sc.filter(x => x === k).length; return `<div class="vidbar"><span class="phcode sm" style="--c:${GP[k].c}">${esc(GP[k].s)}</span><i><b style="width:${Math.round(c / mx * 100)}%;background:${GP[k].c}"></b></i><em>${c}</em></div>`; }).join('')}</div>`; }
  return { title: 'Videoanalyse', back: true, html: h };
}
function viewVideoGame(id) {
  const g = Store.get(id); if (!g) return notFound();
  const v = vidOf(g), url = webUrl(v.url), opp = webUrl(v.opp), past = g.date <= D.today(), f = UI.vidF || '', a = `data-id="${esc(id)}"`, all = (v.scenes || []).slice().sort((x, y) => vidSec(x.at) - vidSec(y.at)), list = f ? all.filter(x => x.phase === f) : all, o = outcome(g);
  let h = `<div class="card"><div class="row"><div class="grow"><div style="font-size:19px;font-weight:800">${esc(shortOpp(g.opponent))}</div><div class="small mute">${D.long(g.date)}${g.type ? ' · ' + esc(g.type) : ''}</div></div>${o ? `<b style="font-size:20px;color:${OUT[o].c}">${esc(resText(g))}</b>` : ''}</div>
    <div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap">${url ? `<a class="btn sm primary" href="${esc(url)}" target="_blank" rel="noopener">${icon('video')} Aufnahme ansehen</a>` : ''}${opp ? `<a class="btn sm ${url ? '' : 'primary'}" href="${esc(opp)}" target="_blank" rel="noopener">${icon('eye')} Gegner-Video</a>` : ''}<button class="btn sm" data-a="vidLinks" ${a}>${icon('link')} ${url || opp ? 'Links ändern' : past ? 'Veo-Link eintragen' : 'Gegner-Video eintragen'}</button></div></div>`;
  h += sec(`Szenen · ${all.length}`, `<button class="link" data-a="vidScene" ${a}>+ Szene</button>`);
  if (all.length > 3) h += chips([['', 'Alle'], ...GP5.filter(k => all.some(x => x.phase === k)).map(k => [k, GP[k].s])], f, 'vidF');
  h += `<div class="card list">${list.map(x => { const l = webUrl(x.url) || url, K = VKIND[x.kind], P = GP[x.phase], names = (x.players || []).filter(p => Store.items.has(p)).map(playerName);
    return `<div class="li vidsc">${l ? `<a class="vidat" href="${esc(l)}" target="_blank" rel="noopener" aria-label="Szene öffnen">${icon('video')}${esc(x.at || 'ansehen')}</a>` : `<span class="vidat off">${esc(x.at || '–')}</span>`}<div class="grow" data-a="vidScene" ${a} data-s="${esc(x.id)}"><div class="t">${esc(x.title)}</div><div class="s">${[P ? `<span class="phcode sm" style="--c:${P.c}">${esc(P.s)}</span>` : '', K ? `<b style="color:${K.c}">${K.l}</b>` : '', esc(names.join(', ')), esc(x.note || '')].filter(Boolean).join(' · ')}</div></div>${icon('edit')}</div>`; }).join('') || `<div class="empty">${past ? 'Noch keine Szenen. Beim Anschauen Zeit und Stichwort notieren, das reicht.' : 'Szenen vom Gegner sammeln: Aufbau, Standards, Pressing.'}</div>`}</div>`;
  if (all.length) h += `<div class="row" style="gap:8px;margin:10px 0;flex-wrap:wrap"><button class="btn sm" data-a="vidTrain" ${a}>${icon('training')} Ins Training ${D.wd(nextTrainingDate())} ${D.short(nextTrainingDate())}</button><button class="btn sm wa" data-a="vidShare" ${a}>${icon('chat')} Als Text schicken</button></div>`;
  h += spZaehlZeile(g);
  if (past) h += `<button class="alldonebtn ${v.done ? 'on' : ''}" data-a="vidDone" ${a}>${v.done ? '✓ Mit den Jungs besprochen' : 'Besprochen abhaken'}</button>`;
  h += `<div class="linkrow" data-a="open" data-h="${gameHref(g)}"><span class="grow">Zum Spiel: Kader, Aufgaben, Reflexion</span>${icon('chev', 'chev')}</div>
    <div class="tiny mute" style="margin:8px 4px">In Veo: Aufnahme öffnen, „Teilen“, Link kopieren. Dort lässt sich auch die Startzeit mitgeben, dann springt der Link direkt zur Szene. Aufnahmen am besten privat lassen und nur Mitglieder einladen, weil Kinder zu sehen sind.</div>`;
  return { title: past ? 'Videoanalyse' : 'Gegner-Video', back: true, html: h, fab: canEdit('game') ? 'vidSceneNew' : '' };
}
function vidSceneForm(gid, sid) {
  const g = Store.data(gid), old = (vidOf(g).scenes || []).find(x => x.id === sid), pool = ((g.squad || []).length ? g.squad.filter(p => Store.items.has(p)).map(p => Store.get(p)) : players()).slice().sort(byName);
  openForm({ title: old ? 'Szene' : 'Neue Szene', value: { kind: g.date > D.today() ? 'gegner' : 'besser', phase: '', ...(old || {}) },
    fields: [[{ k: 'at', l: 'Zeit im Video', ph: '23:40' }, { k: 'title', l: 'Was sieht man?', auto: !old, ph: 'z. B. Pressing zu spät' }],
      { k: 'phase', l: 'Spielphase', t: 'seg', opts: [...GP5.map(k => [k, GP[k].s]), ['', '–']] }, { k: 'kind', l: 'Art', t: 'seg', opts: Object.entries(VKIND).map(([k, x]) => [k, x.l]) },
      { k: 'note', l: 'Notiz (optional)', t: 'textarea' }, { k: 'url', l: 'Link direkt zur Szene (optional)', t: 'url', ph: 'aus Veo mit Startzeit' },
      { k: 'players', l: 'Spieler (optional)', t: 'multi', opts: pool.map(p => ({ v: p.id, l: p.short || p.name, s: p.number ? '#' + p.number : '', inline: true })) }],
    onSave: async v => { if (!v.title) return toast('Bitte kurz eintragen, was man sieht'); if (v.url && !webUrl(v.url)) return toast('Der Link muss mit https:// beginnen'); v.url = webUrl(v.url);
      const sc = (vidOf(Store.data(gid)).scenes || []).filter(x => x.id !== (old || {}).id); vidPatch(gid, { scenes: [...sc, { id: old ? old.id : uid('sz'), ...v }] }); await Sheet.close(); render(); },
    onDelete: old ? async () => { if (!confirmDel('Szene')) return; vidPatch(gid, { scenes: (vidOf(Store.data(gid)).scenes || []).filter(x => x.id !== old.id) }); await Sheet.close(); render(); } : null });
}
// Alles, was das Vereinsheim (vereinsheim.html) für rote Zahlen und Tafeln braucht. Nur lesen, nichts speichern.
function heimDaten() {
  if (!Store.loaded || (!phases().length && !Store.all('game').length)) return { fertig: false };
  const t = D.today(), wk = D.week(t), g = upNext(), n = f => { try { return f() || 0; } catch (_) { return 0; } };
  const tr = weekDays(wk.key).map(d => ({ d, date: D.add(wk.monday, d - 1), dd: ((weekData(wk.key).days || {})[d]) || {} })).filter(x => !x.dd.cancelled && phaseAt(x.date));
  const zahlen = { anzeige: n(() => todoData().n), brett: n(() => rmDue().length), vitrine: n(() => Store.all('game').filter(needsResult).length), anwesend: n(() => attOpen().length), whiteboard: n(() => tr.filter(x => x.date >= t && !trainingPlanned(x.dd)).length),
    testspiele: n(() => openSlots().length), regale: n(() => Store.all('material').filter(m => !matOk(m)).length), video: n(() => vidOpen().length), spieltag: g ? n(() => gtDue(g).length) : 0 };
  const tag = i => { const d = D.add(wk.monday, i), x = Store.all('game').find(y => y.date === d && !y.cancelled); if (x) return x.ha === 'H' ? 'Heimspiel' : x.ha === 'A' ? 'Auswärtsspiel' : 'Spiel'; if (tr.some(y => y.date === d)) return 'Training'; const e = eventsOn(d)[0]; return e ? termTitle(e) : 'frei'; };
  const woche = Array.from({ length: 7 }, (_, i) => { const w = tag(i); if (/spiel$/i.test(w)) return [[w.toUpperCase(), 'rot']]; const x = tr.find(y => y.d === i + 1); return x ? dayBlocks(x.dd).filter(b => (b.items || []).length || b.text).map(b => [tphOf(b.k).l, { akt: '#ffd166', uebung: '#7fb8e6', spiel: '#8fd19e', abschluss: '#e98a94' }[b.k] || '#c9b6ec']) : []; });
  const last = Store.all('game').filter(x => !x.cancelled && x.date <= t && parseResult(x.result)).sort(byDate).pop(), pos = p => (POSV.find(P => P.k === p.best) || {}).l || '';
  return { fertig: true, zahlen, tage: Array.from({ length: 7 }, (_, i) => tag(i)), woche, erinnerungen: rmDue().slice(0, 8).map(x => x.r.title),
    naechstes: g ? { gegner: shortOpp(g.opponent), kurz: `${D.wd(g.date)} ${D.short(g.date)}`, wann: [`${D.wd(g.date)} ${D.short(g.date)}`, g.kickoff && !g.kickoffU ? g.kickoff + ' Uhr' : '', g.ha === 'H' ? 'Heim' : g.ha === 'A' ? 'Auswärts' : ''].filter(Boolean).join(' · '), aufgaben: gtList(g).filter(x => x.t !== 'post').map(x => [x.l, gtDone(g, x) ? 1 : 0]).sort((a, b) => a[1] - b[1]).slice(0, 6) } : null,
    letztes: last ? { gegner: shortOpp(last.opponent), stand: String(last.result).replace(/\s*:\s*/, ' : ') } : null,
    stufen: ['top', 'good', 'okay', 'q'].map(k => players().filter(p => (p.tier || 'q') === k).map(p => [p.number || '', pos(p)])) };
}
function viewSettings() {
  const s = setting();
  let h = sec('Saisonphasen (Makro- & Mesozyklen)') + `<div class="card list">${phases().map(p => `<div class="li" data-a="editPhase" data-id="${p.id}"><span class="dot" style="background:${PHC[p.type]}"></span><div class="grow"><div class="t">${esc(phaseName(p))}</div><div class="s">${D.full(p.start)} – ${D.full(p.end)}</div></div>${icon('edit', 'chev')}</div>`).join('')}</div>
    <button class="link" data-a="newPhase">+ Phase hinzufügen (z. B. neue Saison)</button>`;
  h += sec('Training & Spieltag') + `<div class="card">
    <div class="f"><div class="lab">Trainingstage</div><div class="segf">${[1, 2, 3, 4, 5, 6, 7].map(d => `<label><input type="checkbox" data-a="tDay" value="${d}" ${(s.trainingDays || []).includes(d) ? 'checked' : ''}><span>${WD[d].slice(0, 2)}</span></label>`).join('')}</div></div>
    <div class="f"><div class="lab">Trainingsbeginn (steht in der Kabine unter „Als Nächstes“)</div><div class="ttimes">${(s.trainingDays || []).map(d => `<label><span>${WD[d].slice(0, 2)}</span><input type="time" data-a="trTime" data-d="${d}" value="${esc((s.trainTimes || {})[d] || '')}"></label>`).join('') || '<span class="tiny mute">erst Trainingstage wählen</span>'}</div></div>
    <div class="two"><div class="f"><label>Max. Spieltagskader</label><input type="number" data-a="setNum" data-f="squadMax" value="${esc(s.squadMax || 17)}"></div>
    <div class="f"><label>Spieler im Training (Standard)</label><input type="number" data-a="setNum" data-f="exPlayers" value="${esc(s.exPlayers || 16)}"></div></div>
    <div class="two"><div class="f"><label>Spieldauer (Min, für Spielzeiten)</label><input type="number" data-a="setNum" data-f="gameLen" value="${esc(s.gameLen || 70)}"></div><div class="f"><label>Kurze Gespräche pro Woche</label><input type="number" min="1" data-a="setNum" data-f="gsWoche" value="${esc(s.gsWoche || 4)}"></div></div>
    <button class="btn sm" data-a="editDress">Dresscode bearbeiten</button>
    <div class="f" style="margin-top:12px"><div class="lab">Aufschieben in „Zu erledigen“ (Uhr-Knopf)</div>${chips(SNZ_OPTS.map(([d, l]) => [d, l]), snzDays(), 'snzDays')}</div></div>`;
  h += sec('Statistik-Neustart') + `<div class="card"><div class="f"><label>Statistik zählt ab</label><input type="date" data-a="statAb" data-f="from" value="${esc(statCfg().from || '')}"></div>
    <div class="f"><label>Entwicklungsverlauf zeigen ab</label><input type="date" data-a="statAb" data-f="dev" value="${esc(statCfg().dev || '')}"></div>
    <div class="tiny mute">Gilt für Beteiligung, Einsatz, Trainingsbewertungen, Tore nach Spielphase und Ziele mit automatischem Wert. Gelöscht wird nichts: Feld leeren zählt wieder alles.</div></div>`;
  h += sec('Spieltag') + `<div class="card list"><div class="li" data-a="open" data-h="#/mehr/spieltag"><div class="grow"><div class="t">Spieltags-Aufgaben je Spielart</div><div class="s">Eigene Aufgaben hinzufügen, Unnötiges bei Test, LV oder Turnier abwählen.</div></div>${icon('chev', 'chev')}</div><div class="li" data-a="open" data-h="#/mehr/team/aufgaben"><div class="grow"><div class="t">Zuständigkeiten</div><div class="s">Die Aufgaben erscheinen automatisch zur richtigen Zeit in „Zu erledigen“ – wer was macht, legst du im Trainerteam fest.</div></div>${icon('chev', 'chev')}</div></div>`;
  h += sec('Farbcode') + farbcode();
  const cur = phaseAt(D.today());
  h += sec('Checklisten der Zyklen', '<span class="tiny">alle Aufgaben je Phase</span>') + phases().map(p => {
    const meso = tasksOf(p.id, 'meso'), mikro = tasksOf(p.id, 'mikro'), done = meso.filter(x => x.done).length;
    return `<details class="cyc" ${cur && cur.id === p.id ? 'open' : ''} style="--pc:${PHC[p.type]}"><summary><span class="dot" style="background:${PHC[p.type]}"></span><span class="grow"><b>${MAKRO[p.makro]} · ${esc(p.label)}</b> <span class="tiny mute">${D.short(p.start)}–${D.short(p.end)}</span></span><span class="cyc-n">${done}/${meso.length}</span></summary>
      <div class="cyc-b"><div class="sub"><span class="grow">Zyklusaufgaben</span><button class="link" data-a="addPtask" data-phase="${p.id}" data-mode="meso">+ Aufgabe</button></div>
      ${meso.length ? `<div class="list checks one">${meso.map(x => check(x.done, x.title, `data-a="ptask" data-id="${esc(x.id)}"`)).join('')}</div>` : '<div class="tiny mute">Keine.</div>'}
      <div class="sub"><span class="grow">Wochenaufgaben</span><button class="link" data-a="addPtask" data-phase="${p.id}" data-mode="mikro">+ Aufgabe</button></div>
      ${mikro.length ? `<div class="clgrid">${mikro.map(x => `<div class="cli" data-a="editPtask" data-id="${esc(x.id)}"><span class="t">${esc(x.title)}</span></div>`).join('')}</div>` : '<div class="tiny mute">Keine.</div>'}
      <button class="link" data-a="open" data-h="#/saison/phase/${p.id}" style="margin-top:8px">Phase öffnen · Aufgaben bearbeiten</button></div></details>`;
  }).join('');
  h += sec('Daten') + `<div class="card"><div class="small mute" style="margin-bottom:10px">Import: deine Excel-Daten (Datei <b>coaching-daten.json</b>) einmalig hochladen. Sicherung: alle Daten dieses Teams samt Taktiktafeln, aber ohne die Bilddateien der Übungen. Beim Import siehst du erst, was sich ändern würde.</div>
    <label class="btn" style="margin-right:6px">Daten importieren<input type="file" accept=".json,application/json" data-a="importFile" hidden></label>
    <button class="btn" data-a="export">Sicherung herunterladen</button>
    <div class="tiny mute" style="margin-top:10px">${Store.items.size} Einträge gespeichert${REMOTE ? '' : ' (lokaler Testmodus)'}.</div>${ROLE === 'viewer' ? '' : Sicher.html()}</div>${liKarte()}`;
  return { title: 'Einstellungen', back: true, html: h };
}
// Farbcode 3.0 – jede Ebene hat ihre eigene Farbfamilie
function farbcode() {
  const sw = (c, l) => `<span class="fc"><i style="background:${c}"></i>${esc(l)}</span>`;
  const rows = [
    ['App & Zu erledigen', 'Lavendel', [['#55468a', 'Marke'], ['#6f5ea8', 'Akzent']]],
    ['Saison & Zyklen', 'Violett', [[PHC.vorb, 'Vorbereitung'], [PHC.wettk, 'Wettkampf'], [PHC.nachb, 'Nachbereitung']]],
    ['Wochenschwerpunkt (Spielphasen)', 'kräftige Grundfarben', Object.entries(GP).filter(([k]) => k !== 'FREI').map(([, v]) => [v.c, v.s + ' ' + v.l])],
    ['Trainingsablauf', 'Petrol hell → dunkel', TPH.map(x => [x.c, x.l])],
    ['Zusatzblöcke', 'eigene Akzente', TPH_OPT.map(x => [x.c, x.l])],
    ['Trainingsschwerpunkt (Lexikon)', 'Grün: Team → Einzelner', [...LEXAREAS.map(([k, l]) => [LEXC[k], l]), [LEXC.fun, 'Spaß']]],
    ['Ergebnisse', 'Ampel', Object.values(OUT).map(o => [o.c, o.l])],
    ['Einstufung', 'Blau → Rot', TIERS.slice(0, 4).map(t => [t.c, t.l])],
    ['Termine', 'je Art', Object.values(TERM).map(t => [t.c, t.l])]];
  return `<div class="card fccard">${rows.map(([t, fam, cs]) => `<div class="fcrow"><div class="fch"><b>${esc(t)}</b><small>${esc(fam)}</small></div><div class="fcs">${cs.map(([c, l]) => sw(c, l)).join('')}</div></div>`).join('')}</div>`;
}
function phaseForm(p = {}, isNew) {
  openForm({
    title: isNew ? 'Neue Phase' : phaseName(p), value: { makro: 'HR', type: 'vorb', ...p },
    fields: [{ k: 'label', l: 'Name', ph: 'Vorbereitung' }, { k: 'makro', l: 'Makrozyklus', t: 'seg', opts: [['HR', 'Hinrunde'], ['RR', 'Rückrunde']] },
      { k: 'type', l: 'Art', t: 'seg', opts: [['vorb', 'Vorbereitung'], ['wettk', 'Wettkampf'], ['nachb', 'Nachbereitung']] },
      [{ k: 'start', l: 'Start (Montag)', t: 'date' }, { k: 'end', l: 'Ende (Sonntag)', t: 'date' }]],
    onSave: async v => {
      if (!v.start || !v.end || v.end < v.start) return toast('Bitte Start und Ende prüfen');
      if (!v.label) v.label = { vorb: 'Vorbereitung', wettk: 'Wettkampf', nachb: 'Nachbereitung' }[v.type];
      Store.put(p.id || uid('phase'), 'phase', { ...(p.id ? Store.data(p.id) : {}), ...v }); await Sheet.close(); render();
    },
    onDelete: isNew ? null : async () => { if (!confirmDel('Phase')) return; Store.remove(p.id); await Sheet.close(); go('#/saison'); },
  });
}
function emptyState() {
  // Noch nicht (vollständig) geladen heißt nicht „leer“
  if (!Store.loaded) return `<div class="card" style="text-align:center;padding:26px 16px"><h3 style="justify-content:center">${Store.settled ? 'Daten konnten nicht geladen werden' : 'Daten werden geladen…'}</h3>
    ${Store.settled ? `<p class="small mute">Es wurde nichts verändert. Bitte Internetverbindung prüfen.<br>${esc(Store.error)}</p><button class="btn primary" data-a="syncNow">Erneut versuchen</button>` : ''}</div>`;
  if (TEAM !== 'u14') return `<div class="card" style="text-align:center;padding:26px 16px"><div style="font-size:40px">📋</div><h3 style="justify-content:center">${esc(TEAMS[TEAM])}: noch leer</h3>
    <p class="small mute">In fünf Minuten startklar: Saison, Trainingstage, Spieler und Spiele. Alles andere kommt danach Schritt für Schritt.</p>
    <button class="btn primary" data-a="setupStart">Einrichtung starten</button></div>`;
  return `<div class="card" style="text-align:center;padding:26px 16px"><div style="font-size:40px">⚽</div><h3 style="justify-content:center">Noch keine Daten</h3>
    <p class="small mute">Lade einmalig deine Excel-Daten (Datei <b>coaching-daten.json</b>) hoch – danach ist alles da.</p>
    <label class="btn primary">Daten importieren<input type="file" accept=".json,application/json" data-a="importFile" hidden></label><div style="margin-top:12px"><button class="link" data-a="setupStart">Ohne Datei starten: Einrichtung Schritt für Schritt</button></div></div>`;
}
const notFound = () => ({ title: 'Nicht gefunden', back: true, html: '<div class="empty">Dieser Eintrag existiert nicht mehr.</div>' });

const VIEWS = { heute: viewHeute, saison: viewSaison, spiele: parts => parts[0] ? viewSpiele(parts) : viewSaison(['spiele']), kader: viewKader, training: viewTraining, tests: parts => viewSaison(['spiele', 'tests', ...parts]), mehr: viewMehr };

// ───────────────────────── Aktionen ─────────────────────────
const A = {
  tab: el => { const k = el.dataset.k; if (route().tab === k) { go('#/' + k); window.scrollTo({ top: 0, behavior: 'smooth' }); } else go(LAST[k] || '#/' + k); },
  open: el => go(el.dataset.h),
  wdaySet: el => { UI.wday = { key: el.dataset.week, d: +el.dataset.d }; render(); },
  todoSheet: () => todoSheet(),
  editPlayerFromDev: async el => { const p = Store.get(el.dataset.id); await Sheet.close(); if (p) playerForm(p); },
  goalsEdit: el => { const g = Store.get(el.dataset.id); if (ntMoeglich(g) && parseResult(g.result) && !g.goals && ntTore(g).length) return ntStart(g.id); UI.gf = null; goalsForm(el.dataset.id); },
  gfAdj: el => { const d = UI.gf, side = el.dataset.side, k = el.dataset.k; d[side][k] = Math.max(0, (d[side][k] || 0) + (+el.dataset.d)); goalsForm(d.id); },
  gfSave: async () => { const d = UI.gf, clean = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v)); Store.patch(d.id, 'game', { goals: { f: clean(d.f), a: clean(d.a) } }); UI.gf = null; if (ntAn(d.id)) { render(); return ntWeiter(); } await Sheet.close(); toast('Gespeichert'); render();
    nachTore(d.id); },
  subsEdit: el => subsSheet(el.dataset.id),
  subAdd: el => { const gid = el.dataset.id, g = Store.data(gid), min = +($('#sub-min')?.value || 0), out = $('#sub-out')?.value, inn = $('#sub-in')?.value, len = gameLen(g);
    if (!min || min < 1 || min >= len) return toast(`Minute zwischen 1 und ${len - 1}`); if (!out || !inn) return toast('Bitte raus und rein wählen');
    Store.patch(gid, 'game', { subs: [...(g.subs || []), { min, out, in: inn }].sort((a, b) => a.min - b.min) }); UI.subMin = min; subsSheet(gid); render(); },
  subDel: el => { const g = Store.data(el.dataset.id); Store.patch(el.dataset.id, 'game', { subs: (g.subs || []).filter((_, i) => i !== +el.dataset.i) }); subsSheet(el.dataset.id); render(); },
  subLen: el => { const g = Store.data(el.dataset.id), v = Math.max(10, Math.min(120, gameLen(g) + +el.dataset.d)); Store.patch(el.dataset.id, 'game', { len: v }); subsSheet(el.dataset.id); render(); },
  weekPhaseSet: el => { const k = el.dataset.week; Store.put('week:' + k, 'week', { ...weekData(k), phase: el.dataset.v }); toast('Wochenschwerpunkt gesetzt'); render(); },
  teamPick: () => Sheet.open('Team wechseln', `<div class="list">${Object.entries(TEAMS).map(([k, l]) => `<div class="li teamli ${k === TEAM ? 'on' : ''}" data-a="teamSet" data-v="${k}"><div class="grow"><div class="t">${esc(l)}</div><div class="s">${k === TEAM ? 'aktuell geöffnet' : 'wechseln'}</div></div>${k === TEAM ? '✓' : icon('chev', 'chev')}</div>`).join('')}</div>${ROLE === 'viewer' ? '<div class="tiny mute" style="margin-top:10px">Du bist als Co-Trainer angemeldet: ansehen überall, ändern bei Spielen, Testspielen, Training und Übungen; alles andere ist gesperrt, löschen darf nur der Trainer.</div>' : ''}`),
  teamSet: async el => { const t = el.dataset.v; if (t === TEAM) return Sheet.close(); clearTimeout(Store._t); await Store.flush(); if (Object.keys(Store.pending).length) await Store.flush(); TEAM = t; Boards.list = null; try { localStorage.setItem('ca_team', t); } catch (_) { }
    Undo.stack && (Undo.stack.length = 0); NAV.stack.length = 0; Store.restore(); await Sheet.close(); NAV.back = true; go('#/heute'); render(); NAV.stack.length = 0; render(); toast('Team: ' + TEAMS[t]);
    if (REMOTE) await refresh(true); },
  devStart: () => { const ps = players(), pk = periodKey(); const i = ps.findIndex(p => !devCheck(p.id, pk)); UI.dev = { i: i < 0 ? 0 : i }; devStep(); },
  devOne: el => { const ps = players(); UI.dev = { i: ps.findIndex(p => p.id === el.dataset.id), one: true, mode: el.dataset.mode }; devStep(); },
  devPlayer: el => devPlayerView(el.dataset.id, el.dataset.tab),
  pTab: el => devPlayerView(el.dataset.id, el.dataset.v),
  openGameFromSheet: async el => { await Sheet.close(); go(el.dataset.h); },
  devLvSet: el => { const d = UI.dev.draft, k = el.dataset.k, v = +el.dataset.v; d.lv[k] = d.lv[k] === v ? 0 : v; devStep(); },
  devTrend: el => { const d = UI.dev.draft; d.note = $('#dv-note')?.value ?? d.note; d.t[el.dataset.k] = el.dataset.v; devStep(); },
  devFocus: el => { const d = UI.dev.draft, k = el.dataset.k; d.note = $('#dv-note')?.value ?? d.note; if (d.focus.includes(k)) d.focus = d.focus.filter(x => x !== k); else d.focus.push(k); devStep(); },
  devBaseSave: () => { const R = UI.dev, p = players()[R.i], d = R.draft, old = devP(p.id) || {}, pk = periodKey();
    const lv = Object.fromEntries(Object.entries(d.lv).filter(([, v]) => v));
    if (!Object.keys(lv).length) return toast('Bitte mindestens ein Level antippen');
    const since = { ...(old.since || {}) }; for (const k of Object.keys(lv)) if (!old.lv || old.lv[k] !== lv[k]) since[k] = D.today();
    Store.put('devp:' + p.id, 'devp', { player: p.id, lv, since, hist: [...(old.hist || []), ...Object.keys(lv).filter(k => old.lv && old.lv[k] && old.lv[k] !== lv[k]).map(k => ({ date: D.today(), a: k, from: old.lv[k], to: lv[k] })), { date: D.today(), note: old.lv ? 'Level bearbeitet' : 'Start-Einstufung' }] }); render();
    if (R.one) { UI.dev = null; Sheet.close().then(() => { toast('Gespeichert'); render(); }); return; }
    R.mode = null; R.draft = null; devStep(); },
  devSave: () => { const R = UI.dev, p = players()[R.i], d = R.draft, pk = periodKey(); d.note = $('#dv-note')?.value ?? d.note;
    const t = Object.fromEntries(devK(p.id).filter(k => (devP(p.id).lv || {})[k]).map(k => [k, d.t[k] || 's']));
    Store.put(`devc:${p.id}:${pk}`, 'devc', { player: p.id, period: pk, t, focus: d.focus, note: d.note, date: D.today() }); render();
    R.draft = null; if (devSuggest(p.id).length) { R.sug = true; devStep(); return; } A.devNext(); },
  devAllSame: () => { const d = UI.dev.draft; devK(players()[UI.dev.i].id).forEach(k => d.t[k] = 's'); d.note = $('#dv-note')?.value ?? d.note; A.devSave(); },
  devNext: () => { const R = UI.dev; if (!R) return; R.sug = false; R.draft = null; if (R.one) { UI.dev = null; Sheet.close().then(() => { toast('Gespeichert'); render(); }); return; } R.i++; devStep(); },
  devSkip: () => { const R = UI.dev; if (R.one) { UI.dev = null; Sheet.close(); return; } R.i++; R.draft = null; R.mode = null; devStep(); },
  devLvOk: el => { const id = el.dataset.id, k = el.dataset.k, dir = +el.dataset.dir, p = { ...devP(id) }, pk = periodKey(); const from = p.lv[k];
    p.lv = { ...p.lv, [k]: Math.max(1, Math.min(10, from + dir)) }; p.since = { ...(p.since || {}), [k]: D.today() }; p.hist = [...(p.hist || []), { date: D.today(), a: k, from, to: p.lv[k] }];
    Store.put('devp:' + id, 'devp', p); toast(`${DEVA[k].l}: Level ${p.lv[k]}`); render(); if (UI.dev && UI.dev.sug) devStep(); else devPlayerView(id); },
  devLvNo: el => { const id = el.dataset.id, k = el.dataset.k, p = { ...devP(id) }; p.since = { ...(p.since || {}), [k]: D.today() }; Store.put('devp:' + id, 'devp', p); render(); if (UI.dev && UI.dev.sug) devStep(); else devPlayerView(id); },
  devSugDone: () => A.devNext(),
  devShare: el => { const t = devShareText(el.dataset.id); if (!t) return toast('Keine Baustellen markiert'); textSheet('Übungen schicken', t); },
  teamBau: el => teamBauSheet(el.dataset.k),
  devTipEdit: el => { const k = el.dataset.k; openForm({ title: DEVA[k].l, value: { t: devTips(k).join('\n') }, fields: [{ k: 't', l: 'Übungen (eine pro Zeile)', t: 'textarea' }],
    onSave: async v => { const all = { ...(Store.data('setting:devtips') || {}) }; all[k] = String(v.t || '').split('\n').map(x => x.trim()).filter(Boolean); Store.put('setting:devtips', 'setting', all); await Sheet.close(); render(); } }); },
  likeLast: el => { const g = Store.data(el.dataset.id), id = el.dataset.id; if (!g) return;
    const last = Store.all('game').filter(x => x.id !== id && !x.cancelled && (x.type || '') === (g.type || '') && x.date < g.date).sort(byDate).pop();
    if (!last) return toast(`Kein früheres ${g.type || ''}-Spiel gefunden`);
    const take = {}; for (const k of ['meet', 'kickoff', 'kit']) if (last[k]) take[k] = last[k]; if (g.ha === 'H' && last.ha === 'H' && last.venue) take.venue = last.venue;
    if (last.prep && Object.values(last.prep).some(Boolean)) take.prep = { ...last.prep };
    Store.put(id, 'game', { ...g, ...take }); toast(`Übernommen von ${shortOpp(last.opponent)} (${D.short(last.date)})`); render(); },
  gameAllDone: el => { const g = Store.data(el.dataset.id), on = !g.allDone, checks = { ...(g.checks || {}) };
    if (on) gtList(g).forEach(x => checks[x.k] = true);
    Store.put(el.dataset.id, 'game', { ...g, allDone: on, checks }); toast(on ? 'Alles abgehakt ✓' : 'Wieder offen'); render(); },
  allWeek: el => { const k = el.dataset.week, w = { ...weekData(k) }, t = { ...(w.tasks || {}) }; tasksOf(el.dataset.phase, 'mikro').forEach(x => t[x.id] = true); Store.put('week:' + k, 'week', { ...w, tasks: t }); render(); },
  allMeso: el => { tasksOf(el.dataset.phase, 'meso').filter(x => !x.done && !x.auto).forEach(x => Store.put(x.id, 'ptask', { ...Store.data(x.id), done: true })); render(); },
  exFilt: () => { UI.ex.open = !UI.ex.open; render(); },
  exSetF: el => { const k = el.dataset.f, v = el.dataset.v; UI.ex[k] = UI.ex[k] === v ? '' : v; render(); },
  exClear: () => { Object.assign(UI.ex, { tph: '', ph: '', cat: '', diff: '', int: '' }); render(); },
  pwNow: () => { const n = document.getElementById('pw-now'); if (n) n.scrollIntoView({ block: 'center', behavior: 'smooth' }); },
  vidClub: () => openForm({ title: 'Veo-Adresse', value: { club: (Store.data('setting:video') || {}).club || '' }, fields: [{ k: 'club', l: 'Adresse eurer Veo-Seite', t: 'url', ph: 'https://app.veo.co/…', hint: 'In Veo die eigene Mannschaft öffnen und die Adresse oben aus dem Browser kopieren.' }],
    onSave: async v => { if (v.club && !webUrl(v.club)) return toast('Der Link muss mit https:// beginnen'); Store.put('setting:video', 'setting', { ...(Store.data('setting:video') || {}), club: webUrl(v.club) }); await Sheet.close(); render(); } }),
  vidMore: () => { UI.vidAll = true; render(); },
  vidF: el => { UI.vidF = el.dataset.v; render(); },
  vidLinks: el => { const id = el.dataset.id, v = vidOf(Store.data(id)); openForm({ title: 'Video-Links', value: { url: v.url || '', opp: v.opp || '' }, fields: [{ k: 'url', l: 'Unsere Aufnahme (Veo)', t: 'url', ph: 'https://app.veo.co/…' }, { k: 'opp', l: 'Video vom Gegner', t: 'url', ph: 'Veo, YouTube …' }],
    onSave: async x => { if ((x.url && !webUrl(x.url)) || (x.opp && !webUrl(x.opp))) return toast('Der Link muss mit https:// beginnen'); const neu = !v.url && webUrl(x.url), g = Store.data(id); vidPatch(id, { url: webUrl(x.url), opp: webUrl(x.opp) }); if (neu && !(g.checks || {}).video) Store.patch(id, 'game', { checks: { ...(g.checks || {}), video: true } }); await Sheet.close(); toast('Gespeichert'); render(); } }); },
  vidScene: el => vidSceneForm(el.dataset.id, el.dataset.s),
  vidSceneNew: () => vidSceneForm(route().parts[1]),
  vidDone: el => { const v = vidOf(Store.data(el.dataset.id)); vidPatch(el.dataset.id, { done: !v.done }); toast(!v.done ? 'Besprochen ✓' : 'Wieder offen'); render(); },
  vidTrain: el => { const g = Store.data(el.dataset.id), d = nextTrainingDate(), tr = trainingOn(d); if (!tr) return toast('Kein Training gefunden');
    const sc = (vidOf(g).scenes || []).slice().sort((a, b) => vidSec(a.at) - vidSec(b.at)), txt = `${shortOpp(g.opponent)}: ` + sc.slice(0, 5).map(x => (x.at ? x.at + ' ' : '') + x.title).join(', '), bl = blocksCopy(tr.key, tr.wd), b = bl.find(x => x.k === 'video');
    if (b && b.text && b.text !== txt && !confirm('Im Training steht schon eine Videoanalyse. Überschreiben?')) return;
    if (b) b.text = txt; else bl.unshift({ k: 'video', items: [], text: txt, min: 15 }); saveBlocks(tr.key, tr.wd, bl); toast(`Im Training ${D.wd(d)} ${D.short(d)} eingetragen`); go('#/training/woche/' + tr.key); },
  vidShare: el => { const g = Store.data(el.dataset.id), v = vidOf(g), sc = (v.scenes || []).slice().sort((a, b) => vidSec(a.at) - vidSec(b.at)); textSheet('Szenen schicken', [`Videoanalyse ${shortOpp(g.opponent)} (${D.short(g.date)})`, '', ...sc.map(x => `${x.at ? x.at + ' ' : ''}${x.title}${x.note ? ' – ' + x.note : ''}${webUrl(x.url) ? '\n' + webUrl(x.url) : ''}`), ...(webUrl(v.url) ? ['', 'Aufnahme: ' + webUrl(v.url)] : [])].join('\n')); },
  rmNew: () => rmForm({}, true),
  rmEdit: el => rmForm(Store.get(el.dataset.id)),
  rmQuick: el => { const q = ($('#rm-q')?.value || '').trim(), w = el.dataset.w, f = RM_QUICK.find(x => x[0] === w);
    if (w === 'pick' || !q) return rmForm({ title: q, date: f ? f[2]() : D.today() }, true);
    Store.put(uid('reminder'), 'reminder', { title: q, date: f[2](), repeat: '', done: {}, created: D.today() }); toast(`Erinnerung: ${D.wd(f[2]())} ${D.short(f[2]())}`); render(); },
  rmDone: el => { const id = el.dataset.id, r = Store.data(id), d = el.dataset.d, done = { ...(r.done || {}) }; if (done[d]) delete done[d]; else done[d] = true; Store.patch(id, 'reminder', { done }); render(); },
  tdayOpen: el => dayPopup(el.dataset.week, el.dataset.day),
  weekAdd: el => termForm(el.dataset.week, {}, { training: true }),
  termNew: el => termForm(el.dataset.week),
  termEdit: el => { const e = (weekData(el.dataset.week).events || []).find(x => x.id === el.dataset.id); if (e) termForm(el.dataset.week, e); },
  dayN: el => { const { week: k, day: d } = el.dataset, dd = ((weekData(k).days || {})[d]) || {}; setDay(k, d, { players: Math.max(1, Math.min(30, dayPlayers(dd) + +el.dataset.d)) }); render(); },
  blkWho: el => { const { week: k, day: d } = el.dataset, bl = blocksCopy(k, d), b = bl[+el.dataset.b], j = el.dataset.j;
    const used = [b.who, ...(b.co || [])].filter(Boolean), next = cur => { let n = nextCoach(cur); while (n && n !== cur && used.includes(n)) n = nextCoach(n); return n === cur ? '' : n; };
    if (j === undefined) b.who = next(b.who); else { const co = [...(b.co || [])]; const n = next(co[+j]); if (n) co[+j] = n; else co.splice(+j, 1); b.co = co; }
    saveBlocks(k, d, bl); render(); },
  blkWhoAdd: el => { const { week: k, day: d } = el.dataset, bl = blocksCopy(k, d), b = bl[+el.dataset.b], used = [b.who, ...(b.co || [])], free = coaches().find(c => !used.includes(c.id));
    if (!free) return toast('Alle Trainer sind schon eingeteilt'); b.co = [...(b.co || []), free.id]; saveBlocks(k, d, bl); render(); },
  pickCoaches: el => { const { week: k, day: d } = el.dataset, sel = $$('#sheet [name="sel"]:checked').map(i => i.value); setDay(k, d, { coaches: +el.dataset.v }); blockPick(k, d, +el.dataset.b, sel); },
  comboPick: el => { for (const id of el.dataset.ids.split(',')) { const i = $(`#sheet [name="sel"][value="${CSS.escape(id)}"]`); if (i) i.checked = true; } updateCounts($('#sheet')); toast('Beide Übungen ausgewählt'); },
  evDel: el => { const k = el.dataset.week, w = { ...weekData(k) }; w.events = (w.events || []).filter(e => e.id !== el.dataset.id); Store.put('week:' + k, 'week', w); render(); },
  xDayDel: el => { const k = el.dataset.week, w = { ...weekData(k) }; w.extraDays = (w.extraDays || []).filter(d => d !== +el.dataset.day); Store.put('week:' + k, 'week', w); render(); },
  ferienMode: () => { FERIEN.on = !FERIEN.on; if (!FERIEN.on) toast('Ferien gespeichert'); render(); },
  ferienWeek: el => { const k = el.dataset.week, h = { ...holidays() }, m = D.fromKey(k), dd = { ...holDays() }; if (h[k]) delete h[k]; else h[k] = 'Ferien'; for (let i = 0; i < 7; i++) delete dd[D.add(m, i)]; Store.put('setting:holidays', 'setting', { ...(Store.data('setting:holidays') || {}), weeks: h, days: dd }); render(); },
  ferienDay: el => { const d = el.dataset.d, dd = { ...holDays() }; dd[d] = !isHoliday(d); if (!dd[d] && !holidays()[D.week(d).key]) delete dd[d]; Store.put('setting:holidays', 'setting', { ...(Store.data('setting:holidays') || {}), days: dd }); render(); },
  trCancel: el => { const k = el.dataset.week, d = el.dataset.day, dd = ((weekData(k).days || {})[d]) || {}; setDay(k, d, { cancelled: !dd.cancelled }); render(); },
  newGoal: () => goalForm({ area: !UI.ziele || UI.ziele === 'alle' ? 'training' : UI.ziele, sub: UI.ziele === 'ideen' ? 'Multisportiv' : '' }, true),
  editGoal: el => { const g = Store.get(el.dataset.id); if (g) goalForm(g); },
  ideaDone: el => { const g = Store.data(el.dataset.id); if (!g) return; Store.put(el.dataset.id, 'goal', { ...g, done: !g.done, doneAt: !g.done ? D.today() : '' }); if (!g.done) toast('Gemacht ✓'); render(); },
  zReview: () => { const ids = ZAREAS.filter(a => a.k !== 'ideen' && (!UI.ziele || UI.ziele === 'alle' || UI.ziele === 'ideen' || UI.ziele === a.k)).flatMap(a => goals(a.k).map(g => g.id)); if (!ids.length) return toast('Noch keine Ziele'); UI.zrev = { ids, i: 0 }; zReviewStep(); },
  zRate: el => {
    const R = UI.zrev; if (!R) return; const id = R.ids[R.i], g = Store.data(id), imp = $('#zr-imp')?.value ?? '';
    if (g && el.dataset.v !== 'skip') Store.put(id, 'goal', { ...g, pulse: el.dataset.v, impulse: imp, reviewed: D.today() });
    else if (g && imp !== (g.impulse || '')) Store.put(id, 'goal', { ...g, impulse: imp });
    R.i++; zReviewStep();
  },
  todoGo: async el => { await Sheet.close(); await Modal.close(); go(el.dataset.h); },
  // Trainings-Abfrage
  attGo: async el => { UI.att = null; UI.attLater = false; await Modal.close(); attSheet(el.dataset.week, +el.dataset.day); },
  attAll: () => { UI.att.step = 'all'; UI.att.absent = new Set(); UI.att.late = new Set(); attSheet(UI.att.key, UI.att.wd); },
  attNo: () => { UI.att.step = 'who'; attSheet(UI.att.key, UI.att.wd); },
  attTog: el => { const { absent: ab, late } = UI.att, id = el.dataset.id; if (ab.has(id)) { ab.delete(id); late.add(id); } else if (!late.delete(id)) ab.add(id);   // da → gefehlt → zu spät → da
    attSheet(UI.att.key, UI.att.wd); },
  attGuest: el => { UI.att.guests = Math.max(0, UI.att.guests + +el.dataset.d); attSheet(UI.att.key, UI.att.wd); },
  attRate: el => { const v = +el.dataset.v; UI.att.rating = UI.att.rating === v ? 0 : v; attSheet(UI.att.key, UI.att.wd); },
  attMark: el => { UI.att.mark = el.dataset.v; attSheet(UI.att.key, UI.att.wd); },
  attPick: el => { const T = UI.att, k = T.mark, o = k === 'best' ? 'push' : 'best', id = el.dataset.id; if (T[k].includes(id)) T[k] = T[k].filter(x => x !== id); else if (T[k].length >= 3) return toast('Höchstens drei – erst einen abwählen'); else { T[k].push(id); T[o] = T[o].filter(x => x !== id); } attSheet(T.key, T.wd); },
  attSave: async () => { const A = UI.att; if (!A || !A.step) return; const ps = players(), absent = [...A.absent].filter(id => ps.some(p => p.id === id));
    setDay(A.key, A.wd, { att: true, absent, late: [...A.late].filter(id => ps.some(p => p.id === id) && !absent.includes(id)), guests: A.guests, guestNames: A.guests ? A.gn.trim() : '', players: ps.length - absent.length + A.guests, rating: A.rating || 0, best: A.best.filter(id => !absent.includes(id)), push: A.push.filter(id => !absent.includes(id)), ...tcAttTeil(A) });
    const neu = A.guests && ROLE !== 'viewer' ? gastScout(A.gn, D.add(D.fromKey(A.key), A.wd - 1)) : 0;
    UI.att = null; await Sheet.close(); toast(neu ? `Training gespeichert · ${cap(neu, 'Gast', 'Gäste')} im Scouting` : 'Training gespeichert'); render(); attNext(); },
  attLater: async () => { UI.attLater = true; UI.att = null; await Sheet.close(); toast('Bleibt unter „Zu erledigen“'); render(); },
  attCancelled: async () => { const A = UI.att; if (!A) return; setDay(A.key, A.wd, { cancelled: true }); UI.att = null; await Sheet.close(); toast('Training als ausgefallen markiert'); render(); attNext(); },
  // Aufschieben
  snooze: el => { const k = el.dataset.k, items = { ...snzMap() }, t = D.today(); for (const [x, d] of Object.entries(items)) if (d <= t) delete items[x];
    items[k] = D.add(t, snzDays()); Store.put('setting:snooze', 'setting', { items }); toast(`Aufgeschoben bis ${D.long(items[k])}`); render(); if (Modal.isOpen() && Modal.kind === 'todo') todoSheet(); },
  snoozeClear: () => { Store.put('setting:snooze', 'setting', { items: {} }); toast('Alles zurückgeholt'); render(); if (Modal.isOpen() && Modal.kind === 'todo') todoSheet(); },
  snzDays: el => { Store.patch('setting:main', 'setting', { snoozeDays: +el.dataset.v }); render(); },
  // WhatsApp-Text & Agenda
  waText: async el => { UI.wa = null; await Modal.close(); waSheet(el.dataset.id); },
  waShare: () => { const g = Store.get(UI.wa.id); shareText(waBuild(g)); },
  txShare: () => shareText($('#wa-prev')?.value || ''),
  agenda: () => agendaSheet(),
  agendaShare: () => shareText(meetAgenda().text),
  modalClose: () => Modal.close(),
  devStartGo: async () => { if (!$('#sheet').hidden) await Sheet.close(); await Modal.close(); A.devStart(); },
  todoTests: async el => { await Sheet.close(); await Modal.close(); UI.tests.st = el.dataset.v; go('#/tests/pool'); },
  slotWip: el => { const id = el.dataset.id, q = Store.data(id) || { date: el.dataset.date }; Store.put(id, 'slot', { ...q, wip: !q.wip }); toast(q.wip ? 'Wieder offen' : 'In Bearbeitung'); render(); },
  slotSet: el => {
    const id = el.dataset.id, q = { ...(Store.data(id) || { date: el.dataset.date }) }, f = el.dataset.f, v = el.dataset.v;
    if (f === 'levels') { const l = new Set(q.levels || []); l.has(v) ? l.delete(v) : l.add(v); q.levels = [...l]; }
    else if (f === 'free' || f === 'reserved') { q[f] = v === '1' ? !q[f] : false; if (f === 'free' && q.free) toast('Spielfrei'); }
    else q[f] = v;
    Store.put(id, 'slot', q); render();
  },
  heimOff: () => { try { localStorage.setItem('ca_mode', 'app'); } catch (_) { } window.top.location.href = 'index.html#/heute'; },
  heimOn: () => { try { localStorage.setItem('ca_mode', 'heim'); } catch (_) { } location.href = 'vereinsheim.html'; },
  back: () => { if (NAV.stack.length) { NAV.back = true; go(NAV.stack.pop()); } else go('#/heute'); },
  syncInfo: () => !REMOTE ? toast('Lokaler Testmodus') : syncSheet(),
  syncNow: async () => { await refresh(); syncSheet(); toast(Store.error ? 'Noch keine Verbindung' : 'Abgeglichen'); },
  rejDrop: el => { const r = Store.rejected.find(x => x.n === el.dataset.n); if (!r || !confirm('Diese abgelehnte Änderung endgültig verwerfen?')) return; Store.unreject(r.n); Store.log('Verworfen: ' + r.id); syncSheet(); Sync.show(); },
  rejRetry: async el => { const r = Store.rejected.find(x => x.n === el.dataset.n); if (!r) return;
    if (r.o && r.o !== (Store.owner || Store.user.id)) return warn('Gehört zu einer anderen Mannschaft – nicht gesendet');
    try { if (!await Store.fetchAll()) return; } catch (e) { return warn('Aktueller Stand nicht ladbar – nicht gesendet'); } // erst mit dem echten Stand vergleichen
    const now = Store.data(r.id), q = r.op === 'del' ? (now ? 'Diesen Eintrag jetzt wirklich löschen?' : '') : !now ? 'Diesen Eintrag gibt es in der Mannschaft nicht (nie gespeichert oder inzwischen gelöscht). Neu anlegen?' : sameJson(now, r.data) ? '' : 'In der Mannschaft steht inzwischen ein anderer Stand. Mit dieser älteren Änderung ersetzen?';
    if (q && !confirm(q)) return;
    if (r.op === 'del' ? !now || Store.remove(r.id) : Store.put(r.id, r.kind, r.data)) { Store.unreject(r.n); render(); syncSheet(); } },
  sheetClose: () => Sheet.close(),
  quick: el => {
    const ctx = el.dataset.ctx, t = D.today(), cur = phaseAt(t), pend = Store.all('game').filter(needsResult).sort(byDate)[0];
    const CTX = { newGame: ['spiele', 'Neues Spiel'], newPlayer: ['kader', 'Neuer Spieler'], newExercise: ['training', 'Neue Übung'], newAthletic: ['training', 'Neue Athletikübung'],
      newTopic: ['training', 'Neues Thema'], newClub: ['tests', 'Neuer Verein (Testspiel)'] };
    const item = (x, ic, l, sub = '', attrs = '') => `<button class="qitem" data-a="quickDo" data-x="${x}" ${attrs}><span class="ti">${icon(ic)}</span><span class="grow"><b>${l}</b>${sub ? `<small>${sub}</small>` : ''}</span></button>`;
    let b = '';
    if (CTX[ctx]) b += item(ctx, CTX[ctx][0], CTX[ctx][1], 'passend zu dieser Seite');
    if (ROLE !== 'viewer') b += item('noteNew', 'edit', 'Schnelle Notiz', 'landet im Notiz-Eingang');
    if (pend) b += item('quickResult', 'spiele', 'Ergebnis eintragen', `${esc(pend.opponent)} · ${D.long(pend.date)}`, `data-id="${esc(pend.id)}"`);
    if (ctx !== 'newGame') b += item('newGame', 'spiele', 'Neues Spiel', 'Liga, Test, Turnier …');
    if (cur) b += item('addPtask', 'saison', 'Aufgabe', `für ${esc(cur.label)}`, `data-phase="${cur.id}" data-mode="meso"`);
    b += item('open', 'training', 'Training dieser Woche planen', `KW ${D.week(t).week}`, `data-h="#/training/woche/${D.week(t).key}"`);
    if (ctx !== 'newClub') b += item('newClub', 'tests', 'Testspiel-Verein', 'neuer Verein in der Testspielplanung');
    b += item('newContact', 'phone', 'Kontakt');
    if (ctx !== 'newPlayer') b += item('newPlayer', 'kader', 'Spieler');
    if (ctx !== 'newExercise') b += item('newExercise', 'training', 'Übung');
    b += item('newMat', 'box', 'Material', 'auf die Einkaufsliste');
    Sheet.open('Schnell hinzufügen', `<div class="qlist">${b}</div>`);
  },
  quickDo: async el => { const x = el.dataset.x; await Sheet.close(); if (x === 'newMat') UI.mat = 'need'; A[x] && A[x](el); },
  testsStatus: el => { UI.tests.st = el.dataset.v; go('#/tests/pool'); render(); },
  newSlot: () => slotForm({ date: D.add(D.today(), 14) }, true),
  editSlot: el => slotForm(Store.get(el.dataset.id)),
  slotPool: el => { const q = Store.data(el.dataset.id); UI.tests.lvls = new Set(q.levels || []); UI.tests.st = ''; go('#/tests/pool'); },
  slotFound: el => { const q = Store.data(el.dataset.id) || { date: el.dataset.date }; gameForm({ date: q.date, kickoff: q.kickoff || '', ha: q.ha || '', type: 'Test' }, true); },
  rate: el => { const { week: k, day: d } = el.dataset, v = +el.dataset.v, cur = ((weekData(k).days || {})[d] || {}).rating; setDay(k, d, { rating: cur === v ? 0 : v }); if (cur !== v) toast(`Training bewertet: ${v}/5`); render(); },
  togglePast: el => { UI.pastOpen = UI.pastOpen || {}; UI.pastOpen[el.dataset.k] = !UI.pastOpen[el.dataset.k]; render(); },
  gTest: () => { UI.games.type = 'Test'; UI.games.when = 'all'; go('#/spiele'); render(); },
  formSave: () => FORM && FORM.onSave(readForm()),
  formDelete: () => FORM && FORM.onDelete && FORM.onDelete(),
  fitCycle: el => { const g = el.closest('[data-fit]'), v = JSON.parse(g.dataset.val), n = el.dataset.n, s = ((v[n] || 0) + 1) % 4; if (s) v[n] = s; else delete v[n]; g.dataset.val = JSON.stringify(v); el.className = 'fit' + s; },
  posvCycle: el => { const g = el.closest('[data-posv]'), v = JSON.parse(g.dataset.val), p = el.dataset.p, s = ((v[p] || 0) + 1) % 3; if (s) v[p] = s; else delete v[p]; g.dataset.val = JSON.stringify(v); el.className = s ? 'l' + s : ''; el.querySelector('span').textContent = s ? POSVLV[s] : '–'; if (!s && g.dataset.best === p) { g.dataset.best = ''; el.querySelector('.pstar').classList.remove('on'); } },
  posvStar: el => { const g = el.closest('[data-posv]'), v = JSON.parse(g.dataset.val), p = el.dataset.p; if (!v[p]) { v[p] = 1; g.dataset.val = JSON.stringify(v); const b = el.closest('button'); b.className = 'l1'; b.querySelector('span').textContent = POSVLV[1]; }
    const on = g.dataset.best !== p; g.dataset.best = on ? p : ''; $$('.pstar', g).forEach(x => x.classList.toggle('on', on && x.dataset.p === p)); },
  // Saison
  ptask: el => { const t = Store.data(el.dataset.id); if (t.auto) { render(); return toast('Wird automatisch abgehakt, sobald in den nächsten 2 Zyklen kein Testspieltermin mehr offen ist'); } Store.patch(el.dataset.id, 'ptask', { done: !t.done }); if (!t.done) toast('Erledigt ✓'); render(); },
  wtask: el => { const k = el.dataset.week, w = { ...weekData(k) }; w.tasks = { ...(w.tasks || {}) }; w.tasks[el.dataset.id] = !w.tasks[el.dataset.id]; Store.put('week:' + k, 'week', w); render(); },
  addPtask: el => ptaskForm({ phase: el.dataset.phase, mode: el.dataset.mode }, true),
  editPtask: el => ptaskForm(Store.get(el.dataset.id)),
  editPhase: el => phaseForm(Store.get(el.dataset.id)),
  newPhase: () => phaseForm({}, true),
  // Spiele
  vollShare: el => { const x = beteiligungStat(beteiligungData().tr).zyk.find(z => z.p.id === el.dataset.id); if (x) textSheet('Voll dabei', vollText(x)); },
  gsMode: () => { UI.gsMo = !UI.gsMo; render(); },
  gWhen: el => { UI.games.when = el.dataset.v; if (!location.hash.startsWith('#/saison/spiele') || location.hash.includes('/tests')) go('#/saison/spiele'); else render(); },
  gType: el => { UI.games.type = el.dataset.v; render(); },
  newGame: el => gameForm({ date: el.dataset.date || D.today(), type: 'Liga', ha: '' }, true),
  editGame: el => gameForm(Store.get(el.dataset.id)),
  editPrep: el => {
    const g = Store.get(el.dataset.id);
    openForm({
      title: 'Spielvorbereitung', value: g.prep || {},
      fields: [{ k: 'formation', l: 'Formation', ph: 'z. B. 4-3-3' }, { k: 'goalMental', l: 'Ziele – mental', t: 'textarea' }, { k: 'goalBall', l: 'Ziele – mit Ball', t: 'textarea' },
        { k: 'goalNoBall', l: 'Ziele – ohne Ball', t: 'textarea' }, { k: 'pressing', l: 'Pressing', ph: 'Mittelfeldpressing / Angriffspressing …' },
        [{ k: 'cornerL', l: 'Ecken links' }, { k: 'cornerR', l: 'Ecken rechts' }], [{ k: 'fkL', l: 'Freistoß links' }, { k: 'fkR', l: 'Freistoß rechts' }],
        [{ k: 'penalty', l: 'Elfmeter' }, { k: 'throwin', l: 'Einwürfe' }], { k: 'motivation', l: 'Motivation / Ansprache', t: 'textarea' }],
      onSave: async v => { Store.patch(g.id, 'game', { prep: v }); await Sheet.close(); render(); },
    });
  },
  pickSquad: el => {
    const g = Store.get(el.dataset.id), max = setting().squadMax || 17;
    openForm({
      title: 'Spieltagskader', top: spAb(spGid(g)).length ? `<div class="warnbox">Abgesagt: ${spAb(spGid(g)).map(id => esc(playerName(id))).join(', ')}</div>` : '', value: { sq: g.squad || [] }, saveLabel: 'Übernehmen',
      fields: [{ k: 'sq', t: 'multi', max, opts: players().sort((a, b) => tierIdx(a) - tierIdx(b) || byName(a, b)).map(p => ({ v: p.id, l: p.name, s: posChips(p, 5), inline: true, dot: tierOf(p.tier).c, g: tierOf(p.tier).l, r: p.number ? `<span class="tiny mute">#${esc(p.number)}</span>` : '' })) }],
      onSave: async v => { Store.patch(g.id, 'game', { squad: v.sq, start11: (g.start11 || []).filter(x => v.sq.includes(x)) }); await Sheet.close(); render(); },
    });
  },
  pickStart: el => lineupSheet(el.dataset.id),
  luClear: el => saveLineup(el.dataset.id, {}),
  setKit: el => { const g = Store.data(el.dataset.id); Store.patch(el.dataset.id, 'game', { kit: g.kit === el.dataset.v ? '' : el.dataset.v }); render(); },
  placeSave: async el => {
    const w = $('#wheel'), place = Math.round(w.scrollTop / 40) + 1, cx = $('#pcx').checked;
    Store.patch(el.dataset.id, 'game', cx ? { cancelled: true } : { place, cancelled: false }); await Sheet.close(); toast(cx ? 'Als abgesagt markiert' : `Platz ${place} gespeichert`); render();
  },
  resultScore: el => resultForm(Store.get(el.dataset.id), true),
  lvPlace: el => lvPlaceSheet(el.dataset.d),
  lvPlaceSave: async el => { const d = el.dataset.d, place = Math.round($('#wheel').scrollTop / 40) + 1; Store.put('lvday:' + d, 'lvday', { ...lvd(d), place }); await Sheet.close(); toast(`Platz ${place} gespeichert`); render(); },
  lvPlaceClear: async el => { const d = el.dataset.d; Store.put('lvday:' + d, 'lvday', { ...lvd(d), place: '' }); await Sheet.close(); render(); },
  lvSplit: el => { const d = el.dataset.d; Store.put('lvday:' + d, 'lvday', { ...lvd(d), split: true }); toast('Spiele werden einzeln angezeigt'); go('#/spiele/' + encodeURIComponent(dayGames(d)[0].id)); },
  lvJoin: el => { const d = el.dataset.d; Store.put('lvday:' + d, 'lvday', { ...lvd(d), split: false }); toast('Als LV zusammengefasst'); go('#/spiele/lv/' + d); },
  lvResult: el => resultForm(Store.get(el.dataset.id), true),
  tbNew: () => { if (ROLE === 'viewer') return toast('🔒 Die Taktiktafel kann nur der Trainer speichern'); tbOpen(null); },
  tbOpen: el => tbOpen((Boards.list || []).find(b => b.id === el.dataset.id)),
  tbTool: el => { TB.tool = el.dataset.v; tbMark(); },
  tbColor: el => { TB.color = el.dataset.v; if (!['pen', 'arrow'].includes(TB.tool)) TB.tool = 'pen'; tbMark(); },
  tbUndo: () => { const s = TB.shapes.pop(); if (s && s.n && TB.num[s.k] === s.n) TB.num[s.k]--; tbDraw(); },
  tbClear: () => { if (!TB.shapes.length || confirm('Alles auf der Tafel löschen?')) { TB.shapes = []; TB.num = { r: 0, b: 0 }; tbDraw(); } },
  tbField: () => { TB.title = $('#tbtitle')?.value || TB.title; TB.field = TB.field === 'half' ? 'full' : 'half'; tbUi(); },
  tbClose: () => { if (history.state && history.state.tboard) history.back(); else tbClose(); },
  tbSave: async el => {
    if (ROLE === 'viewer') return toast('🔒 Speichern darf nur der Trainer – Teilen geht');
    TB.title = ($('#tbtitle')?.value || '').trim();
    if (!TB.id && (Boards.list || []).length >= BOARD_MAX) return toast(`Limit erreicht: höchstens ${BOARD_MAX} Bilder – erst ein altes löschen`);
    const id = TB.id || uid('board'), now = new Date().toISOString(), old = (Boards.list || []).find(b => b.id === id);
    const data = { title: TB.title || 'Taktiktafel ' + D.short(D.today()), field: TB.field, ...tfDaten(),  created: (old && old.created) || now, updated: now };
    el.disabled = true; el.textContent = 'Speichert…';
    try { await Boards.save(id, data); TB.id = id; TB.title = data.title; toast('Gespeichert ✓'); tbUi(); }
    catch (e) { toast('Speichern fehlgeschlagen: ' + (e.message || e)); el.disabled = false; el.textContent = 'Speichern'; }
  },
  tbDelete: async () => { if (!TB.id || !confirmDel('Bild')) return; try { await Boards.remove(TB.id); A.tbClose(); toast('Gelöscht'); render(); } catch (e) { toast('Löschen fehlgeschlagen: ' + (e.message || e)); } },
  tbShare: async () => {
    TB.title = ($('#tbtitle')?.value || '').trim();
    const cv = tbImage(1600), name = (TB.title || 'Taktiktafel').replace(/[^\wäöüÄÖÜß -]/g, '').trim().replace(/\s+/g, '-') + '.png';
    const blob = await new Promise(r => cv.toBlob(r, 'image/png')), file = new File([blob], name, { type: 'image/png' });
    try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: TB.title || 'Taktiktafel' }); return; } } catch (e) { if (e.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); toast('Bild heruntergeladen');
  },
  undo: () => Undo.undo(),
  clubSt: (el, ev) => { ev.stopPropagation(); const id = el.dataset.id, jg = el.dataset.jg || curJg(); setTeam(id, jg, { status: el.dataset.v }); render(); if (Sheet.kind === 'club:' + id) clubDetail(id, jg); },
  vInc: el => { UI.vereine.inc = el.dataset.v === '1'; render(); },
  blkMove: el => { const { week: k, day: d } = el.dataset, i = +el.dataset.b, j = i + +el.dataset.d, bl = blocksCopy(k, d); if (j < 0 || j >= bl.length) return; [bl[i], bl[j]] = [bl[j], bl[i]]; saveBlocks(k, d, bl); render(); },
  blkDel: el => { const { week: k, day: d } = el.dataset, bl = blocksCopy(k, d); bl.splice(+el.dataset.b, 1); saveBlocks(k, d, bl); render(); },
  blkAdd: el => { const { week: k, day: d, k: bk } = el.dataset, bl = blocksCopy(k, d), nb = { k: bk, items: [] }, ti = TPH.findIndex(x => x.k === bk);
    if (bk === 'video') bl.unshift(nb);
    else if (ti >= 0) { const j = bl.findIndex(x => { const xi = TPH.findIndex(y => y.k === x.k); return xi > ti || (xi < 0 && x.k !== 'video'); }); if (j < 0) bl.push(nb); else bl.splice(j, 0, nb); }
    else bl.push(nb); saveBlocks(k, d, bl); render(); },
  blkPick: el => blockPick(el.dataset.week, el.dataset.day, +el.dataset.b),
  itemDel: el => { const { week: k, day: d } = el.dataset, bl = blocksCopy(k, d), b = bl[+el.dataset.b]; b.items = b.items.filter((_, j) => j !== +el.dataset.i); saveBlocks(k, d, bl); render(); },
  unkToggle: el => { const on = !el.classList.contains('on'); el.classList.toggle('on', on); const i = $(`#sheet [name="${el.dataset.k}"]`); if (i) { i.disabled = on; if (on) i.value = ''; } },
  gtask: el => { const g = Store.data(el.dataset.id), k = el.dataset.k, c = { ...(g.checks || {}) }, sk = { ...(g.gskip || {}) }; if (gtDone({ ...g, allDone: false }, { k })) { delete c[k]; delete sk[k]; } else c[k] = true; Store.patch(el.dataset.id, 'game', { checks: c, gskip: sk, allDone: false }); render(); },
  gtWho: el => { const g = Store.data(el.dataset.id), k = el.dataset.k; Store.patch(el.dataset.id, 'game', { who: { ...(g.who || {}), [k]: nextCoach(gtWho({ id: el.dataset.id, ...g }, k)) } }); render(); },
  roleWho: el => { const g = Store.data(el.dataset.id), k = el.dataset.k; Store.patch(el.dataset.id, 'game', { who: { ...(g.who || {}), ['r:' + k]: nextCoach(roleWho(g, k)) } }); render(); },
  gSkip: el => { const g = Store.data(el.dataset.id); Store.patch(el.dataset.id, 'game', { gskip: { ...(g.gskip || {}), [el.dataset.k]: true } }); toast('Erledigt – nicht nötig'); render(); },
  gRoles: async el => { const g = Store.data(el.dataset.id); Store.patch(el.dataset.id, 'game', { checks: { ...(g.checks || {}), rollen: true } }); if (!$('#sheet').hidden) await Sheet.close(); Modal.close(); go('#/spiele/' + encodeURIComponent(el.dataset.id)); toast('Unten bei „Im Spiel“ antippen zum Ändern'); },
  gMat: el => gMatSheet(el.dataset.id),
  gMatShare: async el => { const g = Store.get(el.dataset.id), m = Object.entries(g.matBy || {}).filter(([, v]) => v);
    if (!m.length) return gMatSheet(el.dataset.id);
    const txt = `Material für ${shortOpp(g.opponent)} (${D.long(g.date)}):\n` + m.map(([k, v]) => `• ${playerName(v)}: ${GMAT.find(x => x[0] === k)?.[1] || k}`).join('\n') + '\nBitte nicht vergessen! 👍';
    Store.patch(g.id, 'game', { checks: { ...(g.checks || {}), matinfo: true } }); render(); textSheet('Material-Jungs informieren', txt); },
  gSnacks: el => { const g = Store.get(el.dataset.id), pool = ((g.squad || []).length ? g.squad : players().map(p => p.id)).filter(id => Store.items.has(id));
    openForm({ title: `Verpflegung · ${shortOpp(g.opponent)}`, value: { sel: g.snacks || [] }, saveLabel: 'Übernehmen', top: '<div class="small mute" style="margin-bottom:8px">Wer bringt Snacks und Getränke mit?</div>',
      fields: [{ k: 'sel', t: 'multi', opts: pool.map(id => Store.get(id)).sort(byName).map(p => ({ v: p.id, l: p.short || p.name, r: p.number ? `<span class="tiny mute">#${esc(p.number)}</span>` : '' })) }],
      onSave: async v => { Store.patch(g.id, 'game', { snacks: v.sel, checks: { ...(g.checks || {}), verpfl: !!v.sel.length || !!(g.checks || {}).verpfl } }); await Sheet.close(); render(); } }); },
  gOpp: el => { const g = Store.get(el.dataset.id), o = g.opp || {};
    openForm({ title: `Gegnertrainer · ${shortOpp(g.opponent)}`, value: o, top: `<div class="small mute" style="margin-bottom:8px">Kurz abklären und notieren.</div>`,
      fields: [{ k: 'kit', l: 'Welche Trikots trägt der Gegner?' }, { k: 'pitch', l: 'Auf welchem Platz spielen wir?' }, { k: 'half', l: 'Auf welcher Hälfte machen wir uns warm?' }, { k: 'cabin', l: 'Welche Kabine?' }],
      onSave: async v => { Store.patch(g.id, 'game', { opp: v, checks: { ...(g.checks || {}), gegner: Object.values(v).some(Boolean) || !!(g.checks || {}).gegner } }); await Sheet.close(); render(); } }); },
  gcheck: el => { const g = Store.data(el.dataset.id), c = { ...(g.checks || {}) }; c[el.dataset.item] = !c[el.dataset.item]; Store.patch(el.dataset.id, 'game', { checks: c }); render(); },
  // Kader
  kSub: el => go(el.dataset.v === 'positionen' ? '#/kader/positionen' : '#/kader/spieler'),
  kGrp: el => { UI.kader.grp = el.dataset.v; render(); },
  newPlayer: () => playerForm({}, true),
  editPlayer: el => playerForm(Store.get(el.dataset.id)),
  posSheet: el => posSheet(el.dataset.k),
  setPos: el => { const p = Store.data(el.dataset.id), pv = { ...(p.posv || {}) }, v = +el.dataset.v; if (v) pv[el.dataset.k] = v; else delete pv[el.dataset.k]; Store.patch(el.dataset.id, 'player', { posv: pv }); posSheet(el.dataset.k); render(); },
  mxCycle: el => { const p = Store.data(el.dataset.id), pv = { ...(p.posv || {}) }, k = el.dataset.k, s = ((pv[k] || 0) + 1) % 3; if (s) pv[k] = s; else delete pv[k]; Store.patch(el.dataset.id, 'player', { posv: pv }); render(); },
  quickTier: el => quickTier(el.dataset.id),
  setTier: el => { Store.patch(el.dataset.id, 'player', { tier: el.dataset.t }); quickTier(el.dataset.id); render(); },
  setGroup: el => { Store.patch(el.dataset.id, 'player', { group: el.dataset.g }); quickTier(el.dataset.id); render(); },
  tierMove: el => { const p = Store.data(el.dataset.id), i = TIER_RANK.indexOf(p.tier || ''), j = i < 0 ? 3 : Math.max(0, Math.min(3, i + +el.dataset.d)); Store.patch(el.dataset.id, 'player', { tier: TIER_RANK[j] }); toast(`${p.short || p.name} → ${tierOf(TIER_RANK[j]).l}`); render(); },
  quickResult: el => ntErgebnis(el.dataset.id),
  // Training
  phasePick: el => {
    const k = el.dataset.week, d = el.dataset.day, wk = !d, cur = (wk ? weekData(k).phase : ((weekData(k).days || {})[d] || {}).phase) || '';
    const opts = [...Object.entries(GP), ['', { s: '–', l: 'Keine Auswahl', c: 'var(--mute)' }]];
    Sheet.open(wk ? `KW ${D.week(D.fromKey(k)).week} · Wochenschwerpunkt` : `${WD[d]} ${D.short(D.add(D.fromKey(k), d - 1))} · Spielphase`, `${wk ? mnKarte(k) : ''}<div class="phlist">${opts.map(([key, v]) =>
      `<button class="${cur === key ? 'on' : ''}" style="--c:${v.c}" data-a="dayPhase" data-week="${k}" ${wk ? '' : `data-day="${d}"`} data-ph="${key}"><span class="phcode">${esc(v.s)}</span><span class="grow">${esc(v.l)}</span>${cur === key ? '✓' : ''}</button>`).join('')}</div>`);
  },
  dayPhase: async el => {
    const k = el.dataset.week;
    if (el.dataset.day) setDay(k, el.dataset.day, { phase: el.dataset.ph }); else { const w = { ...weekData(k), phase: el.dataset.ph }; delete w.phaseAuto; Store.put('week:' + k, 'week', w); }
    await Sheet.close(); render();
  },
  pickDay: el => pickDay(el.dataset.what, el.dataset.week, el.dataset.day),
  exN: el => { UI.ex.n = Math.max(1, Math.min(21, (UI.ex.n || 16) + +el.dataset.d)); render(); },
  exOpen: el => exerciseDetail(el.dataset.id),
  exCat: el => { UI.ex.cat = el.dataset.v; render(); },
  exPic: el => { const e = Store.get(el.dataset.id), im = e && (e.imgs || [])[+el.dataset.i]; const s = (im && Img.src(im.p)) || el.querySelector('img')?.src; if (s) lightbox(s); },
  lbClose: () => { const lb = $('#lightbox'); if (lb) { lb.hidden = true; lb.innerHTML = ''; } },
  exImgDel: el => { FORM.imgs.splice(+el.dataset.i, 1); exImgRedraw(); },
  exImgFirst: el => { const [x] = FORM.imgs.splice(+el.dataset.i, 1); FORM.imgs.unshift(x); exImgRedraw(); },
  exImgBoards: async () => { FORM.boardPick = !FORM.boardPick; exImgRedraw(); if (FORM.boardPick && Boards.list === null) { await Boards.load(); exImgRedraw(); } },
  exImgBoard: async el => { const b = (Boards.list || []).find(x => x.id === el.dataset.id); if (!b || !b.img) return; FORM.boardPick = false; try { await exImgFromBlob(await (await fetch(b.img)).blob()); } catch (e) { alert('Bild konnte nicht übernommen werden: ' + e.message); } },
  exImport: () => { PPT.data = null; pptxSheet(); },
  pptxAll: el => { const v = el.dataset.v, have = new Set(Store.all('exercise').map(e => catKey(e.name))); PPT.sel = new Set(PPT.data.list.map((x, i) => i).filter(i => v === '1' || (v === 'new' && !have.has(catKey(PPT.data.list[i].name))))); pptxSheet(); },
  pptxGo: () => pptxGo(),
  newExercise: () => exerciseForm({}, true),
  editExercise: el => exerciseForm(Store.get(el.dataset.id)),
  athCat: el => { UI.ath.cat = el.dataset.v; render(); },
  athOpen: el => athDetail(el.dataset.id),
  newAthletic: () => athleticForm({}, true),
  editAthletic: el => athleticForm(Store.get(el.dataset.id)),
  sessOpen: el => {
    const s = Store.get(el.dataset.id);
    Sheet.open(s.title, `<dl class="kv">${[['Fokus', s.focus], ['Datum', s.date && D.full(s.date)], ['Hinweis', s.note], ['Aufwärmen', s.warmup], ['Aufbau', s.structure], ['Übungen', s.exercises]].filter(x => x[1]).map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`);
  },
  topOld: () => { UI.topics.old = !UI.topics.old; render(); },
  topPh: el => { UI.topics.ph = el.dataset.v; render(); },
  newTopic: () => topicForm({}, true),
  editTopic: el => topicForm(Store.get(el.dataset.id)),
  // Testspiele
  tLvl: el => { const L = UI.tests.lvls instanceof Set ? UI.tests.lvls : (UI.tests.lvls = new Set()), v = el.dataset.v; if (v === '*') L.clear(); else if (L.has(v)) L.delete(v); else L.add(v); render(); },
  tSt: el => { UI.tests.st = el.dataset.v; render(); },
  clubFlag: (el, ev) => { ev.stopPropagation(); const c = Store.data(el.dataset.id), f = el.dataset.f; Store.patch(el.dataset.id, 'club', { [f]: !c[f] }); render(); },
  openClub: el => clubDetail(el.dataset.id),
  clubJg: el => { UI.jg = el.dataset.v; clubDetail(el.dataset.id, el.dataset.v); render(); },
  setJg: el => { UI.jg = el.dataset.v; render(); },
  clubFormJg: el => { const F = CLUBFORM; if (!F) return; clubFormCollect(readForm()); clubForm(F.c, F.isNew, el.dataset.v, F.d); },
  newClub: () => clubForm({}, true),
  editClub: el => clubForm(Store.get(el.dataset.id), false, el.dataset.jg || curJg()),
  clubFromGame: el => { const g = Store.get(el.dataset.id); clubForm({ name: shortOpp(g.opponent), done: true, result: D.short(g.date) }, true); },
  clubToGame: async el => { const c = Store.get(el.dataset.id); await Sheet.close(); gameForm({ opponent: c.name, type: 'Test', date: D.today(), oppJg: el.dataset.jg || curJg() }, true); },
  // Kontakte
  newContact: () => contactForm({}, true),
  cJg: el => { UI.contacts.jg = el.dataset.v; render(); },
  editContact: el => contactForm(Store.get(el.dataset.id)),
  ptaskNext: el => { const t = Store.data(el.dataset.id), np = phaseAfter(t.phase); if (!np) return toast('Kein nächster Zyklus');
    const order = Math.max(0, ...tasksOf(np.id, 'meso').map(x => +x.order || 0)) + 1; Store.patch(el.dataset.id, 'ptask', { phase: np.id, order, moved: (t.moved || 0) + 1 }); toast(`→ ${phaseName(np)}`); render(); },
  ptaskWho: el => { const t = Store.data(el.dataset.id); Store.patch(el.dataset.id, 'ptask', { who: nextCoach(t.who) }); render(); },
  // Trainerteam
  newStaff: el => staffForm({ role: (el && el.dataset && el.dataset.role) || 'Co-Trainer' }, true),
  editStaff: el => staffForm(Store.get(el.dataset.id)),
  dutyWho: el => { const k = el.dataset.k, all = { ...(Store.data('setting:duties') || {}) }; all.who = { ...(all.who || {}), [k]: nextCoach(dutyWho(k)) }; Store.put('setting:duties', 'setting', all); render(); },
  meetNew: () => { const t = D.today(), cur = phaseAt(t); termForm(D.week(t).key, { type: 'trainer', title: cur ? 'Trainermeeting ' + cur.label : '' }, { type: 'trainer', d: String(dayIdx(t)) }); },
  newStopic: () => stopicForm({}, true),
  editStopic: el => stopicForm(Store.get(el.dataset.id)),
  stopicDone: el => { const x = Store.data(el.dataset.id); Store.patch(el.dataset.id, 'stopic', { done: !x.done }); render(); },
  // Material
  matTab: el => { UI.mat = el.dataset.v; render(); },
  matAdj: el => { const id = el.dataset.id, m = { id, ...Store.data(id) }, f = el.dataset.f, cur = f === 'need' ? matNeed(m) : +m.have || 0; Store.patch(id, 'material', { [f]: Math.max(0, cur + +el.dataset.d) }); render(); },
  lobEdit: el => { const { id, p } = el.dataset, g = Store.data(id); if (!g) return;
    openForm({ title: 'Lob für ' + playerName(p), value: { t: (g.lob || {})[p] || '' }, fields: [{ k: 't', l: 'Was war stark?', t: 'textarea', auto: true, ph: 'z. B. stark im 1 gegen 1' }],
      onSave: async v => { const lob = { ...(Store.data(id).lob || {}) }; if (v.t) lob[p] = v.t; else delete lob[p]; Store.patch(id, 'game', { lob }); await Sheet.close(); render(); } }); },
  matBack: el => { Store.patch(el.dataset.id, 'material', { lent: '', lentAt: '' }); toast('Wieder da'); render(); },
  invDone: () => { Store.put('setting:inventur', 'setting', { last: D.today() }); toast('Inventur abgehakt'); render(); },
  newMat: () => matForm({}, true),
  editMat: el => matForm(Store.get(el.dataset.id)),
  // Scouting
  sPrio: el => { UI.scout.prio = el.dataset.v; render(); },
  newScout: () => scoutForm({}, true),
  editScout: el => scoutForm(Store.get(el.dataset.id)),
  // Einstellungen
  editDress: () => {
    const dc = setting().dresscode || {};
    openForm({ title: 'Dresscode', value: { a: dc['Zum Treffpunkt'] || '', b: dc['Beim Training'] || '' },
      fields: [{ k: 'a', l: 'Zum Treffpunkt', t: 'textarea' }, { k: 'b', l: 'Beim Training', t: 'textarea' }],
      onSave: async v => { Store.patch('setting:main', 'setting', { dresscode: { 'Zum Treffpunkt': v.a, 'Beim Training': v.b } }); await Sheet.close(); render(); } });
  },
  newCheck: () => checkForm({}, true),
  editCheck: el => checkForm(Store.get(el.dataset.id)),
  export: () => exportBackup(),
  impTeam: el => importTeam(el.dataset.v),
  impAdd: () => importGo(false),
  impAll: () => { const n = IMP ? IMP.diff.length : 0; if (confirm(`${cap(n, 'vorhandener Eintrag wird', 'vorhandene Einträge werden')} im Team „${TEAMS[TEAM]}“ durch den Stand aus der Datei ersetzt. Wirklich überschreiben?`)) importGo(true); },
  logout: async () => { if (!confirm('Abmelden?')) return; await Store.sb.auth.signOut(); location.reload(); },
};
Object.assign(A, window.AX); // Aktionen aus module/*.js
function ptaskForm(t, isNew) {
  openForm({
    title: isNew ? (t.mode === 'mikro' ? 'Neue Wochenaufgabe' : 'Neue Zyklusaufgabe') : 'Aufgabe', value: t,
    fields: [{ k: 'title', l: 'Aufgabe', auto: isNew }, { k: 'mode', l: 'Art', t: 'seg', opts: [['meso', 'Zyklusaufgabe (einmal)'], ['mikro', 'Wochenaufgabe']] },
      { k: 'phase', l: 'Phase', t: 'select', opts: phases().map(p => [p.id, phaseName(p)]) }, { k: 'note', l: 'Notiz', t: 'textarea' }],
    onSave: async v => {
      if (!v.title) return toast('Bitte eine Aufgabe eingeben');
      const id = t.id || uid('ptask');
      Store.put(id, 'ptask', { done: false, order: Date.now() % 1e7, ...(t.id ? Store.data(t.id) : {}), ...v }); await Sheet.close(); render();
    },
    onDelete: isNew ? null : async () => { if (!confirmDel('Aufgabe')) return; Store.remove(t.id); await Sheet.close(); render(); },
  });
}
function checkForm(c, isNew) {
  const groups = [...new Set(Store.all('checkitem').map(x => x.group))];
  openForm({
    title: isNew ? 'Neuer Checklisten-Punkt' : 'Checklisten-Punkt', value: { group: groups[0] || 'Vor dem Spieltag', ...c },
    fields: [{ k: 'title', l: 'Punkt', auto: isNew }, { k: 'group', l: 'Zeitpunkt', t: 'select', opts: groups.map(g => [g, g]) }],
    onSave: async v => {
      if (!v.title) return toast('Bitte eingeben');
      const same = Store.all('checkitem').filter(x => x.group === v.group).sort(byOrder);
      const order = c.id && c.group === v.group ? c.order : (same.length ? same[same.length - 1].order + 0.5 : 99);
      Store.put(c.id || uid('check'), 'checkitem', { ...v, order }); await Sheet.close(); render();
    },
    onDelete: isNew ? null : async () => { if (!confirmDel('Punkt')) return; Store.remove(c.id); await Sheet.close(); render(); },
  });
}

// Eingaben (Suche, Notizen, Einstellungen)
let qTimer;
const Q = { kQ: 'kader', exQ: 'ex', athQ: 'ath', tQ: 'tests', cQ: 'contacts', sQ: 'scout', vQ: 'vereine' };
document.addEventListener('input', e => {
  const el = e.target, a = el.dataset.a;
  if (a === 'attGn' && UI.att) { UI.att.gn = el.value; return; }
  if (a === 'waNote' && UI.wa) { UI.wa.note = el.value; UI.wa.custom = undefined; const g = Store.get(UI.wa.id), t = waBuild(g), pv = $('#wa-prev'), ln = $('#wa-open'); if (pv) pv.value = t; if (ln) ln.href = 'https://wa.me/?text=' + encodeURIComponent(t); return; }
  if (a === 'txEdit') { if (UI.wa && $('#sheet h2')?.textContent === 'WhatsApp-Text') UI.wa.custom = el.value; const ln = $('#wa-open'); if (ln) ln.href = 'https://wa.me/?text=' + encodeURIComponent(el.value); return; }
  if (el.name === 'bmonth') { const h = el.parentElement.querySelector('.hint'), n = +el.value; if (h) h.textContent = n >= 1 && n <= 12 ? 'Geboren im ' + MONTHS[n - 1] : el.value ? 'Bitte eine Zahl von 1 bis 12' : 'Zahl eintragen – der Monat wird ausgeschrieben angezeigt'; return; }
  if (el.dataset.filter) {
    const q = el.value.toLowerCase().trim(), box = $(`[data-multi="${el.dataset.filter}"]`, $('#sheet'));
    $$('label', box).forEach(l => { l.style.display = !q || l.dataset.q.includes(q) ? '' : 'none'; });
    $$('.grp', box).forEach(g => { g.style.display = q ? 'none' : ''; });
    return;
  }
  if (Q[a]) {
    UI[Q[a]].q = el.value.toLowerCase().trim();
    clearTimeout(qTimer); qTimer = setTimeout(renderResults, 200);
  }
});
document.addEventListener('change', e => {
  const el = e.target, a = el.dataset.a;
  if (el.closest('#sheet') && el.closest('[data-multi]')) { updateCounts($('#sheet')); return; }
  if (['ptask', 'wtask', 'gcheck', 'matDone', 'ideaDone', 'stopicDone', 'gtask', 'rmDone', 'gtOff', 'mtDone', 'prTopic'].includes(a)) return A[a](el, e);
  if (a === 'waTog') { const k = el.dataset.k; if (el.checked) UI.wa.off.delete(k); else UI.wa.off.add(k); UI.wa.custom = undefined; return waSheet(UI.wa.id); }
  if (a === 'teamNotes') { Store.put('setting:teamnotes', 'setting', { text: el.value }); return toast('Gespeichert'); }
  if (a === 'oppField') { const g = Store.data(el.dataset.id); Store.patch(el.dataset.id, 'game', { opp: { ...(g.opp || {}), [el.dataset.f]: el.value } }); return toast('Gespeichert'); }
  if (a === 'trTime') { const tt = { ...(setting().trainTimes || {}) }; tt[el.dataset.d] = el.value; Store.patch('setting:main', 'setting', { trainTimes: tt }); return toast('Gespeichert'); }
  if (a === 'slotTime') { const id = el.dataset.id; Store.put(id, 'slot', { ...(Store.data(id) || { date: el.dataset.date }), kickoff: el.value }); return toast('Gespeichert'); }
  if (a === 'exSel') { UI.ex[el.dataset.f] = el.value; return render(); }
  if (a === 'weekField') { const k = el.dataset.week, w = { ...weekData(k), [el.dataset.f]: el.value }; Store.put('week:' + k, 'week', w); return toast('Gespeichert'); }
  if (a === 'dayNote') { setDay(el.dataset.week, el.dataset.day, { note: el.value }); return toast('Gespeichert'); }
  if (a === 'gameField') { Store.patch(el.dataset.id, 'game', { [el.dataset.f]: el.value }); return toast('Gespeichert'); }
  if (a === 'lvNoRate') { const d = el.dataset.d; Store.put('lvday:' + d, 'lvday', { ...lvd(d), norate: el.checked }); toast(el.checked ? 'Zählt nicht in die Wertung' : 'Zählt wieder in die Wertung'); return render(); }
  if (a === 'gNoRate') { Store.patch(el.dataset.id, 'game', { norate: el.checked }); toast(el.checked ? 'Zählt nicht in die Wertung' : 'Zählt wieder in die Wertung'); return render(); }
  if (a === 'matNotes') { Store.put('setting:material-notes', 'setting', { text: el.value }); return toast('Gespeichert'); }
  if (a === 'tDay') { const days = $$('[data-a="tDay"]:checked').map(i => +i.value); Store.patch('setting:main', 'setting', { trainingDays: days }); return toast('Gespeichert'); }
  if (a === 'statAb') { Store.put('setting:statab', 'setting', { ...statCfg(), [el.dataset.f]: el.value }); toast('Gespeichert'); return render(); }
  if (a === 'setNum') { Store.patch('setting:main', 'setting', { [el.dataset.f]: +el.value || '' }); if (el.dataset.f === 'exPlayers') UI.ex.n = null; return toast('Gespeichert'); }
  if (a === 'importFile') return importFile(el.files[0]);
  if (a === 'pptxFile') return pptxFile(el.files[0]);
  if (a === 'pptxPick') { const i = +el.dataset.i; if (el.checked) PPT.sel.add(i); else PPT.sel.delete(i); const b = $('#sheet [data-a="pptxGo"]'); if (b) b.textContent = `${PPT.sel.size} Übungen übernehmen`; return; }
  if (a === 'dayPic') { dayPicAdd(el); return; }
  if (a === 'exImgAdd') { const fs = [...el.files]; el.value = ''; (async () => { for (const f of fs) { try { await exImgFromBlob(f); } catch (err) { alert('Bild konnte nicht gelesen werden: ' + err.message); } } })(); return; }
  if (a === 'itemMin' || a === 'blkMin' || a === 'blkText') {
    const k = el.dataset.week, d = el.dataset.day, bl = blocksCopy(k, d), b = bl[+el.dataset.b], num = el.value === '' ? '' : Math.max(0, +el.value);
    if (a === 'itemMin') b.items[+el.dataset.i].min = num; else if (a === 'blkMin') b.min = num; else b.text = el.value;
    saveBlocks(k, d, bl); return render();
  }
  if (a === 'dayDur') { setDay(el.dataset.week, el.dataset.day, { duration: +el.value || '' }); return render(); }
});
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (!el) return;
  if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') return;
  if (el.tagName === 'LABEL' && el.querySelector('input[type=file]')) return;
  if (el.closest('label.check')) return; // Checkbox -> change-Event
  const fn = A[el.dataset.a]; if (!fn) return;
  // aus dem Trainings-Pop-up heraus geöffnete Fenster führen danach zurück ins Pop-up
  if (Sheet.kind === 'tday' && UI.tday && el.closest('#sheet') && !['sheetClose', 'open', 'tdayOpen'].includes(el.dataset.a)) UI.tdayReturn = { ...UI.tday };
  if (el.dataset.a === 'open' && el.closest('#sheet') && Sheet.kind === 'tday') { UI.tdayReturn = null; Sheet.close().then(() => go(el.dataset.h)); e.preventDefault(); return; }
  e.preventDefault(); fn(el, e);
});

// Sicherung: alle Einträge des geöffneten Teams + Taktiktafeln (eigenes Feld „boards“, damit ältere App-Versionen die Datei weiter lesen).
// Nicht enthalten: Bilddateien der Übungen (nur die Verweise darauf) und das andere Team.
const sicherungBauen = (items, boards, tag = D.today()) => ({ app: 'coaching-app', version: 2, created: tag, team: TEAM, complete: { db: Store.loaded, boards: !!boards }, counts: { items: items.length, boards: boards ? boards.length : 0 },
    items, boards: (boards || []).map(({ id, ...data }) => ({ id, kind: 'board', data })), ...(Store.rejected.length ? { rejected: Store.rejected } : {}) });
async function exportBackup() {
  let boards = null, why = '';
  if (REMOTE && !Store.loaded) { if (!confirm('Die Daten sind gerade nicht mit der Datenbank abgeglichen. Trotzdem den Stand dieses Geräts sichern?')) return; }
  try { boards = await Boards.fetch(); } catch (e) { why = e.message || String(e); }
  if (!boards && !confirm(`Taktiktafeln konnten nicht geladen werden (${why}). Sicherung OHNE Taktiktafeln erstellen?`)) return;
  const items = [...Store.items.values()], out = sicherungBauen(items, boards);
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 1)], { type: 'application/json' }));
  a.download = `coaching-sicherung-${TEAM === 'u14' ? '' : TEAM + '-'}${D.today()}${boards ? '' : '-ohne-tafeln'}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  toast(`Gesichert: ${cap(items.length, 'Eintrag', 'Einträge')}, ${boards ? cap(boards.length, 'Taktiktafel', 'Taktiktafeln') : 'ohne Taktiktafeln'}`);
}
// Wiederherstellen: erst vergleichen und zeigen, was passieren würde. Überschrieben wird nur nach ausdrücklicher Bestätigung.
let IMP = null;
async function importFile(file) {
  if (!file) return; IMP = null;
  try {
    if (ROLE === 'viewer') throw new Error('Das darf nur der Trainer.');
    if (!Store.loaded || !Store.ident) throw new Error('Die Daten sind noch nicht vollständig geladen. Bitte mit Internetverbindung erneut versuchen.');
    const f = JSON.parse(await file.text());
    if (!f || !Array.isArray(f.items) || (f.boards !== undefined && !Array.isArray(f.boards))) throw new Error('Unbekanntes Dateiformat');
    const all = [...f.items, ...(f.boards || [])];
    if (!all.every(x => x && typeof x.id === 'string' && x.id && !x.id.includes('|') && typeof x.kind === 'string' && x.kind && x.data && typeof x.data === 'object' && !Array.isArray(x.data))) throw new Error('Die Datei ist beschädigt. Es wurde nichts übernommen.');
    if (f.counts && (f.counts.items !== f.items.length || f.counts.boards !== (f.boards || []).length)) throw new Error('Die Datei ist unvollständig. Es wurde nichts übernommen.');
    if (typeof f.team === 'string' && f.team) {
      if (f.team !== TEAM) throw new Error(`Die Sicherung gehört zum Team „${TEAMS[f.team] || f.team}“, geöffnet ist „${TEAMS[TEAM]}“. Es wurde nichts übernommen.`);
      return await importPreview(f, all);
    }
    // Ältere Dateien (bis 3.2) und die Excel-Datei nennen kein Team: niemals raten
    IMP = { f, all };
    Sheet.open('Welches Team?', `<div class="warnbox"><b>Achtung:</b> In dieser Datei steht nicht, zu welchem Team sie gehört. Das lässt sich auch nicht sicher erkennen. Im falschen Team würden sich die Daten beider Mannschaften vermischen.</div>
      <div class="card small">Datei vom ${importDate(f)} · ${cap(all.filter(x => x.kind === 'player').length, 'Spieler', 'Spieler')} · ${cap(all.filter(x => x.kind === 'game').length, 'Spiel', 'Spiele')} · ${cap(all.length, 'Eintrag', 'Einträge')} insgesamt</div>
      <div class="sub">Bewusst auswählen – geöffnet ist gerade: ${esc(TEAMS[TEAM])}</div>${Object.entries(TEAMS).map(([k, l]) => `<button class="btn block" style="margin-top:8px" data-a="impTeam" data-v="${k}">Diese Sicherung gehört zu: ${esc(l)}</button>`).join('')}`, `<button class="btn" data-a="sheetClose">Abbrechen</button>`);
  } catch (e) { alert('Wiederherstellen nicht möglich: ' + e.message); }
}
const importDate = f => typeof f.created === 'string' && /^\d{4}-\d\d-\d\d$/.test(f.created) ? D.full(f.created) : 'unbekanntem Tag';
async function importTeam(v) {
  const R = IMP; if (!R || !R.f) return Sheet.close();
  if (v !== TEAM) { IMP = null; await Sheet.close(); return alert(`Geöffnet ist „${TEAMS[TEAM]}“, die Datei gehört laut deiner Auswahl zu „${TEAMS[v] || v}“. Bitte oben erst das Team wechseln und die Datei dann erneut wählen. Es wurde nichts übernommen.`); }
  if (!confirm(`Sicher, dass diese Datei zum Team „${TEAMS[TEAM]}“ gehört? Die App kann das nicht prüfen.`)) return;
  try { await importPreview(R.f, R.all, true); } catch (e) { alert('Wiederherstellen nicht möglich: ' + e.message + ' Es wurde nichts übernommen.'); }
}
// Aktueller Stand direkt aus der Datenbank (Einträge + Tafeln). Wirft einen Fehler, wenn er nicht vollständig geladen werden kann.
async function importState() {
  if (REMOTE) { await Store.flush(); if (Object.keys(Store.pending).length) throw new Error('Auf diesem Gerät warten noch Änderungen auf die Übertragung.'); if (!await Store.fetchAll()) throw new Error('Der aktuelle Stand konnte nicht geladen werden.'); }
  const boards = new Map((await Boards.fetch()).map(({ id, ...data }) => [id, data]));
  return x => x.kind === 'board' ? boards.get(x.id) : Store.data(x.id);
}
async function importPreview(f, all, guessed) {
  const team = TEAM, hasB = all.some(x => x.kind === 'board'), cur = await importState(); if (team !== TEAM) throw new Error('Das Team wurde gewechselt.');
  const add = [], diff = [], same = [];
  for (const x of new Map(all.map(x => [x.id, x])).values()) { const c = cur(x); if (!c) add.push(x); else if (sameJson(c, x.data)) same.push(x); else diff.push({ ...x, seen: c }); } // seen = Stand in dieser Vorschau
  IMP = { add, diff, team };
  const nb = l => { const b = l.filter(x => x.kind === 'board').length; return b ? ` <span class="mute">(davon ${cap(b, 'Taktiktafel', 'Taktiktafeln')})</span>` : ''; };
  Sheet.open('Wiederherstellen', `${guessed ? `<div class="warnbox"><b>Achtung:</b> Die Teamzuordnung steht nicht in der Datei, sondern beruht nur auf deiner Auswahl.</div>` : ''}<div class="card"><b>Ziel: Team ${esc(TEAMS[TEAM])}</b><div class="small">Datei vom ${importDate(f)}</div>
    <div class="small" style="margin-top:8px">${add.length} fehlen hier und können ergänzt werden${nb(add)}</div><div class="small">${diff.length} gibt es hier mit anderem Inhalt${nb(diff)}</div><div class="small mute">${same.length} sind gleich</div></div>
    <div class="tiny mute" style="margin:6px 4px">${hasB ? '' : 'Diese Datei enthält keine Taktiktafeln. '}Bilddateien der Übungen sind nie Teil der Sicherung.</div>`,
    `<button class="btn" data-a="sheetClose">Abbrechen</button><button class="btn primary" data-a="impAdd" ${add.length ? '' : 'disabled'}>Nur Fehlendes ergänzen</button>${diff.length ? `<button class="btn" data-a="impAll">Auch überschreiben</button>` : ''}`);
}
// Schreibt direkt in die Datenbank (nicht über die Warteschlange), damit sie selbst jeden Konflikt verhindern kann:
//  · Fehlendes wird nur angelegt, wenn die id in diesem Moment noch frei ist
//  · Überschrieben wird nur, wenn der Eintrag noch genau so ist wie in der Vorschau
async function importWrite(add, diff, res) {
  if (!REMOTE) {
    for (const x of [...add, ...diff]) { if (x.kind === 'board') await Boards.save(x.id, x.data); else Store.put(x.id, x.kind, x.data, true); res.ok.push(x); } return;
  }
  const me = Store.owner || Store.user.id, pre = tPre(), tab = () => Store.sb.from('items'), now = () => new Date().toISOString();
  const single = e => { const s = e.status || 0; return s && s !== 401 && s !== 408 && s !== 429 && s < 500; }; // liegt am Eintrag, nicht an der Verbindung
  const ins = async l => {
    const r = await tab().upsert(l.map(x => ({ user_id: me, id: pre + x.id, kind: x.kind, data: x.data, updated_at: now() })), { onConflict: 'user_id,id', ignoreDuplicates: true }).select('id');
    if (!r.error) { const got = new Set(r.data.map(y => y.id)); for (const x of l) (got.has(pre + x.id) ? res.ok : res.conflict).push(x); return; }
    if (!single(r)) throw r.error;
    if (l.length > 1) { const h = l.length >> 1; await ins(l.slice(0, h)); await ins(l.slice(h)); } else res.bad.push({ ...l[0], why: r.error.message });
  };
  for (const board of [false, true]) { const l = add.filter(x => (x.kind === 'board') === board), n = board ? 10 : 200; for (let i = 0; i < l.length; i += n) await ins(l.slice(i, i + n)); }
  for (let i = 0; i < diff.length; i += 20) {
    const l = diff.slice(i, i + 20), r = await tab().select('id,data,updated_at').eq('user_id', me).in('id', l.map(x => pre + x.id)); if (r.error) throw r.error;
    const cur = new Map(r.data.map(y => [y.id, y]));
    const out = await Promise.allSettled(l.map(async x => { const c = cur.get(pre + x.id);
      if (!c || !sameJson(c.data, x.seen)) { res.conflict.push(x); return; }
      const u = await tab().update({ kind: x.kind, data: x.data, updated_at: now() }).eq('user_id', me).eq('id', pre + x.id).eq('updated_at', c.updated_at).select('id');
      if (u.error) { if (!single(u)) throw u.error; res.bad.push({ ...x, why: u.error.message }); } else (u.data.length ? res.ok : res.conflict).push(x); }));
    const f = out.find(o => o.status === 'rejected'); if (f) throw f.reason;
  }
}
async function importGo(over) {
  const R = IMP; IMP = null; if (!R || !R.add || R.team !== TEAM) return Sheet.close();
  const res = { ok: [], conflict: [], bad: [], same: 0 }, rest = []; let cur, err = '';
  Sheet.open('Wiederherstellen', '<div class="card"><b>Wird geprüft und übertragen…</b><div class="small mute">Bitte das Fenster offen lassen.</div></div>');
  // unmittelbar vor dem Schreiben den aktuellen Stand holen; geht das nicht, passiert gar nichts
  try { cur = await importState(); if (R.team !== TEAM) throw new Error('Das Team wurde gewechselt.'); }
  catch (e) { await Sheet.close(); return alert('Wiederherstellen abgebrochen: ' + (e.message || e) + ' Es wurde nichts übernommen.'); }
  const sort = (l, was) => l.filter(x => { const c = cur(x); if (c && sameJson(c, x.data)) { res.same++; return false; } if (was ? c && sameJson(c, x.seen) : !c) return true; res.conflict.push(x); return false; });
  const add = sort(R.add, false), diff = over ? sort(R.diff, true) : [], prev = new Map([...add, ...diff].filter(x => x.kind !== 'board').map(x => [x.id, Store.items.get(x.id)]));
  try { await importWrite(add, diff, res); } catch (e) { err = e.message || String(e); }
  const seen = new Set([...res.ok, ...res.conflict, ...res.bad].map(x => x.id)); rest.push(...[...add, ...diff].filter(x => !seen.has(x.id)));
  for (const x of res.ok) if (x.kind !== 'board') Undo.record(x.id, prev.get(x.id)); // Rückgängig wie bisher möglich (nicht für Tafeln)
  Boards.list = null; migrated = ''; await refresh(); render();
  const kind = x => ({ board: 'Taktiktafel', player: 'Spieler', game: 'Spiel', goal: 'Ziel', exercise: 'Übung', week: 'Woche', topic: 'Thema' })[x.kind] || x.kind, name = x => x.data.title || x.data.name || x.data.opponent || x.id;
  const list = (l, sub) => `<div class="card list">${l.slice(0, 50).map(x => `<div class="li"><div class="grow"><div class="t">${esc(name(x))}</div><div class="s">${esc(kind(x) + ' · ' + sub(x))}</div></div></div>`).join('')}${l.length > 50 ? `<div class="tiny mute">+ ${l.length - 50} weitere</div>` : ''}</div>`;
  if (res.conflict.length || res.bad.length || rest.length) Store.log(`Wiederherstellen: ${res.ok.length} übernommen, ${res.conflict.length} Konflikte geschützt, ${res.bad.length} abgelehnt, ${rest.length} offen${err ? ' – ' + err : ''}`);
  Sheet.open('Ergebnis', `<div class="card"><b>${cap(res.ok.length, 'Eintrag', 'Einträge')} übernommen</b><div class="small mute">Team ${esc(TEAMS[TEAM])}${res.same ? ` · ${res.same} waren inzwischen schon gleich` : ''}</div></div>
    ${res.conflict.length ? sec(cap(res.conflict.length, 'Konflikt', 'Konflikte') + ' – nicht überschrieben') + `<div class="warnbox">Diese Einträge wurden nach der Vorschau auf einem anderen Gerät angelegt, geändert oder gelöscht. Der Stand der Mannschaft wurde nicht angetastet, der Inhalt aus der Datei nicht übernommen. Zum erneuten Vergleichen die Datei noch einmal wählen.</div>` + list(res.conflict, () => 'geschützt') : ''}
    ${res.bad.length ? sec(`Abgelehnt · ${res.bad.length}`) + list(res.bad, x => x.why) : ''}
    ${rest.length ? sec(`Nicht sicher übertragen · ${rest.length}`) + `<div class="warnbox">Die Verbindung ist abgebrochen (${esc(err)}). Bitte die Datei später noch einmal wählen – schon Übernommenes wird dann als „gleich“ erkannt.</div>` : ''}`, `<button class="btn primary" data-a="sheetClose">Fertig</button>`);
}

// ───────────────────────── Login & Start ─────────────────────────
function showLogin(msg = '') {
  $('#tabs').innerHTML = ''; $('#top').style.display = 'none';
  $('#view').innerHTML = `<form class="login" id="loginForm"><img class="logo" src="icons/icon-192.png" alt=""><h2>Coaching U14</h2><p>Bitte melde dich an.</p>
    ${msg ? `<div class="err">${esc(msg)}</div>` : ''}
    <div class="f"><label>E-Mail</label><input type="email" name="email" autocomplete="username" required></div>
    <div class="f"><label>Passwort</label><input type="password" name="pw" autocomplete="current-password" required></div>
    <button class="btn primary block" type="submit">Anmelden</button></form>`;
  $('#loginForm').addEventListener('submit', async e => {
    e.preventDefault(); const f = e.target;
    f.querySelector('button').textContent = 'Melde an…';
    const { data, error } = await Store.sb.auth.signInWithPassword({ email: f.email.value.trim(), password: f.pw.value });
    if (error) return showLogin(error.message === 'Invalid login credentials' ? 'E-Mail oder Passwort falsch.' : error.message);
    startApp(data.user);
  });
}
// Einmalige Umstellung auf Version 1.3
const ABSCHLUSS = [11, 10, 9, 8, 7];
function migrate13() {
  Undo.off++;
  for (const g of Store.all('game')) { const t = g.type === 'Leistungsvergleich' ? 'LV' : g.type === 'Sonstiges' ? '' : g.type; if (t !== g.type) Store.put(g.id, 'game', { ...Store.data(g.id), type: t }, true); }
  for (const c of Store.all('club')) if (!c.status && !c.teams) Store.put(c.id, 'club', { ...Store.data(c.id), status: clubStatus(c) }, true);
  if (!Store.data('setting:migr13')) {
    for (const N of ABSCHLUSS) {
      const id = `ex:abschluss-${N}v${N}`, fp = 2 * (N - 1); if (Store.items.has(id)) continue;
      const fit = { [fp]: 3 }; if (fp - 1 >= 1) fit[fp - 1] = 2; if (fp + 1 <= 21) fit[fp + 1] = 2; if (fp - 2 >= 1) fit[fp - 2] = 1;
      Store.seed(id, 'exercise', { name: `${N} gegen ${N}`, variant: '', expl: `Abschlussspiel ${N} gegen ${N} mit Torhütern.`, fit, tphases: ['abschluss'], phases: [], diff: '', intensity: 'hoch', rating: 0 });
    }
    Store.seed('setting:migr13', 'setting', { done: D.today() });
  }
  seedZiele();
  if (!Store.data('setting:migr16') && phases().length) {
    for (const p of phases().filter(p => p.type === 'nachb'))
      if (!tasksOf(p.id, 'meso').some(x => /material/i.test(x.title || '') && /prüf|check|kontroll/i.test(x.title || '')))
        Store.seed('ptask:mat-' + p.id.replace(/[^a-z0-9]/gi, ''), 'ptask', { phase: p.id, mode: 'meso', title: 'Material überprüfen', done: false, order: 9e6 });
    for (const g of Store.all('game')) {
      if (!/^\d+\. Spieltag/.test(g.opponent || '') || g.date < D.today() || g.alt) continue;
      const wd = dayIdx(g.date), sat = wd === 7 ? D.add(g.date, -1) : g.date;
      if (dayIdx(sat) === 6) Store.put(g.id, 'game', { ...Store.data(g.id), date: sat, alt: D.add(sat, 1) }, true);
    }
    Store.seed('setting:migr16', 'setting', { done: D.today() });
  }
  if (!Store.data('setting:migr18') && phases().length) {
    if (!Store.data('setting:holidays')) {
      const weeks = {}, R = [['2026-07-20', '2026-09-01', 'Sommerferien'], ['2026-10-17', '2026-10-31', 'Herbstferien'], ['2026-12-23', '2027-01-06', 'Weihnachtsferien'], ['2027-03-22', '2027-04-03', 'Osterferien'], ['2027-07-19', '2027-08-31', 'Sommerferien']];
      for (const [a, b, n] of R) for (let m = D.week(a).monday; m <= b; m = D.add(m, 7)) { let c = 0; for (let i = 0; i < 5; i++) { const x = D.add(m, i); if (x >= a && x <= b) c++; } if (c >= 3) weeks[D.week(m).key] = n; }
      Store.seed('setting:holidays', 'setting', { weeks, src: 'NRW 2026/27' });
    }
    const hv = phases().find(p => p.makro === 'HR' && p.type === 'vorb');
    if (hv && !tasksOf(hv.id, 'meso').some(x => /ferien/i.test(x.title || ''))) Store.seed('ptask:ferien-hr', 'ptask', { phase: hv.id, mode: 'meso', title: 'Ferien für die Saison eintragen (Saison → Kalender → + Ferien)', done: true, order: 1 });
    Store.seed('setting:migr18', 'setting', { done: D.today() });
  }
  if (!Store.data('setting:migr19') && phases().length) {
    for (const p of phases()) {
      const ts = tasksOf(p.id, 'meso').filter(x => /testspiel/i.test(x.title || '') && x.auto !== 'tests');
      if (tasksOf(p.id, 'meso').some(x => x.auto === 'tests')) continue; // schon umgestellt
      ts.forEach(x => Store.remove(x.id));
      Store.seed('ptask:tests-' + p.id.replace(/[^a-z0-9]/gi, ''), 'ptask', { phase: p.id, mode: 'meso', title: 'Testspielplanung (nächste 2 Zyklen)', auto: 'tests', done: false, order: 2 });
    }
    const hw = phases().find(p => p.makro === 'HR' && p.type === 'wettk');
    if (hw && !tasksOf(hw.id, 'meso').some(x => /turnier/i.test(x.title || ''))) Store.seed('ptask:turnier-hr', 'ptask', { phase: hw.id, mode: 'meso', title: 'Turnierplanung', done: false, order: 3 });
    if (!Store.items.has('goal:s26')) Store.seed('goal:s26', 'goal', { area: 'spiel', sub: '', title: 'Outdoor-Turniere', text: 'Regelmäßig auf Outdoor-Turnieren spielen: viele Spiele gegen unbekannte Gegner, Turnierhärte, Teamerlebnis.', kw: ['turnier'], href: '', hrefL: '', pulse: '', impulse: '', ord: 10.5 });
    const hd = Store.data('setting:holidays'); if (hd && !('2027-05-18' in (hd.days || {}))) Store.put('setting:holidays', 'setting', { ...hd, days: { ...(hd.days || {}), '2027-05-18': true } }, true);
    Store.seed('setting:migr19', 'setting', { done: D.today() });
  }
  if (!Store.data('setting:migr21') && Store.all('checkitem').length) {
    const its = Store.all('checkitem').sort(byOrder), grp = (its.find(i => /trikot|kleidung|ausrüst/i.test((i.title || '') + (i.group || ''))) || its[0]).group || '';
    if (!Store.items.has('checkitem:home-kit')) Store.seed('checkitem:home-kit', 'checkitem', { title: 'Heimspiel: Gegner-Trainer fragen, in welchen Trikots sie spielen', group: grp, only: 'H', order: (its[its.length - 1].order || 0) + 1 });
    Store.seed('setting:migr21', 'setting', { done: D.today() });
  }
  if (!Store.data('setting:migr23') && Store.all('goal').length) {
    const M = { 'goal:s18': ['str'], 'goal:s19': ['end', 'spd', 'acc'], 'goal:s20': DEVG[1].a.map(([k]) => k), 'goal:s21': DEVG[2].a.map(([k]) => k) };
    for (const [id, dev] of Object.entries(M)) { const g = Store.data(id); if (g && !g.dev) Store.put(id, 'goal', { ...g, dev }, true); }
    Store.seed('setting:migr23', 'setting', { done: D.today() });
  }
  migrate24();
  if (phases().length) migrateMaterial();
  Undo.off--; if (Object.keys(Store.pending).length) Store.flushSoon();
}
async function startApp(user) {
  Store.user = user || null; $('#top').style.display = '';
  if (!REMOTE) Store.setIdent(null, 'owner');
  Store.restore();
  // erst anzeigen, dann vollständig laden, erst danach Migrationen/Startdaten (siehe refresh)
  if (!REMOTE) migrateAll();
  render();
  if (REMOTE) await refresh(true);
}
window.addEventListener('hashchange', render);
// Wischen: links/rechts zwischen Reitern; vom linken Rand nach rechts = zurück
const Swipe = { x: 0, y: 0, t: 0, ok: false };
document.addEventListener('touchstart', e => {
  const tt = e.touches[0], tgt = e.target;
  Swipe.ok = e.touches.length === 1 && $('#sheet').hidden && !Modal.isOpen() && !Live.open && !tgt.closest('.matrix,.chips,[data-drag],.board,input,textarea,select,.wstrip,#tboard');
  Object.assign(Swipe, { x: tt.clientX, y: tt.clientY, t: Date.now() });
}, { passive: true });
document.addEventListener('touchend', e => {
  if (!Swipe.ok || Drag.active) return;
  const tt = e.changedTouches[0], dx = tt.clientX - Swipe.x, dy = tt.clientY - Swipe.y;
  if (Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx) * 0.6 || Date.now() - Swipe.t > 700) return;
  if (Swipe.x < 30 && dx > 0 && !$('#back').hidden) return A.back();
  const seg = $('#view .seg'); if (!seg) return;
  const bs = $$('button', seg), i = bs.findIndex(b => b.classList.contains('on')), j = i + (dx < 0 ? 1 : -1);
  if (i >= 0 && bs[j]) { bs[j].click(); }
}, { passive: true });
window.addEventListener('storage', e => { if (!REMOTE || !Store.user || !e.key || !(e.key.startsWith(Store.key() + '_p:') || e.key.startsWith(Store.key() + '_r:'))) return;
  Store.pull(); Sync.show(); clearTimeout(Store._w); Store._w = setTimeout(() => { if (!editing()) render(); }, 200); });
window.addEventListener('online', () => { if (REMOTE && Store.user) refresh(true); });
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible') return;
  if (REMOTE && Store.user && $('#sheet').hidden) await refresh(true); else if (!Live.open) attAsk();
});
(async function boot() {
  if (!EMBED && WIDE() && heimWanted()) { location.replace('vereinsheim.html'); return; }
  if (EMBED) document.body.classList.add('embed');
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
  if (!REMOTE) return startApp(null);
  Store.sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true } });
  // Ohne oder mit schwachem Netz lässt sich eine abgelaufene Anmeldung nicht erneuern. Ist sie auf dem Gerät noch da: nach 2,5 s mit dem
  // gespeicherten Stand starten statt mit weißer Seite oder Anmeldung. Lehnt der Server sie ab, löscht supabase-js sie, dann neu anmelden.
  const merk = () => { try { return JSON.parse(localStorage.getItem(Store.sb.auth.storageKey))?.user || null; } catch (_) { return null; } };
  const frage = Store.sb.auth.getSession().then(x => x.data.session, () => null), s = await Promise.race([frage, new Promise(z => setTimeout(z, 2500))]);
  if (s) return startApp(s.user); const u = merk(); if (!u) return showLogin();
  startApp(u); frage.then(x => { if (!x && !merk()) showLogin('Bitte melde dich neu an.'); });
})();
