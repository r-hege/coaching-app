'use strict';
/* Matchplan auf einer Seite: drei Schwerpunkte je Spiel (Kopf, mit Ball, gegen den Ball), Kabinenblatt A4 quer, Trainerkarte zum Falten auf A5, danach Plan gegen Spiel.
   Die Sätze stehen in den alten Feldern game.prep.goalMental / goalBall / goalNoBall, Standards in prep.cornerL …, der letzte Satz in prep.motivation.
   game.mp { z: { m, b, g } Zeichen, ph: { b, g } Spielphase, ok: Datum, plan: { m, b, g: 'ja' | 'teils' | 'nein' } } · game.refl.note 1–5 = Leistung unabhängig vom Ergebnis
   Kabinenblatt: nur was Spieler sehen dürfen (Vorname, Nummer, drei Sätze, Standards). Trainerkarte: nur fürs Trainerteam. */
window.AX = window.AX || {};

const MP = { m: ['goalMental', 'Kopf', '#b45309'], b: ['goalBall', 'Mit Ball', '#2563eb'], g: ['goalNoBall', 'Gegen den Ball', '#c62828'] };
const MP_STD = [['cornerL', 'Ecke links'], ['cornerR', 'Ecke rechts'], ['fkL', 'Freistoß links'], ['fkR', 'Freistoß rechts'], ['penalty', 'Elfmeter']];
// Vorrat: [Kürzel, Satz in Spielersprache, zählbares Zeichen, Spielphase]
const MP_V = {
  m: [['mut', 'Auch nach Fehlern fordern wir den Ball.', 'Nach einem Fehlpass gleich wieder anbieten'], ['kreis', 'Nach jedem Tor stehen wir kurz zusammen.', 'Kurzer Kreis nach unseren und ihren Toren'], ['reden', 'Wir helfen uns laut.', 'Rufe wie „Zeit“ und „Hintermann“'],
    ['start', 'Wir sind ab der ersten Minute wach.', 'Gewonnene Zweikämpfe in den ersten zehn Minuten'], ['trauen', 'Wir trauen uns, egal wer kommt.', 'Dribblings und Pässe nach vorn, auch misslungene'], ['fuer', 'Wir laufen füreinander bis zum Abpfiff.', 'Wird einer überspielt, hilft sofort der Nächste'], ['weiter', 'Wir bleiben bis zum Schluss konzentriert.', 'Nach Ballverlust setzen auch spät alle nach']],
  b: [['flach', 'Wir spielen mutig von hinten raus.', 'Flache Pässe vom Torwart, die ankommen', 'EBB'], ['schulter', 'Wir schauen, bevor der Ball kommt.', 'Schulterblicke vor der Annahme', 'EBB'], ['mitte', 'Wir finden den Freien in der Mitte.', 'Pässe zwischen die Gegner, die ankommen', 'EBB'], ['seite', 'Ist es eng, spielen wir auf die andere Seite.', 'Seitenwechsel in höchstens vier Pässen', 'EBB'],
    ['tief', 'Ball gewonnen: erster Blick nach vorn.', 'Erster Pass nach Ballgewinn geht nach vorn', 'UBG'], ['hinter', 'Wir laufen hinter ihre Abwehr.', 'Sprints in die Tiefe vor dem Pass', 'UBG'], ['aussen', 'Außen gehen wir mutig ins Dribbling.', 'Dribblings außen Richtung Tor', 'EBB'], ['box', 'Wir spielen jeden Angriff bis zum Abschluss.', 'Angriffe, die mit einem Torschuss enden', 'EBB'], ['ecke', 'Bei Ecken laufen wir mit Tempo in den Ball.', 'Unsere Läufer starten gleichzeitig', 'STD']],
  g: [['jagen', 'Ball weg: Wir jagen ihn sofort.', 'Ballgewinne in den ersten fünf Sekunden', 'UBV'], ['eng', 'Wir stehen eng und schieben zusammen.', 'Alle rücken mit, wenn der Ball die Seite wechselt', 'GBB'], ['lenken', 'Wir lenken den Gegner nach außen.', 'Ballgewinne an der Seitenlinie', 'GBB'], ['zweit', 'Wir gewinnen den Ball zu zweit.', 'Ballgewinne, bei denen zwei dran sind', 'GBB'],
    ['sichern', 'Geht einer raus, sichert ein anderer.', 'Bei langen Bällen steht schon einer tiefer', 'UBV'], ['frueh', 'Wir greifen früh und alle zusammen an.', 'Läuft einer an, laufen die anderen mit', 'GBB'], ['dicht', 'Wir machen die Mitte zu.', 'Ihre Angriffe gehen außen herum', 'GBB'], ['eckeg', 'Bei ihren Ecken gehört uns der erste Ball.', 'Wir sind bei ihren Ecken zuerst am Ball', 'STD']] };
// Gegner-Karte: [Feld, Muster, Schwerpunkt, Kürzel, Grund]
const MP_G = [['str', /schnell|tempo|konter|tiefe|tiefen|steil/i, 'g', 'sichern', 'der Gegner ist schnell'], ['str', /ecke|standard|kopfball|groß/i, 'g', 'eckeg', 'der Gegner ist stark bei Standards'], ['str', /mitte|zentrum|zehner|10er/i, 'g', 'dicht', 'der Gegner ist stark in der Mitte'], ['str', /ballbesitz|spielstark|kombi|technisch|passspiel/i, 'g', 'eng', 'der Gegner ist spielstark'], ['str', /außen|flügel/i, 'g', 'zweit', 'der Gegner ist stark über außen'],
  ['sys', /hohes? press|angriffspress|früh/i, 'b', 'tief', 'der Gegner presst hoch'], ['sys', /tief|abwartend|(^|[^\d-])5-|mauer/i, 'b', 'seite', 'der Gegner steht tief'], ['weak', /hinter|rücken|langsam|tiefe/i, 'b', 'hinter', 'Raum hinter ihrer Abwehr'], ['weak', /außen|flügel/i, 'b', 'aussen', 'Schwäche außen'], ['weak', /mitte|zentrum|zwischen/i, 'b', 'mitte', 'Raum in der Mitte'], ['weak', /ecke|standard/i, 'b', 'ecke', 'Schwäche bei Standards'], ['weak', /aufbau|unter druck|torwart|nervös/i, 'g', 'frueh', 'der Gegner hat Mühe unter Druck'],
  ['plan', /verlager|seitenwechsel|andere seite/i, 'b', 'seite', 'dein Plan gegen sie'], ['plan', /anlaufen|früh (stören|drauf|press)|hoch (stören|press)|(^|\s)pressen/i, 'g', 'frueh', 'dein Plan gegen sie'], ['plan', /tiefe|hinter/i, 'b', 'hinter', 'dein Plan gegen sie'], ['plan', /kompakt|(^|\s)eng/i, 'g', 'eng', 'dein Plan gegen sie'], ['plan', /flach|aufbau/i, 'b', 'flach', 'dein Plan gegen sie']];
