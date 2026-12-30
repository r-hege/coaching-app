'use strict';
/* Platzplan: wie viel Platz ist da, welche Maße hat jede Übung, wo steht was, was wird umgebaut.
   Rechnen (ohne App-Daten, einzeln prüfbar): ppLoesen(). Anzeigen und Schieben: ppSheet(). Papier: Rückseite des Trainingszettels, ztHinten() in module/zettel.js.
   Koordinaten in Metern: x quer (0 = linke Seitenlinie), y längs (0 = Torlinie oben). Alles steht auf ganzen Metern.
     setting:platz          { l, b, wt: { 2: [Abschnitte] }, schritt (Schritte auf 16,5 m), mob (bewegliche große Tore), oben (was liegt oben) }
     week.days[d].feld      { ab: [{ z, m }] nur wenn anders als üblich, mass: { Teil: { l, b, nf } }, par: { Block: 1 }, pos: { Teil: { x, y, rot, cols, u } }, fest }
     feld.fest              { d: Datum, sig, p: ganzer Plan } – beim Bestätigen eingefroren, wird danach nie neu gerechnet
     exercise.mass          { l, b, je } je = Spieler je Feld (0 = alle auf einem Feld)
   Ein Abschnitt: z = Schlüssel aus PP_Z, m = Minuten (beim letzten egal, er gilt bis zum Ende). Nichts davon geht an die Spieler-Seite. */
window.AX = window.AX || {};
// Bereiche des Platzes als Anteile der Länge [von, bis]. Zwei Hälften = zwei getrennte Bereiche, ein Feld geht nicht über die Mittellinie
const PP_Z = { ganz: ['Ganzer Platz', [[0, 1]]], ho: ['Hälfte oben', [[0, .5]]], hu: ['Hälfte unten', [[.5, 1]]], hh: ['Zwei Hälften', [[0, .5], [.5, 1]]],
  do: ['Drittel oben', [[0, 1 / 3]]], dm: ['Drittel Mitte', [[1 / 3, 2 / 3]]], du: ['Drittel unten', [[2 / 3, 1]]], zo: ['Zwei Drittel oben', [[0, 2 / 3]]], zu: ['Zwei Drittel unten', [[1 / 3, 1]]] };
const PP_ART = [['ganz', 'Ganzer Platz', ['ganz']], ['h', 'Eine Hälfte', ['ho', 'hu']], ['hh', 'Zwei Hälften', ['hh']], ['d', 'Ein Drittel', ['do', 'dm', 'du']], ['z', 'Zwei Drittel', ['zo', 'zu']]];
const PP_GAP = 3, PP_FUGE = 2; // Meter zwischen zwei Übungen, zwischen gleichen Feldern nebeneinander
// Farbe je Trainingsteil = Farbe der Hütchen auf dem Platz (die fünf Farben der Materialliste)
const PP_F = { gelb: '#ffd23f', blau: '#4f9dff', 'weiß': '#ffffff', rot: '#ff6b5e', schwarz: '#2b2b35' };
const PP_BF = { akt: 'gelb', uebung: 'blau', spiel: 'weiß', abschluss: 'rot' };
const ppFarbe = bk => PP_BF[bk] || 'schwarz';
// Maße der Grundformen aus deren Aufbautext: [Länge, Breite, Spieler je Feld (0 = ein Feld)]. Länge = Richtung zum Tor
const PP_GF = { rondo52: [10, 10, 7], farben3: [22, 18, 0], minitor33: [24, 18, 6], raute: [20, 14, 8], kette: [16, 30, 8], spiegel: [12, 8, 2], fangen: [20, 20, 0], reaktion: [18, 16, 0], handkopf: [25, 20, 0],
  aufbautw: [50, 50, 0], dritter: [28, 30, 0], mitnahme: [25, 24, 0], def11: [18, 12, 6], def22: [20, 16, 0], konter32: [50, 44, 0], jagd: [20, 16, 0], rest: [60, 50, 0], zurueck: [40, 25, 0], ersterpass: [40, 24, 0], bogen: [25, 35, 8], eckoff: [25, 45, 0], freistoss: [45, 50, 0], einwurf: [20, 15, 8],
  aufbau64: [40, 35, 0], pos443: [25, 18, 0], verlagern: [45, 35, 0], dreitore: [40, 30, 0], falle: [65, 50, 0], block: [50, 50, 0], raus: [44, 44, 0], kontertor: [50, 35, 0], jagd5: [28, 22, 0], zweifelder: [32, 15, 0], stdspiel: [45, 40, 0], koenig: [25, 18, 8] };
// Ohne Angabe: m² je Spieler nach Trainingsteil. Das ist Trainerwissen, keine Studie, deshalb steht in der App „Vorschlag“
const PP_QM = { akt: 25, uebung: 45, spiel: 90, abschluss: 150, extra: 45, fun: 40, ath: 20 };
const PP_FLEX = 90; // kleinster Raum je Spieler, auf den die App ein Abschlussspiel von selbst verkleinert

// ───────── Rechnen ─────────
const ppSchnitt = (A, B) => A.flatMap(a => B.map(b => [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])])).filter(r => r[2] > r[0] && r[3] > r[1]);
const ppRects = (z, W, L) => (PP_Z[z] || PP_Z.ganz)[1].map(([a, b]) => [0, Math.round(a * L), W, Math.round(b * L)]);
// Welche Fläche ist von Minute s bis e durchgehend frei?
function ppZone(Q, s, e) { let R = null; for (const a of Q.ab) if (a.s < e && a.e > s) { const r = ppRects(a.z, Q.W, Q.L); R = R ? ppSchnitt(R, r) : r; } return R || []; }
const ppZeit = (a, b) => a.s < b.t1 && b.s < a.t1;                                    // stehen beide zur selben Zeit?
const ppNah = (a, b, g) => a.x < b.x + b.w + g && b.x < a.x + a.w + g && a.y < b.y + b.h + g && b.y < a.y + a.h + g;
const ppIn = (r, R) => R.some(z => r.x >= z[0] && r.y >= z[1] && r.x + r.w <= z[2] && r.y + r.h <= z[3]);
// Gruppe aus nf gleichen Feldern: rot 0 = Länge zeigt zum Tor oben/unten, 1 = quer
const ppForm = (t, rot, cols) => { const c = Math.max(1, Math.min(t.nf, cols || 1)), r = Math.ceil(t.nf / c), fw = rot ? t.l : t.b, fh = rot ? t.b : t.l; return { rot, cols: c, fw, fh, w: c * fw + (c - 1) * PP_FUGE, h: r * fh + (r - 1) * PP_FUGE, l: t.l, b: t.b }; };
function ppFormen(t, Q) {
  const out = [], seen = new Set(), masse = t.flex ? [1, .92, .84, .76, .7].map((f, i) => [Math.round(t.l * f), Math.round(t.b * f), i]).filter(([l, b, i]) => !i || l * b / Math.max(1, t.je || t.sp) >= PP_FLEX) : [[t.l, t.b, 0]];
  for (const [l, b, i] of masse) for (const rot of l === b ? [0] : [0, 1]) for (let c = 1; c <= t.nf; c++) { if (t.nf > 4 && t.nf % c && c !== Math.ceil(Math.sqrt(t.nf))) continue; const f = ppForm({ l, b, nf: t.nf }, rot, c), k = [f.w, f.h, rot].join(); if (f.w > Q.W || f.h > Q.L || seen.has(k)) continue; seen.add(k); out.push({ ...f, klein: i }); }
  return out;
}
// Große Tore: Wo steht das Feld an einem festen Tor? Rest braucht bewegliche. ziel = Ende, auf das geschossen wird (o u l r)
function ppTore(t, r, Q) {
  if (!t.g) return { fix: 0, mob: 0, ziel: '' };
  const mitte = Math.abs(r.x + r.w / 2 - Q.W / 2) <= 2 && t.nf === 1 && !r.rot, o = mitte && r.y === 0, u = mitte && r.y + r.h === Q.L;
  if (t.g >= 2) { const f = (o ? 1 : 0) + (u ? 1 : 0); return { fix: f, mob: t.g * t.nf - f, ziel: '' }; }
  if (o || u) return { fix: 1, mob: 0, ziel: o ? 'o' : 'u' };
  // Kein festes Tor: auf das Ende schießen, das näher am Platzrand liegt, damit Bälle nicht in die anderen Felder fliegen
  return { fix: 0, mob: t.nf, ziel: r.rot ? (r.x <= Q.W - r.x - r.w ? 'l' : 'r') : (r.y <= Q.L - r.y - r.h ? 'o' : 'u') };
}
const ppEcken = r => [[r.x, r.y], [r.x + r.w, r.y], [r.x, r.y + r.h], [r.x + r.w, r.y + r.h]];
const ppGleich = (a, b) => ppEcken(a).filter(([x, y]) => ppEcken(b).some(([u, v]) => u === x && v === y)).length;
const ppWeg = (a, b) => Math.hypot(Math.max(0, a.x - b.x - b.w, b.x - a.x - a.w), Math.max(0, a.y - b.y - b.h, b.y - a.y - a.h));
// Frühester Zeitpunkt, zu dem dieser Platz bis zum Ende der Übung frei ist. -1 = gar nicht
function ppStart(t, r, pl, Q, gap, ab = 0) { for (const s of Q.ev) { if (s < ab) continue; if (s > t.t0) break; if (!ppIn(r, Q.zo(s, t.t1))) continue; const x = { ...r, s, t1: t.t1 }; if (!pl.some(p => ppZeit(x, p) && ppNah(x, p, gap))) return s; } return -1; }
/* Q { W, L, dur, mob, ab: [{ z, s, e }], teile: [{ k, t0, t1, l, b, nf, je, sp, g, flex, pin }] } → { teile: [... x y w h rot cols s oder offen], ev }
   Ziel in dieser Reihenfolge: alles unterbringen, so wenig Umbauten wie möglich, feste Tore nutzen, kurze Wege, Hütchen stehen lassen. Gleiche Eingabe gibt immer das gleiche Ergebnis. */
