'use strict';
/* Sterne an der Übung (P05): eine Reihe. Gelb = so gut finden sie die Jungs, Blau = zusätzliche Sterne vom Trainerteam.
   exercise.rating = Sterne des Trainerteams (gab es schon) · exercise.jungs { s, n } = Schnitt und Zahl der Stimmen. Den Teil füllt später die Spieler-Seite; bis dahin steht dort „noch keine Stimmen“.
   „Bringt sie was?“ zählt Jungs mit passender Baustelle, die bei der Übung da waren, und wie viele seitdem eine Stufe weiter sind. Tendenz, kein Beweis. */
window.AX = window.AX || {};
const ST_MIN = 3, ST_JUNGS = 5;
const stJungs = e => e.jungs && e.jungs.n >= ST_JUNGS ? e.jungs : null;
function stReihe(e, klein) {
  const t = +e.rating || 0, J = stJungs(e), j = J ? Math.round(J.s) : 0, ro = !canEdit('exercise');
  return `<div class="ster ${klein ? 'klein' : ''}" role="group" aria-label="${esc(exName(e))}: ${t ? cap(t, 'Stern', 'Sterne') : 'noch keine Sterne'}">${[1, 2, 3, 4, 5].map(i => `<button class="${i <= j ? 'gelb' : i <= t ? 'blau' : ''}" ${ro ? 'disabled' : `data-a="stSet" data-id="${esc(e.id)}" data-v="${i}"`} aria-label="${cap(i, 'Stern', 'Sterne')}" aria-pressed="${t === i}">★</button>`).join('')}</div>`;
}
const stText = e => { const J = stJungs(e); return `<span class="stt"><b class="blau">Trainer ${+e.rating || '–'}</b><span>${J ? `<b class="gelb">Jungs ${J.s.toFixed(1).replace('.', ',')}</b> (${J.n})` : 'Jungs: noch keine Stimmen'}</span></span>`; };
function stWirkung(e) {
  const t = D.today(), tr = []; for (const w of Store.all('week')) { const k = w.id.slice(5); if (/^\d{4}-W\d\d$/.test(k)) for (const [d, x] of Object.entries(w.days || {})) { const dt = D.add(D.fromKey(k), d - 1); if (x && !x.cancelled && x.att && dt <= t && (x.exercises || []).includes(e.id)) tr.push({ d: dt, ab: new Set(x.absent || []) }); } }
  return (e.bau || []).filter(k => DEVA[k]).map(k => { let n = 0, ok = 0; for (const p of players()) { const x = ipOf(p.id).find(q => q.ba === k); if (!x) continue; const da = tr.filter(q => q.d >= x.date && !q.ab.has(p.id)); if (!da.length) continue; n++; const s = tpStand(p.id, x); if (s.s > (s.start ?? 0)) ok++; } return { k, n, ok, tr: tr.length }; });
}
function stBox(e) {
  const W = stWirkung(e);
  return `<div class="stbox">${stReihe(e)}${stText(e)}</div>${W.length ? `<details class="gtd stw"><summary><span class="grow">Bringt sie was?</span>${icon('chev', 'chev')}</summary>${W.map(x => `<div class="stz"><b>${esc(DEVA[x.k].l)}</b><span>${x.tr >= ST_MIN && x.n >= ST_JUNGS ? `${x.ok} von ${x.n} Jungs seitdem eine Stufe weiter` : `Zu wenig Daten: ${x.tr}-mal geübt, ${cap(x.n, 'Junge', 'Jungs')} mit dieser Baustelle dabei`}</span></div>`).join('')}<p class="tiny mute">Tendenz, kein Beweis: Die Jungs üben ja auch anderes. Ab ${ST_MIN} Trainings und ${ST_JUNGS} Jungs steht hier eine Zahl.</p></details>` : ''}`;
}
// Nach dem Training: ein Tipp je Übung
function stTag(dd, date) { if (date > D.today() || dd.cancelled) return ''; const l = [...new Set(dayBlocks(dd).filter(b => !['ath', 'video'].includes(b.k)).flatMap(b => (b.items || []).map(i => i.id)))].map(id => Store.get(id)).filter(Boolean); return l.length ? mehr('sterne', 'Übungen bewerten', l.map(e => `<div class="stl2"><span class="grow">${esc(exName(e))}</span>${stReihe(e, true)}</div>`).join(''), `${l.filter(e => +e.rating).length} von ${l.length} haben Sterne`) : ''; }
Object.assign(window.AX, {
  stSet: el => { const { id, v } = el.dataset, e = Store.data(id); if (!e) return; if (Store.patch(id, 'exercise', { rating: +e.rating === +v ? 0 : +v }) === false) return; const ue = !$('#sheet').hidden && !!$('#sheet .stbox'); render(); if (ue) exerciseDetail(id); },
});
