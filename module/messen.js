'use strict';
/* Ehrlich messen: feste Tests, Startstufe auf der Treppe, „Wer hat gespielt?“ und die Seite „Werden wir besser?“.
   setting:tests { l: [Test] } = angepasste Tests; ohne Eintrag gilt MS_TESTS. Test ausblenden = aus: true, Werte bleiben.
   mess:<Test>:<Datum> (Art messung) { test, date, nass, w: { Spieler: [Lauf 1, Lauf 2] } }, null = Lauf fehlt.
   Eine Messrunde sind alle Abende innerhalb von drei Wochen. Der Wert eines Jungen ist der Schnitt aller Läufe der Runde.
   idp.start [{ ba, s, d, who }] = Startstufe je Trainer, die niedrigste gilt · idp.beo [{ ba, d, s, n? }] = von Hand gesehen (s) oder auf Stufe n nicht gesehen (s 0)
   game.auftT { Spieler: 1 } = Trainer hat den Auftrag im Spiel selbst gesehen · game.wer { Spieler: 'g' ganz | '1' | '2' Halbzeit | 'b' Bank } (im Fenster auch '?' = noch offen, wird nie gespeichert) → game.mins/minsLen, geschätzt
   Nur Trainerteam, nie auf der Spieler-Seite. Keine Reihenfolge nach Leistung, jeder nur gegen sich selbst. */
window.AX = window.AX || {};

// bsp = so sieht ein Wert aus: daraus kommen Ziffern und Komma für die schnelle Eingabe. mdc = Grenze je Junge, team = Grenze Mannschaft, beide in %
const MS_TESTS = [{ id: 'slalom-ball', name: 'Slalom mit Ball', einheit: 's', besser: 'runter', versuche: 2, bsp: '16,4', mdc: 12, team: 5, alter: 1, von: '2027-01-11', bis: '2027-04-26',
  mass: 'Start = Ziel, Linie 2 m. 6 Hütchen bei 3 / 4,5 / 6 / 7,5 / 9 / 10,5 m (4 Schritte, dann je 2). Bahnen 4,5 m auseinander.',
  ablauf: '1 Probelauf, zählt nicht.\nSlalom hin, ums letzte Hütchen, Slalom zurück.\nUhr an bei der ersten Ballberührung, aus, wenn Junge und Ball über der Linie sind.\n2 Läufe aufschreiben. Hütchen umgeworfen oder ausgelassen: wiederholen.\nAm nächsten Trainingstag genauso. Wert = Schnitt aller 4 Läufe.',
  quelle: 'https://doi.org/10.1371/journal.pone.0196324' }];
