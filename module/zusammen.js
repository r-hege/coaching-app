'use strict';
/* Zwei Handys gleichzeitig: Eingaben zusammenführen statt überschreiben. Benutzt vom Speicher (Store in app.js).
   misch() vergleicht drei Stände: was dieses Gerät zuletzt gesehen hat (basen), was hier jetzt steht (ich) und was inzwischen
   auf dem Server steht (dort). Verschiedene Felder bleiben immer beide. Dasselbe Feld: der Spätere gilt, der verdrängte Wert kommt in streit.
   Wer ändert, schlägt den, der löscht. misch() rechnet ohne App-Daten; jede Änderung daran mit tests/run.mjs prüfen.
   Verdrängte Werte liegen nur auf diesem Gerät: localStorage „…_v“, höchstens 40. */
window.AX = window.AX || {};
const MI_FEST = new Set(['fest', 'conf', 'teams', 'f']);                    // nur als Ganzes sinnvoll (eingefrorene Pläne, Teams, Farben)
const MI_PAAR = [['start11', 'lineup', 'subplan'], ['acc', 'since', 'st', 'half', 'log'], ['phase', 'phaseAuto']]; // gehören zusammen: Startelf mit Aufstellung und Wechselplan, Stand der Uhr
const miObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
// Formulare speichern auch Felder, die niemand angefasst hat: leer statt fehlend, 0 statt nichts, '60' statt 60. Das ist keine Änderung
const miLeer = v => v === undefined || v === null || v === '' || v === 0 || v === false || (typeof v === 'object' && !Object.keys(v).length);
const miFast = (a, b) => miLeer(a) && miLeer(b) || typeof a !== 'object' && typeof b !== 'object' && String(a) === String(b);
const miGl = (a, b) => a === b || sameJson(a === undefined ? null : [a], b === undefined ? null : [b]);
// Listen ohne id, deren Einträge trotzdem eindeutig sind: Startstufe je Trainer und Tag, Beobachtung je Tag und Stufe (messen.js, auftrag.js)
const MI_KENN = { start: x => `${x.ba}|${x.who || ''}|${x.d}`, beo: x => `${x.ba}|${x.d}|${x.s || 0}` };
const miId = (x, key) => typeof x === 'string' ? x : !miObj(x) ? undefined : x.id || x.k || (MI_KENN[key] && x.ba && x.d ? MI_KENN[key](x) : undefined);
// Liste als Verzeichnis: Einträge mit eigener Kennung (id oder k) oder einfache Texte ohne Wiederholung. Sonst null = nur als Ganzes
function miListe(listen, fest, key) {
  const l = listen.filter(Array.isArray); if (!l.length || listen.some(x => x !== undefined && !Array.isArray(x))) return null;
  const alle = l.flat(); if (!alle.length) return null; const einzeln = f => l.every(x => new Set(x.map(f)).size === x.length);
  if (!fest && alle.every(x => typeof x === 'string') && einzeln(x => x)) return x => x;
  for (const k of ['id', 'k']) if (alle.every(x => miObj(x) && typeof x[k] === 'string' && x[k]) && einzeln(x => x[k])) return x => x[k];
  if (MI_KENN[key] && alle.every(x => miObj(x) && x.ba && x.d) && einzeln(MI_KENN[key])) return MI_KENN[key];
  return null;
}
function misch(basen, ich, dort, o, pfad = []) {
  if (miGl(ich, dort)) return ich;
  if (basen.every(b => miGl(b, ich))) return dort; if (basen.some(b => miGl(b, dort))) return ich;
  // Testwerte eines Jungen [Lauf 1, Lauf 2]: jeder Lauf für sich, null = fehlt. Keine Zeile = beide fehlen
  if (o.kind === 'messung' && pfad.length === 2 && pfad[0] === 'w') {
    const L = v => Array.isArray(v) ? v : [], l = Array.from({ length: Math.max(L(ich).length, L(dort).length) }, (_, i) => misch(basen.map(b => L(b)[i] ?? undefined), L(ich)[i] ?? undefined, L(dort)[i] ?? undefined, o, [...pfad, String(i)]) ?? null);
    return l.some(v => v !== null) ? l : undefined;
  }
  if (ich === undefined || dort === undefined) return ich === undefined ? dort : ich; // Ändern schlägt Löschen
  const key = pfad[pfad.length - 1], ganz = MI_FEST.has(key);
  if (!ganz && miObj(ich) && miObj(dort)) {
    const out = {}, B = basen.map(b => miObj(b) ? b : {}), fertig = new Set();
    for (const paar of MI_PAAR) { const p = paar.filter(k => k in ich || k in dort); if (p.length < 2) continue;
      const w = x => p.map(k => x[k] === undefined ? null : x[k]), a = w(ich), d = w(dort); if (miGl(a, d) || !B.some(b => !miGl(w(b), a)) || !B.every(b => !miGl(w(b), d))) continue;
      // von Hand gewählte Phase schlägt die automatische
      const auto = p.includes('phaseAuto') && !ich.phaseAuto !== !dort.phaseAuto, vorn = auto ? !ich.phaseAuto : o.ich, sieger = vorn ? ich : dort, weg = vorn ? dort : ich; p.forEach(k => { fertig.add(k); if (sieger[k] !== undefined) out[k] = sieger[k]; }); if (!auto) o.streit.push({ p: pfad, teil: Object.fromEntries(p.map(k => [k, weg[k] ?? null])), neu: null }); }
    for (const k of new Set([...Object.keys(dort), ...Object.keys(ich)])) { if (fertig.has(k)) continue; const v = misch(B.map(b => b[k]), ich[k], dort[k], o, [...pfad, k]); if (v !== undefined) out[k] = v; }
    return miTag(out, ich, dort, o, pfad, B);
  }
  const id = ganz ? null : miListe([ich, dort, ...basen.map(b => b === null ? undefined : b)], o.kind === 'setting', key);
  if (id) {
    const M = l => new Map((l || []).map(x => [id(x), x])), I = M(ich), T = M(dort), B = basen.map(M), out = new Map();
    const umgestellt = m => { const f = (x, y) => [...x.keys()].filter(k => y.has(k)); return !miGl(f(m, B[0]), f(B[0], m)); }, vorn = umgestellt(I) && (o.ich || !umgestellt(T)) ? I : T;
    // Haben beide denselben Block mit ganz anderen Übungen gefüllt, gilt eine Fassung. Zusammen wäre er doppelt so lang
    if (key !== 'items' || !I.size || !T.size || [...I.keys()].some(k => T.has(k))) {
      for (const k of miFolge([...vorn.keys()], [...(vorn === I ? T : I).keys()])) { const v = misch(B.map(b => b.get(k)), I.get(k), T.get(k), o, [...pfad, '#' + k]); if (v !== undefined) out.set(k, v); }
      if (key === 'tl') { const neu = (x, y) => [...x.values()].filter(e => e.t === 'goal' && !y.has(e.id) && !B.some(b => b.has(e.id))), da = neu(T, I); // Beide haben ein Tor eingetragen: vielleicht dasselbe. Nichts löschen, nur fragen
        for (const e of neu(I, T)) { const i = da.findIndex(x => x.side === e.side && Math.abs(x.min - e.min) <= 2); if (i >= 0) o.streit.push({ p: [...pfad, '#' + e.id], tor: [e.min, da.splice(i, 1)[0].min] }); } }
      return [...out.values()];
    }
  }
  // Eine 0 bei einem Spieler (z. B. 0 Minuten) hat jemand eingetragen, sie ist kein leeres Formularfeld
  if (!(/^player:/.test(key) && (ich === 0 || dort === 0))) { if (basen.every(b => miFast(b, ich))) return dort; if (basen.some(b => miFast(b, dort)) || miFast(ich, dort)) return ich; }
  o.streit.push({ p: pfad, alt: o.ich ? dort : ich, neu: o.ich ? ich : dort });
  return o.ich ? ich : dort;
}
// Zwei Reihenfolgen in eine: p führt, was nur in q steht, kommt hinter seinen Vorgänger aus q (und hinter das, was dort in p neu ist)
function miFolge(p, q) {
  const out = [...p], da = new Set(p), Q = new Set(q); let vor = null;
  for (const k of q) { if (!da.has(k)) { let z = vor === null ? 0 : out.indexOf(vor) + 1; while (z < out.length && !Q.has(out[z])) z++; out.splice(z, 0, k); da.add(k); } vor = k; }
  return out;
}
// Was aus einander folgt, muss nach dem Zusammenführen noch stimmen (nur nötig, wenn beide Seiten etwas geändert haben)
function miTag(d, ich, dort, o, pfad, B) {
  const s = o.ich ? ich : dort, L = Array.isArray, li = v => L(v) ? v : [], beideSo = f => f(ich) && f(dort), gleich = (a, b) => miGl([...a].sort(), [...b].sort());
  // Startelf: wer aufgestellt ist, gehört zum Kader
  if (L(d.squad) && L(d.start11) && beideSo(x => li(x.start11).every(p => li(x.squad).includes(p)))) d.squad = [...d.squad, ...d.start11.filter(p => !d.squad.includes(p))];
  // niemand ist zugleich stark und Impuls
  if (L(d.best) && L(d.push) && beideSo(x => !li(x.best).some(y => li(x.push).includes(y)))) { const b = d.best.filter(x => d.push.includes(x)), stark = b.filter(x => li(s.best).includes(x)); d.push = d.push.filter(x => !stark.includes(x)); d.best = d.best.filter(x => !d.push.includes(x)); }
  // „Wer hat gespielt?“: Die geschätzten Minuten folgen der gemeinsamen Angabe, wer dabei war (messen.js)
  const wm = x => x.wer && x.minsLen ? werMin(x.wer, +x.minsLen) : null;
  if (miObj(d.wer) && beideSo(x => x.wer ? miGl(x.mins, wm(x)) : !x.mins)) { d.mins = wm(d); o.streit = o.streit.filter(x => x.p[pfad.length] !== 'mins'); }
  // Übungsliste folgt dem Ablauf
  const ueb = x => { const e = new Set(), a = new Set(); for (const b of li(x.blocks)) for (const it of li(b?.items)) (b.k === 'ath' ? a : e).add(it?.id); return [[...e], [...a]]; };
  if (L(d.blocks) && beideSo(x => { const [e, a] = ueb(x); return gleich(e, li(x.exercises)) && gleich(a, li(x.athletics)); })) { const [e, a] = ueb(d); if (e.length || d.exercises) d.exercises = e; if (a.length || d.athletics) d.athletics = a; }
  if (!d.att || !L(d.absent)) return d;
  // niemand ist zugleich abwesend und zu spät
  const beide = li(d.late).filter(x => d.absent.includes(x));
  if (beide.length) { const spaet = beide.filter(x => li(s.late).includes(x)); d.absent = d.absent.filter(x => !spaet.includes(x)); d.late = d.late.filter(x => !d.absent.includes(x)); }
  // Anzahl im Training folgt der gemeinsamen Liste, aber nur, wenn wirklich beide daran beteiligt waren. Eine von Hand geänderte Zahl bleibt
  const wer = x => [[...li(x.absent)].sort(), +x.guests || 0], wie = x => miGl(wer(d), wer(x)), an = x => !!x.att !== !!B[0].att || !miGl(wer(B[0]), wer(x)), beideAn = beideSo(an), neu = !wie(ich) && !wie(dort), verlierer = o.ich ? dort : ich;
  const beideZahl = !miFast(ich.players, dort.players) && B.every(b => !miFast(b.players, ich.players) && !miFast(b.players, dort.players));
  if (ich.att && dort.att && L(s.absent)) {
    if (wie(dort) !== wie(ich) && an(wie(dort) ? ich : dort)) d.players = (wie(dort) ? dort : ich).players; // eine Liste gilt ganz, die Änderung der anderen steckt schon drin oder ist verdrängt: Ihre Zahl gilt nicht
    else if (+s.players && (neu || beideZahl)) { const n = +s.players - (d.absent.length - s.absent.length) + ((+d.guests || 0) - (+s.guests || 0)); if (n >= 0 && n !== +d.players) d.players = n; }
    if (neu || beideAn || miFast(d.players, verlierer.players)) o.streit = o.streit.filter(x => x.p.join() !== [...pfad, 'players'].join());
  }
  return d;
}

