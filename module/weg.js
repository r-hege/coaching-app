'use strict';
/* Entwicklungsweg (Version 5.4): ein klarer Ablauf je Sechs-Wochen-Block, nach dem Vorbild der Leistungszentren.
   1. Beobachten  – jede Woche 2 bis 3 Themen (je zwei verwandte Merkmale), nach einem Block war jedes Merkmal bei jedem Spieler dran
   2. Planen      – jeder Spieler hat einen eigenen Plan für sechs Wochen: eine Stärke, eine Baustelle, drei Aufträge
   3. Trainieren  – Individualfenster: kleine Gruppen nach Baustelle, zwölf Minuten im Training
   4. Besprechen  – jeder Spieler alle sechs Wochen ein Gespräch (Vorbild: Premier-League-Akademien, U12 bis U18)
   devr:<KW>:<Merkmal> { k, date, u: [besser], d: [schlechter], ids: [bewertet], lv: { Spieler: since vorher } }
   week.rd = [Themen], wenn der Trainer selbst gewählt hat
   idp:<id> { player, date, st, ba, ziel, train, heim, spiel, who, fazit: '' | 'ja' | 'teils' | 'nein', ende }
   week.days[d].indi { min, g: [{ k: Thema, ids, who }] }
   Zwei Pfeile nach oben seit der letzten Änderung = ein Level höher. Ein Pfeil nach unten nimmt einen nach oben zurück.
   Nichts davon steht auf der Spieler-Seite, in geteilten Texten und PDFs nie ein Level. */
window.AX = window.AX || {};

// ── 14 Themen: immer zwei Merkmale, die man zusammen gut sieht ──
const THEMEN = [
  { k: 'fuss', l: 'Fuß', a: ['fs', 'wf'], ph: ['EBB', 'FUN'] }, { k: 'pass', l: 'Pass', a: ['sp', 'lp'], ph: ['EBB'] },
  { k: 'kontakt', l: 'Kontakt und Übersicht', a: ['ctrl', 'vis'], ph: ['EBB', 'UBG'] }, { k: 'stell', l: 'Stellungsspiel', a: ['posb', 'posn'], ph: ['GBB', 'EBB'] },
  { k: 'zwk', l: 'Zweikampf', a: ['mark', 'tack'], ph: ['GBB', 'UBV'] }, { k: 'eins', l: '1 gegen 1', a: ['d1', 'o1'], ph: ['GBB', 'UBG', 'FUN'] },
  { k: 'schuss', l: 'Schuss', a: ['fin', 'dist'], ph: ['UBG', 'STD'] }, { k: 'tempo', l: 'Tempo', a: ['acc', 'spd'], ph: ['UBG', 'ATH'] },
  { k: 'reakt', l: 'Reaktion und Beweglichkeit', a: ['react', 'mob'], ph: ['UBV', 'ATH'] }, { k: 'einsatz', l: 'Einsatz und Konzentration', a: ['eff', 'conc'], ph: ['UBV', 'STD'] },
  { k: 'kraft', l: 'Kraft und Ausdauer', a: ['str', 'end'], ph: ['ATH'] }, { k: 'komm', l: 'Führung und Kommunikation', a: ['lead', 'com'], ph: ['GBB', 'STD'] },
  { k: 'kopf', l: 'Entscheidung und Lernen', a: ['dec', 'learn'], ph: ['UBG', 'EBB'] }, { k: 'mut', l: 'Mut und Nerven', a: ['mut', 'nerv'], ph: ['FUN', 'STD'] }];
const thOf = k => THEMEN.find(t => t.k === k);
// Torhüter haben sieben eigene Merkmale, sie laufen beim passenden Feldspieler-Merkmal mit
const TWM = { fin: 'kick', dist: 'throw', mark: 'high', tack: 'refl', d1: 'gk1', o1: 'drib', posn: 'anti' }, TWR = Object.fromEntries(Object.entries(TWM).map(([a, b]) => [b, a]));
const thVon = a => THEMEN.find(t => t.a.includes(TWR[a] || a));
// Name für Feldspieler (Torhüter haben bei „Stellungsspiel“ eine eigene Bezeichnung)
const dvL = a => (DEVG.flatMap(g => g.a).find(x => x[0] === a) || [a, (DEVA[a] || {}).l || a])[1];
// Woran sieht man es? Ein klares Bild je Merkmal, damit alle Trainer dasselbe meinen
const BEOB = {
  fs: 'Kommt der Ball mit dem starken Fuß scharf und genau an?', wf: 'Nimmt er den schwachen Fuß, ohne sich den Ball zurechtzulegen?', sp: 'Druck und richtiger Fuß: Kann der Mitspieler sofort weiterspielen?', lp: 'Kommt der lange Ball in den Lauf statt nur nach vorn?',
  ctrl: 'Ist der Ball nach dem ersten Kontakt spielbereit und weg vom Gegner?', vis: 'Schaut er sich um, bevor der Ball kommt?', posb: 'Steht er offen und anspielbar, bevor der Mitspieler ihn braucht?', posn: 'Verschiebt er mit dem Ball und hält den Abstand?',
  mark: 'Sieht er Ball und Gegner gleichzeitig?', tack: 'Wartet er auf den richtigen Moment, statt zu springen?', d1: 'Stellt er den Gegner, seitlich und tief, und lenkt ihn weg?', o1: 'Geht er mutig ins Duell und kommt mit Tempo vorbei?',
  fin: 'Schließt er schnell ab und trifft das Tor?', dist: 'Kommt der Schuss aus der Distanz flach und aufs Tor?', acc: 'Gewinnt er die ersten fünf Meter?', spd: 'Hält er das Tempo über 20 bis 30 Meter?',
  react: 'Reagiert er sofort, wenn der Ball verloren geht oder abprallt?', mob: 'Kommt er tief in die Knie und schnell um die Kurve?', eff: 'Läuft er auch die Wege, die keiner sieht?', conc: 'Ist er in der letzten Viertelstunde noch da?',
  str: 'Behauptet er sich Körper an Körper?', end: 'Ist er am Ende noch so aktiv wie am Anfang?', lead: 'Hilft er anderen, besser zu spielen?', com: 'Gibt er kurze, hilfreiche Kommandos?',
  dec: 'Wählt er meistens die beste Lösung, nicht die erste?', learn: 'Setzt er einen Hinweis im selben Training um?', mut: 'Fordert er den Ball, auch nach einem Fehler?', nerv: 'Bleibt er ruhig, wenn es eng wird?',
  kick: 'Landet der Abschlag in der Zielzone?', throw: 'Kommt der Abwurf in den Lauf und schnell?', high: 'Greift er den Ball am höchsten Punkt und ruft?', refl: 'Sind die Hände vor dem Körper bereit?', gk1: 'Verkürzt er den Winkel und bleibt lange stehen?', drib: 'Dribbelt er an, bis einer kommt?', anti: 'Steht er früh richtig und läuft Bälle hinter der Kette ab?' };