const MS_RUNDE = 21, MS_MIN = 8, MS_ELF = 11;
const msTests = () => { const s = Store.data('setting:tests'); return s && s.l && s.l.length ? s.l : MS_TESTS; };
const msAkt = () => msTests().filter(t => !t.aus);
const msTest = id => msTests().find(t => t.id === id);
const msZahl = v => typeof v === 'number' && isFinite(v);
const msM = a => a.reduce((x, y) => x + y, 0) / a.length;
const msForm = t => { const m = /^(\d+)(?:[.,](\d+))?$/.exec(String(t.bsp || '').trim()) || ['', '00', '0'], k = (m[2] || '').length; return { k, n: m[1].length + k }; };
const msTxt = (t, v) => v.toFixed(msForm(t).k).replace('.', ',') + (t.einheit ? ' ' + t.einheit : '');
const msAbende = t => Store.all('messung').filter(m => m.test === t.id && Object.keys(m.w || {}).length).sort(byDate);
const msLauf = (m, pid) => (((m.w || {})[pid]) || []).filter(msZahl);
function msRunden(t) { const R = []; for (const m of msAbende(t)) { const r = R[R.length - 1]; if (r && D.diff(r.von, m.date) <= MS_RUNDE) { r.ab.push(m); r.bis = m.date; } else R.push({ von: m.date, bis: m.date, ab: [m] }); } return R; }
const msWert = (r, pid) => { const l = r.ab.flatMap(m => msLauf(m, pid)); return l.length ? msM(l) : null; };
// Veränderung in Prozent, plus = besser
const msPct = (t, a, b) => a ? (b - a) / a * (t.besser === 'rauf' ? 100 : -100) : null;
const msWort = t => t.besser !== 'rauf' && t.einheit === 's' ? ['schneller', 'langsamer'] : ['besser', 'schlechter'];
// Mannschaft: Start ist die erste Runde mit genug Jungs, verglichen wird mit der letzten, in der genug von ihnen wieder da waren
const msStartR = R => R.find(r => players().filter(p => msWert(r, p.id) !== null).length >= MS_MIN) || R[0];
function msPaar(R) { const a = msStartR(R), sp = a ? R.slice(R.indexOf(a) + 1).reverse() : [], n = r => players().filter(p => msWert(a, p.id) !== null && msWert(r, p.id) !== null).length; return { a, b: sp.find(r => n(r) >= MS_MIN) || sp.find(r => n(r)) }; }
const msLaeufe = (r, pid) => r.ab.reduce((s, m) => s + msLauf(m, pid).length, 0);
// Ein Junge nur gegen seinen eigenen letzten Wert
function msJunge(t, pid, R = msRunden(t)) {
  const l = R.map(r => ({ r, v: msWert(r, pid) })).filter(x => x.v !== null); if (!l.length) return null;
  const b = l[l.length - 1], a = l[l.length - 2]; if (!a) return { v: b.v, d: b.r.bis };
  const p = Math.round(msPct(t, a.v, b.v)), duenn = t.versuche > 1 && Math.min(msLaeufe(a.r, pid), msLaeufe(b.r, pid)) < 2, u = duenn ? 'duenn' : p >= t.mdc ? 'besser' : p <= -t.mdc ? 'schlechter' : 'gleich'; return { v: b.v, d: b.r.bis, a: a.v, ad: a.r.bis, p, u };
}
function msTeam(t) {
  const R = msRunden(t), ps = players(), { a, b } = msPaar(R); if (!a) return { R };
  const im = r => ps.filter(p => msWert(r, p.id) !== null), M = (r, l) => msM(l.map(p => msWert(r, p.id)));
  if (!b) { const l = im(a); return { R, l, a: l.length ? M(a, l) : null, ab: a.ab.length }; }
  const l = im(a).filter(p => msWert(b, p.id) !== null);
  const [x, y] = a.ab, z = y ? ps.filter(p => msLauf(x, p.id).length && msLauf(y, p.id).length) : [], ua = z.length >= MS_MIN ? Math.abs(msPct(t, msM(z.map(p => msM(msLauf(x, p.id)))), msM(z.map(p => msM(msLauf(y, p.id)))))) : null;
  return { R, l, a: M(a, l), b: M(b, l), p: msPct(t, M(a, l), M(b, l)), ab: a.ab.length, ua, nass: a.ab.some(m => m.nass) !== b.ab.some(m => m.nass) };
}
// Eigene Schwankung: Unterschied je Junge zwischen den ersten zwei Abenden, Standardabweichung mal 1,96
function msEigen(t) { const r = msStartR(msRunden(t)); if (!r || r.ab.length < 2) return null; const q = players().map(p => [msLauf(r.ab[0], p.id), msLauf(r.ab[1], p.id)]).filter(x => x[0].length && x[1].length).map(([a, b]) => (msM(b) - msM(a)) / ((msM(a) + msM(b)) / 2) * 100); if (q.length < 10) return null; const m = msM(q); return { n: q.length, v: Math.max(1, Math.ceil(1.96 * Math.sqrt(q.reduce((s, x) => s + (x - m) ** 2, 0) / (q.length - 1)))) }; }
const MS_WACHS = 'Jeder wird nur mit seinem eigenen letzten Wert verglichen. Alter, Wachstum, müde Beine und ein anderer Boden ändern den Wert auch. Besser heißt deshalb nicht automatisch: wegen des Trainings.';
function msSatz(t, T = msTeam(t)) {
  const [gut, schl] = msWort(t);
  if (!T.R.length) return 'Erst messen, dann vergleichen: zwei Trainingsabende, Werte auf den Zettel, danach hier eintippen.';
  if (T.b == null) return T.ab < 2 ? 'Das ist erst ein Abend. Messt am nächsten Trainingstag noch einmal, dann ist der Startwert verlässlicher.' : `Der Startwert steht. Ob ihr besser werdet, zeigt erst die Wiederholung${t.bis && t.bis > D.today() ? ` ab ${D.long(t.bis).replace(/\.$/, '')}` : ''}.`;
  if (T.l.length < MS_MIN) return `Erst ${cap(T.l.length, 'Junge war', 'Jungs waren')} beide Male dabei. Das ist zu wenig für eine Aussage über die Mannschaft.`;
  const p = Math.round(Math.abs(T.p)), wer = `Im Schnitt seid ihr ${p} % ${T.p >= 0 ? gut : schl} als am Anfang.`, nass = T.nass ? ' Einmal war es nass, einmal trocken: Das kann viel ausmachen.' : '';
  if (p < 1) return 'Es hat sich nichts verändert, was man messen kann.' + nass;
  if (p < t.team) return `${wer} Das kann Zufall sein.${nass}`;
  if (T.ua === null) return `${wer} Am Anfang fehlt aber der zweite Abend, deshalb kann es auch am Tag gelegen haben.${nass}`;
  if (Math.abs(T.p) < 2 * T.ua) return `${wer} Aber schon eure zwei Abende am Anfang lagen ${Math.round(T.ua)} % auseinander. Es kann Zufall sein.${nass}`;
  return `${wer} Das ist mehr als Zufall, aber kein Beweis fürs Training.${T.p > 0 && t.alter ? ` Etwa ${t.alter} % macht allein das Alter.` : ''}${nass}`;
}
// Zeile beim Spieler: nur seine eigenen Werte
function msZeile(pid) {
  return msAkt().map(t => { const x = msJunge(t, pid); if (!x) return ''; const [, schl] = msWort(t), u = { besser: 'besser', gleich: 'kein sicherer Unterschied', duenn: 'zu wenig Läufe für ein Urteil', schlechter: schl }[x.u];
    return `<div class="msz"><span class="grow"><small>${esc(t.name)}</small><b>${msTxt(t, x.v)}</b>${x.u ? `<em class="${x.u}">${u}</em><small>davor ${msTxt(t, x.a)} am ${D.short(x.ad)}</small>` : '<small>Startwert, noch kein Vergleich</small>'}</span>${inf(MS_WACHS)}</div>`; }).join('');
}

