'use strict';
/* Nachtrag nach dem Spiel (P09): ein Weg statt vier Fenster. Er fragt nur, was noch fehlt, und jede Antwort ist sofort gespeichert.
   Ablauf: Ergebnis → je Tor „Wer?“ und „Wie?“ → „Wer hat gespielt?“ (messen.js) → „Hat euer Plan geklappt?“ (matchplan.js) und ein Satz fürs Training → Fertig.
   Schreibt nur Felder, die es schon gibt: result, goals, tl, wer/mins, mp.plan, refl.note, reviewTrain. Tore ohne Minute haben tl.min = null.
   Neu ist nur game.nt { sek, d }: wie lange der Nachtrag gedauert hat, damit „in einer Minute“ überprüfbar bleibt.
   Turniere und Leistungsvergleiche haben eigene Fenster und laufen hier nicht durch. */
window.AX = window.AX || {};
const ntMoeglich = g => !!g && !g.cancelled && !g.tentative && g.date <= D.today() && !PLACE_TYPES.includes(g.type) && !lvGroup(g) && !liveOn(g);
const ntTl = (g, s) => (g.tl || []).filter(e => e.t === 'goal' && e.side === s).length;
// Welche Tore fehlen noch in der Torliste? Sind die Tore schon zugeordnet, fragt er nicht noch einmal.
function ntTore(g) { const r = parseResult(g.result); return !r || g.goals ? [] : [['f', r[0]], ['a', r[1]]].flatMap(([s, n]) => Array.from({ length: Math.max(0, n - ntTl(g, s)) }, () => s)); }
const ntG = () => Store.get(UI.nt.id);
const ntAn = id => !!UI.nt && UI.nt.id === id;
function ntSchritt() { const g = ntG(), S = UI.nt; return !parseResult(g.result) || S.stand ? 'stand' : ntTore(g).length && !S.ohneTore ? 'tor' : werOffen(g) && !S.ohneWer ? 'wer' : !S.satzOk ? 'satz' : 'fertig'; }
function ntStart(id) {
  const g = Store.get(id); if (!g) return; const r = parseResult(g.result), ls = (g.tl || []).some(e => e.t === 'goal') ? liveScore(g) : null;
  UI.nt = { id, t0: Date.now(), stand: !r, f: r ? r[0] : ls ? ls.f : 0, a: r ? r[1] : ls ? ls.a : 0, satz: g.reviewTrain || '', tor: {}, war: 0 }; UI.wer = null; ntWeiter();
}
function ntWeiter() {
  const S = UI.nt, a = S.at = ntSchritt(), g = ntG(); if (a === 'wer') { UI.wer = null; return werSheet(S.id, true); }
  if (a === 'fertig' && !(g.nt || {}).d) Store.patch(S.id, 'game', { nt: { sek: Math.max(1, Math.round((Date.now() - S.t0) / 1000)), d: D.today() } }); ntZeigen();
}
// Fortschritt oben: Ergebnis, Tore, Spieler, Plan
function ntBalken() { const S = UI.nt; if (!S) return ''; const i = ['stand', 'tor', 'wer', 'satz'].indexOf(S.at); return `<div class="ntbar" aria-label="Schritt ${i + 1} von 4">${['Ergebnis', 'Tore', 'Spieler', 'Plan'].map((l, j) => `<span class="${j < i ? 'ok' : j === i ? 'on' : ''}">${l}</span>`).join('')}</div>`; }
const ntChip = (an, a, v, l, nr = '') => `<button class="ntc ${an ? 'on' : ''}" data-a="${a}" data-v="${esc(v)}" aria-pressed="${!!an}">${nr ? `<small>${esc(nr)}</small>` : ''}${esc(l)}</button>`;
function ntZeigen() {
  const S = UI.nt, g = ntG(), opp = shortOpp(g.opponent); let b = ntBalken(), f = '';
  if (S.at === 'stand') {
    const z = (k, l) => `<div><small>${esc(l)}</small><div class="ntz"><button data-a="ntStand" data-k="${k}" data-d="-1" aria-label="${esc(l)}: eins weniger" ${S[k] ? '' : 'disabled'}>−</button><b>${S[k]}</b><button data-a="ntStand" data-k="${k}" data-d="1" aria-label="${esc(l)}: eins mehr">+</button></div></div>`;
    b += `<h3 class="nth">Wie ging es aus?</h3><div class="nte">${z('f', 'Wir')}${z('a', opp)}</div><button class="btn block" data-a="ezOpen" data-id="${esc(S.id)}">Lieber einfach erzählen</button><button class="link sm ntaus" data-a="ntAus">Spiel ist ausgefallen</button>`; f = '<button class="btn primary" data-a="ntOk">Stimmt</button>';
  } else if (S.at === 'tor') {
    const T = ntTore(g), s = T[0], r = parseResult(g.result), nr = (s === 'f' ? r[0] : r[1]) - T.filter(x => x === s).length + 1, von = s === 'f' ? r[0] : r[1], kad = new Set([...(g.start11 || []), ...(g.squad || [])]), alle = msReihe(), l = kad.size && !S.alle ? alle.filter(p => kad.has(p.id)) : alle;
    b += `<h3 class="nth">${s === 'f' ? `${von > 1 ? `Tor ${nr} von ${von}: ` : ''}Wer hat getroffen?` : `${von > 1 ? `Gegentor ${nr} von ${von}: ` : 'Gegentor: '}Wie ist es gefallen?`}</h3>`;
    if (s === 'f') b += `<div class="ntcs">${l.map(p => ntChip(S.tor.who === p.id, 'ntWer', p.id, p.short || p.name, p.number)).join('')}${ntChip(S.tor.who === 'own', 'ntWer', 'own', 'Eigentor')}${kad.size && !S.alle && l.length < alle.length ? '<button class="ntc leise" data-a="ntAlle">Andere</button>' : ''}</div><div class="sub">Wie ist es gefallen?</div>`;
    b += `<div class="ntph">${(s === 'f' ? GOAL_F : GOAL_A).map(([k, c, t]) => `<button class="${S.tor.ph === k ? 'on' : ''}" data-a="ntPh" data-v="${k}" aria-pressed="${S.tor.ph === k}"><b>${c}</b><small>${t.replace('/', '/<wbr>')}</small></button>`).join('')}</div>`;
    if (T.length > 2) b += '<button class="link sm ntaus" data-a="ntZaehl">Nur zählen, ohne Torschützen</button>';
    f = `<button class="btn" data-a="ntOhne">${T.length > 1 ? 'Rest überspringen' : 'Überspringen'}</button>${s === 'f' && (S.tor.who || S.tor.ph) ? '<button class="btn primary" data-a="ntTorOk">Weiter</button>' : ''}`;
  } else if (S.at === 'satz') {
    b += `${mpHat(g) ? '' : '<h3 class="nth">Wie war es?</h3>'}${mpNach(g, S.id)}<div class="f" style="margin-top:14px"><label for="nt-satz">Ein Satz fürs nächste Training</label><textarea id="nt-satz" data-nt="satz" rows="2" placeholder="z. B. Restverteidigung bei Ecken üben">${esc(S.satz)}</textarea><div class="hint">Am schnellsten mit dem Mikrofon auf der Tastatur.</div></div>`; f = '<button class="btn primary" data-a="ntFertig">Fertig</button>';
  } else [b, f] = ntEnde(g, opp);
  Sheet.open(`Nachtrag · ${opp}`, `<div class="ntk">${b}</div>`, f); Sheet.kind = 'nt'; $('#sheet .sheet-body').scrollTop = S.at === 'satz' ? $('#sheet .sheet-body').scrollTop : 0;
}
// Erstes eingetragenes Ligator: darüber freut sich ein Junge, wenn man es ihm sagt
const ntErste = g => g.type !== 'Liga' ? [] : [...new Set((g.tl || []).filter(e => e.t === 'goal' && e.side === 'f' && Store.items.has(e.who)).map(e => e.who))].filter(p => !Store.all('game').some(x => x.id !== g.id && x.type === 'Liga' && x.date <= g.date && (x.tl || []).some(e => e.who === p && e.side === 'f')));
function ntEnde(g, opp) {
  const n = g.nt || {}, e = ntErste(g), M = g.mins || (g.subs || []).length ? minutesOf(g) : null, kaum = M ? Object.entries(M.mins).filter(([id, m]) => Store.items.has(id) && m < M.len * .25).map(([id]) => playerName(id)).sort() : [], tor = {};
  for (const x of g.tl || []) if (x.t === 'goal' && x.side === 'f' && Store.items.has(x.who)) tor[x.who] = (tor[x.who] || 0) + 1;
  const z = (i, a, s) => `<div class="ntf">${icon(i)}<span><b>${a}</b>${s ? `<small>${s}</small>` : ''}</span></div>`, w = Object.entries(tor).map(([id, m]) => esc(playerName(id)) + (m > 1 ? ` (${m})` : '')).join(', ');
  return [`<div class="ntend"><small>${esc(opp)}</small><b>${esc(resText(g))}</b><span>${n.sek ? `Eingetragen in ${n.sek < 90 ? `${n.sek} Sekunden` : `${Math.round(n.sek / 60)} Minuten`}` : 'Eingetragen'}</span></div>
    ${w ? z('spiele', w, 'unsere Tore') : ''}${e.length ? z('trophy', `Erstes Ligator: ${e.map(playerName).map(esc).join(', ')}`, `Sag es ${e.length > 1 ? 'ihnen' : 'ihm'} heute noch.`) : ''}${kaum.length ? z('chat', `Kaum gespielt: ${kaum.map(esc).join(', ')}`, 'Ein kurzer Satz beim nächsten Training hilft.') : ''}${g.reviewTrain ? z('training', esc(g.reviewTrain), 'kommt als Vorschlag in die nächste Woche') : ''}`,
    `<button class="btn" data-a="sheetClose">Schließen</button><button class="btn primary" data-a="ntSpiel">Zum Spiel</button>`];
}
// Ein Tor speichern. Ist es das letzte, werden aus der Torliste die Zahlen je Spielphase.
function ntTor(s, t) { const g = ntG(), tl = [...(g.tl || []), { id: lvId(), t: 'goal', side: s, min: null, who: t.who || '', ph: t.ph || '' }], p = { tl }; UI.nt.tor = {}; if (Store.patch(UI.nt.id, 'game', p) === false) return; if (!ntTore(ntG()).length) ntZahlen(); ntWeiter(); }
function ntZahlen() { const o = { f: {}, a: {} }; for (const e of ntG().tl || []) if (e.t === 'goal' && e.ph) o[e.side][e.ph] = (o[e.side][e.ph] || 0) + 1; if (Object.keys(o.f).length + Object.keys(o.a).length) Store.patch(UI.nt.id, 'game', { goals: o }); }
// „Ergebnis eintragen“ führt überall in den Nachtrag; ein vorhandenes Ergebnis ändern bleibt das kleine Fenster
const ntErgebnis = id => { const g = Store.get(id); return ntMoeglich(g) && !parseResult(g.result) ? ntStart(id) : resultForm(g); };
Object.assign(window.AX, {
  ntOpen: el => ntStart(el.dataset.id),
  ntStand: el => { const S = UI.nt, k = el.dataset.k; S[k] = Math.max(0, Math.min(30, S[k] + +el.dataset.d)); ntZeigen(); },
  ntOk: () => { const S = UI.nt; if (Store.patch(S.id, 'game', { result: `${S.f}:${S.a}`, cancelled: false }) === false) return; S.stand = false; render(); ntWeiter(); },
  ntAus: async () => { if (!confirm('Spiel als ausgefallen eintragen?')) return; Store.patch(UI.nt.id, 'game', { cancelled: true, result: '' }); UI.nt = null; await Sheet.close(); render(); },
  ntWer: el => { const S = UI.nt; S.tor.who = S.tor.who === el.dataset.v ? '' : el.dataset.v; if (S.tor.who && S.tor.ph) return ntTor('f', S.tor); ntZeigen(); },
  ntPh: el => { const S = UI.nt, s = ntTore(ntG())[0]; S.tor.ph = S.tor.ph === el.dataset.v ? '' : el.dataset.v; if (S.tor.ph && (s === 'a' || S.tor.who)) return ntTor(s, S.tor); ntZeigen(); },
  ntTorOk: () => ntTor('f', UI.nt.tor), ntAlle: () => { UI.nt.alle = true; ntZeigen(); },
  ntZaehl: () => { const o = { f: {}, a: {} }; for (const e of ntG().tl || []) if (e.t === 'goal' && e.ph) o[e.side][e.ph] = (o[e.side][e.ph] || 0) + 1; UI.gf = { id: UI.nt.id, ...o }; goalsForm(UI.nt.id); },
  ntOhne: () => { UI.nt.ohneTore = true; UI.nt.tor = {}; ntWeiter(); },
  ntFertig: () => { const S = UI.nt, el = $('#nt-satz'), v = (el ? el.value : S.satz).trim(); if (v !== (ntG().reviewTrain || '') && Store.patch(S.id, 'game', { reviewTrain: v }) === false) return; S.satz = v; S.satzOk = true; render(); ntWeiter(); },
  ntSpiel: async () => { const h = '#/spiele/' + encodeURIComponent(UI.nt.id); UI.nt = null; await Sheet.close(); go(h); },
});
document.addEventListener('input', e => { if (e.target.dataset && e.target.dataset.nt === 'satz' && UI.nt) UI.nt.satz = e.target.value; });