const MP_R = [['auf', 'b', 'flach'], ['ko', 'm', 'reden'], ['zk', 'g', 'zweit'], ['zk', 'm', 'kreis'], ['dr', 'b', 'box']];
const MP_T = [[/gegenpress/i, 'g', 'jagen'], [/übersicht|vororient|schulterblick/i, 'b', 'schulter'], [/verlager/i, 'b', 'seite'], [/spielaufbau|torwart/i, 'b', 'flach'], [/zweikampf/i, 'g', 'zweit'], [/kompakt|verschieb/i, 'g', 'eng'], [/press/i, 'g', 'frueh'], [/abschluss|torschuss/i, 'b', 'box'], [/dribbl|1 ?(gegen|v) ?1/i, 'b', 'aussen'], [/kommunik|coachen/i, 'm', 'reden'], [/umschalt/i, 'b', 'tief']];

// Zeichen zu eigenen Prinzipien: nur wenn der Wortlaut klar zu einem Satz aus dem Vorrat passt
const MP_P = [[/jag|gegenpress|nachsetzen|zurückerober/i, 'g', 'jagen'], [/nach außen|lenk/i, 'g', 'lenken'], [/zu zweit|doppeln/i, 'g', 'zweit'], [/absicher|sichern/i, 'g', 'sichern'], [/(mitte|zentrum) (zu|dicht)/i, 'g', 'dicht'], [/kompakt|verschieb|(^|\s)eng/i, 'g', 'eng'], [/anlaufen|pressen|früh (stören|drauf)/i, 'g', 'frueh'],
  [/schulterblick|umschauen|vororient/i, 'b', 'schulter'], [/verlager|andere seite|seitenwechsel/i, 'b', 'seite'], [/in die tiefe|hinter (die|ihre) (abwehr|kette)/i, 'b', 'hinter'], [/flach|von hinten|torwart|aufbau/i, 'b', 'flach'], [/abschluss|abschließen|torschuss/i, 'b', 'box'], [/dribbl|1 ?gegen ?1/i, 'b', 'aussen'], [/nach vorn/i, 'b', 'tief']];