// ── Sechs-Wochen-Block ──
const WEG_START = '2027-01-11', WEG_W = 6;
const wegVon = (d = D.today()) => { const s = D.week(setting().wegStart || WEG_START).monday; return D.add(s, Math.floor(D.diff(s, d) / (WEG_W * 7)) * WEG_W * 7); };
const wegTr = key => weekDays(key).some(d => { const dt = D.add(D.fromKey(key), d - 1), dd = ((weekData(key).days || {})[d]) || {}; return !dd.cancelled && phaseAt(dt) && !(isHoliday(dt) && !trainingPlanned(dd)); });
// Runden je Merkmal, kurz gemerkt: der Verlauf aller Spieler fragt das sehr oft ab
const RD = { i: null, t: 0, leer() { this.i = null; }, get() { const n = performance.now(); if (!this.i || n - this.t > 80 || n < this.t) { this.t = n; this.i = {}; for (const x of Store.all('devr')) (this.i[x.k] ||= []).push({ ...x, U: new Set(x.u || []), Dn: new Set(x.d || []), I: new Set(x.ids || []) }); } return this.i; } };
const rdMarks = (pid, a, since) => [...(RD.get()[a] || []).filter(x => x.date > since && x.I.has(pid)).map(x => ({ d: x.date, v: x.U.has(pid) ? 'u' : x.Dn.has(pid) ? 'd' : 's' })), ...beoMarks(pid, a, since)];
// Punktestand eines Merkmals seit der letzten Level-Änderung
const devZahl = (pid, a) => devMarks(pid, a).reduce((c, v) => v === 'u' ? c + 1 : v === 'd' ? c - 1 : c, 0);
const thIn = (t, von, bis) => t.a.every(a => (RD.get()[a] || []).some(x => x.date >= von && x.date <= bis));
const thLast = (t, vor) => t.a.map(a => (RD.get()[a] || []).map(x => x.date).filter(d => d < vor).sort().pop() || '').sort()[0];
// Fahrplan des Blocks: Vergangenes, wie es war; der Rest wird nach Wochenschwerpunkt und „lange nicht dran“ verteilt
function fahrplan(d = D.today()) {
  const von = wegVon(d), ks = Array.from({ length: WEG_W }, (_, i) => D.week(D.add(von, i * 7)).key), jetzt = D.week(D.today()).key, off = new Set(THEMEN.map(t => t.k)), spaeter = new Set(ks.filter(k => k > jetzt).flatMap(k => weekData(k).rd || [])), out = [];
  ks.forEach((key, i) => {
    const mon = D.fromKey(key), war = THEMEN.filter(t => thIn(t, mon, D.add(mon, 6))).map(t => t.k), w = weekData(key); let l = war;
    if (key >= jetzt) {
      if (w.rd) l = w.rd.filter(thOf); else { const rest = Math.max(1, ks.slice(i).filter(wegTr).length), n = wegTr(key) ? Math.min(4, Math.max(2, Math.ceil(off.size / rest))) : 0, ph = GP[w.phase] ? w.phase : key === jetzt ? plFocus(key).ph : '', s = t => { const j = t.ph.indexOf(ph); return j < 0 ? 2 : j ? 1 : 0; };
        l = THEMEN.filter(t => off.has(t.k) && !spaeter.has(t.k)).map((t, j) => ({ t, s: s(t), v: thLast(t, mon), j })).sort((a, b) => a.s - b.s || a.v.localeCompare(b.v) || a.j - b.j).slice(0, n).map(x => x.t.k); }
      l = [...new Set([...l, ...war])];
    }
    l.forEach(k => off.delete(k)); out.push({ key, l, war, tr: wegTr(key) });
  });
  return { von, bis: D.add(von, WEG_W * 7 - 1), w: out, fertig: THEMEN.filter(t => thIn(t, von, D.add(von, WEG_W * 7 - 1))).length, rest: [...off] };
}
const rdWoche = () => { const j = D.week(D.today()).key; return (fahrplan().w.find(x => x.key === j) || { l: [] }).l; };
const rdDa = a => Store.data(`devr:${D.week(D.today()).key}:${a}`);
const rdThFertig = k => thOf(k).a.every(rdDa);
const rdOffen = () => players().some(p => devP(p.id)) ? rdWoche().filter(k => !rdThFertig(k)) : [];
const rdIds = a => players().filter(p => devP(p.id) && devK(p.id).includes(a)).map(p => p.id);

