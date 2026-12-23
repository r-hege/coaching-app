'use strict';
/* Schnelleingabe (Version 5.0): ein Feld für alles. Aus normalen Sätzen werden Absagen, Ergebnisse, Erinnerungen, Termine, Notizen …
   Läuft nur auf dem Gerät, ohne KI und ohne fremde Dienste. Gespeichert wird erst nach der Vorschau.
   Gründe für Absagen (z. B. krank) werden bewusst nicht gespeichert. week.days[d].vorab = [Spieler], die laut Trainer fehlen werden. */
window.AX = window.AX || {};
const SN_WD = [['montag', 'mo'], ['dienstag', 'di'], ['mittwoch', 'mi'], ['donnerstag', 'do'], ['freitag', 'fr'], ['samstag', 'sa', 'sonnabend'], ['sonntag', 'so']];
function snDate(t, back) {
  const h = D.today(); let m, r = null, x = '';
  if (m = t.match(/\b(\d{1,2})\.\s?(\d{1,2})\.(\d{2,4})?/)) { const y = m[3] ? (m[3].length === 2 ? '20' + m[3] : m[3]) : h.slice(0, 4); r = `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; if (isNaN(D.parse(r))) r = null; else if (!m[3] && D.diff(r, h) > 60) r = (+y + 1) + r.slice(4); x = m[0]; }
  else if (m = t.match(/\bübermorgen\b/i)) { r = D.add(h, 2); x = m[0]; } else if (m = t.match(/\bmorgen\b(?!s)/i)) { r = D.add(h, 1); x = m[0]; } else if (m = t.match(/\b(heute|gerade eben|eben)\b/i)) { r = h; x = m[0]; } else if (m = t.match(/\bgestern\b/i)) { r = D.add(h, -1); x = m[0]; }
  else if (m = t.match(/\bin (\d+|einem|zwei|drei) tag(?:en)?\b/i)) { r = D.add(h, { einem: 1, zwei: 2, drei: 3 }[m[1].toLowerCase()] || +m[1]); x = m[0]; } else if (m = t.match(/\b(?:in einer woche|nächste woche)\b/i)) { r = D.add(h, 7); x = m[0]; }
  else { const w = t.match(/\b(?:(?:am|bis|kommenden|nächsten|diesen)\s+)*(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonnabend|sonntag|mo|di|mi|do|fr|sa|so)\b\.?/i); if (w) { const kurz = w[1].length < 3, i = SN_WD.findIndex(l => l.includes(w[1].toLowerCase())) + 1; if (!kurz || /^[A-Z]/.test(w[1])) { const c = (D.parse(h).getDay() + 6) % 7 + 1; r = back ? D.add(h, -((c - i + 7) % 7)) : D.add(h, (i - c + 7) % 7); x = w[0]; } } }
  return r ? { d: r, x } : null;
}
const snTime = t => { const m = t.match(/\b(?:um\s+)?(\d{1,2})(?:[:.](\d{2}))?\s*uhr\b(?:\s*(\d{2})\b)?/i) || t.match(/\bum (\d{1,2}):(\d{2})\b/i); return m && +m[1] < 24 ? { t: m[1].padStart(2, '0') + ':' + (m[2] || m[3] || '00'), x: m[0] } : null; };
const snPlayers = t => { const T = norm(t), l = players().filter(p => [p.short, p.name].filter(Boolean).some(n => T.includes(norm(n)) || norm(n).trim().length > 3 && T.includes(norm(n).trimEnd() + 's '))); return l; };
const snGame = t => { const T = norm(t), l = Store.all('game').filter(g => !g.cancelled && normC(shortOpp(g.opponent)).split(' ').some(w => w.length > 3 && T.includes(' ' + w))); return l; };
const SN_PH = [['EBB', /\bB ?\+|eigene[rmn]? ballbesitz|spielaufbau/i], ['GBB', /\bB ?[-−–]|gegnerische[rmn]? ballbesitz|gegen den ball/i], ['UBG', /\bU ?\+|ballgewinn/i], ['UBV', /\bU ?[-−–]|ballverlust|gegenpressing/i], ['STD', /standards?\b/i], ['FUN', /spaß/i]];
const snNames = l => l.map(p => p.short || p.name).join(', ');
function snOne(t) {
  const zurück = !/erinner/i.test(t) && /\b\d{1,2}\s?:\s?\d{1,2}\b.*(gewonnen|verloren|gespielt|unentschieden)|gewonnen|verloren|\bwar(en)?\b|letzten/i.test(t), dt = snDate(t, zurück), ps = snPlayers(t), tm = snTime(t), rest = x => x.replace(dt ? dt.x : '\u0000', ' ').replace(tm ? tm.x : '\u0000', ' ').replace(/\s+/g, ' ').trim(), tag = d => `${WD[(D.parse(d).getDay() + 6) % 7 + 1]}, ${D.short(d)}`; let m;
  // Erinnerung zuerst: „Erinnere mich morgen, jemanden anzurufen, weil er fehlt“ ist keine Absage
  if (m = t.match(/^(?:bitte\s+)?(?:erinnere?\s+mich|erinnerung:?|denk(?:e)?\s+(?:bitte\s+)?dran|nicht vergessen:?|to-?do:?|ich muss|muss noch)\b[,:]?/i)) { let x = rest(t.slice(m[0].length)).replace(/^(?:[,:\s]|daran\b|an\b|dass ich\b|noch\b)+/i, '').trim(); x = x ? x[0].toUpperCase() + x.slice(1) : t; const d = dt ? dt.d : D.add(D.today(), 1); return { i: 'bell', l: 'Erinnerung', s: `${x} · ${tag(d)}${tm ? ', ' + tm.t : ''}`, own: 1, go: () => Store.put(uid('reminder'), 'reminder', { title: x, date: d, ...(tm ? { time: tm.t } : {}), repeat: '', done: {}, created: D.today() }) }; }
  // Training fällt aus
  if (/training/i.test(t) && /fällt.*aus|ausfall|abgesagt|gestrichen|kein training/i.test(t) && !ps.length) { const tr = dt ? trainingOn(dt.d) : nextTraining(D.today()); if (tr) return { i: 'x', l: 'Training absagen', s: tag(tr.date), go: () => setDay(tr.key, tr.wd, { cancelled: true }) }; }
  // Ergebnis
  if ((m = t.match(/\b(\d{1,2})\s*(?::|zu|-)\s*(\d{1,2})\b/)) && !tm && +m[1] < 25 && +m[2] < 25 && !/^0\d$/.test(m[2])) { const gs = snGame(t), wort = /gewonnen|gewinn|sieg|verloren|niederlage|unentschieden|ergebnis|gespielt|endstand|remis/i.test(t); if (gs.length || wort) { const past = l => l.filter(g => g.date <= D.today() && (!dt || g.date === dt.d)).sort(byDate), g = past(gs).filter(x => !hasRes(x)).pop() || past(gs).pop() || (wort && past(Store.all('game').filter(x => !x.cancelled && !hasRes(x) && D.diff(x.date, D.today()) < 15)).pop());
      if (g) { let [a, b] = [+m[1], +m[2]]; if (/verloren|niederlage/i.test(t) && a > b || /gewonnen|sieg/i.test(t) && a < b) [a, b] = [b, a]; return { i: 'trophy', l: 'Ergebnis', s: `${shortOpp(g.opponent)} (${D.short(g.date)}) · ${a}:${b}${hasRes(g) ? ' · ersetzt ' + resText(g) : ''}`, go: () => Store.patch(g.id, 'game', { result: `${a}:${b}` }) }; } } }
  // Absage
  if (ps.length && /fehl|nicht da|nicht dabei|kann (?:am |heute |morgen )?.{0,18}nicht|können .{0,18}nicht|kommt .{0,18}nicht|kommen .{0,18}nicht|krank|verletz|verhindert|sagt.* ab|abgesagt|abwesend|urlaub/i.test(t)) {
    const spiel = /spiel|liga|match|turnier/i.test(t) || dt && !trainingOn(dt.d) && dayGames(dt.d).length, g = spiel ? dt ? dayGames(dt.d)[0] : nextGame(D.today()) : null;
    if (g) return { i: 'users', l: 'Fehlt im Spiel', s: `${snNames(ps)} · ${shortOpp(g.opponent)}, ${tag(g.date)}`, go: () => Store.patch(g.id, 'game', { out: [...new Set([...(g.out || []), ...ps.map(p => p.id)])] }) };
    const tr = dt ? trainingOn(dt.d) : nextTraining(D.today()); if (tr) return { i: 'users', l: 'Fehlt im Training', s: `${snNames(ps)} · ${tag(tr.date)}`, go: () => { const dd = ((weekData(tr.key).days || {})[tr.wd]) || {}; setDay(tr.key, tr.wd, dd.att ? { absent: [...new Set([...(dd.absent || []), ...ps.map(p => p.id)])] } : { vorab: [...new Set([...(dd.vorab || []), ...ps.map(p => p.id)])] }); } };
    if (dt) return { i: 'edit', l: 'Notiz', s: `${t} (an dem Tag ist kein Training)`, go: () => snNote(t) }; }
  // Stark oder Impuls im Training
  if (ps.length && (m = t.match(/stark|super|klasse|überragend|richtig gut|top\b|sehr gut/i) || t.match(/impuls|schwach|unkonzentriert|lustlos/i))) { const gut = !/impuls|schwach|unkonzentriert|lustlos/i.test(m[0]); let tr = null; for (let i = 0; i < 8 && !tr; i++) { const q = trainingOn(D.add(dt ? dt.d : D.today(), -i)); if (q && !q.dd.cancelled && q.date <= D.today()) tr = q; if (dt) break; }
    if (tr) { const k = gut ? 'best' : 'push', o = gut ? 'push' : 'best', w = ps.slice(0, 3); return { i: 'star', l: gut ? 'Stark im Training' : 'Braucht einen Impuls', s: `${snNames(w)} · ${tag(tr.date)}`, go: () => { const dd = ((weekData(tr.key).days || {})[tr.wd]) || {}, ids = w.map(p => p.id); setDay(tr.key, tr.wd, { [k]: [...new Set([...ids, ...(dd[k] || [])])].slice(0, 3), [o]: (dd[o] || []).filter(x => !ids.includes(x)) }); } }; } }
  // Spielerzahl
  if ((m = t.match(/\b(?:sind (?:wir )?|nur |mit |zu )?(\d{1,2}) (?:spieler|mann|jungs|leute|kinder)\b/i)) && +m[1] > 3) { const tr = dt ? trainingOn(dt.d) : nextTraining(D.today()); if (tr) return { i: 'users', l: 'Spielerzahl', s: `${+m[1]} Spieler · ${tag(tr.date)}`, go: () => setDay(tr.key, tr.wd, { players: +m[1] }) }; }
  // Wochenschwerpunkt
  if (/schwerpunkt|fokus/i.test(t)) { const p = SN_PH.find(x => x[1].test(t)); if (p) { const key = D.week(dt ? dt.d : /nächste/i.test(t) ? D.add(D.today(), 7) : D.today()).key; return { i: 'flag', l: 'Wochenschwerpunkt', s: `${GP[p[0]].s} ${GP[p[0]].l} · KW ${+key.slice(6)}`, go: () => Store.put('week:' + key, 'week', { ...weekData(key), phase: p[0] }) }; } }
  // Termin
  if (dt && (tm || /treffen|meeting|termin|gespräch|abend|feier|sitzung|besprechung|turnier/i.test(t))) { const ty = /trainer.?(?:meeting|treffen|sitzung)/i.test(t) ? 'trainer' : /sportliche|leitung/i.test(t) ? 'sl' : /eltern/i.test(t) ? 'eltern' : /spielergespräch|gespräch/i.test(t) ? 'spieler' : 'termin', x = rest(t).replace(/\b(?:am|um|ist|haben wir|wir haben)\b/gi, ' ').replace(/\s+/g, ' ').trim() || TERM[ty].l, key = D.week(dt.d).key; return { i: 'cal', l: TERM[ty].l, s: `${x} · ${tag(dt.d)}${tm ? ', ' + tm.t : ''}`, go: () => { const w = weekData(key); Store.put('week:' + key, 'week', { ...w, events: [...(w.events || []), { id: uid('ev'), d: (D.parse(dt.d).getDay() + 6) % 7 + 1, type: ty, title: x, time: tm ? tm.t : '' }] }); } }; }
  if (dt && dt.d >= D.today() && !ps.length) { const x = rest(t); return { i: 'bell', l: 'Erinnerung', s: `${x} · ${tag(dt.d)}`, own: 1, go: () => Store.put(uid('reminder'), 'reminder', { title: x, date: dt.d, repeat: '', done: {}, created: D.today() }) }; }
  return { i: 'edit', l: 'Notiz', s: t, own: 1, go: () => snNote(t) };
}
const snBsp = () => (players()[0] || {}).short || (players()[0] || {}).name || 'Jemand';   // Beispielname aus den eigenen Daten, nie fest im Code
const snNote = t => Store.put(uid('note'), 'note', { text: t, created: D.today(), order: Date.now() % 1e10 });
const snSplit = t => t.split(/\n+|;|(?<=[^\d\s.]{2})\.\s+(?=\S)/).map(x => x.trim().replace(/\.$/, '')).filter(x => x.length > 1);
const snParse = t => snSplit(t).slice(0, 12).map(snOne);
const snList = l => l.length ? l.map((x, i) => `<div class="snr ${UI.snOff.has(i) ? 'off' : ''} ${x.l === 'Notiz' ? 'no' : ''}"><span class="snz2">${icon(x.i)}</span><div class="grow"><b>${esc(x.l)}</b><small>${esc(x.s)}</small></div><button class="iconbtn" data-a="snOff" data-i="${i}" aria-label="${UI.snOff.has(i) ? 'Doch eintragen' : 'Nicht eintragen'}">${UI.snOff.has(i) ? '+' : '×'}</button></div>`).join('')
  : `<div class="snh"><b>Schreib oder diktier einfach los:</b>${[`${snBsp()} fehlt Freitag`, 'Gestern 3:1 gewonnen', 'Freitag nur 14 Spieler', 'Erinnere mich Donnerstag an die Trikots', 'Trainermeeting Montag um 19 Uhr', 'Schwerpunkt nächste Woche U−'].map(x => `<button class="chip" data-a="snEx" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div>`;
function snDraw() { const l = UI.snL = snParse(($('#sn-t') || {}).value || ''), n = l.filter((_, i) => !UI.snOff.has(i)).length, b = $('#sn-go'); if ($('#sn-l')) $('#sn-l').innerHTML = snList(l); if (b) { b.disabled = !n; b.textContent = n > 1 ? `${n} Einträge speichern` : 'Speichern'; } }
function snSheet() { UI.snOff = new Set(); Sheet.open('Schnelleingabe', `<textarea id="sn-t" class="snt" data-a="snIn" placeholder="Was gibt’s Neues?" rows="3" autocomplete="off"></textarea><div id="sn-l">${snList([])}</div><div class="tiny mute" style="margin-top:8px">Mehrere Sachen? Neue Zeile oder Punkt dazwischen. Gründe wie Krankheiten speichert die App bei Absagen nicht.</div>`, '<button class="btn primary" id="sn-go" data-a="snGo" disabled>Speichern</button>', () => { const t = $('#sn-t'); t.focus(); }); }
document.addEventListener('input', e => { if (e.target.id === 'sn-t') { UI.snOff = new Set(); snDraw(); } });
const snFeld = () => `<button class="snf" data-a="snOpen">${icon('bolt')}<span>Was gibt’s Neues?</span><small>„${esc(snBsp())} fehlt Freitag“</small></button>`;
Object.assign(window.AX, {
  snOpen: async () => { await Modal.close(); snSheet(); }, snIn: () => { }, snEx: el => { const t = $('#sn-t'); t.value = (t.value.trim() ? t.value.trim() + '\n' : '') + el.dataset.v; UI.snOff = new Set(); snDraw(); t.focus(); },
  snOff: el => { const i = +el.dataset.i; UI.snOff.has(i) ? UI.snOff.delete(i) : UI.snOff.add(i); snDraw(); },
  snGo: async () => { const l = (UI.snL || []).filter((_, i) => !UI.snOff.has(i)); if (!l.length) return; const ok = l.filter(x => x.go() !== false).length; await Sheet.close(); toast(ok > 1 ? `${ok} Einträge gespeichert` : ok ? `${l[0].l} gespeichert` : 'Nicht gespeichert'); render(); },
});