function ppLoesen(Q) {
  Q = { ...Q, W: Math.round(Q.W), L: Math.round(Q.L) }; const T = Q.teile, zc = new Map();
  Q.ev = [...new Set([0, ...T.map(t => t.t1), ...Q.ab.map(a => a.s)])].sort((a, b) => a - b);
  Q.zo = (s, e) => { const k = s + '|' + e; if (!zc.has(k)) zc.set(k, ppZone(Q, s, e)); return zc.get(k); };
  const pins = []; for (const t of T.filter(t => t.pin)) { const f = ppForm(t, t.pin.rot ? 1 : 0, t.pin.cols), r = { k: t.k, t0: t.t0, t1: t.t1, ...f, x: t.pin.x, y: t.pin.y, von: 1 }; let s = 0; if (t.pin.u) { s = ppStart(t, r, pins, Q, 0); if (s < 0) s = t.t0; } pins.push({ ...r, s, tor: ppTore(t, r, Q) }); }
  const frei = T.filter(t => !t.pin), form = new Map(frei.map(t => [t.k, ppFormen(t, Q)])), flaeche = Q.zo(0, .001).reduce((s, r) => s + (r[2] - r[0]) * (r[3] - r[1]), 0);
  const nachbar = (t, p) => { const i = T.findIndex(x => x.k === t.k), j = T.findIndex(x => x.k === p.k); return Math.abs(i - j) === 1; };
  const setzen = (st, t, vorn) => {
    const out = [], R0 = Q.zo(t.t0, t.t1), xsP = [], ysP = []; for (const p of st.pl) { xsP.push([p.x - PP_GAP, 1], [p.x + p.w + PP_GAP, 0], [p.x, 0], [p.x + p.w, 1]); ysP.push([p.y - PP_GAP, 1], [p.y + p.h + PP_GAP, 0], [p.y, 0], [p.y + p.h, 1]); }
    for (const f of form.get(t.k)) for (const z of R0) {
      if (f.w > z[2] - z[0] || f.h > z[3] - z[1]) continue;
      const xs = new Set([z[0], z[2] - f.w, Math.round((z[0] + z[2] - f.w) / 2)]), ys = new Set([z[1], z[3] - f.h]);
      for (const [v, r] of xsP) { const x = r ? v - f.w : v; if (x >= z[0] && x + f.w <= z[2]) xs.add(x); } for (const [v, r] of ysP) { const y = r ? v - f.h : v; if (y >= z[1] && y + f.h <= z[3]) ys.add(y); }
      for (const y of ys) for (const x of xs) {
        const r = { ...f, x, y }, s = vorn ? (ppIn(r, Q.zo(0, t.t1)) && !st.pl.some(p => p.s < t.t1 && ppNah(r, p, PP_GAP)) ? 0 : -1) : ppStart(t, r, st.pl, Q, PP_GAP); if (s < 0) continue;
        const q = { ...r, k: t.k, t0: t.t0, t1: t.t1, s }, tor = ppTore(t, q, Q); let c = 100 * f.klein + 40 * tor.mob;
        if (s) { c += 1000 + (t.t0 - s < 5 ? 500 : 0); const weg = st.pl.filter(p => p.t1 <= s && ppNah(q, p, PP_GAP)); c += 30 * weg.length - 15 * Math.max(0, ...st.pl.filter(p => p.t1 <= s).map(p => ppGleich(q, p))); }
        if (tor.mob) { const da = st.pl.filter(p => ppZeit(q, p)).reduce((n, p) => n + p.tor.mob, 0); if (da + tor.mob > Q.mob) c += 2500; if (tor.ziel) { const rand = { o: y, u: Q.L - y - f.h, l: x, r: Q.W - x - f.w }[tor.ziel]; if (rand > 6) c += 25; if (!f.rot && !rand && Math.abs(x + f.w / 2 - Q.W / 2) < 8) c += 60; } }
        for (const p of st.pl) if (nachbar(t, p)) c += ppWeg(q, p);
        c -= 3 * ((x === z[0]) + (x + f.w === z[2]) + (y === z[1]) + (y + f.h === z[3])); if (t.nf > 1) c += Math.max(f.w, f.h) / 10;
        out.push({ c: st.c + c, pl: [...st.pl, { ...q, tor }] });
      } }
    out.push({ c: st.c + (vorn ? 1e6 : 5000), pl: st.pl }); return out;
  };
  const sig = st => st.pl.map(p => [p.k, p.x, p.y, p.w, p.h, p.s].join()).sort().join('|');
  const suche = (ord, S, breit) => { let st = [{ c: 0, pl: pins }]; for (const t of ord) { const seen = new Set(); st = st.flatMap(x => setzen(x, t, S.has(t.k))).sort((a, b) => a.c - b.c).filter(x => { const k = sig(x); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, breit); if (st[0].c >= 1e6) return null; } return st[0]; };
  const zeit = [...frei].sort((a, b) => a.t0 - b.t0), gross = [...frei].sort((a, b) => b.l * b.b * b.nf - a.l * a.b * a.nf || a.t0 - b.t0); let best = suche(zeit, new Set(), 14);
  // Welche Teile können gemeinsam zum Start stehen? Von „alle“ abwärts, bei Gleichstand die früheren zuerst
  const N = Math.min(frei.length, 7), M = []; for (let m = 0; m < 1 << N; m++) { let n = 0; for (let i = 0; i < N; i++) if (m >> i & 1) n++; M.push([m, n]); } M.sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  if (frei.length) for (const [m, n] of M) {
    if (best && best.c < 1000 * (N - n)) break; const S = zeit.filter((t, i) => i < N && m >> i & 1); if (S.some(t => !form.get(t.k).length)) continue;
    if (S.reduce((s, t) => s + Math.min(...form.get(t.k).map(f => f.w * f.h)), 0) > flaeche) continue;
    const K = new Set(S.map(t => t.k)), rest = zeit.filter(t => !K.has(t.k)); for (const o of [gross.filter(t => K.has(t.k)), S]) { const r = suche([...o, ...rest], K, 14); if (r && (!best || r.c < best.c)) best = r; }
  }
  const pl = new Map((best ? best.pl : pins).map(p => [p.k, p]));
  return { ev: Q.ev, teile: T.map(t => { const p = pl.get(t.k); return p ? { ...t, l: p.l, b: p.b, x: p.x, y: p.y, w: p.w, h: p.h, fw: p.fw, fh: p.fh, rot: p.rot, cols: p.cols, s: p.s, tor: p.tor, klein: p.klein || 0 } : { ...t, offen: 1 }; }) };
}
// Passt nicht oder braucht einen Umbau: Welche Verkleinerung hilft? → { k, l, b, f, offen } oder null
function ppTipp(Q, k, ziel) {
  const t = Q.teile.find(x => x.k === k), um = r => r.teile.filter(x => x.s > 0).length, of = r => r.teile.filter(x => x.offen).length; if (!t) return null;
  for (const f of ziel === 'offen' ? [.95, .9, .85, .8, .75, .7, .65, .6, .55, .5, .4] : [.95, .9, .85, .8]) { const l = Math.floor(t.l * f), b = Math.floor(t.b * f); if (Math.min(l, b) < 6) return null; const r = ppLoesen({ ...Q, teile: Q.teile.map(x => x.k === k ? { ...x, l, b, flex: 0, pin: null } : x) });
    if (ziel === 'offen' ? of(r) < Q.of : um(r) < Q.um && of(r) <= Q.of) return { k, l, b, f }; } return null;
}
// Überschneidungen und Felder außerhalb: [[Teil, Teil oder '' = nicht auf der freien Fläche]]
function ppKonflikte(P) { const o = [], t = P.teile.filter(x => !x.offen), Q = { ...P }; t.forEach((a, i) => { if (!ppIn(a, ppZone(Q, a.s, a.t1))) o.push([a.k, '']); for (const b of t.slice(i + 1)) if (ppZeit(a, b) && ppNah(a, b, 0)) o.push([a.k, b.k]); }); return o; }
// Umbauplan: je Umbau { s, bis, auf: [Teil], ab: [Teil, der dafür weg muss], bleibt: Hütchen, die stehen bleiben }
function ppUmbau(P) {
  const da = P.teile.filter(t => !t.offen), m = new Map(), schon = new Set();
  for (const t of da.filter(t => t.s > 0).sort((a, b) => a.s - b.s || a.t0 - b.t0)) { const u = m.get(t.s) || { s: t.s, bis: t.t0, auf: [], ab: [], bleibt: 0 }; u.auf.push(t.k); u.bis = Math.min(u.bis, t.t0); const fr = da.filter(p => p.t1 <= t.s); for (const p of fr) if (ppNah(t, p, PP_GAP) && !schon.has(p.k)) { schon.add(p.k); u.ab.push(p.k); } u.bleibt += Math.max(0, ...fr.map(p => ppGleich(t, p))); m.set(t.s, u); }
  return [...m.values()].sort((a, b) => a.s - b.s);
}

// ───────── Aus dem Training lesen ─────────
const ppSet = () => { const s = Store.data('setting:platz') || {}; return { l: +s.l || 100, b: +s.b || 64, wt: s.wt || {}, schritt: +s.schritt || 22, mob: s.mob === undefined || s.mob === '' ? 2 : +s.mob, oben: s.oben || '' }; };
const ppZahl = s => ({ ein: 1, eine: 1, einem: 1, zwei: 2, drei: 3, vier: 4, 'fünf': 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, 'zwölf': 12 }[String(s || '').toLowerCase()] || +s || 0);
const PP_N = '(\\d+|ein(?:em|e)?|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|zwölf)';
// Tore, Bälle, Leibchen, Hütchen aus Material- und Aufbautext
function ppMaterial(e, g) {
  const txt = [e.material || (g && g.mat), e.setup].filter(Boolean).join('\n'), s = txt.toLowerCase(), z = re => { const m = re.exec(s); return m ? m[1] === undefined ? 1 : ppZahl(m[1]) : 0; };
  let gr = z(new RegExp(PP_N + ' (?:große[ns]? )?tore? mit torwart')) || z(new RegExp(PP_N + ' große[ns]? tore?')) || (/tor mit torwart|großes tor|vor dem tor|torabschluss|vor (?:dem|einem) strafraum/.test(s) || /torabschluss|torschuss/i.test(e.name || '') ? 1 : 0), mi = z(new RegExp(PP_N + ' mini-?tore?')) || (gr ? 0 : z(new RegExp(PP_N + ' (?:kleine )?tore?\\b')));
  if (g) { const el = g.s.el.split(' '); gr = el.filter(x => x[0] === 'g').length; mi = el.filter(x => x[0] === 'm').length; }
  return { g: Math.min(2, gr), m: Math.min(8, mi), ba: z(/(\d+) (?:leichte )?bälle/) || (/ball (?:pro|je) spieler|jeder (?:mit|einen) ball/.test(s) ? -1 : 0), lb: z(/(\d+) (?:farben )?leibchen/) > 3 || !/leibchen/.test(s) ? z(/(\d+) leibchen/) : -1, hu: z(/(\d+) hütchen/) };
}
// Ortsangaben ohne Zahlenpaar, dazu Staffel und Rondo: [Länge, Breite, Herkunft]. Länge = Richtung zum Tor
function ppOrt(name, setup, je, S) {
  const s = setup.toLowerCase();
  const lb = /(\d{1,3})\s*(?:m|meter)\s*lang\b[^\d]{0,14}(\d{1,3})\s*(?:m|meter)\s*breit/.exec(s) || /(\d{1,3})\s*×\s*(\d{1,3})/.exec(s); if (lb && +lb[1] >= 5 && +lb[2] >= 5 && +lb[1] <= 120 && +lb[2] <= 120) return [Math.max(+lb[1], +lb[2]), Math.min(+lb[1], +lb[2])];
  if (/(?:16er|strafraum) (?:zu|bis) (?:16er|strafraum)|zwischen (?:den )?(?:beiden )?(?:16ern|strafräumen)/.test(s)) return [S.l - 33, 40];
  if (/doppelte[rnm]? (?:16er|strafraum)/.test(s)) return [33, 40];
  if (/(?:\bim|größe (?:eines |des |vom )?|feld(?: ist| =|:)? (?:der |ein )?)\s*(?:16er|strafraum)\b/.test(s)) return [17, 40];
  if (/halbe[snmr]? (?:spiel|groß)?(?:feld|platz)|halbfeld|spielhälfte|eine hälfte/.test(s)) return [Math.floor(S.l / 2), Math.min(50, S.b)];
  if (/viertelfeld|viertel des (?:feldes|platzes)/.test(s)) return [Math.floor(S.l / 2), Math.floor(S.b / 2)];
  if (/staffel/i.test(name)) { const m = /(\d{1,2})\s*(?:m\b|meter)/.exec(s), t = new RegExp(PP_N + ' (?:teams|mannschaften|gruppen|bahnen|reihen)').exec(s); return [Math.max(10, m ? +m[1] + 3 : 20), Math.max(8, (t && ppZahl(t[1]) || 4) * 3), 'vorschlag']; }
  if (/rondo/i.test(name)) { const a = je && je <= 6 ? 10 : je && je <= 8 ? 12 : 15; return [a, a, 'vorschlag']; }
  return null;
}
// Maße einer Übung: eigene → aus dem Text → Grundform → Vorschlag aus Spielerzahl und Trainingsteil. q = woher
function ppMasse(e, bk, n) {
  const g = e.gf && gfOf(e.gf), mat = ppMaterial(e, g), S = ppSet(), name = [e.name, e.variant].filter(Boolean).join(' '), frei = bk === 'abschluss' && (!g || /^frei/.test(g.k)); let je = 0, l = 0, b = 0, q = '', flex = 0;
  const gg = /(\d{1,2})\s*(?:gegen|vs\.?|v)\s*(\d{1,2})(?:[^\d]{0,12}(?:plus|\+)\s*(\d))?/i.exec(name) || /(\d{1,2})\s*(?:gegen|vs\.?)\s*(\d{1,2})(?:[^\d]{0,12}(?:plus|\+)\s*(\d))?/i.exec(e.setup || ''), t = [e.setup, e.expl, e.rules].filter(Boolean).join('\n');
  const jm = new RegExp('je(?:weils)? ' + PP_N + ' spieler', 'i').exec(t); je = jm ? ppZahl(jm[1]) : gg ? +gg[1] + +gg[2] + (+gg[3] || 0) : 0;
  if (e.mass && e.mass.l) { l = +e.mass.l; b = +e.mass.b; je = +e.mass.je || 0; q = 'eigen'; }
  else if (g && PP_GF[g.k] && e.setup === g.setup) { [l, b, je] = PP_GF[g.k]; q = 'text'; }
  else {
    const m = [...t.matchAll(/(\d{1,3})(?:[.,]\d+)?\s*(?:m|meter)?\s*(?:×|x|\*|mal)\s*(\d{1,3})(?:[.,]\d+)?\s*(m\b|meter)?/gi)].find(m => +m[1] >= 5 && +m[2] >= 5 && +m[1] <= 120 && +m[2] <= 120 && (m[3] || /feld|quadrat|viereck|gasse|bahn|raute|größe|zone/i.test(t.slice(Math.max(0, m.index - 24), m.index)))), qd = /quadrat (?:von |mit )?(\d{1,2})\s*m/i.exec(t);
    if (m) { l = Math.max(+m[1], +m[2]); b = Math.min(+m[1], +m[2]); q = 'text'; } else if (qd) { l = b = +qd[1]; q = 'text'; }
  }
  if (!l) { const f = ppOrt(name, e.setup || '', je, S); if (f) { [l, b] = f; q = f[2] || 'text'; } }
  if (mat.g && !(e.mass && e.mass.l)) je = 0;
  if (!l) { const p = je && je <= n ? je : n, A = p * (PP_QM[bk] || 45), v = mat.g === 2 || frei ? 1.5 : 1.3; b = Math.max(8, Math.round(Math.sqrt(A / v))); l = Math.max(8, Math.round(A / b)); q = 'vorschlag'; if (frei) { flex = 1; je = 0; if (!mat.g && !mat.m) mat.g = 2; } }
  // Mehrere Felder nur, wenn genug Spieler da sind; große Tore gibt es nicht beliebig oft
  // Steht die Zahl der Felder im Text („4 Felder à 10x10“), gilt sie
  const fz = q !== 'eigen' && new RegExp(PP_N + ' (?:kleine |gleiche |große )?(?:felder|feldern|quadrate|rechtecke|bahnen)(?![a-zäöü])', 'i').exec(e.setup || '');
  const nf = fz && ppZahl(fz[1]) ? Math.min(8, ppZahl(fz[1])) : je && n >= 2 * je - 1 ? Math.max(1, Math.min(8, Math.round(n / je))) : 1; return { l: Math.min(l, S.l), b: Math.min(b, S.l), je, nf, q, flex, ...mat };
}
const ppUhr = (start, m) => { if (!/^\d\d:\d\d$/.test(start || '')) return `Min ${Math.round(m)}`; const [h, i] = start.split(':').map(Number), v = h * 60 + i + Math.round(m); return `${String(Math.floor(v / 60) % 24).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`; };
const ppAbRoh = (d, dd) => (dd.feld && dd.feld.ab) || ppSet().wt[d] || [{ z: 'ganz', m: 0 }];
function ppAb(roh, dur) { let s = 0; const o = []; roh.forEach((a, i) => { const e = i === roh.length - 1 ? Math.max(dur, s + 1) : Math.min(dur, s + Math.max(5, +a.m || 5)); if (e > s) o.push({ z: PP_Z[a.z] ? a.z : 'ganz', s, e }); s = e; }); return o; }
// Eingabe für ppLoesen: jede Übung ein Teil, Zeiten nacheinander, fehlende Minuten werden geschätzt
function ppEin(key, d, dd) {
  const S = ppSet(), F = dd.feld || {}, n = dayPlayers(dd), bl = dayBlocks(dd), alle = bl.flatMap(b => b.k === 'video' ? [] : (b.items || []).map(it => ({ b, it }))).filter(x => Store.get(x.it.id)), dur = trainingDur(dd), G = { akt: 15, uebung: 20, spiel: 30, abschluss: 25 };
  const ohne = alle.filter(x => !+x.it.min), rest = Math.max(ohne.length * 5, dur - bl.reduce((s, b) => s + blockMin(b), 0)), gw = ohne.reduce((s, x) => s + (G[x.b.k] || 15), 0) || 1, mz = new Map(), T = []; let t = 0;
  for (const b of bl) { const its = alle.filter(x => x.b === b); if (b.k === 'video') { t += +b.min || 0; continue; } const par = its.length === 2 && F.par && F.par[b.k], m = its.map(x => +x.it.min || Math.round(rest * (G[b.k] || 15) / gw)), sum = m.reduce((a, c) => a + c, 0);
    its.forEach((x, i) => { const e = Store.get(x.it.id); let k = b.k + ':' + x.it.id; const z = (mz.get(k) || 0) + 1; mz.set(k, z); if (z > 1) k += '#' + z; const sp = par ? Math.ceil(n / 2) : n, M = b.k === 'ath' ? { l: 20, b: 10, je: 0, nf: 1, q: 'vorschlag', flex: 0, g: 0, m: 0, ba: 0, lb: 0, hu: 0 } : ppMasse(e, b.k, sp), o = (F.mass || {})[k];
      T.push({ k, id: x.it.id, bk: b.k, n: b.k === 'ath' ? e.name : exName(e), who: [b.who, ...(b.co || [])].filter(Boolean), t0: t, t1: t + (par ? sum : m[i]), sp, ...M, ...(o ? { l: +o.l || M.l, b: +o.b || M.b, nf: +o.nf || M.nf, flex: 0, q: 'eigen' } : {}), pin: (F.pos || {})[k] || null, ...(par ? { par: 1 } : {}) }); if (!par) t += m[i]; });
    if (par) t += sum; }
  T.forEach((x, i) => { x.bu = 'ABCDEFGHIJKLMNOP'[i]; }); const ende = Math.max(dur, t); return { W: S.b, L: S.l, dur: ende, mob: S.mob, start: trainTime(key, d), n, ab: ppAb(ppAbRoh(d, dd), ende), teile: T };
}
const ppMerk = new Map();
const ppMemo = (k, f) => { if (!ppMerk.has(k)) { ppMerk.set(k, f()); if (ppMerk.size > 40) ppMerk.delete(ppMerk.keys().next().value); } return ppMerk.get(k); };
const ppSig = T => JSON.stringify(T.map(t => [t.k, t.t0, t.t1, t.sp, t.l, t.b, t.nf]));
// Der gültige Plan: eingefroren, wenn bestätigt oder festgehalten, sonst frisch gerechnet. alt = Training seitdem geändert
function ppPlan(key, d, dd) {
  const Q = ppEin(key, d, dd), date = D.add(D.fromKey(key), d - 1), f = (dd.feld || {}).fest; if (f && f.d === date && f.p) return { ...f.p, fest: 1, alt: f.sig !== ppSig(Q.teile) };
  return ppMemo(JSON.stringify(Q), () => { const r = ppLoesen(Q); return { ...Q, teile: r.teile.map(({ pin, ...t }) => ({ ...t, ...(pin ? { von: 1 } : {}) })) }; });
}
const ppDd = (key, d) => ((weekData(key).days || {})[d]) || {};
const ppFeld = (key, d, part) => { const f = { ...(ppDd(key, d).feld || {}), ...part }; for (const k of Object.keys(f)) if (f[k] === undefined || f[k] === null) delete f[k]; setDay(key, d, { feld: f }); };
const ppFest = (key, d) => { const dd = ppDd(key, d), { fest, alt, ...p } = ppPlan(key, d, { ...dd, feld: { ...(dd.feld || {}), fest: null } }); ppFeld(key, d, { fest: { d: D.add(D.fromKey(key), d - 1), sig: ppSig(ppEin(key, d, { ...dd, feld: { ...(dd.feld || {}), fest: null } }).teile), p: JSON.parse(JSON.stringify(p)) } }); };
const ppPins = P => Object.fromEntries(P.teile.filter(t => !t.offen).map(t => [t.k, { x: t.x, y: t.y, rot: t.rot, cols: t.cols, ...(t.s > 0 ? { u: 1 } : {}) }]));
const ppMassAlle = P => Object.fromEntries(P.teile.filter(t => t.klein || t.q === 'eigen').map(t => [t.k, { l: t.l, b: t.b, nf: t.nf }]));

// ───────── Anzeigen ─────────
const ppQm = t => Math.round(t.l * t.b / Math.max(1, t.je && t.nf * t.je <= t.sp ? t.je : t.sp / t.nf));
const ppArtOf = z => (PP_ART.find(a => a[2].includes(z)) || PP_ART[0]);
const ppAbText = P => P.ab.length === 1 ? PP_Z[P.ab[0].z][0] : P.ab.map(a => `${a.e - a.s}′ ${ppArtOf(a.z)[1].toLowerCase().replace(/^eine /, '').replace('ganzer platz', 'ganz')}`).join(', dann ').replace(/hälfte/g, 'Hälfte').replace(/drittel/g, 'Drittel');
const ppKurz = P => { const o = P.teile.filter(t => t.offen), u = ppUmbau(P), k = ppKonflikte(P); return k.length ? ['rot', 'Zwei Felder überschneiden sich'] .map((x, i) => i && k.some(q => !q[1]) ? 'Ein Feld liegt außerhalb der freien Fläche' : x) : o.length ? ['rot', `${o.map(t => tphOf(t.bk).l).join(' und ')} ${o.length > 1 ? 'passen' : 'passt'} nicht auf den Platz`] : u.length ? ['um', `${cap(u.length, 'Umbau', 'Umbauten')}: ${u.map(x => x.auf.map(q => tphOf(P.teile.find(t => t.k === q).bk).l).join(', ') + ' ab ' + ppUhr(P.start, x.s)).join(' · ')}`] : ['ok', 'Alles steht zum Start, kein Umbau']; };
// Ansicht: nur der genutzte Teil des Platzes plus Rand, damit die Felder auf dem Handy groß genug sind
function ppBlick(P) { let a = P.L, b = 0; for (const x of P.ab) for (const r of ppRects(x.z, P.W, P.L)) { a = Math.min(a, r[1]); b = Math.max(b, r[3]); } for (const t of P.teile) if (!t.offen) { a = Math.min(a, t.y); b = Math.max(b, t.y + t.h); } return [Math.max(0, a - (a ? 8 : 0)), Math.min(P.L, b + (b < P.L ? 8 : 0))]; }
function ppFelder(t) { const o = []; for (let i = 0; i < t.nf; i++) o.push([(i % t.cols) * (t.fw + PP_FUGE), Math.floor(i / t.cols) * (t.fh + PP_FUGE)]); return o; }
// Tore eines Feldes: [x, y, Breite, Höhe] relativ zum Feld; Minitore verteilt auf die beiden Enden
function ppTorRects(t) {
  const o = [], q = t.rot, br = q ? t.fh : t.fw, la = q ? t.fw : t.fh, tor = (ende, mitte, b) => { const e = ende ? la : -1.3; o.push(q ? [e, mitte - b / 2, 1.3, b] : [mitte - b / 2, e, b, 1.3]); };
  if (t.g >= 2) { tor(0, br / 2, 7.3); tor(1, br / 2, 7.3); } else if (t.g) tor(t.tor && (t.tor.ziel === 'u' || t.tor.ziel === 'r') ? 1 : 0, br / 2, 7.3);
  if (t.m) { const einer = t.g === 1, gegen = t.tor && (t.tor.ziel === 'u' || t.tor.ziel === 'r') ? 0 : 1, oben = einer ? 0 : Math.ceil(t.m / 2), unten = t.m - oben; for (let i = 0; i < oben; i++) tor(0, br * (i + .5) / oben, 2.4); for (let i = 0; i < unten; i++) tor(einer ? gegen : 1, br * (i + .5) / unten, 2.4); }
  return o;
}
function ppSvg(P, t = 0, { sel = '', mini = false } = {}) {
  const { W, L } = P, [y0, y1] = ppBlick(P), R = mini ? 1 : 3, frei = ppZone(P, t, t + .001), bad = new Set(ppKonflikte(P).flat()), li = `fill="none" stroke="#ffffff" stroke-opacity=".55" stroke-width=".35"`, m = W / 2;
  const straf = (y, r) => `<rect x="${m - 20.15}" y="${r ? y - 16.5 : y}" width="40.3" height="16.5" ${li}/><rect x="${m - 9.15}" y="${r ? y - 5.5 : y}" width="18.3" height="5.5" ${li}/><rect x="${m - 3.65}" y="${r ? y : y - 2}" width="7.3" height="2" fill="#ffffff66" stroke="#fff" stroke-width=".3"/>`;
  let zu = ''; if (frei.length) { const st = [...frei].sort((a, b) => a[1] - b[1]); let y = 0; for (const r of [...st, [0, L, W, L]]) { if (r[1] > y) zu += `<rect x="0" y="${y}" width="${W}" height="${r[1] - y}" fill="#10231a" fill-opacity=".62"/>`; y = Math.max(y, r[3]); } }
  let s = `<svg class="pps${mini ? ' mini' : ''}" style="--q:${((W + 2 * R) / (y1 - y0 + 2 * R)).toFixed(3)}" viewBox="${-R} ${y0 - R} ${W + 2 * R} ${y1 - y0 + 2 * R}" role="img" aria-label="Platzplan ${esc(ppUhr(P.start, t))}: ${esc(P.teile.filter(x => !x.offen && x.s <= t && x.t1 > t).map(x => x.n).join(', '))}"><rect x="${-R}" y="${y0 - R}" width="${W + 2 * R}" height="${y1 - y0 + 2 * R}" fill="#2c7a4b"/>${Array.from({ length: Math.ceil(L / 10) }, (_, i) => i % 2 ? '' : `<rect x="0" y="${i * L / 10}" width="${W}" height="${L / 10}" fill="#ffffff" fill-opacity=".05"/>`).join('')}<rect x="0" y="0" width="${W}" height="${L}" ${li}/><line x1="0" x2="${W}" y1="${L / 2}" y2="${L / 2}" ${li}/><circle cx="${m}" cy="${L / 2}" r="9.15" ${li}/>${straf(0)}${straf(L, 1)}${zu}${P.ab.some(a => a.z === 'hh' && a.s <= t && a.e > t) ? `<line x1="0" x2="${W}" y1="${L / 2}" y2="${L / 2}" stroke="#ffd166" stroke-width=".6" stroke-dasharray="2 1.4"/>` : ''}`;
  for (const x of [...P.teile].sort((a, b) => b.w * b.h - a.w * a.h)) { if (x.offen || x.s > t || x.t1 <= t) continue; const hf = ppFarbe(x.bk), c = PP_F[hf], r = bad.has(x.k), dunkel = hf === 'schwarz', kl = Math.min(x.w, x.h) < 9;
    s += `<g class="ppb${sel === x.k ? ' sel' : ''}${r ? ' bad' : ''}" data-ab="${esc(x.k)}" data-a="ppSel" data-k="${esc(x.k)}" transform="translate(${x.x} ${x.y})"><rect class="pph" x="-1" y="-1" width="${x.w + 2}" height="${x.h + 2}" fill="#000" fill-opacity="0"/>`;
    for (const [fx, fy] of ppFelder(x)) { s += `<g transform="translate(${fx} ${fy})"><rect class="ppf" width="${x.fw}" height="${x.fh}" fill="${c}" fill-opacity="${dunkel ? .5 : .34}" stroke="${r ? '#ff2d2d' : c}" stroke-width="${r ? 1.1 : .55}"/>`; if (!mini) s += [[0, 0], [x.fw, 0], [0, x.fh], [x.fw, x.fh]].map(([a, b]) => `<circle cx="${a}" cy="${b}" r=".85" fill="${c}" stroke="#16211a" stroke-width=".2"/>`).join('') + ppTorRects(x).map(q => `<rect x="${q[0]}" y="${q[1]}" width="${q[2]}" height="${q[3]}" fill="#fff" stroke="#16211a" stroke-width=".25"/>`).join(''); s += '</g>'; }
    const cx = x.w / 2, cy = x.h / 2, z = mini ? 5.2 : 3.1; s += `<circle cx="${cx}" cy="${cy - (kl || mini ? 0 : 1.6)}" r="${z}" fill="${c}" stroke="#16211a" stroke-width=".3"/><text x="${cx}" y="${cy - (kl || mini ? 0 : 1.6) + z * .37}" text-anchor="middle" font-size="${z * 1.12}" font-weight="800" fill="${dunkel ? '#fff' : '#16211a'}">${x.bu}</text>${mini || kl || x.w < 13 ? '' : `<text class="ppm" x="${cx}" y="${cy + 5.4}" text-anchor="middle" font-size="3" font-weight="750">${x.nf > 1 ? x.nf + '× ' : ''}${x.l} × ${x.b} m</text>`}</g>`; }
  return s + '</svg>';
}
// Zeitpunkte, zu denen sich das Bild ändert: Start, jeder Umbau, jeder Wechsel der Platzgröße
const ppBilder = P => { const m = new Map([[0, 'Start']]); for (const a of P.ab.slice(1)) m.set(a.s, 'Platz'); for (const u of ppUmbau(P)) m.set(u.s, 'Umbau'); return [...m].sort((a, b) => a[0] - b[0]); };
const ppBadge = t => `<i class="ppl" style="--c:${PP_F[ppFarbe(t.bk)]}${ppFarbe(t.bk) === 'schwarz' ? ';--t:#fff' : ''}">${t.bu}</i>`;
const ppSchr = m => Math.round(m * ppSet().schritt / 16.5);
const ppNr = (P, k) => P.teile.find(t => t.k === k), ppNam = t => `${t.bu} (${tphOf(t.bk).l})`;
const ppUnd = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' und ' + l[l.length - 1] : l[0] || '';
function ppUmText(P, u) {
  const N = l => l.map(k => ppNr(P, k)), lauf = P.teile.filter(t => t.t0 <= u.s && t.t1 > u.s && !u.auf.includes(t.k))[0], ende = P.teile.filter(t => t.t1 === u.s)[0], weg = N(u.ab), frueh = weg.filter(t => t.t1 < u.s), jetzt = weg.filter(t => t.t1 >= u.s), im = t => tphOf(t.bk).l, auf = N(u.auf), mob = auf.reduce((n, t) => n + (t.tor ? t.tor.mob : 0), 0), mini = auf.reduce((n, t) => n + t.m * t.nf, 0);
  // Was früher fertig ist, kann schon vorher weg: dann bleibt beim Umbau selbst weniger zu tun
  const dafuer = !weg.length ? P.ab.some(a => a.s === u.s && a.s) ? 'Der Platz dafür wird erst dann frei' : 'Der Platz dafür ist dann schon leer' : [frueh.length ? `${ppUnd(frueh.map(t => t.bu))} schon ab ${ppUhr(P.start, Math.max(...frueh.map(t => t.t1)))} einsammeln` : '', jetzt.length ? `${frueh.length ? 'dann' : 'Dafür'} ${ppUnd(jetzt.map(ppNam))} abräumen` : ''].filter(Boolean).join(', ');
  return { zeit: u.bis > u.s ? `${ppUhr(P.start, u.s)} bis ${ppUhr(P.start, u.bis)}` : ppUhr(P.start, u.s), was: `${ppUnd(auf.map(ppNam))} aufbauen`, wann: u.bis > u.s && lauf ? `Zeit dafür: während ${lauf.bu} (${im(lauf)}) läuft` : `Zeit dafür: Trinkpause${ende ? ` nach ${ende.bu} (${im(ende)})` : ''}`,
    dafuer, dazu: [...new Set(auf.map(t => ppFarbe(t.bk)))].map(c => `${auf.filter(t => ppFarbe(t.bk) === c).reduce((n, t) => n + ppHu(t), 0)} Hütchen ${c}`).concat(mob ? `${cap(mob, 'großes Tor', 'große Tore')} zu zweit umstellen` : '', mini ? cap(mini, 'Minitor', 'Minitore') + ' stellen' : '', u.bleibt ? `${cap(u.bleibt, 'Hütchen kann', 'Hütchen können')} stehen bleiben` : '').filter(Boolean).join(', ') };
}
const ppUmSatz = q => `${q.dafuer}. ${q.wann}.${q.dazu ? ` ${q.dazu[0].toUpperCase() + q.dazu.slice(1)}.` : ''}`;
// Zeile im Trainings-Pop-up
function ppZeile(key, d, dd) {
  d = +d; const P = ppPlan(key, d, dd); if (!P.teile.length) return ''; const [c, t] = ppKurz(P);
  return `<div class="sub"><span class="grow">Platz</span></div><button class="ppz ${c}" data-a="ppOpen" data-week="${key}" data-day="${d}">${ppSvg(P, 0, { mini: true })}<span class="grow"><b>${esc(ppAbText(P))}</b><small>${esc(P.fest && P.alt ? 'Training geändert, Aufbau prüfen' : t)}</small>${P.fest && !P.alt ? '<em>✓ festgehalten</em>' : ''}</span>${icon('chev', 'chev')}</button>`;
}
function ppAbWahl(key, d, dd, P) {
  const roh = ppAbRoh(d, dd), ste = ppSet().wt[d], wie = sameJson(roh, ste || [{ z: 'ganz', m: 0 }]), a = `data-week="${key}" data-day="${d}"`;
  return `<div class="ppab">${roh.map((x, i) => { const A = ppArtOf(x.z), last = i === roh.length - 1; return `<div class="ppa">${roh.length > 1 ? `<div class="ppa-h"><b>${ppUhr(P.start, (P.ab[i] || {}).s || 0)}</b>${last ? '<span>bis zum Ende</span>' : `<span class="stepper smini"><button data-a="ppMin" data-i="${i}" data-d="-5" aria-label="Kürzer">−</button><b>${x.m}′</b><button data-a="ppMin" data-i="${i}" data-d="5" aria-label="Länger">+</button></span>`}<button class="iconbtn x" data-a="ppAbWeg" data-i="${i}" aria-label="Zeitabschnitt entfernen">×</button></div>` : ''}
    <div class="att-chips">${PP_ART.map(o => `<button class="attc pk ${o[0] === A[0] ? 'on' : ''}" data-a="ppArt" data-i="${i}" data-v="${o[2][0]}">${o[1]}</button>`).join('')}</div>${A[2].length > 1 ? `<div class="seg pps2">${A[2].map(z => `<button class="${z === x.z ? 'on' : ''}" data-a="ppArt" data-i="${i}" data-v="${z}">${esc(PP_Z[z][0].split(' ').pop().replace(/^./, c => c.toUpperCase()))}</button>`).join('')}</div>` : ''}</div>`; }).join('')}
    <div class="ppx">${roh.length < 4 ? `<button class="link" data-a="ppAbNeu" ${a}>+ Zeitabschnitt</button>` : ''}${roh.length === 1 ? `<button class="link" data-a="ppDrittel" ${a}>⅓ ganz, dann Hälfte</button>` : ''}${!wie && canEdit('setting') ? `<button class="link" data-a="ppStd" ${a}>Immer ${WD[d].toLowerCase()}s so</button>` : ''}</div></div>`;
}
function ppMehr(P, t) {
  const auto = t.q !== 'eigen', warte = t.je ? t.sp - t.je * t.nf : 0, st = (f, v, l) => `<div><span>${l}</span><span class="stepper smini"><button data-a="ppMass" data-f="${f}" data-d="-1" aria-label="${l} kleiner">−</button><b>${v}</b><button data-a="ppMass" data-f="${f}" data-d="1" aria-label="${l} größer">+</button></span></div>`;
  return `<div class="ppe"><div class="ppe-h">${ppBadge(t)}<b class="grow ell">${esc(t.n)}</b><button class="iconbtn" data-a="ppSel" data-k="${esc(t.k)}" aria-label="Schließen">${icon('x')}</button></div><div class="ppe-r">${st('l', t.l + ' m', 'Länge')}${st('b', t.b + ' m', 'Breite')}${st('nf', t.nf, 'Felder')}</div>
    <p>${ppSchr(t.l)} × ${ppSchr(t.b)} Schritte · ${ppQm(t)} m² je Spieler${t.klein ? ' · verkleinert, damit alles passt' : ''}<br>${auto ? { text: 'Maße aus dem Aufbautext der Übung', vorschlag: 'Vorschlag aus Spielerzahl und Trainingsteil (Trainerwissen)' }[t.q] || '' : 'Maße von dir'}${warte >= 3 ? `. ${warte} Spieler warten jeweils` : ''}</p>
    <div class="ppx">${t.offen ? '' : '<button class="btn sm" data-a="ppDreh">Drehen</button>'}${t.bk === 'ath' ? '' : '<button class="btn sm" data-a="ppImmer">Für diese Übung merken</button>'}<button class="btn sm" data-a="ppStdMass">Zurück auf Vorschlag</button></div></div>`;
}
function ppSheet(key, d, neu) {
  d = +d; const dd = ppDd(key, d), P = ppPlan(key, d, dd), U = UI.pp && UI.pp.key === key && UI.pp.d === d && !neu ? UI.pp : (UI.pp = { key, d, t: 0, sel: '', ab: 0 }), a = `data-week="${key}" data-day="${d}"`, B = ppBilder(P); if (!B.some(b => b[0] === U.t)) U.t = 0;
  const um = ppUmbau(P), kf = ppKonflikte(P), [c, kurz] = ppKurz(P), Q = P.fest ? null : { ...ppEin(key, d, dd), um: P.teile.filter(t => t.s > 0).length, of: P.teile.filter(t => t.offen).length }, tipps = []; UI.pp.P = P;
  // Vorschläge brauchen mehrere Rechnungen: erst das Bild zeigen, dann nachreichen
  let spaeter = null; const tipp = (k, f) => { if (ppMerk.has(k)) return ppMerk.get(k); spaeter = spaeter || (() => ppMemo(k, f)); return undefined; };
  if (Q) { const hat = Object.keys((dd.feld || {}).pos || {}).length; for (const t of P.teile.filter(t => t.offen)) tipps.push([t, tipp('o' + t.k + JSON.stringify(Q), () => ppTipp(Q, t.k, 'offen')), 1]); if (!Q.of && Q.um && !hat) for (const t of P.teile.filter(t => t.s > 0 || t.l * t.b > 1000).slice(0, 3)) { const x = tipp('u' + t.k + JSON.stringify(Q), () => ppTipp(Q, t.k, 'um')); if (x === undefined) break; if (x) { tipps.push([t, x, 0]); break; } } }
  let h = `${neu ? '<div class="ppok">✓ Training bestätigt. So steht der Aufbau.</div>' : ''}<button class="ppart" data-a="ppAbAuf" aria-expanded="${!!U.ab}"><span class="grow"><small>Platz am ${WD[d]}</small><b>${esc(ppAbText(P))}</b></span>${P.fest ? '' : `<span class="link">${U.ab ? 'Fertig' : 'Ändern'}</span>`}</button>${U.ab && !P.fest ? ppAbWahl(key, d, dd, P) : ''}`;
  if (P.fest && P.alt) h += `<div class="ppw">Das Training hat sich geändert, der Aufbau ist noch der alte.<div class="ppx"><button class="btn sm primary" data-a="ppNeuFest" ${a}>Aufbau neu rechnen</button></div></div>`;
  h += `<div class="ppst ${c}">${esc(kurz)}</div>`;
  const tn = Math.max(0, ...P.teile.filter(t => !t.offen).map(x => P.teile.filter(t => !t.offen && t.s <= x.s && t.t1 > x.s).reduce((n, t) => n + t.tor.mob, 0)));
  if (tn > ppSet().mob) h += `<div class="ppw">Dafür braucht ihr ${tn} bewegliche große Tore, eingetragen ${ppSet().mob === 1 ? 'ist 1' : `sind ${ppSet().mob}`}. Idee: ein Feld kleiner.</div>`;
  if (B.length > 1) h += `<div class="seg ppt">${B.map(([t, l]) => `<button class="${t === U.t ? 'on' : ''}" data-a="ppT" data-t="${t}">${l === 'Start' ? 'Start' : l === 'Platz' ? 'Platzwechsel' : 'Umbau'}<small>${ppUhr(P.start, t)}</small></button>`).join('')}</div>`;
  h += `<div class="ppbild ${P.fest ? 'fest' : ''}">${ppSet().oben ? `<span class="ppo">Oben: ${esc(ppSet().oben)}</span>` : ''}<div id="pp-svg">${ppSvg(P, U.t, { sel: U.sel })}</div></div>${U.sel && !P.fest && ppNr(P, U.sel) ? ppMehr(P, ppNr(P, U.sel)) : P.fest ? '' : ''}`; let m = '';
  for (const [x, y] of kf.slice(0, 2)) { const A = ppNr(P, x), Bb = y && ppNr(P, y), sp = Bb && (A.t0 >= Bb.t1 ? A : Bb.t0 >= A.t1 ? Bb : null); h += `<div class="ppw">${y ? `${esc(ppNam(A))} und ${esc(ppNam(Bb))} überschneiden sich.` : `${esc(ppNam(A))} liegt nicht ganz auf der Fläche, die ihr zu der Zeit habt.`}${P.fest ? '' : `<div class="ppx">${sp ? `<button class="btn sm" data-a="ppUm" data-k="${esc(sp.k)}">${sp.bu} später aufbauen</button>` : ''}<button class="btn sm" data-a="ppNeu" ${a}>Neu anordnen</button></div>`}</div>`; }
  for (const [t, x, of] of tipps) { const z = `<div class="ppw">${of ? `<b>${esc(ppNam(t))}</b> mit ${t.nf > 1 ? t.nf + ' × ' : ''}${t.l} × ${t.b} m passt zu der Zeit nicht auf den Platz.` : `Idee: Mit ${x.l} × ${x.b} statt ${t.l} × ${t.b} m bei ${esc(ppNam(t))} fällt ein Umbau weg.`}${x ? `<div class="ppx"><button class="btn sm ${of ? 'primary' : ''}" data-a="ppTippJa" data-k="${esc(t.k)}" data-l="${x.l}" data-b="${x.b}">${of ? `Auf ${x.l} × ${x.b} m verkleinern` : 'So machen'}</button><span class="tiny mute">${ppQm({ ...t, l: x.l, b: x.b })} m² je Spieler statt ${ppQm(t)}</span></div>` : x === undefined ? ' Vorschlag wird gerechnet …' : of ? ' Andere Übung wählen oder mehr Platz angeben.' : ''}</div>`; if (of) h += z; else m += z; }
  if (um.length) m += um.map(u => { const x = ppUmText(P, u); return `<div class="ppu"><b>${x.zeit}</b><div><b>${esc(x.was)}</b><span>${esc(ppUmSatz(x))}</span></div></div>`; }).join('');
  m += `<div class="card list ppli">${P.teile.map(t => `<div class="li ${U.sel === t.k ? 'on' : ''}" data-a="ppSel" data-k="${esc(t.k)}">${ppBadge(t)}<div class="grow"><div class="t">${esc(t.n)}</div><div class="s">${esc(tphOf(t.bk).l)} · ${ppUhr(P.start, t.t0)}–${ppUhr(P.start, t.t1)}</div></div><div class="ppd"><b>${t.nf > 1 ? t.nf + '× ' : ''}${t.l} × ${t.b} m</b><small>${t.bk === 'ath' ? '' : ppQm(t) + ' m² je Spieler'}</small></div></div>`).join('')}</div>`;
  const zwei = [...new Set(P.teile.map(t => t.bk))].filter(bk => P.teile.filter(t => t.bk === bk).length === 2); if (!P.fest) m += zwei.map(bk => `<label class="toggle ppg"><input type="checkbox" data-a="ppPar" data-k="${bk}" ${((dd.feld || {}).par || {})[bk] ? 'checked' : ''}>${esc(tphOf(bk).l)}: beide Übungen gleichzeitig, zwei Gruppen</label>`).join('');
  m += `<div class="ppx pplk">${!P.fest && Object.keys((dd.feld || {}).pos || {}).length ? `<button class="link" data-a="ppNeu" ${a}>Neu anordnen</button>` : ''}${canEdit('setting') ? '<button class="link" data-a="ppSet">Platzmaße und Tore</button>' : ''}</div>${P.fest ? '' : `<p class="tiny mute">Zum Vergleich: In einer Studie brauchten U15 und U16 etwa 230 m² je Feldspieler, um so viel zu laufen wie im Spiel.</p>`}`;
  h += mehr('pp', 'Mehr', m, `Maße${um.length ? ' und Umbau' : ''}${P.fest ? '' : '. Felder lassen sich antippen und schieben'}`);
  Sheet.open('Platzplan', h, `<button class="btn" data-a="${P.fest ? 'ppLos' : 'ppHalt'}" ${a}>${P.fest ? 'Ändern' : 'Festhalten'}</button><button class="btn primary" data-a="ppZettel" ${a}>Trainingszettel</button>`, el => { const b = $('#pp-svg', el); b && b.addEventListener('touchmove', e => { if (ppZug.an) e.preventDefault(); }, { passive: false }); });
  if (spaeter) setTimeout(() => { if (UI.pp !== U || ppZug.an || $('#sheet').hidden || !$('#pp-svg')) return; spaeter(); ppSheet(key, d); }, 80);
}
const ppNeuMalen = () => { render(); ppSheet(UI.pp.key, UI.pp.d); };
const ppAendern = part => { const { key, d } = UI.pp; if (UI.pp.P.fest) return toast('Erst unten auf „Ändern“ tippen'); ppFeld(key, d, part); ppNeuMalen(); };
const ppAbSetzen = ab => { const { key, d } = UI.pp, S = Store.data('setting:platz') || {}, alt = (S.wt || {})[d], P = { ab, pos: null };
  // Beim ersten Mal ist das gleich der übliche Platz für diesen Wochentag, danach gilt eine Änderung nur für diesen Tag
  if (!alt && canEdit('setting')) { Store.put('setting:platz', 'setting', { ...S, wt: { ...(S.wt || {}), [d]: ab } }); P.ab = null; toast(`Gemerkt für jeden ${WD[d]}`); } else if (sameJson(ab, alt)) P.ab = null; ppAendern(P); };
const ppRohKopie = () => JSON.parse(JSON.stringify(ppAbRoh(UI.pp.d, ppDd(UI.pp.key, UI.pp.d))));

// ── Schieben mit dem Finger ──
const ppZug = { an: null };
document.addEventListener('pointerdown', e => {
  const g = e.target.closest && e.target.closest('#pp-svg [data-ab]'); if (!g || !UI.pp || UI.pp.P.fest || e.button || (e.pointerType === 'touch' && UI.pp.sel !== g.dataset.ab)) return; const t = ppNr(UI.pp.P, g.dataset.ab), m = g.ownerSVGElement.getScreenCTM(); if (!t || !m) return;
  ppZug.an = { g, t, k: m.a, x: e.clientX, y: e.clientY, nx: t.x, ny: t.y, id: e.pointerId, weit: false }; try { g.setPointerCapture(e.pointerId); } catch (_) { }
});
document.addEventListener('pointermove', e => {
  const z = ppZug.an; if (!z || e.pointerId !== z.id) return; const P = UI.pp.P, dx = (e.clientX - z.x) / z.k, dy = (e.clientY - z.y) / z.k; if (!z.weit && Math.hypot(e.clientX - z.x, e.clientY - z.y) < 6) return; z.weit = true;
  const nx = Math.max(0, Math.min(P.W - z.t.w, Math.round(z.t.x + dx))), ny = Math.max(0, Math.min(P.L - z.t.h, Math.round(z.t.y + dy))); if (nx === z.nx && ny === z.ny) return; z.nx = nx; z.ny = ny;
  z.g.setAttribute('transform', `translate(${nx} ${ny})`); const bad = new Set(ppKonflikte({ ...P, teile: P.teile.map(t => t.k === z.t.k ? { ...t, x: nx, y: ny } : t) }).flat());
  document.querySelectorAll('#pp-svg [data-ab]').forEach(g => { const an = bad.has(g.dataset.ab); g.classList.toggle('bad', an); g.querySelectorAll('.ppf').forEach(r => { r.setAttribute('stroke', an ? '#ff2d2d' : PP_F[ppFarbe(ppNr(P, g.dataset.ab).bk)]); r.setAttribute('stroke-width', an ? 1.1 : .55); }); });
});
const ppLoslassen = e => { const z = ppZug.an; if (!z || e.pointerId !== z.id) return; ppZug.an = null; if (!z.weit) return; ppZug.ruhe = Date.now(); const P = UI.pp.P; if (e.type === 'pointercancel' || (z.nx === z.t.x && z.ny === z.t.y)) return ppSheet(UI.pp.key, UI.pp.d); ppAendern({ pos: { ...ppPins(P), [z.t.k]: { ...ppPins(P)[z.t.k], x: z.nx, y: z.ny } }, mass: { ...((ppDd(UI.pp.key, UI.pp.d).feld || {}).mass || {}), ...ppMassAlle(P) } }); };
document.addEventListener('pointerup', ppLoslassen); document.addEventListener('pointercancel', ppLoslassen);
document.addEventListener('change', e => { if (e.target.dataset.a !== 'ppPar') return; ppAendern({ par: { ...((ppDd(UI.pp.key, UI.pp.d).feld || {}).par || {}), [e.target.dataset.k]: e.target.checked ? 1 : 0 }, pos: null }); });

// ── Maße an der Übung selbst (Übungs-Fenster) ──
const ppBk = e => (e.tphases || [])[0] || (e.gf && gfOf(e.gf) ? gfOf(e.gf).t : 'uebung');
const ppUebung = e => { const n = setting().exPlayers || 16, m = { ...ppMasse(e, ppBk(e), n), sp: n }; return `<button class="ppue" data-a="ppUeb" data-id="${esc(e.id)}">${icon('feld')}<span class="grow"><small>Feld bei ${n} Spielern${m.q === 'vorschlag' ? ' · Vorschlag' : ''}</small><b>${m.nf > 1 ? m.nf + ' × ' : ''}${m.l} × ${m.b} m</b></span><small>${ppQm(m)} m² je Spieler</small>${icon('chev', 'chev')}</button>`; };

// ───────── Für die Rückseite des Trainingszettels (module/zettel.js) ─────────
const ppHu = t => Math.max(t.nf * 2 * (Math.max(1, Math.ceil(t.fw / 15)) + Math.max(1, Math.ceil(t.fh / 15))), (t.hu || 0) * (t.hu && t.je ? t.nf : 1)); // Ecken, bei langen Linien alle 15 m eins dazu
// Was muss mit: je Farbe die meisten Hütchen, die gleichzeitig stehen
function ppPacken(P) {
  const da = P.teile.filter(t => !t.offen), z = [0, ...da.map(t => t.s)], mx = f => Math.max(0, ...z.map(s => da.filter(t => t.s <= s && t.t1 > s).reduce((n, t) => n + f(t), 0))), hu = {}, o = []; for (const c of [...new Set(da.map(t => ppFarbe(t.bk)))]) hu[c] = mx(t => ppFarbe(t.bk) === c ? ppHu(t) : 0);
  const all = Store.all('material').filter(m => m.grp === 'Hütchen'), gez = all.some(m => +m.have); for (const [c, n] of Object.entries(hu)) { const m = all.filter(m => m.name.toLowerCase().includes(c)), h = gez && m.length ? m.reduce((s, x) => s + matUse(x), 0) : null; o.push({ n, l: `Hütchen ${c}`, c, da: h }); }
  const mob = mx(t => t.tor ? t.tor.mob : 0), mini = mx(t => t.m * t.nf), ba = Math.max(0, ...da.map(t => t.ba < 0 ? P.n : t.ba)), lb = Math.max(0, ...da.map(t => t.lb < 0 ? Math.floor(P.n / 2) : t.lb)); if (mini) o.push({ n: mini, l: 'Minitore' }); if (mob) o.push({ n: mob, l: 'bewegliche große Tore', da: P.mob }); if (ba) o.push({ n: ba, l: 'Bälle' }); if (lb) o.push({ n: lb, l: 'Leibchen' }); return o;
}
// Aufbau auf zwei Trainer verteilen: gleich viel Arbeit, der eigene Block zählt extra, kurze Wege. Die Aktivierung kommt zuletzt dran, dort stehen die Spieler zuerst
function ppTeilen(P, wer) {
  const T = P.teile.filter(t => !t.offen && t.s === 0), last = t => ppHu(t) + 4 * t.m * t.nf + 4, ord = l => { const r = [...l].sort((a, b) => b.t0 - a.t0); return r; }; if (wer.length < 2 || T.length < 2) return [{ w: wer[0] ? wer[0].n : '', l: ord(T) }];
  let best = null; for (let m = 0; m < 1 << T.length; m++) { const A = T.filter((_, i) => m >> i & 1), B = T.filter((_, i) => !(m >> i & 1)); if (!A.length || !B.length) continue; const sum = l => l.reduce((s, t) => s + last(t), 0), weg = l => { const r = ord(l); return r.slice(1).reduce((s, t, i) => s + ppWeg(t, r[i]), 0); }, fremd = (l, x) => l.filter(t => t.who.length && wer[x].id && !t.who.includes(wer[x].id)).length, c = Math.abs(sum(A) - sum(B)) + .3 * (weg(A) + weg(B)) + 6 * (fremd(A, 0) + fremd(B, 1)); if (!best || c < best.c) best = { c, A, B }; }
  return [{ w: wer[0].n, l: ord(best.A) }, { w: wer[1].n, l: ord(best.B) }];
}
const ppWer = (d, dd) => { const da = trainerDa(d, dd), cs = coaches(); return da.length ? da.slice(0, 2).map(x => ({ id: x.id, n: firstName(x.id) })) : cs.length > 1 || +dd.coaches > 1 ? [{ id: '', n: 'Trainer 1' }, { id: '', n: 'Trainer 2' }] : [{ id: '', n: '' }]; };
// Wo steht die erste Ecke? Immer von der nächsten Seitenlinie und Torlinie aus, das kann man abschreiten
function ppEck(P, t) { const re = t.x + t.w / 2 > P.W / 2 && t.x > 0, un = t.y + t.h / 2 > P.L / 2, dx = re ? P.W - t.x - t.w : t.x, dy = un ? P.L - t.y - t.h : t.y, mi = Math.min(Math.abs(P.L / 2 - t.y), Math.abs(t.y + t.h - P.L / 2)), q = dy > 20 && mi < dy, y = q ? mi : dy;
  return { txt: `${dx ? `${dx} m (${ppSchr(dx)}) von der ${re ? 'rechten' : 'linken'} Seitenlinie` : `auf der ${re ? 'rechten' : 'linken'} Seitenlinie`}, ${y ? `${y} m (${ppSchr(y)}) von der ${q ? 'Mittellinie' : 'Torlinie ' + (un ? 'unten' : 'oben')}` : q ? 'auf der Mittellinie' : 'auf der Torlinie ' + (un ? 'unten' : 'oben')}` }; }
function ppSkizze(b, P, t, X, Y, br, ho) {
  const [y0, y1] = ppBlick(P), k = Math.min(br / P.W, ho / (y1 - y0)), w = P.W * k, h = (y1 - y0) * k, ox = X + (br - w) / 2, px = v => ox + v * k, py = v => Y + (v - y0) * k, gr = '#a9cdb6', cl = v => Math.max(Y, Math.min(Y + h, v)); b.r(ox, Y, w, h, '#e6f3ea', 0, '#7fae90', 1);
  const re = (x, y, W, H, f, c, lw) => { const a = cl(py(y)), z = cl(py(y + H)); if (z > a) b.r(px(x), a, W * k, z - a, f, 0, c, lw); }; for (const [y, H] of [[0, 16.5], [P.L - 16.5, 16.5]]) re(P.W / 2 - 20.15, y, 40.3, H, '', gr, .7); if (P.L / 2 >= y0 && P.L / 2 <= y1) b.l(px(0), py(P.L / 2), px(P.W), py(P.L / 2), gr, .9); if (y0 === 0) b.r(px(P.W / 2 - 3.65), Y - 3, 7.3 * k, 3, '#4b5563'); if (y1 === P.L) b.r(px(P.W / 2 - 3.65), Y + h, 7.3 * k, 3, '#4b5563');
  const fr = ppZone(P, t, t + .001).sort((p, q) => p[1] - q[1]); let y = y0; for (const r of [...fr, [0, y1, P.W, y1]]) { if (r[1] > y) { re(0, y, P.W, r[1] - y, '#c9cfcb', '', 0); if ((r[1] - y) * k > 14) b.t(px(P.W / 2), py((y + r[1]) / 2) + 3, 'nicht frei', 'h', 8, '#555b57', 'c'); } y = Math.max(y, r[3]); }
  const hell = { gelb: '#ffe9a0', blau: '#bcd9ff', 'weiß': '#ffffff', rot: '#ffc9c4', schwarz: '#c8c8d0' }; for (const x of P.teile) { if (x.offen || x.s > t || x.t1 <= t) continue; const c = ppFarbe(x.bk);
    for (const [fx, fy] of ppFelder(x)) { b.r(px(x.x + fx), py(x.y + fy), x.fw * k, x.fh * k, hell[c], 0, '#2b2b35', .9); for (const q of ppTorRects(x)) b.r(px(x.x + fx + q[0]), py(x.y + fy + q[1]), Math.max(1.6, q[2] * k), Math.max(1.6, q[3] * k), '#1f1b33'); for (const [a, e] of [[0, 0], [x.fw, 0], [0, x.fh], [x.fw, x.fh]]) b.r(px(x.x + fx + a) - 1.7, py(x.y + fy + e) - 1.7, 3.4, 3.4, PP_F[c], 1.7, '#2b2b35', .6); }
    const cx = px(x.x + x.w / 2), cy = py(x.y + x.h / 2), gro = Math.min(x.w, x.h) * k > 34; b.r(cx - 8, cy - (gro ? 13 : 8), 16, 16, '#1f1b33', 8).t(cx, cy + (gro ? -1 : 4), x.bu, 'hb', 11, '#ffffff', 'c'); if (gro && paBreit(`${x.l} × ${x.b} m`, 'hb', 8) < x.w * k - 4) b.t(cx, cy + 14, `${x.l} × ${x.b} m`, 'hb', 8, PA.ink, 'c', x.w * k - 4); }
  return h;
}
// Nächstes geplantes Training für die Seite „Papiere“
const ppNaechst = () => { for (let i = 0; i < 14; i++) { const t = trainingOn(D.add(D.today(), i)); if (t && !t.dd.cancelled && trainingPlanned(t.dd) && ppEin(t.key, t.wd, t.dd).teile.length) return `${t.key}|${t.wd}`; } return ''; };

// ───────── Knöpfe ─────────
const ppTeil = () => ppNr(UI.pp.P, UI.pp.sel);
const ppMassNeu = (k, m) => { const { key, d, P } = UI.pp, F = ppDd(key, d).feld || {}, t = ppNr(P, k), pos = F.pos ? { ...F.pos } : null; if (pos && pos[k]) { const f = ppForm(m, pos[k].rot, pos[k].cols); pos[k] = { ...pos[k], x: Math.max(0, Math.min(P.W - f.w, pos[k].x)), y: Math.max(0, Math.min(P.L - f.h, pos[k].y)) }; } return t && ppAendern({ mass: { ...(F.mass || {}), [k]: m }, ...(pos ? { pos } : {}) }); };
Object.assign(window.AX, {
  ppOpen: el => { UI.pp = null; ppSheet(el.dataset.week, el.dataset.day); },
  ppT: el => { UI.pp.t = +el.dataset.t; ppSheet(UI.pp.key, UI.pp.d); },
  ppSel: el => { if (Date.now() - (ppZug.ruhe || 0) < 350) return; UI.pp.sel = UI.pp.sel === el.dataset.k ? '' : el.dataset.k; ppSheet(UI.pp.key, UI.pp.d); if (el.closest('.ppli') && $('.ppe')) $('.ppe').scrollIntoView({ block: 'center' }); if (UI.pp.P.fest && UI.pp.sel) toast('Festgehalten. Unten „Ändern“ tippen'); },
  ppAbAuf: () => { if (UI.pp.P.fest) return toast('Erst unten auf „Ändern“ tippen'); UI.pp.ab = UI.pp.ab ? 0 : 1; ppSheet(UI.pp.key, UI.pp.d); },
  ppArt: el => { const r = ppRohKopie(); r[+el.dataset.i].z = el.dataset.v; ppAbSetzen(r); },
  ppMin: el => { const r = ppRohKopie(), x = r[+el.dataset.i], mx = trainingDur(ppDd(UI.pp.key, UI.pp.d)) - 5; x.m = Math.max(5, Math.min(mx, (+x.m || 0) + +el.dataset.d)); ppAbSetzen(r); },
  ppAbNeu: () => { const r = ppRohKopie(), l = r[r.length - 1], dur = trainingDur(ppDd(UI.pp.key, UI.pp.d)), weg = r.slice(0, -1).reduce((s, x) => s + +x.m, 0); if (dur - weg < 15) return toast('Dafür ist keine Zeit mehr übrig'); l.m = Math.max(5, Math.round((dur - weg) / 2 / 5) * 5); r.push({ z: l.z === 'ganz' ? 'ho' : 'ganz', m: 0 }); ppAbSetzen(r); },
  ppAbWeg: el => { const r = ppRohKopie(); r.splice(+el.dataset.i, 1); r[r.length - 1].m = 0; ppAbSetzen(r); },
  ppDrittel: () => ppAbSetzen([{ z: 'ganz', m: Math.round(trainingDur(ppDd(UI.pp.key, UI.pp.d)) / 15) * 5 }, { z: 'ho', m: 0 }]),
  ppStd: () => { const { key, d } = UI.pp, S = Store.data('setting:platz') || {}; Store.put('setting:platz', 'setting', { ...S, wt: { ...(S.wt || {}), [d]: ppRohKopie() } }); toast(`Gemerkt für jeden ${WD[d]}`); ppAendern({ ab: null }); },
  ppMass: el => { const t = ppTeil(), f = el.dataset.f, m = { l: t.l, b: t.b, nf: t.nf }, S = ppSet(); m[f] = Math.max(f === 'nf' ? 1 : 5, Math.min(f === 'nf' ? 8 : S.l, m[f] + +el.dataset.d)); ppMassNeu(t.k, m); },
  ppTippJa: el => { const t = ppNr(UI.pp.P, el.dataset.k); ppMassNeu(t.k, { l: +el.dataset.l, b: +el.dataset.b, nf: t.nf }); },
  ppStdMass: () => { const F = ppDd(UI.pp.key, UI.pp.d).feld || {}, t = ppTeil(), m = { ...(F.mass || {}) }; delete m[t.k]; const e = Store.data(t.id); if (e && e.mass && !(F.mass || {})[t.k]) { const { mass, ...r } = e; Store.put(t.id, 'exercise', r); } ppAendern({ mass: m }); },
  ppImmer: () => { const t = ppTeil(); Store.patch(t.id, 'exercise', { mass: { l: t.l, b: t.b, je: t.nf > 1 ? t.je && Math.round(t.sp / t.je) === t.nf ? t.je : Math.round(t.sp / t.nf) : 0 } }); toast('Gilt ab jetzt immer für diese Übung'); ppNeuMalen(); },
  ppDreh: () => { const P = UI.pp.P, t = ppTeil(), F = ppDd(UI.pp.key, UI.pp.d).feld || {}, f = ppForm(t, t.rot ? 0 : 1, Math.ceil(t.nf / t.cols)), p = ppPins(P), x = Math.max(0, Math.min(P.W - f.w, Math.round(t.x + t.w / 2 - f.w / 2))), y = Math.max(0, Math.min(P.L - f.h, Math.round(t.y + t.h / 2 - f.h / 2))); if (f.w > P.W || f.h > P.L) return toast('Gedreht ist das Feld zu groß für den Platz'); ppAendern({ pos: { ...p, [t.k]: { ...p[t.k], x, y, rot: f.rot, cols: f.cols } }, mass: { ...(F.mass || {}), ...ppMassAlle(P) } }); },
  ppUm: el => { const P = UI.pp.P, p = ppPins(P); ppAendern({ pos: { ...p, [el.dataset.k]: { ...p[el.dataset.k], u: 1 } } }); },
  ppNeu: () => { ppAendern({ pos: null }); toast('Neu angeordnet'); },
  ppHalt: el => { const { week: k, day: d } = el.dataset; if (UI.pp.P.teile.some(t => t.offen) || ppKonflikte(UI.pp.P).length) return toast('Erst die rote Meldung lösen'); ppFest(k, +d); ppNeuMalen(); toast('Festgehalten'); },
  ppNeuFest: el => { const { week: k, day: d } = el.dataset; ppFeld(k, +d, { pos: null }); ppFest(k, +d); ppNeuMalen(); toast('Neu gerechnet'); },
  ppLos: el => { const { week: k, day: d } = el.dataset, P = UI.pp.P, F = ppDd(k, +d).feld || {}; ppFeld(k, +d, { fest: null, pos: ppPins(P), mass: { ...(F.mass || {}), ...ppMassAlle(P) } }); ppNeuMalen(); },
  ppZettel: el => { UI.pa = { k: 'aufbau', v: `${el.dataset.week}|${el.dataset.day}` }; paSheet(); },
  ppUeb: el => { const e = Store.get(el.dataset.id), n = setting().exPlayers || 16, m = ppMasse(e, ppBk(e), n); openForm({ title: 'Feld dieser Übung', value: { l: m.l, b: m.b, je: m.je || '' }, fields: [[{ k: 'l', l: 'Länge in m (Richtung Tor)', t: 'number' }, { k: 'b', l: 'Breite in m', t: 'number' }], { k: 'je', l: 'Spieler je Feld', t: 'number', hint: 'Leer lassen, wenn alle auf einem Feld spielen. Sonst rechnet die App aus, wie viele Felder ihr braucht.' }],
    onSave: async v => { if (!(v.l >= 5 && v.b >= 5)) return toast('Länge und Breite ab 5 m eintragen'); Store.patch(e.id, 'exercise', { mass: { l: Math.min(120, Math.round(v.l)), b: Math.min(120, Math.round(v.b)), je: Math.max(0, Math.round(+v.je || 0)) } }); await Sheet.close(); toast('Gespeichert'); render(); } }); },
  ppSet: () => { const S = ppSet(), U = { ...UI.pp }; openForm({ title: 'Platzmaße und Tore', value: S, fields: [[{ k: 'l', l: 'Länge in m', t: 'number' }, { k: 'b', l: 'Breite in m', t: 'number' }], { k: 'schritt', l: 'Deine Schritte auf 16,5 m', t: 'number', hint: 'Geh einmal von der Torlinie bis zur Strafraumkante und zähle. Dann stimmen die Schritte auf dem Zettel.' }, { k: 'mob', l: 'Bewegliche große Tore', t: 'number' }, { k: 'oben', l: 'Was liegt auf dem Bild oben?', ph: 'z. B. Kabinen' }],
    onSave: async v => { if (!(v.l >= 40 && v.l <= 120 && v.b >= 30 && v.b <= 90)) return toast('Bitte Länge 40 bis 120 und Breite 30 bis 90 eintragen'); Store.put('setting:platz', 'setting', { ...(Store.data('setting:platz') || {}), l: Math.round(v.l), b: Math.round(v.b), schritt: Math.max(12, Math.min(40, +v.schritt || 22)), mob: Math.max(0, +v.mob || 0), oben: v.oben }); render(); if (U.key) { UI.pp = U; ppSheet(U.key, U.d); } else await Sheet.close(); toast('Gespeichert'); } }); },
});
// Beim Bestätigen wird der Aufbau eingefroren und gezeigt, beim Zurücknehmen wieder frei
{ const alt = window.AX.tdayConf; window.AX.tdayConf = (el, e) => { alt(el, e); const { week: k, day: d } = el.dataset, dd = ppDd(k, +d); if (!dd.conf) { if ((dd.feld || {}).fest) { ppFeld(k, +d, { fest: null, pos: ppPins(dd.feld.fest.p) }); render(); } return; } if (!ppEin(k, +d, dd).teile.length) return; ppFest(k, +d); render(); ppSheet(k, +d, true); }; }