// ── Runde: ein Merkmal, alle Spieler ──
function rdStart(th, i = 0) { const T = thOf(th), a = T.a[i], m = {}; for (const k of [a, TWM[a]].filter(Boolean)) { const x = rdDa(k); if (x) { (x.u || []).forEach(id => m[id] = 'u'); (x.d || []).forEach(id => m[id] = 'd'); } } UI.rd = { th, i, a, m }; rdSheet(); }
function rdSheet() {
  const R = UI.rd, T = thOf(R.th), tw = TWM[R.a], ids = rdIds(R.a), ti = tw ? rdIds(tw) : [], n = Object.keys(R.m).length, liste = rdWoche(), alle = liste.includes(R.th) ? liste : [R.th], q = alle.length * 2, p = alle.indexOf(R.th) * 2 + R.i;
  const chip = (id, a) => { const v = R.m[id], z = devZahl(id, a) - (rdDa(a) ? (v0 => v0 === 'u' ? 1 : v0 === 'd' ? -1 : 0)((rdDa(a).u || []).includes(id) ? 'u' : (rdDa(a).d || []).includes(id) ? 'd' : '') : 0), lvl = v === 'u' && z >= 1; return `<button class="attc ${v || ''}" data-a="rdTap" data-id="${esc(id)}" aria-label="${esc(playerName(id))}${v === 'u' ? ', besser' : v === 'd' ? ', schlechter' : ''}">${v ? `<i>${v === 'u' ? '↑' : '↓'}</i>` : z >= 1 ? '<em></em>' : ''}${esc(playerName(id))}${lvl ? '<u>+1?</u>' : ''}</button>`; };
  const nach = g => ids.filter(id => pgroup(Store.get(id)) === g), rest = ids.filter(id => !GROUPS.includes(pgroup(Store.get(id))));
  Sheet.open('Themen der Woche', `<div class="rdp">${Array.from({ length: q }, (_, j) => `<i class="${j < p ? 'ok' : j === p ? 'now' : ''}"></i>`).join('')}</div>
    <div class="rdh"><small>${esc(T.l)}</small><b>${esc(dvL(R.a))}</b><p>${esc(BEOB[R.a] || '')}</p></div>
    ${ids.length + ti.length ? [...GROUPS.filter(g => g !== 'TW').map(g => [GROUPL[g], nach(g)]), ...(tw ? [] : [['Torhüter', nach('TW')]]), ['Weitere', rest]].filter(x => x[1].length).map(([l, x]) => `<div class="rdg"><small>${l}</small><div class="att-chips rdc">${x.map(id => chip(id, R.a)).join('')}</div></div>`).join('') : '<div class="small mute">Erst brauchen die Spieler eine Start-Einstufung unter Entwicklung.</div>'}
    ${ti.length ? `<div class="rdg"><small>Torhüter: ${esc(DEVA[tw].l)}. ${esc(BEOB[tw] || '')}</small><div class="att-chips rdc">${ti.map(id => chip(id, tw)).join('')}</div></div>` : ''}
    <div class="tiny mute" style="margin-top:12px">1× tippen: besser. 2×: schlechter. Alle anderen bleiben gleich. Der grüne Punkt heißt: Noch ein Pfeil nach oben und die App schlägt ein Level mehr vor.</div>`,
    `${p ? `<button class="btn" data-a="rdZur" aria-label="Zurück">${icon('left')}</button>` : ''}<button class="btn primary" data-a="rdSave" ${ids.length + ti.length ? '' : 'disabled'}>${n ? `${n} geändert` : 'Alle gleich'}, ${p < q - 1 ? 'weiter' : 'fertig'}</button>`);
}
// Level ändern und merken, seit wann neu gezählt wird
function lvSetzen(id, k, dir, seit) { const p = { ...devP(id) }, from = (p.lv || {})[k]; if (!from) return 0; const to = Math.max(1, Math.min(10, from + dir)); if (to === from) return 0; p.lv = { ...p.lv, [k]: to }; p.since = { ...(p.since || {}), [k]: seit }; p.hist = [...(p.hist || []), { date: D.today(), a: k, from, to }]; Store.put('devp:' + id, 'devp', p); return to; }
function rdSpeichern(a, m) {
  const key = D.week(D.today()).key, ids = rdIds(a); if (!ids.length) return []; const alt = rdDa(a), lv = { ...((alt || {}).lv || {}) }, hoch = [], wer = v => ids.filter(id => m[id] === v), u = wer('u');
  // Korrektur: War ein Spieler durch diese Runde gestiegen und der Pfeil ist jetzt weg, geht das Level zurück
  for (const id in lv) if (!u.includes(id)) { lvSetzen(id, a, -1, lv[id]); delete lv[id]; }
  if (Store.put(`devr:${key}:${a}`, 'devr', { k: a, date: D.today(), u, d: wer('d'), ids, lv }) === false) return null; RD.leer();
  // Rauf wie runter nur als Vorschlag (devSuggest), der Trainer bestätigt
  return hoch;
}
// Karte: Themen der Woche, Fortschritt im Block, Fahrplan
function rdThemen() { const l = rdWoche(); return `<div class="rdw">${l.map(k => { const T = thOf(k), ok = rdThFertig(k), x = T.a.map(rdDa).filter(Boolean), up = x.reduce((s, y) => s + (y.u || []).length, 0), dn = x.reduce((s, y) => s + (y.d || []).length, 0); return `<button class="${ok ? 'ok' : ''}" data-a="rdOpen" data-k="${k}"><span class="rdn">${ok ? '✓' : x.length ? '1/2' : ''}</span><span class="grow"><b>${esc(T.l)}</b><small>${ok ? up + dn ? `${up} besser, ${dn} schlechter` : 'angeschaut, nichts markiert' : T.a.map(a => esc(dvL(a))).join(' · ')}</small></span>${icon('chev', 'chev')}</button>`; }).join('') || `<div class="small mute">${wegTr(D.week(D.today()).key) ? 'Alle Themen dieses Blocks sind durch.' : 'Diese Woche ist kein Training. Nach der Pause geht es weiter.'}</div>`}</div>`; }
function rdKarte() {
  if (!players().some(p => devP(p.id)) || ROLE === 'viewer') return ''; const F = fahrplan(), j = D.week(D.today()).key, eig = !!weekData(j).rd, ph = GP[weekData(j).phase];
  return `<div class="card rdk"><div class="km-h"><div class="grow"><b>Themen der Woche</b><small>${eig ? 'von dir gewählt' : ph ? `Schwerpunkt ${esc(ph.l)}` : 'nach dem, was lange nicht dran war'}</small></div><button class="btn sm" data-a="rdWahl">Wählen</button></div>${rdThemen()}
    <div class="rdb"><span class="prog"><i style="width:${F.fertig / 14 * 100}%"></i></span><small>${F.fertig} von 14 Themen in diesem Block, bis ${D.short(F.bis)}</small></div>
    <details class="gtd"><summary><span class="grow"><b>Fahrplan</b></span>${icon('chev', 'chev')}</summary><div class="rdf">${F.w.map(w => `<div class="${w.key === j ? 'now' : ''}"><small>KW ${+w.key.slice(6)}</small><span>${w.l.length ? w.l.map(k => `<em class="${thIn(thOf(k), F.von, F.bis) ? 'ok' : ''}">${esc(thOf(k).l)}</em>`).join('') : w.tr ? '–' : 'kein Training'}</span></div>`).join('')}</div>${F.rest.length ? `<div class="tiny mute" style="margin-bottom:8px">Bleibt offen: ${F.rest.map(k => esc(thOf(k).l)).join(', ')}. Wähle in einer Woche ein Thema mehr.</div>` : ''}</details></div>`;
}
function rdWahlSheet() {
  const j = D.week(D.today()).key, F = fahrplan(), S = UI.rdS, ph = weekData(j).phase || plFocus(j).ph;
  Sheet.open('Themen wählen', `<div class="tiny mute" style="margin-bottom:10px">Zwei bis drei pro Woche reichen, dann war nach sechs Wochen alles dran. ✓ = in diesem Block schon beurteilt.</div>${[['Passt zum Schwerpunkt', THEMEN.filter(t => t.ph.includes(ph))], ['Alle anderen', THEMEN.filter(t => !t.ph.includes(ph))]].map(([l, x]) => x.length ? `<div class="sub">${esc(l)}</div><div class="rdw">${x.map(t => `<button class="${S.includes(t.k) ? 'an' : ''}" data-a="rdWTap" data-k="${t.k}"><span class="rdn">${S.includes(t.k) ? '✓' : ''}</span><span class="grow"><b>${esc(t.l)}</b><small>${t.a.map(a => esc(dvL(a))).join(' · ')}</small></span>${thIn(t, F.von, F.bis) ? '<i>✓</i>' : ''}</button>`).join('')}</div>` : '').join('')}`,
    `<button class="btn" data-a="rdAuto">Automatisch</button><button class="btn primary" data-a="rdWSave" ${S.length ? '' : 'disabled'}>${cap(S.length, 'Thema', 'Themen')} nehmen</button>`);
}