// ───────── Verdrängte Werte: merken, zeigen, zurückholen ─────────
const MI_NAME = { note: 'Notiz', absent: 'Abwesende', late: 'Zu spät', best: 'Stark', rating: 'Bewertung', guests: 'Gäste', guestNames: 'Gäste', players: 'Anzahl', phase: 'Phase', blocks: 'Ablauf', items: 'Übungen', min: 'Minuten', mins: 'Spielminuten', squad: 'Kader', start11: 'Startelf', lineup: 'Startelf', subs: 'Wechsel', subplan: 'Wechselplan', result: 'Ergebnis', goals: 'Tore', tl: 'Tore', prep: 'Vorbereitung', refl: 'Rückblick', kickoff: 'Anstoß', meet: 'Treffpunkt', date: 'Datum', time: 'Uhrzeit', title: 'Titel', name: 'Name', opponent: 'Gegner', text: 'Text', topics: 'Themen', done: 'Erledigt', conf: 'Bestätigter Plan', fest: 'Platzplan', feld: 'Platzplan', teams: 'Teams', ball: 'Ballrollzeit', nass: 'Boden nass', start: 'Startstufe', beo: 'Beobachtung', number: 'Nummer', tier: 'Stufe', events: 'Termine', live: 'Uhr', st: 'Uhr', ha: 'Heim/Auswärts', type: 'Art' };
function miWo(x) {
  const d = Store.data(x.id) || {}, p = x.p, w = x.kind === 'week' ? 'KW ' + +x.id.slice(-2) : x.kind === 'messung' ? `Testabend ${d.date ? D.short(d.date) : ''}${p[2] ? `, Lauf ${+p[2] + 1}` : ''}` : x.kind === 'idp' ? Store.data(d.player)?.name || '' : d.title || d.name || d.opponent || '', t = p[0] === 'days' && p[1] ? ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'][p[1] - 1] : '';
  const f = x.teil ? MI_NAME[Object.keys(x.teil)[0]] : [...p].reverse().map(k => MI_NAME[k] || (k[0] === '#' || /^player:/.test(k) ? Store.data(k.replace(/^#/, ''))?.name : '')).find(Boolean);
  return { feld: f || (p.length ? 'Angabe' : 'Eintrag'), ort: [t, w].filter(Boolean).join(', ') };
}
function miWert(v) {
  if (v === undefined || v === null || v === '') return 'leer'; if (v === true) return 'ja'; if (v === false) return 'nein';
  if (Array.isArray(v) && v.every(x => typeof x === 'string')) v = v.map(x => Store.data(x)?.title || Store.data(x)?.name || x).join(', ') || 'leer';
  if (typeof v === 'object') return 'mehrere Angaben'; v = Store.data(String(v))?.name || String(v); return v.length > 90 ? v.slice(0, 88) + '…' : v;
}
const miAnzeige = l => !l.length ? '' : sec(`Gleichzeitig geändert · ${l.length}`) + `<div class="tiny mute" style="margin:0 4px 6px">Zwei Geräte haben dasselbe geändert. Die spätere Eingabe gilt. Die andere ist hier aufgehoben, nur auf diesem Gerät.</div><div class="card list">${l.slice().reverse().map(x => { const w = miWo(x); if (x.tor) return `<div class="li"><div class="grow"><div class="t">Tor doppelt?</div><div class="s">${esc([w.ort, x.tor.map(m => m + '′').join(' und ')].filter(Boolean).join(' · '))}</div></div><button class="link sm" data-a="konfHol" data-n="${esc(x.n)}">Eins löschen</button><button class="link sm" data-a="konfWeg" data-n="${esc(x.n)}">Stimmt so</button></div>`; return `<div class="li"><div class="grow"><div class="t">${esc(w.feld)}${w.ort ? ' · ' + esc(w.ort) : ''}</div><div class="s">${x.teil ? 'frühere Fassung' : `Aufgehoben: ${esc(miWert(x.alt))}<br>Gilt: ${esc(miWert(x.neu))}`}</div></div><button class="link sm" data-a="konfHol" data-n="${esc(x.n)}">Zurückholen</button><button class="link sm" data-a="konfWeg" data-n="${esc(x.n)}">Weg</button></div>`; }).join('')}</div>`;
// Leiser Hinweis nach dem Speichern
function miHinweis() {
  const l = (Store._neuKonf || []).filter(x => !x.still), b = Store._bleibt || []; Store._neuKonf = Store._bleibt = null;
  if (l.length && l.every(x => x.tor)) toast('Zweimal dasselbe Tor eingetragen? Tippe oben auf den Punkt.', 5000);
  else if (l.length) { const w = miWo(l.find(x => !x.tor)); toast(`Gleichzeitig geändert: ${w.feld}${w.ort ? ' · ' + w.ort : ''}${l.length > 1 ? ` (+${l.length - 1})` : ''}. ${l.find(x => !x.tor).ich ? 'Deine Eingabe gilt. Die andere' : 'Die spätere Eingabe gilt. Deine'} findest du hinter dem Punkt oben.`, 5000); }
  else if (b.length) { const d = Store.data(b[0]) || {}; toast(`Nicht gelöscht: ${d.title || d.name || d.opponent || 'Der Eintrag'} wurde gerade auf einem anderen Gerät geändert.`, 5000); }
}
const miWeg = () => { throw new Error('weg'); }; // die Stelle gibt es nicht mehr
// Wert an seine Stelle setzen; „#…“ im Pfad = Eintrag mit dieser Kennung in einer Liste
function miSetz(v, p, f, vor) {
  if (!p.length) return f(v); const [k, ...r] = p; if (k[0] === '#' && !Array.isArray(v)) miWeg();
  if (Array.isArray(v) && /^\d+$/.test(k)) { const l = [...v]; while (l.length <= +k) l.push(null); l[+k] = miSetz(v[+k], r, f) ?? null; return l; } // Lauf 1, Lauf 2
  if (k[0] === '#' && Array.isArray(v)) { const i = v.findIndex(x => miId(x, vor) === k.slice(1)), n = i < 0 && r.length ? miWeg() : miSetz(v[i], r, f, k); return i < 0 ? [...v, n] : v.map((x, j) => j === i ? n : x); }
  return { ...(miObj(v) ? v : {}), [k]: miSetz(miObj(v) ? v[k] : undefined, r, f, k) };
}
Object.assign(AX, {
  konfHol: el => { const x = Store.konf().find(y => y.n === el.dataset.n); if (!x) return;
    let d; try { if (!Store.data(x.id) && (x.p.length || x.teil)) miWeg(); d = x.tor ? { ...Store.data(x.id), tl: (Store.data(x.id).tl || []).filter(e => '#' + e.id !== x.p[1]) } : miSetz(Store.data(x.id), x.p, v => x.teil ? Object.fromEntries(Object.entries({ ...v, ...x.teil }).filter(([k, w]) => w !== null || !(k in x.teil))) : x.alt); } catch (_) { return toast('Geht nicht: Der Eintrag wurde inzwischen gelöscht'); }
    if (x.p[0] === 'wer' && miObj(d.wer) && d.minsLen) d.mins = werMin(d.wer, +d.minsLen); // geschätzte Minuten folgen der Angabe
    if (!Store.put(x.id, x.kind, d)) return; Store.konfWeg(x.n); UI.att = null; render(); syncSheet(); toast(x.tor ? 'Ein Tor gelöscht' : 'Zurückgeholt'); },
  konfWeg: el => { Store.konfWeg(el.dataset.n); Sync.show(); syncSheet(); },
});