// ── Eintragen vom Papier: Reihenfolge nach Rückennummer, das Feld springt weiter ──
const msReihe = () => players().slice().sort((a, b) => (+a.number || 999) - (+b.number || 999) || byName(a, b));
const msId = (t, d) => `mess:${t.id}:${d}`;
function msOffen() { const E = UI.ms, t = msTest(E.t), n = msReihe().filter(p => msLauf({ w: E.w }, p.id).length).length; return { n, z: players().length, t }; }
function msEin() {
  const E = UI.ms, t = msTest(E.t), F = msForm(t);
  Sheet.open(`${t.name} eintragen`, `<div class="msk"><input type="date" value="${E.d}" max="${D.today()}" data-msd="1" aria-label="Datum"><button class="attc pk ${E.nass ? 'on' : ''}" data-a="msNass" aria-pressed="${!!E.nass}">Boden nass</button></div>
    <p class="tiny mute">${F.k ? `Ohne Komma tippen: ${esc(String(t.bsp).replace(/[.,]/, ''))} wird ${esc(t.bsp)}.` : 'Zahl tippen.'} Nicht da: leer lassen.</p>
    <div class="msl" style="--n:${+t.versuche || 1}"><div class="msr h"><span></span><span></span>${Array.from({ length: +t.versuche || 1 }, (_, i) => `<small>Lauf ${i + 1}</small>`).join('')}</div>${msReihe().map(p => { const l = E.w[p.id] || []; return `<div class="msr ${msFrag(t, l) ? 'weit' : ''}" data-p="${esc(p.id)}"><i>${esc(p.number || '')}</i><b>${esc(p.short || p.name)}</b>${Array.from({ length: +t.versuche || 1 }, (_, i) => `<input data-ms="${i}" inputmode="numeric" autocomplete="off" enterkeyhint="next" value="${msZahl(l[i]) ? l[i].toFixed(F.k).replace('.', ',') : ''}" aria-label="${esc(p.short || p.name)}, Lauf ${i + 1}">`).join('')}</div>`; }).join('')}</div>
    <p class="tiny mute">Gelb heißt: Wert ungewöhnlich oder Läufe weit auseinander. Kurz prüfen.</p>`, `<button class="btn primary" data-a="msFertig">Fertig · <span class="msn">${msOffen().n} von ${msOffen().z}</span></button>`);
  Sheet.kind = 'ms';
  // Mittendrin aufgehört: zur ersten leeren Zeile nach der letzten ausgefüllten
  const z = $$('.msl .msr:not(.h)'), i = z.map(r => !!msLauf({ w: E.w }, r.dataset.p).length).lastIndexOf(true); if (i >= 0 && z[i + 1]) z[i + 1].scrollIntoView({ block: 'center' });
}
const msWeit = l => { const z = (l || []).filter(msZahl); return z.length > 1 && (Math.max(...z) - Math.min(...z)) / msM(z) > .2; };
// Zeiten weit weg vom Beispielwert sind meist Tippfehler (16 statt 16,0 wird 1,6)
const msFrag = (t, l) => { const z = (l || []).filter(msZahl), b = parseFloat(String(t.bsp).replace(',', '.')); return msWeit(z) || (t.einheit === 's' && z.some(v => v < b * .6 || v > b * 1.8)); };
const msTag = () => { const t = D.today(); for (let i = 0; i < 7; i++) { const d = D.add(t, -i), tr = trainingOn(d); if (tr && !tr.dd.cancelled) return d; } return t; };
function msStart(id, d) { const t = msTest(id) || msAkt()[0]; if (!t) return; const tag = d || msTag(), m = Store.data(msId(t, tag)) || {}; UI.ms = { t: t.id, d: tag, frisch: !m.test, nass: !!m.nass, hand: new Set(), w: Object.fromEntries(Object.entries(m.w || {}).map(([k, v]) => [k, [...v]])), neu: new Set() }; msEin(); }
// Nur geänderte Zeilen schreiben, der Rest bleibt, wie er gespeichert ist
function msSichern() {
  const E = UI.ms; if (!E) return true; clearTimeout(E.tm); if (!E.neu.size && !E.kopf) return true; const id = msId({ id: E.t }, E.d), m = Store.data(id) || {}, w = { ...(m.w || {}) };
  for (const p of E.neu) { const l = E.w[p] || []; if (l.some(msZahl)) w[p] = l.map(v => msZahl(v) ? v : null); else delete w[p]; }
  if (!Object.keys(w).length && !m.test) return true;
  if (Store.put(id, 'messung', { ...m, test: E.t, date: E.d, nass: !!E.nass, w }) === false) return false; E.neu.clear(); E.kopf = false; return true;
}
function msLies(el, F) { const s = el.value.trim().replace(',', '.'); if (!s) return null; const v = s.includes('.') ? parseFloat(s) : /^\d+$/.test(s) ? +s / 10 ** F.k : NaN; return isFinite(v) && v > 0 ? +v.toFixed(F.k) : null; }
function msNimm(el, weiter) {
  const E = UI.ms, F = msForm(msTest(E.t)), r = el.closest('.msr'), p = r.dataset.p, i = +el.dataset.ms, v = msLies(el, F), l = E.w[p] = [...(E.w[p] || [])];
  if (v !== (msZahl(l[i]) ? l[i] : null)) { while (l.length < i) l.push(null); l[i] = v; E.neu.add(p); E.hand.add(p); clearTimeout(E.tm); E.tm = setTimeout(msSichern, 1500); }
  el.value = v === null ? '' : v.toFixed(F.k).replace('.', ','); r.classList.toggle('weit', msFrag(msTest(E.t), l)); const O = msOffen(), n = $('.msn'); if (n) n.textContent = `${O.n} von ${O.z}`;
  if (weiter) { const a = $$('.msl input'), q = a[a.indexOf(el) + 1]; if (q) { q.focus(); q.scrollIntoView({ block: 'center' }); } else el.blur(); }
}
document.addEventListener('input', e => { const el = e.target; if (!UI.ms || !el.dataset || !('ms' in el.dataset)) return; const F = msForm(msTest(UI.ms.t)), s = el.value.replace(/[^\d.,]/g, ''); if (s !== el.value) el.value = s; if (s.replace(/\D/g, '').length >= F.n && (!/[.,]/.test(s) || s.split(/[.,]/)[1].length >= F.k)) msNimm(el, true); });
document.addEventListener('change', e => { const el = e.target; if (!UI.ms || !el.dataset) return; if ('ms' in el.dataset) msNimm(el); else if (el.dataset.msd && el.value) msDatum(el.value); });
// Falsches Datum bemerkt: Was gerade eben neu eingetippt wurde, zieht mit um. Ältere Abende bleiben stehen.
function msDatum(d) { const E = UI.ms, alt = msId({ id: E.t }, E.d); if (d === E.d) return; if (E.frisch && Object.keys(E.w).length && !Store.data(msId({ id: E.t }, d))) { const da = Store.items.has(alt); E.d = d; Object.keys(E.w).forEach(p => E.neu.add(p)); if (msSichern() !== false && da) Store.remove(alt); return msEin(); } if (msSichern() !== false) msStart(E.t, d); }
document.addEventListener('focusin', e => { if (e.target.dataset && 'ms' in e.target.dataset) e.target.select(); });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset && 'ms' in e.target.dataset) { e.preventDefault(); msNimm(e.target, true); } });
document.addEventListener('visibilitychange', () => { if (document.hidden && UI.ms) msSichern(); });