// ── Aufträge je Merkmal: im Training, zu Hause (10 Minuten), im Spiel (zum Mitzählen) ──
const AUFTRAG = {
  fs: ['Jeder Pass scharf, jeder Schuss platziert', '50 Pässe gegen die Wand, scharf auf ein festes Ziel', 'Drei scharfe Pässe durch eine Linie'], wf: ['Die ersten zehn Kontakte immer mit dem schwachen Fuß', '100 Wandpässe nur mit dem schwachen Fuß', 'Fünf Aktionen mit dem schwachen Fuß'],
  sp: ['Immer in den Fuß passen, der vom Gegner weg ist', 'Wandpass mit zwei Kontakten, 5 × 1 Minute', 'Zehn Pässe hintereinander zum eigenen Mann'], lp: ['Einmal pro Spielform die Seite verlagern', '30 Flugbälle auf ein Ziel in 25 bis 30 m', 'Zwei Seitenwechsel, die ankommen'],
  ctrl: ['Erster Kontakt immer in den freien Raum', 'Wand: annehmen und mit dem ersten Kontakt drehen, 60 Mal', 'Fünf Mal mit dem ersten Kontakt nach vorn'], vis: ['Zwei Blicke über die Schulter, bevor der Ball kommt', 'Wandpass, vor jeder Annahme umdrehen und eine Zahl rufen', 'Vor jedem Ball einmal umschauen, der Trainer zählt mit'],
  posb: ['Offen stehen und anbieten, bevor der Pass gespielt wird', 'Ein Profi auf deiner Position, 10 Minuten nur ihn anschauen', 'Fünf Mal zwischen den Linien anspielbar sein'], posn: ['Mit jedem Pass des Gegners sofort mitverschieben', 'Eine Halbzeit schauen: Wo steht deine Position ohne Ball?', 'Nie weiter als acht Meter vom Nebenmann'],
  mark: ['Immer so stehen, dass du Ball und Gegner siehst', 'Schattenlauf mit einem Partner, 6 × 30 Sekunden', 'Dein Gegenspieler dreht sich höchstens zweimal auf'], tack: ['Erst stellen, dann zupacken, wenn der Ball weit weg ist', 'Einbeinstand und Ausfallschritt, 3 × 10 je Seite', 'Drei saubere Ballgewinne ohne Foul'],
  d1: ['Seitlich und tief stehen, Gegner nach außen lenken', 'Seitliche Schritte und schneller Richtungswechsel, 8 × 15 Sekunden', 'Kein Gegner kommt innen vorbei'], o1: ['In jedem Spiel zweimal bewusst ins Dribbling gehen', 'Zwei Finten je 30 Mal, zum Schluss mit Tempo', 'Drei Dribblings im letzten Drittel'],
  fin: ['Nach dem Kontakt sofort schießen, höchstens zwei Berührungen', '40 Schüsse flach in die Ecken, beide Füße', 'Zwei Abschlüsse aufs Tor'], dist: ['Einmal pro Spielform aus der zweiten Reihe schießen', '30 Schüsse aus 18 m, Spann, flach', 'Ein Fernschuss aufs Tor'],
  acc: ['Erste drei Schritte kurz und voll', '8 × 10 m aus verschiedenen Starts, volle Pause', 'Drei Laufduelle auf den ersten Metern gewinnen'], spd: ['Einmal pro Training mit vollem Tempo in die Tiefe', '5 × 30 m fliegend, 2 Minuten Pause', 'Drei tiefe Läufe mit vollem Tempo'],
  react: ['Nach jedem Ballverlust sofort der erste Schritt zum Ball', 'Ballfallen-Spiel mit Partner, 3 × 10', 'Nach Ballverlust drei Bälle sofort zurückholen'], mob: ['Aufwärmen: jede Bewegung ganz tief', '10 Minuten Hüfte, Sprunggelenk und Rücken', 'Immer tief in den Knien verteidigen'],
  eff: ['Ein Wettkampf pro Training, den du gewinnst', 'Schreib nach jedem Training auf: Wie viel habe ich gegeben, 1 bis 10?', 'Fünf Sprints für einen Mitspieler'], conc: ['Bei jeder Ansprache: Was ist mein eines Ziel?', 'Fünf Minuten Ballübung, Fehler nur zählen, nicht ärgern', 'Die ersten und die letzten fünf Minuten hellwach'],
  str: ['Im Zweikampf: tief, breit, Arm als Abstand', 'Liegestütze, Kniebeugen, Seitstütz, 3 Runden', 'Drei Bälle mit dem Körper behaupten'], end: ['In der letzten Spielform noch jeden Weg mitgehen', '20 Minuten locker laufen, einmal pro Woche', 'In der letzten Viertelstunde genauso viele Läufe wie am Anfang'],
  lead: ['Einmal pro Training eine Übung erklären', 'Überlege dir: Wem helfe ich morgen, und womit?', 'Nach einem Gegentor der Erste, der alle aufbaut'], com: ['„Zeit“, „Hintermann“, „Dreh“: jede Aktion mit einem Wort', 'Eine Szene anschauen und laut mitcoachen', 'Zehn hilfreiche Kommandos'],
  dec: ['Vor dem Ball zwei Lösungen im Kopf haben', 'Fünf Szenen anhalten: Was würdest du jetzt spielen?', 'Bei Überzahl die einfache Lösung wählen'], learn: ['Einen Hinweis pro Training sofort umsetzen', 'Nach jedem Training ein Satz: Was habe ich gelernt?', 'Den Auftrag von heute einmal zeigen'],
  mut: ['Den Ball fordern, gerade nach einem Fehler', 'Eine neue Finte lernen und morgen zeigen', 'Dreimal etwas Schwieriges versuchen'], nerv: ['Vor dem Schuss einmal ausatmen', 'Atemübung: 4 Sekunden ein, 6 aus, zwei Minuten', 'Nach einem Fehler: ausatmen, abhaken, nächste Aktion'],
  kick: ['Jeder Abschlag mit einem klaren Ziel', '20 Dropkicks und 20 Abstöße auf eine Zone', 'Vier Abschläge zum eigenen Mann'], throw: ['Nach dem Fangen sofort den Blick nach vorn', '30 Abwürfe über 20 m in ein Ziel', 'Zweimal das Spiel schnell mit dem Abwurf eröffnen'],
  high: ['Laut „Torwart“ rufen und den höchsten Punkt nehmen', 'Ball hochwerfen, abspringen, fangen, 40 Mal', 'Jede Flanke im Fünfmeterraum gehört dir'], refl: ['Hände vor dem Körper, Gewicht auf dem Vorfuß', 'Reaktionsball an der Wand, 5 × 1 Minute', 'Bei jedem Schuss rechtzeitig ruhig stehen'],
  gk1: ['Schnell raus, dann stehen bleiben', 'Rauslaufen und blocken, 3 × 8 mit Partner', 'Den Angreifer zum Abspielen zwingen'], drib: ['Andribbeln, bis ein Gegner kommt, dann passen', '100 Kontakte mit der Sohle und beiden Füßen', 'Dreimal ruhig von hinten herausspielen'], anti: ['Mit jedem Pass die Position anpassen', 'Eine Halbzeit nur einen Profi-Torwart anschauen', 'Zwei Bälle hinter der Kette ablaufen'] };
const POSM = { TW: ['refl', 'high', 'gk1', 'kick', 'sp', 'com', 'anti'], Abwehr: ['d1', 'posn', 'mark', 'tack', 'sp', 'com', 'acc'], Mittelfeld: ['vis', 'dec', 'sp', 'ctrl', 'posb', 'posn', 'end'], Sturm: ['fin', 'o1', 'acc', 'spd', 'ctrl', 'posb', 'mut'] };