const mpZeichen = (x, a) => { const t = x[0] + ' ' + (x[1] || ''), m = MP_P.find(([rx, b]) => b === a && rx.test(t)), ruf = String(x[2] || '').replace(/[„“"]/g, '').trim(); return m ? MP_V[a].find(v => v[0] === m[2])[2] : ruf ? `Ruf „${ruf}“, und alle machen es` : `Wie oft sehen wir „${x[0]}“?`; };
// Vorname; bei zwei gleichen kommt der erste Buchstabe des Nachnamens dazu
const mpErst = q => String(q.short || String(q.name || '').trim().split(/\s+/)[0] || '');
// Lange Doppelnamen („Maximilian-Alexander“) werden auf den ersten Teil gekürzt, damit sie im Feld lesbar bleiben
const mpRuf = q => { const v = mpErst(q); return !q.short && v.length > 11 ? v.split('-')[0] : v; };
const mpVorname = q => { const v = mpRuf(q), nach = String(q.name || '').trim().split(/\s+/).slice(1).pop(); return nach && players().filter(p => mpRuf(p) === v).length > 1 ? `${v} ${nach[0]}.` : v; };
const mpPunkt = s => { s = String(s || '').trim(); return s && !/[.!?“”"]$/.test(s) ? s + '.' : s; };
const mpHat = g => Object.values(MP).some(([f]) => String((g.prep || {})[f] || '').trim());
const mpAlt = g => Store.all('game').filter(x => x.id !== g.id && !x.cancelled && x.date < g.date && mpHat(x)).sort(byDate);
const mpNorm = s => String(s || '').toLowerCase().replace(/[^a-zäöüß0-9 ]/g, '').trim();

// Vorschläge je Schwerpunkt, beste zuerst: { s: Satz, z: Zeichen, ph, w: Gewicht, why: [Gründe] }
function mpVor(g) {
  const L = { m: [], b: [], g: [] }, K = {}, add = (a, o) => { const n = mpNorm(o.s), da = L[a].find(x => mpNorm(x.s) === n); if (da) return da; L[a].push({ w: 0, why: [], ...o }); return L[a][L[a].length - 1]; }, plus = (o, w, y) => { if (!o) return; o.w += w; if (y && !o.why.includes(y)) o.why.push(y); };
  for (const a of ['m', 'b', 'g']) MP_V[a].forEach(([k, s, z, ph], i) => { K[a + k] = add(a, { s, z, ph, w: -i * .01 }); });
  const F = fkWeek(g), wp = F.w.phase, wer = { EBB: 'b', UBG: 'b', GBB: 'g', UBV: 'g' }, prinzTag = new Set(F.tr.map(([, x]) => x.prinz).filter(Boolean));
  // Eigene Prinzipien: Sprache des Trainers geht vor, der Zuruf ist das Zeichen
  for (const ph of Object.keys(wer)) pzWoche(ph).slice(0, 4).forEach((x, i) => { const a = wer[ph], wort = s => String(s || '').trim().split(/\s+/).length, s = [x[1], x[0]].find(t => t && wort(t) >= 3 && !mpWarn(mpPunkt(t)).length); if (!s) return;
    const o = add(a, { s: mpPunkt(s), z: mpZeichen(x, a), ph }); plus(o, 1.4 - i * .2, 'euer Prinzip'); if (prinzTag.has(x[0])) plus(o, 2.5, 'diese Woche trainiert'); });
  for (const a of ['b', 'g']) L[a].forEach(o => { if (o.ph && o.ph === wp) plus(o, 3, 'Schwerpunkt der Woche'); });
  for (const t of F.th) for (const [rx, a, k] of MP_T) if (rx.test(t.title || '')) { plus(K[a + k], 2, `Thema „${t.title}“`); break; }
  if (g.type === 'Test' && g.frage) { const f = g.frage, k = /aufbau|von hinten|flach/i.test(f) ? 'bflach' : /press|anlaufen/i.test(f) ? 'gfrueh' : /abschluss|torschuss/i.test(f) ? 'bbox' : ''; if (k) plus(K[k], 3.2, 'Frage des Testspiels'); }
  const O = oppData(g), lv = STARK[O.t.level]; for (const [f, rx, a, k, y] of MP_G) if (rx.test(O.sc[f] || '')) plus(K[a + k], f === 'plan' ? 3.4 : 2.4, y);
  if (lv >= .85) plus(K.mtrauen, 2.6, 'starker Gegner'); else if (lv <= .3) plus(K.mweiter, 2, 'leichterer Gegner');
  const vor = Store.all('game').filter(x => x.id !== g.id && !x.cancelled && x.date < g.date && D.diff(x.date, g.date) <= 28).sort(byDate), last = vor.filter(x => x.refl).pop();
  for (const x of vor.slice(-3)) { const t = (x.goals || {}).a || {}; if (t.UBV) plus(K.gjagen, .6 * t.UBV, 'Gegentore nach Ballverlust'); if (t.GBB) plus(K.geng, .4 * t.GBB, 'Gegentore aus ihrem Ballbesitz'); if (t.STD) plus(K.geckeg, .9 * t.STD, 'Gegentore nach Standards'); }
  if (last) for (const [k, a, s] of MP_R) { const n = last.refl[k]; if (n && n <= 2) plus(K[a + s], n === 1 ? 3 : 2.4, `${REFLQ.find(q => q[0] === k)[1]}: ${n} von 5 im letzten Spiel`); }
  // Plan gegen Spiel: was noch nicht geklappt hat, bleibt; was sitzt, macht Platz
  mpAlt(g).slice(-2).reverse().forEach((x, i) => { for (const a in MP) { const s = x.prep[MP[a][0]], v = ((x.mp || {}).plan || {})[a]; if (!s || !v || mpWarn(s).length) continue; const o = add(a, { s: mpPunkt(s), z: ((x.mp || {}).z || {})[a] || '', ph: ((x.mp || {}).ph || {})[a] }); if (v === 'nein') plus(o, 4 - i * 2, `gegen ${shortOpp(x.opponent)} noch nicht zu sehen`); else if (v === 'teils') plus(o, 2 - i, `gegen ${shortOpp(x.opponent)} erst teilweise`); else plus(o, -3 + i); } });
  // Abwechslung: was zuletzt schon dran war und nicht offen blieb, rutscht etwas nach hinten
  mpAlt(g).slice(-2).forEach(x => { for (const a in MP) { const n = mpNorm(x.prep[MP[a][0]]), o = L[a].find(v => mpNorm(v.s) === n); if (o && !(x.mp || {}).plan?.[a]) o.w -= .2; } });
  for (const a in L) L[a].sort((x, y) => y.w - x.w); return L;
}
const mpWarum = o => o.why.length ? 'Weil: ' + o.why.slice(-2).reverse().join(', ') : 'Passt immer';

// Sanfte Hinweise zu einem Satz: höchstens einer, der wichtigste zuerst
const mpNamen = s => players().some(p => [mpErst(p)].some(n => n.length > 2 && s.split(/[^\p{L}-]+/u).includes(n)));
function mpWarn(s, zeichen) {
  s = String(s || '').trim(); if (!s) return zeichen ? [] : ['Noch leer. Ein Satz reicht.']; const w = s.split(/\s+/).length, r = [];
  if (zeichen) return mpNamen(s) ? ['Lass Namen weg. Das Blatt gehört allen.'] : s.length > 62 ? ['Etwas lang. Ein Zeichen, das man zählen kann, reicht.'] : [];
  if (/(^|[^a-zäöüß])(nicht|nichts|kein\w*|nie|niemals|ohne|vermeid\w*|weniger|aufhören)(?![a-zäöüß])/i.test(s)) r.push('Sag, was sie tun sollen. Dann haben sie sofort ein Bild im Kopf.');
  if (/(spiel|heute|liga)\s+(zu\s+)?gewinnen|gewinnen\s+(das\s+spiel|heute)|\bsieg|drei punkte|zu null|tabelle|aufstieg|\d\s?:\s?\d/i.test(s)) r.push('Das Ergebnis habt ihr nicht allein in der Hand. Nimm etwas, das ihr selbst tun könnt.');
  if (/\n|;|[.!?]\s+\S|,[^,]+,/.test(s) || (w > 8 && /\sund\s/.test(s))) r.push('Das sind zwei Dinge. Nimm das wichtigere.');
  if (mpNamen(s)) r.push('Lass Namen weg. Das Blatt gehört allen.');
  if (w > 9 || s.length > 50) r.push('Etwas lang. Bis acht Wörter liest man aus drei Metern.');
  return r;
}

// ── Vorbereiten ──
const mpSig = g => JSON.stringify([g.prep || {}, (g.mp || {}).z || {}]);
function mpStart(id) { const g = Store.get(id); if (!g) return; const P = g.prep || {}, mp = g.mp || {}, V = mpVor(g), S = { id, V, sig: mpSig(g), i: {}, s: {}, z: {}, ph: {}, std: {}, letzt: P.motivation || '' };
  for (const a in MP) { const alt = String(P[MP[a][0]] || '').trim(), v = V[a][0]; S.i[a] = alt ? -1 : 0; S.s[a] = alt || v.s; S.z[a] = alt ? (mp.z || {})[a] || '' : v.z; S.ph[a] = alt ? (mp.ph || {})[a] || '' : v.ph || ''; }
  for (const [k] of MP_STD) S.std[k] = P[k] || ''; UI.mp = S; mpSheet(); }
function mpSheet() {
  const S = UI.mp, g = Store.get(S.id), pool = (Object.keys(lineupOf(g)).length ? Object.keys(lineupOf(g)) : g.squad || []).map(i => Store.get(i)).filter(Boolean).sort(byName), nm = mpVorname;
  const std = ([k, l]) => { const v = S.std[k], ns = pool.map(nm); return `<label><span>${l}</span><select data-mps="${k}"><option value="">offen</option>${v && !ns.includes(v) ? `<option selected>${esc(v)}</option>` : ''}${ns.map(n => `<option ${n === v ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`; };
  Sheet.open(`Matchplan · ${shortOpp(g.opponent)}`, `<div class="mpk">${Object.entries(MP).map(([a, [, l, c]]) => `<section class="card" style="--c:${c}"><div class="row"><b class="mpl grow">${l}</b><button class="link" data-a="mpNext" data-k="${a}">Andere Idee</button></div>
      <textarea rows="2" data-mp="s" data-k="${a}" aria-label="${l}: Schwerpunkt">${esc(S.s[a])}</textarea><div class="mpw" data-mpw="${a}"></div></section>`).join('')}</div>
    ${mehr('mp', 'Mehr', `${Object.entries(MP).map(([a, [, l, c]]) => `<label class="mpz" style="--c:${c}"><span><b class="mpl">${l}</b> Woran sehen wir es?</span><textarea rows="1" data-mp="z" data-k="${a}" placeholder="Etwas zum Zählen">${esc(S.z[a])}</textarea></label><small class="mpy" data-mpy="${a}">${esc(S.i[a] < 0 ? '' : mpWarum(S.V[a][S.i[a]]))}</small>`).join('')}
      <div class="sub">Standards</div><div class="mps"><div>${MP_STD.map(std).join('')}</div></div>
      <label class="mpz"><span>Dein letzter Satz vor dem Rausgehen</span><input type="text" data-mp="l" value="${esc(S.letzt)}" placeholder="${esc(S.s.m)}"></label>`, 'Zeichen, Standards, letzter Satz')}`,
    '<button class="btn primary" data-a="mpSave">Passt, Blatt ansehen</button>', mpHinweise); Sheet.kind = 'mp';
}
function mpHinweise() { const S = UI.mp; for (const a in MP) { const el = $(`#sheet [data-mpw="${a}"]`); const h = S.s[a].trim() ? mpWarn(S.s[a])[0] || mpWarn(S.z[a], true)[0] : ''; if (el) el.textContent = h ? 'Idee: ' + h : ''; } }
document.addEventListener('input', e => { const el = e.target, S = UI.mp; if (!S || !el.dataset) return; const { mp: t, k, mps } = el.dataset; if (mps) S.std[mps] = el.value; else if (t === 'l') S.letzt = el.value; else if (t && k) { S[t][k] = el.value; if (t === 's') { const y = $(`#sheet [data-mpy="${k}"]`); if (y) y.textContent = ''; } mpHinweise(); } });
function mpSichern() { const S = UI.mp, g = Store.data(S.id), kl = s => String(s || '').replace(/\s+/g, ' ').trim(), prep = { ...(g.prep || {}), motivation: kl(S.letzt) }; for (const a in MP) prep[MP[a][0]] = mpPunkt(kl(S.s[a])); for (const [k] of MP_STD) prep[k] = S.std[k];
  return Store.patch(S.id, 'game', { prep, mp: { ...(g.mp || {}), z: Object.fromEntries(Object.keys(MP).map(a => [a, kl(S.z[a])])), ph: { ...S.ph }, ok: D.today() } }); }

// ── Blätter: die Zeichenbefehle aus papiere.js auf A4 quer ──
const mpQuer = f => { const a = [PA.W, PA.H]; [PA.W, PA.H] = [842, 595]; try { return f(); } finally { [PA.W, PA.H] = a; } };
// Größte Schrift, bei der alles in die erlaubten Zeilen passt
function mpSatz(s, f, b, max, min, zeilen) { for (let g = max; ; g -= .5) { const l = paUmbruch(s, f, g, b, 9); if (g <= min) return { g, l: l.slice(0, zeilen).map((z, i) => i === zeilen - 1 && l.length > zeilen ? paPass(z + ' …', f, 7.5, b * 7.5 / g)[0] : paPass(z, f, 7.5, b * 7.5 / g)[0]) }; if (l.length <= zeilen && l.every(z => paBreit(z, f, g) <= b)) return { g, l }; } }
const mpMarke = (b, x, y, h, c) => b.p([[x + h * .36, y - h], [x + h * .82, y - h], [x + h * .46, y], [x, y]], c);
// Strichliste als Zeichen für „das zählen wir“, auf beiden Blättern gleich
const mpZaehl = (b, x, y, h, c) => { for (let i = 0; i < 4; i++) b.l(x + i * h * .36, y - h, x + i * h * .36, y, c, h * .13); b.l(x - h * .22, y - h * .22, x + h * 1.3, y - h * .78, c, h * .13); };
const mpStdListe = P => { const L = [], eins = (a, b, l) => { if (P[a] && P[a] === P[b]) L.push([l, P[a]]); else { if (P[a]) L.push([MP_STD.find(x => x[0] === a)[1], P[a]]); if (P[b]) L.push([MP_STD.find(x => x[0] === b)[1], P[b]]); } }; eins('cornerL', 'cornerR', 'Ecken'); eins('fkL', 'fkR', 'Freistöße'); if (P.penalty) L.push(['Elfmeter', P.penalty]); return L.length > 4 ? [...L.slice(0, 3), L[L.length - 1]] : L; };
const mpAn = g => g.kickoff && !g.kickoffU ? `Anstoß ${g.kickoff}` : '';
function mpFeld(b, g, x, y, w, h) {
  const li = '#8f80d6', lu = lineupOf(g), L = (x1, y1, x2, y2) => b.l(x1, y1, x2, y2, li, 1.4), bw = w * .56, bh = h * .15;
  b.r(x, y, w, h, '#3b2b86', 10, li, 1.6); L(x, y + h / 2, x + w, y + h / 2); const r = w * .15; b.r(x + w / 2 - r, y + h / 2 - r, 2 * r, 2 * r, '', r, li, 1.4).r(x + (w - bw) / 2, y, bw, bh, '', 0, li, 1.4).r(x + (w - bw) / 2, y + h - bh, bw, bh, '', 0, li, 1.4);
  const l = Object.entries(lu).map(([id, p]) => ({ p, q: Store.data(id) })).filter(o => o.q).map(o => ({ ...o, X: x + 26 + (w - 52) * Math.min(100, Math.max(0, o.p.x)) / 100, Y: y + 14 + (h - 44) * Math.min(100, Math.max(0, o.p.y)) / 100 })).sort((a, c) => a.p.y - c.p.y);
  for (const { p, q, X, Y } of l) { let n = mpVorname(q); const nb = l.filter(o => o.q !== q).reduce((m, o) => { const dx = Math.abs(o.X - X), dy = o.Y - Y; return Math.min(m, Math.abs(dy) < 20 ? dx - 4 : dy >= 4 && dy < 44 ? 2 * dx - 34 : 999); }, 999), br = Math.min(96, nb, 2 * (X - x) + 14, 2 * (x + w - X) + 14), tw = p.y > 84; if (paBreit(n, 'hb', 11) > Math.max(34, br)) n = n.replace(/-[^ ]+/, ''); b.r(X - 14, Y - 14, 28, 28, tw ? '#ffd166' : '#ffffff', 14).t(X, Y + (q.number ? 5.6 : 4), q.number ? String(q.number) : '–', 'hb', 15.5, '#2a1f63', 'c').t(X, Y + 28, n, 'hb', 13, '#ffffff', 'c', Math.max(34, br)); }
  const kader = !l.length && PLACE_TYPES.includes(g.type) ? (g.squad || []).map(i => Store.data(i)).filter(Boolean).map(q => `${q.number ? q.number + '  ' : ''}${mpVorname(q)}`).slice(0, 18) : [];
  if (kader.length) { b.r(x + 1, y + 1, w - 2, h - 2, '#3b2b86', 9).t(x + 18, y + 30, 'Unser Kader', 'hb', 15, '#ffd166'); kader.forEach((n, i) => b.t(x + 18, y + 56 + i * 22.5, n, 'hb', 15, '#ffffff', 'l', w - 36)); }
  else if (!l.length) b.t(x + w / 2, y + h / 2 - r - 14, 'Startelf folgt', 'hb', 16, '#ffffff', 'c');
}
function mpKabine(g) { return mpQuer(() => {
  const b = paBlatt(), P = g.prep || {}, z = (g.mp || {}).z || {}, X = 342, B = 842 - X - 38, std = mpStdListe(P), on = mpSatz(shortOpp(g.opponent), 'hb', 212, 19, 13, 2);
  b.r(0, 0, 306, 595, '#2f2268').p([[196, 0], [250, 0], [96, 595], [42, 595]], '#372878').p([[286, 0], [306, 0], [306, 60], [168, 595], [132, 595]], '#372878');
  b.r(24, 24, 40, 50, '#ffffff', 9).i('w', 28.5, 27.5, 31, 43).t(78, on.l.length > 1 ? 80 : 64, [D.wd(g.date), D.short(g.date), mpAn(g)].filter(Boolean).join(' · '), 'h', 12, '#d5ccf4', 'l', 212);
  on.l.forEach((q, i) => b.t(78, (on.l.length > 1 ? 41 : 45) + i * on.g * 1.15, q, 'hb', on.g, '#ffffff', 'l', 212));
  mpFeld(b, g, 24, 92, 258, 479);
  const unten = std.length ? 516 : 571, oben = 24, da = Object.entries(MP).filter(([, [f]]) => P[f]), S = (da.length ? da : Object.entries(MP)).map(([a, [f, l, c]]) => ({ l, c, p: P[f] || '–', z: z[a] || '', s: mpSatz(P[f] || '–', 'hb', B, 39, 30, 2) })), H = (unten - oben) / S.length, gr = Math.min(...S.map(o => o.s.g));
  S.forEach((o, i) => { const y = oben + i * H, s = mpSatz(o.p, 'hb', B, gr, 26, 2), zz = o.z ? mpSatz(o.z, 'h', B - 30, 17, 14, 1) : null, zh = s.g * 1.06, hoch = 15 + 9 + s.l.length * zh + (zz ? 32 : 0); let t = y + (H - hoch) / 2 + 13; if (i) b.l(X, y, X + B, y, '#ddd8ec', 1.2);
    mpMarke(b, X, t + 1, 14, o.c); b.t(X + 20, t, o.l, 'hb', 16, o.c); t += 9; s.l.forEach(q => { t += zh; b.t(X - 1, t - s.g * .16, q, 'hb', s.g, '#17132b'); }); if (zz) { mpZaehl(b, X + 1, t + 25, 13, o.c); b.t(X + 30, t + 25, zz.l[0], 'h', zz.g, '#46415f', 'l', B - 30); } });
  if (std.length) { b.r(X - 12, 520, B + 24, 53, '#f1eefa', 13); const w = B / std.length; std.forEach(([l, n], i) => { b.t(X + i * w, 540, l, 'h', 12, '#56516e', 'l', w - 10).t(X + i * w, 560, n, 'hb', 18, '#17132b', 'l', w - 10); }); }
  return b; }); }

const MP_FR = { m: 'Was machst du, wenn dir etwas misslingt?', b: 'Was heißt das für dich, wenn wir den Ball haben?', g: 'Was machst du als Erstes, wenn der Gegner den Ball hat?' };
function mpTrainer(g) { return mpQuer(() => {
  const b = paBlatt(), P = g.prep || {}, z = (g.mp || {}).z || {}, ein = PLACE_TYPES.includes(g.type), W = 365, ko = /^\d\d:\d\d$/.test(g.kickoff || '') && !g.kickoffU ? g.kickoff : '', uhr = m => { const [h, q] = ko.split(':').map(Number), t = h * 60 + q + m; return `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; }, hz = Math.round(gameLen(g) / 2), lin = '#b9b3cd';
  const kopf = (x, t, u) => { b.r(x, 24, W, 36, '#33266f', 9).t(x + 13, 47, t, 'hb', 14.5, '#ffffff', 'l', 215).t(x + W - 13, 46.5, u, 'h', 11, '#ddd6f7', 'r', 128); }, tit = (x, y, s, u = '') => { mpMarke(b, x, y + 1, 11, PA.akz); b.t(x + 15, y, s, 'hb', 12.5); if (u) b.t(x + W, y, u, 'h', 10, PA.grau, 'r', 200); };
  const schritt = (x, y, zeit, t, l) => { b.r(x, y - 11, 44, 16, '#ece8f7', 5).t(x + 22, y + .8, zeit, 'hb', 9.5, '#33266f', 'c', 40).t(x + 54, y, t, 'hb', 11, PA.ink, 'l', W - 54); l.forEach((s, i) => b.t(x + 54, y + 14 + i * 13.5, s, 'h', 10.5, '#3f3a55', 'l', W - 54)); return y + 14 + l.length * 13.5 + 7; };
  const striche = (x, y, hoch, voll) => { for (const [a, [f, l, c]] of Object.entries(MP)) { b.r(x, y, W, hoch - 7, '#ffffff', 8, lin, .9); b.r(x + 8, y + 9, 3.5, hoch - 25, c, 1.7); const bt = voll ? 208 : 190; if (voll) { const s = mpSatz(P[f] || l, 'hb', bt - 24, 11.5, 9.5, 2); s.l.forEach((q, i) => b.t(x + 19, y + 15 + i * 13, q, 'hb', s.g)); const zz = mpSatz(z[a] || '', 'h', bt - 40, 9.5, 8.5, 2); if (zz.l.length) mpZaehl(b, x + 20.5, y + 17 + s.l.length * 13, 7.5, c); zz.l.forEach((q, i) => b.t(x + 36, y + 17 + s.l.length * 13 + i * 10.5, q, 'h', zz.g, '#56516e')); } else { const s = mpSatz(P[f] || l, 'hb', bt - 24, 11, 9, 2); s.l.forEach((q, i) => b.t(x + 19, y + 17 + i * 12.5, q, 'hb', s.g)); } b.l(x + bt, y + 6, x + bt, y + hoch - 13, lin, .8); y += hoch; } return y; };
  const linien = (x, y, n, d = 21) => { for (let i = 0; i < n; i++) b.l(x, y + i * d, x + W, y + i * d, lin, .8); return y + (n - 1) * d; };
  // Links: vor dem Spiel und erste Halbzeit
  const x1 = 28, x2 = 449, letzt = P.motivation || P.goalMental || ''; kopf(x1, `Gegen ${shortOpp(g.opponent)}`, [g.meet && !g.meetU ? `Treffen ${g.meet}` : '', ko ? `Anstoß ${ko}` : ''].filter(Boolean).join(' · ') || D.long(g.date));
  let y = 84; tit(x1, y, 'Ansprache', 'höchstens 5 Minuten'); y += 21; y = schritt(x1, y, '1 Min', 'Ruhe', ['Alle sitzen, das Blatt hängt. Du wartest, bis es still ist.']); y = schritt(x1, y, '3 Min', 'Fragen, sie antworten', ['„Welcher der drei Punkte ist heute für dich der wichtigste?“', `„${MP_FR['gbm'[+g.date.slice(8) % 3]]}“`]); y = schritt(x1, y, '1 Satz', 'Dann raus', paUmbruch(letzt ? `„${letzt.replace(/[„“"]/g, '')}“` : 'Sag, worauf du dich freust.', 'h', 10.5, W - 54, 2));
  y += 12; tit(x1, y, ein ? 'Spiel' : '1. Halbzeit', 'ein Strich, wenn du es siehst'); y = striche(x1, y + 10, 66, true); y += 14; tit(x1, y, 'Notizen', g.frage ? '' : 'nur Stichworte'); if (g.frage) paUmbruch('Frage des Spiels: ' + g.frage, 'h', 10, W, 2).forEach(q => { b.t(x1, y + 17, q, 'h', 10, '#3f3a55', 'l', W); y += 13; }); if (!ein) { // „Merken“: ein Spieler auf der Bank macht den Strich bei der Minute
    y += 25; b.t(x1, y, 'Merken', 'hb', 10).t(x1 + W, y, 'Strich bei der Minute, höchstens fünf', 'h', 9, PA.grau, 'r'); y += 15; const ln = gameLen(g), px = v => x1 + 6 + v / ln * (W - 12); b.l(px(0), y, px(ln), y, '#8d86a8', 1); for (let v = 0; v <= ln; v += 5) { const gr = v % 10 === 0; b.l(px(v), y - (gr ? 6 : 3.5), px(v), y + (gr ? 6 : 3.5), '#8d86a8', .8); if (gr) b.t(px(v), y + 15, String(v), 'h', 8, PA.grau, 'c'); } b.l(px(hz), y - 11, px(hz), y + 8, PA.akz, 1.6); y += 12; }
  const sp1 = spErste(g).slice(0, 2).map(([i, t]) => `${sdtN(i)}: ${t}`).join(' · '); if (sp1 && y < 540) { y += 17; b.t(x1, y, sp1, 'hb', 10, PA.ink, 'l', W); }
  for (y += 24; y < 572; y += 21) b.l(x1, y, x1 + W, y, lin, .8);
  // Rechts: Halbzeit, zweite Halbzeit, Wechsel, direkt nach dem Abpfiff
  kopf(x2, ein ? 'Pause' : 'Halbzeit', ein || !ko ? 'höchstens zwei Punkte' : `gegen ${uhr(hz)} Uhr`); y = 84;
  y = schritt(x2, y, 'Min 0–2', 'Ruhe', ['Trinken, sitzen. Trainer sprechen sich kurz draußen ab.', 'Bank: danach fünf Minuten mit Ball, ein Trainer leitet.']); y = schritt(x2, y, 'Min 2–5', 'Fragen an die Jungs', ['„Was klappt schon gut?“ „Was hilft uns jetzt am meisten?“']); y = schritt(x2, y, 'Min 5–8', 'Höchstens zwei Punkte', []); y += 6; for (const n of ['1', '2']) { b.t(x2 + 54, y, n, 'hb', 12, PA.akz).l(x2 + 68, y + 2, x2 + W, y + 2, lin, .9); y += 22; } y = schritt(x2, y + 1, 'ab Min 8', 'Raus, mit einem guten Satz', []);
  y += 8; tit(x2, y, ein ? 'Nächstes Spiel' : '2. Halbzeit', 'Striche'); y = striche(x2, y + 10, 42, false);
  const sp = (g.subplan || []).filter(s => s.out && s.in).slice().sort((a, c) => a.min - c.min).slice(0, 5), n = Math.max(5, sp.length), wn = i => { const q = Store.data(i); return q ? `${q.number ? q.number + ' ' : ''}${mpVorname(q)}` : ''; }; y += 14; tit(x2, y, 'Wechsel', 'Minute · raus · rein'); y += 9;
  for (let i = 0; i < n; i++) { const s = sp[i], yy = y + i * 16; b.r(x2, yy + 2, 11, 11, '#ffffff', 3, '#8d86a8', .9).l(x2 + 20, yy + 14.5, x2 + W, yy + 14.5, lin, .7); if (s) b.t(x2 + 24, yy + 11.5, `${s.min}.`, 'hb', 10.5).t(x2 + 58, yy + 11.5, wn(s.out), 'h', 10.5, PA.ink, 'l', 140).t(x2 + 214, yy + 11.5, wn(s.in), 'hb', 10.5, PA.ink, 'l', 145); } y += n * 16 + 18;
  tit(x2, y, 'Gleich nach dem Abpfiff', 'einkreisen, später eintragen'); y += 18; Object.values(MP).forEach(([, l], i) => { const px = x2 + i * 122; b.t(px, y, l, 'hb', 10).t(px, y + 14, 'ja   teils   nein', 'h', 11, '#3f3a55'); }); y += 32; b.t(x2, y, 'Unsere Leistung, egal wie es ausging:', 'h', 10.5); for (let i = 1; i <= 5; i++) b.r(x2 + 196 + i * 27, y - 12, 18, 18, '#ffffff', 9, '#8d86a8', .9).t(x2 + 205 + i * 27, y + 1, String(i), 'hb', 10, PA.ink, 'c');
  for (let q = 14; q < 595; q += 9) b.l(421, q, 421, q + 3, '#c9c3dc', .7); return b; }); }

const mpArt = { kabine: ['Kabinenblatt', mpKabine, 'A4 quer. Hängt in der Kabine oder geht am Abend vorher in die Gruppe.'], karte: ['Trainerkarte', mpTrainer, 'Einmal in der Mitte falten, dann ist es A5 für die Hosentasche. Nur für euch Trainer.'] };
async function mpBlatt(id, art = 'kabine') {
  await paWappen(); const g = Store.get(id); if (!g) return; UI.mpB = { id, art }; const [t, f, s] = mpArt[art], n = Object.keys(lineupOf(g)).length;
  Sheet.open('Matchplan', `<div class="att-chips">${Object.entries(mpArt).map(([k, [l]]) => `<button class="attc pk ${k === art ? 'on' : ''}" data-a="mpArt" data-v="${k}">${l}</button>`).join('')}</div>${n < 11 && !(PLACE_TYPES.includes(g.type) && n !== 0) && !(PLACE_TYPES.includes(g.type) && (g.squad || []).length) ? `<div class="ppw">${n ? `${n} stehen auf dem Feld.` : 'Die Startelf fehlt noch.'} <button class="link" data-a="mpElf">Aufstellen</button></div>` : ''}<div class="pav mpv" id="mp-v"></div><p class="small mute" style="margin:10px 2px 0">${s}</p>`,
    `<button class="btn" data-a="mpOpen" data-id="${esc(id)}">Ändern</button><button class="btn" data-a="mpPdf">PDF</button>${art === 'kabine' ? '<button class="btn primary" data-a="mpBild">Als Bild</button>' : ''}`, () => { const c = mpQuer(() => paMalen(f(g), 640)); c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Vorschau ${t}`); $('#mp-v').appendChild(c); });
}
async function mpTeilen(blob, name, typ) { const f = new File([blob], name.replace(/[^\wäöüÄÖÜß .-]/g, ''), { type: typ }); try { if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f] }); return; } } catch (e) { if (e.name === 'AbortError') return; } const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
const mpName = () => `${mpArt[UI.mpB.art][0]} ${shortOpp(Store.get(UI.mpB.id).opponent)}`;

// ── Im Spiel: Karte, Halbzeit im Live-Modus, Rückblick ──
function mpKarte(g) {
  if ((g.cancelled || g.tentative) && !mpHat(g)) return ''; const past = g.date < D.today() || hasRes(g), id = esc(g.id), hat = mpHat(g); if (past && !hat) return '';
  if (!hat) return sec('Matchplan') + `<button class="card mpn" data-a="mpOpen" data-id="${id}">${icon('flag')}<span class="grow"><b>Drei Ideen fürs Spiel</b><small>Ansehen, ändern oder lassen</small></span>${icon('chev', 'chev')}</button>`;
  return sec('Matchplan', past ? '' : `<button class="link" data-a="mpOpen" data-id="${id}">Ändern</button>`) + `<div class="card mpg">${Object.entries(MP).map(([, [f, l, c]]) => (g.prep || {})[f] ? `<div style="--c:${c}"><small class="mpl">${l}</small><b>${esc(g.prep[f])}</b></div>` : '').join('')}<div class="mpb"><button class="btn sm" data-a="mpZeig" data-id="${id}" data-v="kabine">Kabinenblatt</button><button class="btn sm" data-a="mpZeig" data-id="${id}" data-v="karte">Trainerkarte</button></div></div>`;
}
const mpHalb = g => mpHat(g) ? `<div class="lv-t">Euer Plan</div><div class="card mpg mph">${Object.values(MP).map(([f, l, c]) => (g.prep || {})[f] ? `<div style="--c:${c}"><small class="mpl">${l}</small><b>${esc(g.prep[f])}</b></div>` : '').join('')}</div>` : '';
function mpNach(g, id) {
  const R = g.refl || {}, V = (g.mp || {}).plan || {}, i = esc(id || g.id), note = `<div class="rfq mpnote"><span>Unsere Leistung, egal wie es ausging</span><div class="rate">${[1, 2, 3, 4, 5].map(n => `<button class="${R.note === n ? 'on' : ''}" style="--rc:${RATE[n].c}" data-a="reflSet" data-id="${i}" data-k="note" data-v="${n}" aria-label="Leistung: ${n} von 5">${n}</button>`).join('')}</div></div>`;
  return (mpHat(g) ? `<div class="mpr"><div class="sub">Plan gegen Spiel</div>${Object.entries(MP).filter(([, [f]]) => g.prep[f]).map(([a, [f, l, c]]) => `<section><small class="mpl" style="--c:${c}">${l}</small><b>${esc(g.prep[f])}</b><div class="ipq">${Object.entries({ ja: 'Ja', teils: 'Teils', nein: 'Nein' }).map(([k, n]) => `<button class="${V[a] === k ? 'on' : ''}" style="--c:${AFC[k]}" data-a="mpAntw" data-id="${i}" data-k="${a}" data-v="${k}" aria-pressed="${V[a] === k}">${n}</button>`).join('')}</div></section>`).join('')}</div>` : '') + note;
}
// Nächster Wochenschwerpunkt: was mit oder gegen den Ball laut Plan noch nicht zu sehen war
function mpSuggest(mon) { const g = Store.all('game').filter(x => (x.mp || {}).plan && !x.cancelled && x.date < mon && D.diff(x.date, mon) <= 10).sort(byDate).pop(); if (!g) return null; const a = ['g', 'b'].find(k => g.mp.plan[k] === 'nein' && GP[(g.mp.ph || {})[k]]); return a ? { ph: g.mp.ph[a], why: `„${g.prep[MP[a][0]].replace(/\.$/, '')}“ war gegen ${shortOpp(g.opponent)} noch nicht zu sehen` } : null; }

Object.assign(window.AX, {
  mpOpen: el => { const id = el.dataset.id; if (UI.mp && UI.mp.id === id && UI.mp.offen && UI.mp.sig === mpSig(Store.get(id))) return mpSheet(); mpStart(id); UI.mp.offen = true; },
  mpNext: el => { const S = UI.mp, a = el.dataset.k, L = S.V[a], n = Math.min(6, L.length); let i = (S.i[a] + 1) % n; if (mpNorm(L[i].s) === mpNorm(S.s[a])) i = (i + 1) % n; S.i[a] = i; S.s[a] = L[i].s; S.z[a] = L[i].z; S.ph[a] = L[i].ph || ''; mpSheet(); },
  mpSave: () => { const S = UI.mp; if (!S.s.m.trim() && !S.s.b.trim() && !S.s.g.trim()) return toast('Ein Satz reicht schon'); if (mpSichern() === false) return; S.offen = false; render(); mpBlatt(S.id); },
  mpZeig: el => mpBlatt(el.dataset.id, el.dataset.v), mpArt: el => mpBlatt(UI.mpB.id, el.dataset.v), mpElf: () => lineupSheet(UI.mpB.id),
  mpPdf: () => { const g = Store.get(UI.mpB.id); return mpTeilen(mpQuer(() => paPdf([mpArt[UI.mpB.art][1](g)], mpName())), mpName() + '.pdf', 'application/pdf'); },
  mpBild: async () => { const g = Store.get(UI.mpB.id), c = mpQuer(() => paMalen(mpKabine(g), 2526 / Math.min(3, window.devicePixelRatio || 1))); return mpTeilen(await new Promise(r => c.toBlob(r, 'image/png')), mpName() + '.png', 'image/png'); },
  mpAntw: el => { const { id, k, v } = el.dataset, mp = Store.data(id).mp || {}, plan = { ...(mp.plan || {}) }; if (plan[k] === v) delete plan[k]; else plan[k] = v; if (Store.patch(id, 'game', { mp: { ...mp, plan } }) === false) return; const refl = !$('#sheet').hidden && ['refl', 'nt'].includes(Sheet.kind); render(); if (refl) reflSheet(id); },
});