// ── Tests ansehen und ändern (unter Athletik) ──
function msListe() {
  return sec('Tests', ROLE === 'viewer' ? '' : '<button class="link" data-a="msEdit">+ Test</button>') + `<div class="card list">${msTests().filter(t => !t.aus || UI.msAus).map(t => { const a = msAbende(t); return `<div class="li" data-a="msOpen" data-id="${esc(t.id)}"><div class="grow"><div class="t">${esc(t.name)}</div><div class="s">${a.length ? `${cap(a.length, 'Abend', 'Abende')}, zuletzt ${D.short(a[a.length - 1].date)}` : 'noch keine Daten'}</div></div>${icon('chev', 'chev')}</div>`; }).join('')}<div class="li" data-a="open" data-h="#/mehr/messen"><div class="grow"><div class="t">Werden wir besser?</div></div>${icon('chev', 'chev')}</div></div>`;
}
function msSheet(id) {
  const t = msTest(id); if (!t) return; const a = msAbende(t), E = msEigen(t), nur = ROLE === 'viewer';
  Sheet.open(t.name, `${t.mass ? `<div class="sub">Aufbau</div><p class="msp">${esc(t.mass)}</p>` : ''}${t.ablauf ? `<div class="sub">Ablauf</div><ol class="msa">${t.ablauf.split('\n').filter(Boolean).map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}
    <div class="sub"><span class="grow">Ab wann ist ein Junge besser?</span>${inf(`Darunter kann es Zufall sein.${t.quelle ? ` Die Grenze ist zuerst geschätzt, <a href="${esc(t.quelle)}" target="_blank" rel="noopener">Quelle</a>.` : ''} Nach zwei Abenden mit mindestens zehn Jungs rechnet die App eure eigene Schwankung aus.`)}</div><p class="msp">Ab <b>${t.mdc} %</b>, die Mannschaft ab <b>${t.team} %</b>.${E && E.v !== t.mdc ? ` Eure eigene Schwankung: ${E.v} % (${E.n} Jungs).${nur ? '' : ` <button class="link" data-a="msGrenze" data-id="${esc(id)}" data-v="${E.v}">${E.v} % nehmen</button>`}` : ''}</p>
    <div class="sub">Abende</div>${a.length ? `<div class="att-chips">${a.map(m => `<button class="attc" ${nur ? 'disabled' : `data-a="msAbend" data-id="${esc(id)}" data-d="${m.date}"`}>${D.short(m.date)} <i>${Object.keys(m.w).length} Jungs${m.nass ? ', nass' : ''}</i></button>`).join('')}</div>` : '<p class="msp mute">Noch keine Daten.</p>'}${nur ? '' : `<button class="link sm" data-a="msEdit" data-id="${esc(id)}" style="margin-top:12px">Test ändern</button>`}`,
    nur ? '' : `<button class="btn primary" data-a="msAbend" data-id="${esc(id)}">Abend eintragen</button>`);
}
function msTestForm(id) {
  const t = id ? msTest(id) : { besser: 'runter', versuche: 2, bsp: '16,4', einheit: 's', mdc: 12, team: 5 }, n = id ? msAbende(t).length : 0;
  openForm({ title: id ? 'Test ändern' : 'Neuer Test', value: { ...t, versuche: String(t.versuche), aus: !!t.aus }, top: n ? `<div class="warnbox">Es gibt schon ${cap(n, 'Abend', 'Abende')}. Änderst du Aufbau oder Ablauf, passen alte und neue Werte nicht mehr zusammen. Dann lieber einen neuen Test anlegen.</div>` : '',
    fields: [{ k: 'name', l: 'Name', auto: !id }, [{ k: 'bsp', l: 'So sieht ein Wert aus', ph: 'z. B. 16,4' }, { k: 'einheit', l: 'Einheit', ph: 's, m, Treffer' }], { k: 'besser', l: 'Besser ist', t: 'seg', opts: [['runter', 'weniger'], ['rauf', 'mehr']] }, { k: 'versuche', l: 'Läufe pro Abend', t: 'seg', opts: [['1', '1'], ['2', '2'], ['3', '3']] },
      [{ k: 'mdc', l: 'Junge besser ab (%)', t: 'number' }, { k: 'team', l: 'Mannschaft ab (%)', t: 'number' }], { k: 'mass', l: 'Aufbau', t: 'textarea' }, { k: 'ablauf', l: 'Ablauf, ein Schritt je Zeile', t: 'textarea' }, [{ k: 'von', l: 'Start ab', t: 'date' }, { k: 'bis', l: 'Wiederholung ab', t: 'date' }], ...(id ? [{ k: 'aus', l: 'Ausblenden (Werte bleiben)', t: 'toggle' }] : [])],
    onSave: async v => { if (!(v.name || '').trim()) return toast('Bitte einen Namen eingeben'); if (!/^\d+([.,]\d+)?$/.test((v.bsp || '').trim())) return toast('Bitte einen Beispielwert eintragen, z. B. 16,4');
      const q = { ...t, ...v, id: id || 'test-' + Date.now().toString(36), name: v.name.trim(), bsp: v.bsp.trim(), versuche: +v.versuche || 1, mdc: +v.mdc || 12, team: +v.team || 5 }, l = msTests(); if (!id) { delete q.alter; delete q.quelle; }
      if (Store.put('setting:tests', 'setting', { ...(Store.data('setting:tests') || {}), l: id ? l.map(x => x.id === id ? q : x) : [...l, q] }) === false) return; await Sheet.close(); render(); } });
}
// Jetzt dran: am Trainingstag und am Tag danach, bis zwei Abende der Runde stehen
function msJetzt(add) {
  if (ROLE === 'viewer' || !players().length) return; const t = D.today();
  for (const x of msAkt()) { const von = [x.bis, x.von].find(d => d && t >= d && D.diff(d, t) <= MS_RUNDE); if (!von) continue; const a = msAbende(x).filter(m => m.date >= von); if (a.length >= 2 || a.some(m => D.diff(m.date, t) <= 1)) continue;
    const tag = [t, D.add(t, -1)].find(d => { const tr = trainingOn(d); return d >= von && tr && !tr.dd.cancelled && (d < t || new Date() > trainEnd(tr)); }); if (tag) add(1.2, 'clock', `${x.name} eintragen`, a.length ? 'Zweiter Abend, vom Zettel abtippen' : 'Vom Zettel abtippen', `data-a="msAbend" data-id="${esc(x.id)}" data-d="${tag}"`, 'Eintragen'); }
}

// ── Startstufe: jeder Trainer für sich, die niedrigere gilt ──
const TPS_TAGE = 14, tpStarts = x => { const l = (x.start || []).filter(e => e.ba === x.ba).sort((a, b) => a.d.localeCompare(b.d)); return l.filter(e => D.diff(l[0].d, e.d) <= TPS_TAGE); };
const stName = w => w && Store.items.has(w) ? firstName(w) : 'Trainer';
// Wer kann noch einschätzen? Eigener Eintrag vom selben Tag ist änderbar, sonst bleibt er stehen
const stFrei = (x, who, d) => { const l = tpStarts(x), e = l.find(q => q.who === who); return e ? e.d === d : d >= x.date && (!l.length || Math.abs(D.diff(l[0].d, d)) <= TPS_TAGE); };
function stSheet() {
  const S = UI.st, l = msReihe().filter(p => ipAkt(p.id) && (!S.nur || p.id === S.nur)), ohne = S.nur ? 0 : players().length - msReihe().filter(p => ipAkt(p.id)).length, C = coaches();
  Sheet.open('Startstufe eintragen', `<div class="msk"><input type="date" value="${S.d}" max="${D.today()}" data-std="1" aria-label="Datum">${C.length ? `<div class="att-chips">${C.map(c => `<button class="attc pk ${S.who === c.id ? 'on' : ''}" data-a="stWer" data-v="${esc(c.id)}">${esc(firstName(c.id))}</button>`).join('')}</div>` : ''}</div>
    <p class="tiny mute">0 noch gar nicht · 1 allein · 2 gegen Gegner · 3 Spielform · 4 im Spiel. Nicht gesehen: frei lassen. Jeder schätzt für sich, die niedrigere Stufe gilt.</p>
    <div class="stl">${l.map(p => { const x = ipAkt(p.id), n = tpStarts(x).filter(e => e.who !== S.who).length, frei = stFrei(x, S.who, S.d), v = S.v[p.id]; return `<section><div class="row"><b class="grow">${p.number ? `<i>${esc(p.number)}</i> ` : ''}${esc(p.short || p.name)}</b><small>${esc((DEVA[x.ba] || {}).l || '')}</small></div>${frei ? `<div class="stb">${[0, 1, 2, 3, 4].map(s => `<button class="${v === s ? 'on' : ''}" data-a="stTap" data-id="${esc(p.id)}" data-s="${s}" aria-pressed="${v === s}">${s}</button>`).join('')}</div>` : `<small>${S.d < x.date ? `Der Plan beginnt erst am ${D.short(x.date)}` : 'steht schon fest'}</small>`}${n ? '<small>ein anderer Trainer hat schon eingeschätzt</small>' : ''}</section>`; }).join('') || '<p class="mute">Noch kein Spieler hat einen Entwicklungsplan. Leg zuerst fest, woran er arbeitet.</p>'}</div>${ohne && l.length ? `<p class="tiny mute">${cap(ohne, 'Spieler hat', 'Spieler haben')} noch keinen Plan und fehlen hier.</p>` : ''}`,
    `<button class="btn primary" data-a="stSave" ${Object.keys(S.v).length ? '' : 'disabled'}>Speichern</button>`);
}
function stLaden() { const S = UI.st; S.v = {}; for (const p of players()) { const x = ipAkt(p.id), e = x && tpStarts(x).find(q => q.who === S.who && q.d === S.d); if (e) S.v[p.id] = e.s; } }
document.addEventListener('change', e => { if (e.target.dataset && e.target.dataset.std && e.target.value) { UI.st.d = e.target.value; stLaden(); stSheet(); } });
// Wie viele Jungs haben seit ihrer Startstufe mindestens eine Stufe geschafft?
function stZahl() { let n = 0, ok = 0; for (const p of players()) { const l = ipOf(p.id).filter(x => tpStarts(x).length); if (!l.length) continue; n++; if (l.some(x => { const s = tpStand(p.id, x); return s.s > s.start; })) ok++; } return { n, ok }; }

// ── Seite: Werden wir besser? ──
function viewMessen() {
  const ps = players(), T = msAkt(), Z = stZahl(), nur = ROLE === 'viewer', leer = '<span class="msg">noch keine Daten</span>';
  if (!ps.length) return { title: 'Fortschritt', back: true, html: '<div class="empty">Noch keine Spieler im Kader.</div>' };
  let h = T.map(t => { const x = msTeam(t); return `<section class="card msc" data-a="msOpen" data-id="${esc(t.id)}"><h3>${esc(t.name)}, Mannschaft</h3>${x.a == null ? leer : `<div class="msv"><div><small>Start</small><b>${msTxt(t, x.a)}</b></div><div><small>Zuletzt</small>${x.b == null ? '<span class="msg">fehlt noch</span>' : `<b>${msTxt(t, x.b)}</b>`}</div></div><small class="mute">Schnitt aus ${x.b == null ? cap(x.l.length, 'Junge', 'Jungs') : `${cap(x.l.length, 'Junge, der', 'Jungs, die')} beide Male da ${x.l.length === 1 ? 'war' : 'waren'}`}</small>`}<p>${esc(msSatz(t, x))}</p></section>`; }).join('');
  h += `<section class="card msc"><h3>Eine Stufe geschafft</h3>${Z.n ? `<div class="msv"><div><b>${Z.ok} von ${Z.n}</b></div></div><small class="mute">Jungs mit Startstufe. Eine Stufe zählt erst, wenn ihr sie an zwei Tagen gesehen habt.</small>` : leer}</section>`;
  const F = []; for (const t of T) { const R = msRunden(t), r = msPaar(R).b, wie = p => R.filter(q => msWert(q, p.id) !== null).length, a = ps.filter(p => !wie(p)).length, b = r || (t.bis && D.today() >= t.bis) ? ps.filter(p => wie(p) && (r ? msWert(r, p.id) === null : wie(p) < 2)).length : 0; if (a) F.push([a, `${t.name}: Startwert`, `data-a="msOpen" data-id="${esc(t.id)}"`]); if (b) F.push([b, `${t.name}: Wiederholung`, `data-a="msOpen" data-id="${esc(t.id)}"`]); }
  const o = ps.length - ps.filter(p => ipOf(p.id).some(x => tpStarts(x).length)).length; if (o) F.push([o, 'Startstufe', nur ? '' : 'data-a="stOpen"']);
  if (F.length) h += sec('Noch offen, wenn du magst') + `<div class="card list">${F.map(([n, l, a]) => `<div class="li" ${a}><div class="grow"><div class="t">${esc(l)}</div><div class="s">bei ${cap(n, 'Jungen', 'Jungs')}</div></div>${a ? icon('chev', 'chev') : ''}</div>`).join('')}</div>`;
  return { title: 'Fortschritt', back: true, html: `<h2 class="msh">Werden wir besser?</h2>${h}${lkKarte()}` };
}

// ── „Wer hat gespielt?“: Halbzeiten genügen ──
const WER = { g: ['ganz', 'beide Halbzeiten'], 1: ['1. HZ', 'erste Halbzeit'], 2: ['2. HZ', 'zweite Halbzeit'], b: ['Bank', 'nicht gespielt'], w: ['–', 'nicht dabei'], '?': ['?', 'noch offen'] };
// Nur die Startelf ist vorbelegt. Die Bank bleibt offen, sonst schreibt ein blinder Tipp falsche Minuten.
// Offene antippen = Ausnahme (nicht gespielt), der Rest mit „Alle haben gespielt“.
const WER_KREIS = { s: ['g', '1', 'w', 'b', '2'], b: ['2', 'b', 'w', 'g', '1'], w: ['w', '2', 'b', 'g', '1'] };
const werMoeglich = g => !!g && !g.cancelled && !g.tentative && g.date <= D.today() && !PLACE_TYPES.includes(g.type) && !lvGroup(g) && !(g.subs || []).length && !liveOn(g) && (!g.mins || !!g.wer) && players().length > 0;
const werOffen = g => werMoeglich(g) && !g.mins;
function werVor(g) {
  const da = id => Store.items.has(id), ab = new Set([...(g.out || []), ...spAb(spGid(g))]), alt = Store.all('game').filter(x => x.id !== g.id && !x.cancelled && x.date < g.date && (x.start11 || []).length).sort(byDate).pop();
  let sq = (g.squad || []).filter(da), st = (g.start11 || []).filter(da), aus = ''; if (!sq.length && !st.length && alt) { sq = (alt.squad || []).filter(da); aus = alt.opponent; }
  if (!st.length && alt) { st = alt.start11.filter(id => da(id) && (!sq.length || sq.includes(id))); aus = aus || alt.opponent; } sq = [...new Set([...st, ...sq])];
  const v = {}, o = {}; for (const p of players()) { const id = p.id; o[id] = ab.has(id) || !sq.includes(id) ? 'w' : st.includes(id) ? 's' : 'b'; v[id] = g.wer ? g.wer[id] || 'w' : { s: 'g', b: '?', w: 'w' }[o[id]]; } return { v, o, st: st.length > 0, aus: g.wer ? '' : aus };
}
function werSheet(id, dann) {
  const g = Store.get(id); if (!g) return; if (!UI.wer || UI.wer.id !== id) UI.wer = { id, dann: !!dann, ...werVor(g) }; const S = UI.wer, ps = msReihe(), n = k => ps.filter(p => S.v[p.id] === 'g' || S.v[p.id] === k).length, offen = ps.filter(p => S.v[p.id] === '?').length;
  const gr = (o, l, knopf = '') => { const x = ps.filter(p => S.o[p.id] === o); return x.length ? `<div class="sub"><span class="grow">${l}</span>${knopf}</div><div class="wer">${x.map(p => { const v = S.v[p.id]; return `<button class="w${v === '?' ? 'o' : v}" data-a="werTap" data-id="${esc(p.id)}" aria-label="${esc(p.short || p.name)}: ${WER[v][1]}"><b>${esc(p.short || p.name)}</b><small>${WER[v][0]}</small></button>`; }).join('')}</div>` : ''; };
  Sheet.open('Wer hat gespielt?', `${S.dann && ntAn(id) ? ntBalken() : ''}<p class="tiny mute">${esc(shortOpp(g.opponent))}, ${D.long(g.date).replace(/\.$/, '')}. ${S.aus ? `Vorbelegt vom Spiel gegen ${esc(shortOpp(S.aus))}. ` : ''}Name antippen ändert.</p>${gr('s', 'Startelf')}${gr('b', 'Von der Bank', offen ? '<button class="btn sm" data-a="werAlle">Alle haben gespielt</button>' : '')}${gr('w', 'Nicht dabei')}`,
    `<div class="werz"><small>${offen ? `<b>${offen} noch offen</b><br>Wer nicht spielte: antippen` : `1. HZ <b>${n('1')}</b> · 2. HZ <b>${n('2')}</b>${n('2') > MS_ELF || n('1') > MS_ELF ? '<br>Mehr als elf teilen sich die Zeit' : ''}`}</small><button class="btn" data-a="werSpaeter">Später</button><button class="btn primary" data-a="werSave" ${!offen && n('1') + n('2') ? '' : 'disabled'}>Passt</button></div>`); Sheet.kind = 'wer';
}
// Minuten: Wer in einer Halbzeit mitgemacht hat, teilt sie sich mit den anderen. Bleibt eine Schätzung.
function werMin(v, len) { const e = Object.entries(v), a = k => MS_ELF / Math.max(MS_ELF, e.filter(([, x]) => x === 'g' || x === k).length) * len / 2, q = { 1: a('1'), 2: a('2') }; return Object.fromEntries(e.filter(([, x]) => x !== 'w').map(([id, x]) => [id, Math.round(x === 'g' ? q[1] + q[2] : q[x] || 0)])); }
const nachTore = id => werOffen(Store.get(id)) ? (UI.wer = null, werSheet(id, true)) : reflSheet(id);
const werZeile = g => werMoeglich(g) ? `<div class="linkrow" data-a="werOpen" data-id="${esc(g.id)}"><span class="grow">${g.wer ? `<b>Gespielt haben ${Object.values(g.wer).filter(x => x !== 'b').length}</b> · Minuten ungefähr` : '<b>Wer hat gespielt?</b> eintragen'}</span>${icon('chev', 'chev')}</div>` : '';

Object.assign(window.AX, {
  msOpen: el => msSheet(el.dataset.id), msAbend: el => msStart(el.dataset.id, el.dataset.d), msEdit: el => msTestForm(el.dataset.id),
  msNass: el => { const E = UI.ms; E.nass = !E.nass; E.kopf = true; el.classList.toggle('on', E.nass); el.setAttribute('aria-pressed', E.nass); },
  msFertig: async () => { if (document.activeElement && 'ms' in document.activeElement.dataset) msNimm(document.activeElement);
    const E = UI.ms, t = msTest(E.t), q = msReihe().filter(p => E.hand.has(p.id) && msFrag(t, E.w[p.id]));
    if (q.length && !confirm(`Stimmt das so?\n${q.map(p => `${p.short || p.name}: ${E.w[p.id].filter(msZahl).map(v => msTxt(t, v)).join(' und ')}`).join('\n')}`)) return $(`.msr[data-p="${q[0].id}"]`).scrollIntoView({ block: 'center' });
    if (msSichern() === false) return; UI.ms = null; await Sheet.close(); toast('Gespeichert'); render(); },
  msGrenze: el => { if (Store.put('setting:tests', 'setting', { ...(Store.data('setting:tests') || {}), l: msTests().map(t => t.id === el.dataset.id ? { ...t, mdc: +el.dataset.v } : t) }) === false) return; render(); msSheet(el.dataset.id); },
  stOpen: el => { UI.st = { d: D.today(), who: (UI.st || {}).who || (coaches()[0] || {}).id || '', nur: el.dataset.id || '', v: {} }; stLaden(); stSheet(); },
  stWer: el => { UI.st.who = el.dataset.v; stLaden(); stSheet(); },
  stTap: el => { const v = UI.st.v, { id, s } = el.dataset; if (v[id] === +s) v[id] = null; else v[id] = +s; stSheet(); },
  stSave: async () => { const S = UI.st; let n = 0; for (const [pid, s] of Object.entries(S.v)) { const x = ipAkt(pid); if (!x || !stFrei(x, S.who, S.d)) continue; const l = (x.start || []).filter(e => !(e.ba === x.ba && e.who === S.who && e.d === S.d)); if (Store.patch(x.id, 'idp', { start: s === null ? l : [...l, { ba: x.ba, s, d: S.d, who: S.who }] }) === false) return; if (s !== null) n++; }
    TPC.leer(); toast(`${cap(n, 'Startstufe', 'Startstufen')} gespeichert`); render(); if (S.nur) return ipSheet(S.nur); await Sheet.close(); },
  werOpen: el => { UI.wer = null; werSheet(el.dataset.id); },
  werTap: el => { const S = UI.wer, id = el.dataset.id, k = WER_KREIS[S.o[id]]; S.v[id] = S.v[id] === '?' ? 'b' : k[(k.indexOf(S.v[id]) + 1) % k.length]; if (navigator.vibrate) navigator.vibrate(12); werSheet(S.id); },
  // Ohne bekannte Startelf heißt „alle“: ganz (die Zeit wird geteilt), sonst zweite Halbzeit
  werAlle: () => { const S = UI.wer; for (const id in S.v) if (S.v[id] === '?') S.v[id] = S.st ? '2' : 'g'; werSheet(S.id); },
  werSpaeter: async () => { const S = UI.wer; UI.wer = null; if (S.dann && ntAn(S.id)) { UI.nt.ohneWer = true; return ntWeiter(); } await Sheet.close(); if (S.dann) reflSheet(S.id); },
  werSave: async () => { const S = UI.wer, g = Store.data(S.id), len = gameLen(g), wer = Object.fromEntries(Object.entries(S.v).filter(([, x]) => x !== 'w')), sq = g.squad || [], st = g.start11 || [], eins = Object.keys(wer).filter(id => wer[id] === 'g' || wer[id] === '1');
    const part = { wer, mins: werMin(S.v, len), minsLen: len, squad: [...sq.filter(id => wer[id] || !Store.items.has(id)), ...Object.keys(wer).filter(id => !sq.includes(id))] }; if (!st.length && eins.length <= MS_ELF) part.start11 = eins;
    if (Store.patch(S.id, 'game', part) === false) return; UI.wer = null; if (S.dann && ntAn(S.id)) { render(); return ntWeiter(); } await Sheet.close(); toast('Gespeichert'); render(); if (S.dann) reflSheet(S.id); },
});