// ── Entwicklungsplan je Spieler ──
const ipOf = pid => Store.all('idp').filter(x => x.player === pid).sort((a, b) => b.date.localeCompare(a.date));
const ipAkt = pid => { const x = ipOf(pid)[0]; return x && !x.fazit ? x : null; };
const ipTage = x => D.diff(x.date, D.today());
const ipDue = pid => { const x = ipAkt(pid); return !x || ipTage(x) >= WEG_W * 7; };
function ipRang(pid) { const lv = (devP(pid) || {}).lv || {}, pm = POSM[pgroup(Store.get(pid))] || [], K = devK(pid).filter(k => lv[k]), hin = [...new Set([...devChecks(pid).slice(-1).flatMap(c => c.focus || []), ...K.slice().sort((a, b) => lv[a] - (pm.includes(a) ? 1.5 : 0) - lv[b] + (pm.includes(b) ? 1.5 : 0))])]; const fertig = (ipOf(pid).find(x => x.fazit === 'ja') || {}).ba; return { ba: [...new Set([gsBa(pid), ...hin.filter(k => AUFTRAG[k] && k !== fertig)])].filter(Boolean), st: K.slice().sort((a, b) => lv[b] + (pm.includes(b) ? .9 : 0) - lv[a] - (pm.includes(a) ? .9 : 0)) }; }
function ipNeu(pid) { const R = ipRang(pid), ba = R.ba[0] || 'ctrl', st = R.st.find(k => k !== ba) || 'eff', A = AUFTRAG[ba]; return { player: pid, st, ba, ziel: '', train: A[0], heim: A[1], spiel: A[2], satz: WENN[ba] || '', who: (coaches()[0] || {}).id || '' }; }
function ipSheet(pid, neu) {
  const p = Store.get(pid); if (!p) return; const x = ipAkt(pid); if (ROLE === 'viewer' && !x) return devPlayerView(pid, 'entw'); if (x && !neu) return ipZeigen(p, x); if (!UI.ip || UI.ip.player !== pid) UI.ip = ipNeu(pid);
  const S = UI.ip, R = ipRang(pid), n = p.short || p.name, wahl = (k, l, cur) => `<div class="att-chips">${[...new Set([cur, ...l.slice(0, 5)])].filter(Boolean).map(a => `<button class="attc pk ${cur === a ? 'on' : ''}" data-a="ipSet" data-k="${k}" data-v="${a}">${esc(DEVA[a].l)}</button>`).join('')}<select data-a="ipSel" data-k="${k}" aria-label="Anderes Merkmal"><option value="">Andere …</option>${devK(pid).map(a => `<option value="${a}">${esc(DEVA[a].l)}</option>`).join('')}</select></div>`;
  Sheet.open(`Plan für ${n}`, `<div class="ipf"><div class="sub">Diese Stärke bauen wir aus</div>${wahl('st', R.st.filter(k => k !== S.ba), S.st)}<div class="sub">Diese Baustelle gehen wir an</div>${wahl('ba', R.ba.filter(k => k !== S.st), S.ba)}${gsZitat(pid)}${ketteBox(S)}
    ${[['train', 'Im Training'], ['heim', 'Zu Hause, dreimal pro Woche 10 Minuten'], ['spiel', 'Im Spiel, zum Mitzählen']].map(([k, l]) => `<div class="f"><label for="ip-${k}">${l}</label><textarea id="ip-${k}" data-ip="${k}" rows="2">${esc(S[k])}</textarea></div>`).join('')}
    <div class="f"><label for="ip-satz">Sein Wenn-dann-Satz fürs Spiel</label><textarea id="ip-satz" data-ip="satz" rows="2">${esc(S.satz || '')}</textarea></div>
    <div class="f"><label for="ip-ziel">Sein Ziel in seinen Worten</label><input type="text" id="ip-ziel" data-ip="ziel" value="${esc(S.ziel)}" placeholder="Frag ihn, bevor du es vorschlägst"></div>${akForm(S)}${coaches().length > 1 ? `<div class="sub">Wer begleitet ihn?</div><div class="att-chips">${coaches().map(c => `<button class="attc pk ${S.who === c.id ? 'on' : ''}" data-a="ipSet" data-k="who" data-v="${esc(c.id)}">${esc(firstName(c.id))}</button>`).join('')}</div>` : ''}</div>`,
    `<button class="btn primary" data-a="ipSave">${S.id ? 'Änderungen speichern' : 'Plan für sechs Wochen starten'}</button>`);
}
const ipZeile = (i, l, t) => `<div class="ipz"><span>${icon(i)}</span><div class="grow"><small>${l}</small><b>${esc(t)}</b></div></div>`;
function ipZeigen(p, x) {
  const t = ipTage(x), w = Math.min(WEG_W, Math.floor(t / 7) + 1), z = [x.ba, x.st].map(k => devMarks(p.id, k).slice(-4)), pf = m => m.map(v => v === 'u' ? '↑' : v === 'd' ? '↓' : '·').join(' ') || 'noch nichts', id = esc(x.id), n = p.short || p.name;
  Sheet.open(`Plan für ${n}`, `${x.vor && ROLE !== 'viewer' ? `<div class="warnbox">Das ist ein Vorschlag. Besprich ihn mit ${esc(n)}, bevor du ihn schickst. <button class="link" data-a="ipEdit" data-id="${id}">Besprochen, anpassen</button></div>` : ''}<div class="ipk"><div class="row"><b class="grow">${t >= WEG_W * 7 ? 'Zeit für die Auswertung' : `Woche ${w} von ${WEG_W}`}</b><span>bis ${D.short(D.add(x.date, WEG_W * 7))}</span></div><span class="prog"><i style="width:${Math.min(100, t / (WEG_W * 7) * 100)}%"></i></span>${x.ziel ? `<p>„${esc(x.ziel)}“</p>` : ''}</div>
    <div class="ip2"><div><small>Stärke ausbauen</small><b>${esc(DEVA[x.st]?.l || '')}</b><em>${pf(z[1])}</em></div><div><small>Baustelle</small><b>${esc(DEVA[x.ba]?.l || '')}</b><em>${pf(z[0])}</em></div></div>
    ${tpBox(p, x)}${akPlan(p, x)}${msZeile(p.id)}${ipZeile('training', 'Im Training', x.train)}${ipZeile('heute', 'Zu Hause', x.heim)}${ipZeile('trophy', 'Im Spiel', x.spiel)}${x.satz ? `<div class="satz"><small>Sein Satz fürs Spiel</small>${esc(x.satz)}</div><p class="tpn">Im Training ruft er laut „jetzt“, sobald sein Moment kommt. So übt er zuerst, ihn zu bemerken.</p>` : ''}${x.who && Store.items.has(x.who) ? ipZeile('users', 'Begleitet von', firstName(x.who)) : ''}
    <button class="btn" style="width:100%;margin-top:10px;justify-content:center" data-a="ipTeilen" data-id="${esc(p.id)}">An ${esc(n)} schicken</button><button class="btn" style="width:100%;margin-top:8px;justify-content:center" data-a="paPlan" data-id="${esc(p.id)}">Als PDF</button>${ROLE === 'viewer' ? '' : `<button class="btn" style="width:100%;margin-top:8px;justify-content:center" data-a="ipEdit" data-id="${id}">Plan ändern</button>`}
    ${ROLE === 'viewer' ? '' : `<div class="sub">Auswertung: Ist er bei „${esc(DEVA[x.ba]?.l || '')}“ besser geworden?</div><div class="ipq">${Object.entries(FOK).map(([k, [l, c]]) => `<button style="--c:${c}" data-a="ipFazit" data-id="${id}" data-v="${k}">${l}</button>`).join('')}</div><button class="link sm" data-a="ipDel" data-id="${id}" style="margin-top:10px">Plan löschen</button>`}`);
}
const ipText = (p, x) => `Dein Plan für die nächsten sechs Wochen, ${p.short || p.name}:\n${x.ziel ? `\n🎯 Dein Ziel: ${x.ziel}\n` : ''}\n💪 Deine Stärke: ${DEVA[x.st].l}. ${x.stauf || 'Zeig sie in jedem Training.'}\n🔧 Daran arbeiten wir: ${DEVA[x.ba].l}\n\nIm Training: ${x.train}\nZu Hause (3× pro Woche, 10 Minuten): ${x.heim}\nIm Spiel: ${x.spiel}${x.satz ? `\n\n💬 Dein Satz fürs Spiel: ${x.satz}` : ''}\n\nAm ${D.long(D.add(x.date, WEG_W * 7))} schauen wir zusammen, was besser geworden ist.`;
const ipKarte = pid => { const x = ipAkt(pid); if (!x) return ROLE === 'viewer' ? '' : `<button class="ipc neu" data-a="ipOpen" data-id="${esc(pid)}">${icon('plus')}<span class="grow"><b>Entwicklungsplan anlegen</b><small>Vorschlag aus seinen Merkmalen, sechs Wochen</small></span>${icon('chev', 'chev')}</button>`; return `<button class="ipc" data-a="ipOpen" data-id="${esc(pid)}">${icon('flag')}<span class="grow"><b>${esc(DEVA[x.ba]?.l || '')}</b><small>${ipTage(x) >= WEG_W * 7 ? 'Plan auswerten' : `Entwicklungsplan, Woche ${Math.min(WEG_W, Math.floor(ipTage(x) / 7) + 1)} von ${WEG_W}`}</small></span>${icon('chev', 'chev')}</button>`; };

// ── Individualfenster: kleine Gruppen nach Baustelle ──
const IVU = {
  fuss: ['Passtor mit links und rechts', 'Zu zweit, 12 m Abstand, Hütchentor in der Mitte. Jeder Pass durchs Tor, Fuß ständig wechseln.', 'Standbein neben den Ball, Fuß fest'], pass: ['Pass, der den Gegner überspielt', 'Zu dritt in einer Linie, der Mittlere ist Verteidiger. Ihn flach oder hoch überspielen, dann Position tauschen.', 'Erst schauen, dann mit Druck'],
  schuss: ['Zwei Kontakte, Abschluss', 'Zuspiel von der Seite, annehmen, sofort schießen. Vier Stationen rund um den Strafraum.', 'Kopf hoch, dann Blick auf den Ball'], zwk: ['Ballgewinn im Kanal', '1 gegen 1 im Kanal 5 × 12 m. Der Verteidiger beginnt mit zwei Metern Abstand.', 'Stellen, lenken, dann zupacken'],
  eins: ['1 gegen 1 auf zwei Tore', 'Feld 10 × 15 m, zwei Minitore. Zehn Sekunden pro Duell, dann Rollentausch.', 'Tempo ändern, wenn er sich bewegt'], kontakt: ['Umschauen, drehen, weiter', 'Zuspiel in den Rücken eines Hütchens. Vor der Annahme Farbe hinter sich nennen, dann aufdrehen.', 'Blick vor dem Ball, Kontakt in den Raum'],
  stell: ['Anbieten zwischen den Linien', '3 gegen 1 mit Zielspieler. Der Zielspieler löst sich, bevor der Pass kommt.', 'Weg vom Ball, dann kommen'], tempo: ['Startduelle', 'Paare, Signal vom Trainer, Sprint über 10 m zum Ball mit Abschluss. Volle Pause, höchstens acht Starts.', 'Erster Schritt kurz und kräftig'],
  kraft: ['Körper und Ball', 'Ball abschirmen im 2 × 2 m Feld, 15 Sekunden, dazwischen Rumpf und Beine.', 'Tief stehen, breit machen'], reakt: ['Zweiter Ball', 'Trainer wirft oder schießt den Ball gegen eine Wand oder Matte, zwei Spieler jagen den Abpraller.', 'Auf den Vorfuß, sofort los'],
  tw: ['Torwart-Fenster', 'Drei Schüsse, ein Abwurf, ein Pass. Fünf Durchgänge, der andere Torwart coacht.', 'Ruhig stehen, bevor der Schuss kommt'] };
const ivL = k => k === 'tw' ? 'Torhüter' : thOf(k).l;
// Nur Baustellen, die zum Schwerpunkt der Woche passen (Deckung also nur in U− oder B−). Passen weniger als zwei Themen, gelten alle
function ivVorschlag(ids, max = 4, ph = '') {
  const tw = ids.filter(devIsTW), fe = ids.filter(id => !devIsTW(id)), alle = Object.keys(IVU).filter(k => k !== 'tw'), zum = alle.filter(k => thOf(k).ph.includes(ph)), ok = zum.length > 1 ? zum : alle, lv = id => (devP(id) || {}).lv || {}, wert = (id, k) => { const v = thOf(k).a.map(a => lv(id)[a]).filter(Boolean); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 6; };
  const G = {}; for (const id of fe) { const x = ipAkt(id), b = [x && x.ba, ...devFocus(id)].filter(Boolean).map(a => (thVon(a) || {}).k).find(k => ok.includes(k)) || ok.slice().sort((a, c) => wert(id, a) - wert(id, c))[0]; (G[b] ||= []).push(id); }
  // Zu viele oder zu kleine Gruppen: die kleinste auflösen, jeder geht dorthin, wo er es am meisten braucht
  for (let i = 0; i < 12; i++) { const k = Object.keys(G).sort((a, b) => G[a].length - G[b].length); if (k.length <= 1 || (k.length <= max && G[k[0]].length >= 3)) break; const l = G[k[0]]; delete G[k[0]]; for (const id of l) G[Object.keys(G).sort((a, b) => wert(id, a) - wert(id, b) || G[a].length - G[b].length)[0]].push(id); }
  return [...Object.entries(G).sort((a, b) => b[1].length - a[1].length).map(([k, l]) => ({ k, ids: l })), ...(tw.length ? [{ k: 'tw', ids: tw }] : [])];
}
const ivDa = (key, d) => { const dd = ((weekData(key).days || {})[d]) || {}, date = D.add(D.fromKey(key), d - 1), ab = new Set([...(dd.vorab || []), ...(dd.att ? dd.absent || [] : []), ...spAb(spTid(date))]); return players().filter(p => !ab.has(p.id)).map(p => p.id); };
const ivGr = dd => ((dd.indi || {}).g || []).map(g => ({ ...g, ids: g.ids.filter(id => Store.items.has(id)) })).filter(g => g.ids.length && IVU[g.k]);
const ivKarten = (g, tap) => g.map((x, i) => { const U = IVU[x.k]; return `<section class="ivg"><div class="row"><b class="grow">${esc(ivL(x.k))}</b><span>${x.ids.length}</span></div><p><b>${esc(U[0])}.</b> ${esc(U[1])}</p><em>${esc(U[2])}</em><div class="att-chips">${x.ids.map(id => tap ? `<button class="attc" data-a="ivTap" data-i="${i}" data-id="${esc(id)}">${esc(playerName(id))}</button>` : `<span class="attc">${esc(playerName(id))}</span>`).join('')}</div></section>`; }).join('');
function ivSheet() { const S = UI.iv; Sheet.open('Individualfenster', `<div class="row" style="margin-bottom:10px"><span class="grow">Dauer</span><span class="stepper smini"><button data-a="ivMin" data-v="-2" aria-label="Kürzer">−</button><b>${S.min}′</b><button data-a="ivMin" data-v="2" aria-label="Länger">+</button></span></div>${ivKarten(S.g, true) || '<div class="empty">Dafür brauchen die Spieler eine Einstufung.</div>'}<div class="tiny mute">Spieler antippen, dann geht er in die nächste Gruppe.</div>`, `<button class="btn" data-a="ivText">Teilen</button><button class="btn primary" data-a="ivSave" ${S.g.length ? '' : 'disabled'}>Ins Training übernehmen</button>`); }
const ivRow = (key, d, dd) => { const g = ivGr(dd), at = `data-week="${key}" data-day="${d}"`; return `<div class="sub"><span class="grow">Individualfenster</span><button class="link" data-a="ivOpen" ${at}>${g.length ? 'Ansehen' : '+ Gruppen'}</button></div>${g.length ? `<div class="small">${dd.indi.min || 12} Minuten · ${g.map(x => `${esc(ivL(x.k))} ${x.ids.length}`).join(' · ')}</div>` : ''}`; };
const ivPlatz = dd => { const g = ivGr(dd); return g.length ? `<details class="pzd"><summary>Individualfenster, ${dd.indi.min || 12} Minuten</summary><p class="tpn">Jeder darf dreimal die Hand heben: Erst sagt er selbst, was er gemerkt hat, dann bekommt er einen Satz von dir.</p>${ivKarten(g)}</details>` : ''; };

// ── Seite: Stand und Pläne ──
// Kleine Spielformen: Tor- oder Ballspiele bis 6 gegen 6, höchstens ein Spieler Unterschied
const kleinSpiel = e => { const m = exText(e).match(/\b([2-9]) ?(?:gegen|vs?\.?|g\.) ?([2-9])\b/); return !!m && +m[1] <= 6 && +m[2] <= 6 && Math.abs(m[1] - m[2]) <= 1; };
const kleinMin = key => weekDays(key).reduce((s, d) => { const dd = ((weekData(key).days || {})[d]) || {}; return dd.cancelled ? s : s + dayBlocks(dd).filter(b => b.k !== 'ath' && b.k !== 'video').flatMap(b => b.items || []).reduce((q, it) => { const e = Store.get(it.id); return q + (e && kleinSpiel(e) ? +it.min || 0 : 0); }, 0); }, 0);
function wegStand() {
  const ps = players(), n = ps.length, t = D.today(), k = D.week(t).key, F = fahrplan(), i = Math.max(0, F.w.findIndex(w => w.key === k)), soll = Math.min(14, Math.round(14 * (i + 1) / WEG_W)), tg = weekDays(k).filter(d => !(((weekData(k).days || {})[d]) || {}).cancelled), iv = tg.filter(d => ivGr(((weekData(k).days || {})[d]) || {}).length).length, wenig = wenigSpielzeit().length, mitZ = spielzeitDa(), leerT = THEMEN.filter(t => thIn(t, F.von, F.bis) && !t.a.some(a => (RD.get()[a] || []).some(x => x.date >= F.von && x.date <= F.bis && (x.u || []).length + (x.d || []).length))).length;
  return [
    { l: 'Eigener Plan', s: 'jeder Spieler, sechs Wochen', v: ps.filter(p => ipAkt(p.id) && !ipDue(p.id)).length, z: n, a: 'data-a="wegOffen"' },
    { l: 'Gespräch', s: 'in den letzten sechs Wochen', v: ps.filter(p => { const g = gsOf(p.id)[0]; return g && D.diff(g.date, t) <= 42; }).length, z: n, a: 'data-a="open" data-h="#/mehr/gespraeche"' },
    { l: 'Beurteilt', s: leerT ? `${cap(leerT, 'Runde', 'Runden')} ohne Pfeil ${leerT === 1 ? 'zählt' : 'zählen'} nicht mit` : `Themen im Block, heute wären ${soll} gut`, v: F.fertig - leerT, z: 14, soll, a: 'data-a="open" data-h="#/mehr/ziele/entw"' },
    { l: 'Individualfenster', s: 'diese Woche, Ziel: mindestens eins', v: iv, z: 1, a: 'data-a="open" data-h="#/training/woche"' },
    { l: 'Kleine Spielformen', s: 'geplante Minuten diese Woche, Ziel 48', v: kleinMin(k), z: 48, a: `data-a="open" data-h="#/training/plan/${k}"` },
    { l: 'Spielzeit', s: mitZ ? 'Spieler ohne Warnung' : `${statVon() ? `seit ${D.short(statVon())} ` : ''}noch keine Daten, trag nach den Spielen ein, wer gespielt hat`, v: n - wenig, z: n, leer: !mitZ, a: 'data-a="open" data-h="#/kader/einsatz"' }];
}
function viewWeg() {
  const ps = players(); if (!ps.length) return { title: 'Entwicklung', back: true, html: '<div class="empty">Noch keine Spieler im Kader.</div>' };
  const S = wegStand(), ok = x => !x.leer && x.v >= (x.soll ?? x.z), F = fahrplan(), gr = p => { const x = ipAkt(p.id); return !x ? 2 : ipDue(p.id) ? 1 : 0; };
  let h = `<section class="wgh"><small>Block bis ${D.long(F.bis)}</small><b>${S.filter(ok).length} von ${S.length} Punkten erfüllt</b><div class="wgw">${F.w.map(w => `<i class="${w.key < D.week(D.today()).key ? 'ok' : w.key === D.week(D.today()).key ? 'now' : ''}"></i>`).join('')}</div></section><div class="card list">${S.map(x => `<div class="li wgs" ${x.a}><span class="wgr ${ok(x) ? 'ok' : ''}">${ok(x) ? '✓' : ''}</span><div class="grow"><div class="t">${x.l}</div><div class="s">${esc(x.s)}</div></div><b>${x.leer ? '–' : `${x.v}/${x.z}`}</b>${icon('chev', 'chev')}</div>`).join('')}</div>`;
  h = `<button class="ipc" data-a="open" data-h="#/mehr/messen">${icon('star')}<span class="grow"><b>Werden wir besser?</b><small>Start gegen heute</small></span>${icon('chev', 'chev')}</button>` + (ROLE === 'viewer' ? '' : `<button class="ipc" data-a="beoOpen" data-id="">${icon('eye')}<span class="grow"><b>Beobachtung eintragen</b><small>Nach dem Training: wer, was, Pfeil</small></span>${icon('chev', 'chev')}</button>`) + h + blockVorschau();
  h += sec('Pläne der Spieler', inf('Jeder Spieler arbeitet sechs Wochen an einer Stärke und einer Baustelle. Danach wertest du aus und startest den nächsten Plan, am besten im Gespräch.')) + `${alleKnopf()}${ROLE !== 'viewer' && ps.some(p => { const x = ipAkt(p.id); return x && !tpStarts(x).length; }) ? '<button class="btn" style="width:100%;justify-content:center;margin-bottom:10px" data-a="stOpen">Startstufen eintragen</button>' : ''}<div class="wgp">${ps.slice().sort((a, b) => gr(b) - gr(a) || byName(a, b)).map(p => { const x = ipAkt(p.id), g = gr(p); return `<button class="g${g}" data-a="ipOpen" data-id="${esc(p.id)}"><b>${esc(p.short || p.name)}</b><small>${x ? esc(DEVA[x.ba]?.l || '') : 'noch kein Plan'}</small><em>${g === 1 ? 'auswerten' : x && x.vor ? 'besprechen' : x ? `Woche ${Math.min(6, Math.floor(ipTage(x) / 7) + 1)}` : ''}</em></button>`; }).join('')}</div>`;
  h += akTeam();
  h += sec('So läuft ein Block') + `<div class="card wgl">${[['Jede Woche', 'Zwei bis drei Themen bei allen Spielern beurteilen. Nach sechs Wochen war alles dran.'], ['Jedes Training', 'Zwei Spielergespräche, vor oder nach der Einheit. So ist jeder einmal pro Block dran.'], ['Im Gespräch', 'Alten Plan auswerten, Eigeneinschätzung vergleichen, neuen Plan starten.'], ['Einmal pro Woche', 'Zwölf Minuten Individualfenster: kleine Gruppen nach Baustelle.'], ['Am Spieltag', 'Auf der Spielseite steht für jeden ein Auftrag. Danach fragst du nur danach und tippst die Antwort an.']].map(([a, b], i) => `<div><span>${i + 1}</span><p><b>${a}</b>${b}</p></div>`).join('')}</div>${ROLE === 'viewer' ? '' : `<button class="link sm" data-a="wegStartSet">Beginn der Blöcke ändern</button>`}`;
  return { title: 'Entwicklung', back: true, html: h };
}
Object.assign(window.AX, {
  rdOpen: el => { const T = thOf(el.dataset.k); rdStart(T.k, rdThFertig(T.k) ? 0 : Math.max(0, T.a.findIndex(a => !rdDa(a)))); },
  rdTap: el => { const m = UI.rd.m, id = el.dataset.id; if (!m[id]) m[id] = 'u'; else if (m[id] === 'u') m[id] = 'd'; else delete m[id]; if (navigator.vibrate) navigator.vibrate(12); rdSheet(); },
  rdZur: () => { const R = UI.rd, l = rdWoche(); if (R.i) return rdStart(R.th, 0); const j = l.indexOf(R.th); if (j > 0) rdStart(l[j - 1], 1); },
  rdSave: async () => { const R = UI.rd, a = R.a, hoch = [], l = rdWoche(); for (const k of [a, TWM[a]].filter(Boolean)) { const h = rdSpeichern(k, R.m); if (!h) return; hoch.push(...h); }
    const j = l.indexOf(R.th), msg = hoch.length ? `Ein Level höher: ${hoch.map(playerName).join(', ')}` : ''; render(); if (R.i < thOf(R.th).a.length - 1) rdStart(R.th, R.i + 1); else if (j >= 0 && j < l.length - 1) rdStart(l[j + 1], 0); else { await Sheet.close(); const o = players().filter(p => devSuggest(p.id).length).length; toast(msg || (o ? `Fertig. Bei ${cap(o, 'Spieler', 'Spielern')} wartet ein Level-Vorschlag` : 'Themen der Woche fertig')); render(); return; } if (msg) toast(msg, 2600); },
  rdWahl: () => { UI.rdS = [...rdWoche()]; rdWahlSheet(); }, rdWTap: el => { const k = el.dataset.k, S = UI.rdS; UI.rdS = S.includes(k) ? S.filter(x => x !== k) : [...S, k]; rdWahlSheet(); },
  rdWSave: async () => { const j = D.week(D.today()).key; Store.put('week:' + j, 'week', { ...weekData(j), rd: UI.rdS }); await Sheet.close(); render(); },
  rdAuto: async () => { const j = D.week(D.today()).key, w = { ...weekData(j) }; delete w.rd; Store.put('week:' + j, 'week', w); await Sheet.close(); render(); },
  ipOpen: el => { UI.ip = null; ipSheet(el.dataset.id); },
  ipSet: el => { const S = UI.ip, { k, v } = el.dataset; if (k === 'ba' && S.ba !== v && AUFTRAG[v]) { const alt = AUFTRAG[S.ba] || []; ['train', 'heim', 'spiel'].forEach((f, i) => { if (!S[f] || S[f] === alt[i]) S[f] = AUFTRAG[v][i]; }); if (!S.satz || S.satz === WENN[S.ba]) S.satz = WENN[v] || ''; } S[k] = v; ipSheet(S.player, true); },
  ipSave: async () => { const S = UI.ip; if (S.id) { const alt = Store.data(S.id) || {}, q = Object.fromEntries(['st', 'ba', 'ziel', 'train', 'heim', 'spiel', 'satz', 'who', 'stauf', 'l1', 'l2', 'l3', 'vorb', 'vorf'].map(k => [k, S[k] || ''])); if (Store.patch(S.id, 'idp', { ...q, vor: false, ...(alt.ba !== S.ba ? { tr: { s: 0, d: D.today() } } : {}) }) === false) return; UI.ip = null; TPC.leer(); render(); toast('Plan geändert'); return ipSheet(S.player); }
    if (Store.put(uid('idp'), 'idp', { ...S, date: D.today(), fazit: '' }) === false) return; const pid = S.player; UI.ip = null; render(); toast('Plan läuft'); ipSheet(pid); },
  ipFazit: el => { const x = Store.data(el.dataset.id); if (Store.patch(el.dataset.id, 'idp', { fazit: el.dataset.v, ende: D.today() }) === false) return; UI.ip = ipNeu(x.player); if (el.dataset.v !== 'ja') { UI.ip.ba = x.ba; ['train', 'heim', 'spiel', 'satz'].forEach(f => UI.ip[f] = x[f] || UI.ip[f]); } render(); toast(el.dataset.v === 'ja' ? 'Stark. Weiter mit dem nächsten Plan' : 'Dann bleiben wir dran'); ipSheet(x.player, true); },
  ipDel: async el => { if (!confirmDel('Entwicklungsplan')) return; Store.remove(el.dataset.id); await Sheet.close(); render(); },
  ipTeilen: el => { const p = Store.get(el.dataset.id); textSheet('Plan schicken', ipText(p, ipAkt(p.id))); },
  ivOpen: el => { const { week: k, day: d } = el.dataset, dd = ((weekData(k).days || {})[d]) || {}, g = ivGr(dd); UI.iv = { k, d: +d, min: (dd.indi || {}).min || 12, g: g.length ? g.map(x => ({ ...x, ids: [...x.ids] })) : ivVorschlag(ivDa(k, +d), 4, weekData(k).phase) }; ivSheet(); },
  ivTap: el => { const S = UI.iv, i = +el.dataset.i, id = el.dataset.id; S.g[i].ids = S.g[i].ids.filter(x => x !== id); S.g[(i + 1) % S.g.length].ids.push(id); S.g = S.g.filter(g => g.ids.length); ivSheet(); },
  ivMin: el => { UI.iv.min = Math.max(6, Math.min(30, UI.iv.min + +el.dataset.v)); ivSheet(); },
  ivSave: async () => { const S = UI.iv; setDay(S.k, S.d, { indi: { min: S.min, g: S.g } }); await Sheet.close(); toast('Gruppen stehen im Training'); render(); },
  ivText: () => { const S = UI.iv; textSheet('Gruppen teilen', `Individualfenster, ${S.min} Minuten:\n${S.g.map(g => `\n${ivL(g.k)}: ${g.ids.map(playerName).join(', ')}\n${IVU[g.k][0]}. ${IVU[g.k][1]}`).join('\n')}`); },
  wegOffen: () => { const p = players().filter(p => ipDue(p.id))[0]; if (p) { UI.ip = null; ipSheet(p.id); } else toast('Alle Spieler haben einen Plan'); },
  wegStartSet: () => openForm({ title: 'Beginn der Blöcke', value: { d: setting().wegStart || WEG_START }, fields: [{ k: 'd', l: 'Montag, an dem ein Block beginnt', t: 'date' }], onSave: async v => { if (!v.d) return toast('Bitte ein Datum wählen'); Store.put('setting:main', 'setting', { ...setting(), wegStart: D.week(v.d).monday }); await Sheet.close(); render(); } }),
});
document.addEventListener('input', e => { const k = e.target.dataset && e.target.dataset.ip; if (k && UI.ip) UI.ip[k] = e.target.value; });
document.addEventListener('change', e => { if (e.target.dataset && e.target.dataset.a === 'ipSel' && e.target.value) window.AX.ipSet({ dataset: { k: e.target.dataset.k, v: e.target.value } }); });
