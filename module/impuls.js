'use strict';
/* Gespräche mit Grund (P02): jede Woche vier Namen, jeder mit einem Satz, warum gerade er. Kein Minus, keine Liste der Versäumten.
   Der Grund kommt aus der App: geplantes Gespräch, offenes Versprechen, nicht im Kader, kaum gespielt, „braucht einen Impuls“, Plan zu Ende, kaum Übungszeit am eigenen Ziel, lange nicht gesprochen.
   „Übungszeit am eigenen Ziel“ = Minuten der Übungen, bei denen er da war und deren Merkmale (exercise.bau) zu seiner Baustelle passen.
   Übungen ohne Merkmale zählen als „keine Daten“, nie als null Minuten.
   talk.kurz: 1 = nur kurz gesprochen (ohne Zettel), talk.grund = Satz, der dabei stand · week:<KW>.gsNein [Spieler] = diese Woche nicht vorschlagen
   setting.gsWoche = Namen je Woche (sonst 4). Nur Trainerteam, nichts davon auf der Spieler-Seite. */
window.AX = window.AX || {};
const IM_TAGE = 14, IM_WENIG = 10;
const imZahl = () => Math.max(1, +setting().gsWoche || 4);
// Alle Trainings der letzten zwei Wochen mit eingetragener Anwesenheit
function imTrain(tage = IM_TAGE) {
  const t = D.today(), von = D.add(t, -tage), o = [];
  for (const w of Store.all('week')) { const k = w.id.slice(5); if (!/^\d{4}-W\d\d$/.test(k)) continue; for (const [d, x] of Object.entries(w.days || {})) { const dt = D.add(D.fromKey(k), d - 1); if (x && x.att && !x.cancelled && dt > von && dt <= t) o.push({ d: dt, ab: new Set(x.absent || []), push: x.push || [], ueb: dayBlocks(x).filter(b => b.k !== 'ath' && b.k !== 'video').flatMap(b => (b.items || []).map(it => { const e = Store.get(it.id); return e && { bau: e.bau || [], min: +it.min || (b.items.length === 1 ? +b.min || 0 : 0) }; }).filter(Boolean)) }); } }
  return o.sort((a, b) => b.d.localeCompare(a.d));
}
// Übungszeit an seiner Baustelle: null = es lässt sich nicht sagen
function imMinuten(pid, T = imTrain()) {
  const x = ipAkt(pid); if (!x) return null; const da = T.filter(q => !q.ab.has(pid)), u = da.flatMap(q => q.ueb), mit = u.filter(e => e.bau.length), z = mit.filter(e => e.bau.includes(x.ba));
  return { ba: x.ba, tr: da.length, n: z.length, min: z.reduce((s, e) => s + e.min, 0), ohneMin: z.some(e => !e.min), alle: u.length, klar: mit.length, sicher: da.length >= 2 && mit.length >= 4 && mit.length >= u.length / 2 };
}
function imSatz(pid) {
  const m = imMinuten(pid); if (!m || !m.tr) return ''; const l = (DEVA[m.ba] || {}).l || '';
  if (!m.klar) return `Bei keiner der letzten Übungen steht, wobei sie hilft. Deshalb lässt sich nicht sagen, wie viel er an „${l}“ geübt hat.`;
  const rest = m.alle - m.klar, off = rest ? ` Bei ${cap(rest, 'Übung', 'Übungen')} fehlt die Angabe.` : '';
  return (m.n ? `${m.min ? `${m.ohneMin ? 'Mindestens ' : ''}${m.min} Minuten` : cap(m.n, 'Übung', 'Übungen')} an „${l}“ in den letzten zwei Wochen.` : `Keine passende Übung zu „${l}“ in den letzten zwei Wochen.`) + off;
}
const imZeile = pid => { const s = ROLE === 'viewer' ? '' : imSatz(pid); return s ? `<p class="gsn">${esc(s)}</p>` : ''; };
// Gründe je Spieler, der wichtigste zuerst: [Gewicht, Satz]
function imGrund(pid, K) {
  const o = [], add = (w, t) => o.push([w, t, Math.floor(w)]), last = K.last[pid] || '', t = K.t, p = K.plan.find(x => x.id === pid);
  if (p) add(100, p.date === t ? 'Für heute geplant, der Zettel ist fertig' : `Geplant für ${WD[p.d]}`);
  const v = K.pm.find(q => q.player === pid ); if (v && !(last && D.diff(last, t) < 14 && !(v.date && v.date <= t))) add(v.date && v.date <= t ? 85 : 62, `Deine Zusage: ${v.t}`);
  const g = K.sp[0]; if (g && D.diff(g.date, t) <= 8 && (g.squad || []).length && !g.squad.includes(pid) && !(g.start11 || []).includes(pid) && !(g.out || []).includes(pid) && !spAb(spGid(g)).includes(pid) && !(last >= g.date)) add(58, `War gegen ${shortOpp(g.opponent)} nicht im Kader. Kennt er den Grund?`);
  const m = K.min.filter(r => pid in r.mins), sum = m.reduce((s, r) => s + r.mins[pid], 0), all = m.reduce((s, r) => s + r.len, 0); if (m.length >= 2 && sum / all < .35) add(52, `Zuletzt wenig gespielt: ${m.some(r => r.est) ? 'etwa ' : ''}${Math.round(sum)} Minuten in ${m.length} Spielen`);
  const im = K.tr.find(q => q.push.includes(pid) && !(last >= q.d)); if (im) add(48, `Du hast am ${WD[(D.parse(im.d).getDay() + 6) % 7 + 1]} notiert: braucht einen Impuls`);
  const x = ipAkt(pid); if (x && ipTage(x) >= WEG_W * 7) add(42, 'Seine sechs Wochen sind um. Was klappt besser?');
  const z = x && imMinuten(pid, K.tr); if (z && z.sicher && z.min < IM_WENIG && (!z.n || !z.ohneMin)) add(36, `Kaum Übungszeit an „${(DEVA[x.ba] || {}).l || ''}“ in zwei Wochen. Frag, wie es ihm damit geht`);
  const tage = last ? D.diff(last, t) : 99; add(Math.min(30, tage / 3), last ? `Einfach mal wieder, zuletzt ${agoText(last)}` : 'Noch kein Gespräch eingetragen');
  o.sort((a, b) => b[0] - a[0]); return { w: o[0][0] + Math.min(20, tage / 5), t: o[0][1], art: o[0][0] >= 31 && o[0][0] < 60 ? o[0][2] : 0, last, frisch: tage < 10 && o[0][0] < 60 };
}
function imWoche() {
  const t = D.today(), W = D.week(t), last = {}, dran = {}; for (const q of Store.all('talk')) { if (q.date >= W.monday && q.date <= t) (dran[q.player] ||= []).push(q); else if (q.date < W.monday && q.date > (last[q.player] || '')) last[q.player] = q.date; }
  const sp = Store.all('game').filter(g => !g.cancelled && !g.tentative && g.date <= t && hasRes(g) && zaehlt(g.date)).sort(byDate).reverse(), nein = new Set(weekData(W.key).gsNein || []);
  const K = { t, last, sp, plan: gsPlan().filter(x => x.key === W.key && !x.weg), pm: pmOffen(), tr: imTrain(), min: sp.filter(minDa).slice(0, 3).map(minutesOf) }, ps = players(), n = Math.min(imZahl(), ps.length);
  const ok = ps.filter(p => dran[p.id]).map(p => ({ p, ok: true, x: dran[p.id][0], t: dran[p.id][0].grund || 'Gespräch eingetragen' }));
  const rest = ps.filter(p => !dran[p.id] && !nein.has(p.id)).map(p => ({ p, ...imGrund(p.id, K) })).filter(x => !x.frisch).sort((a, b) => b.w - a.w || (a.last || '').localeCompare(b.last || '') || byName(a.p, b.p));
  // Derselbe Grund höchstens zweimal je Woche, sonst kämen nur die dran, die am Wochenende nicht im Kader waren
  const offen = [], frei = Math.max(0, n - ok.length), wie = {}; for (const x of rest) if (offen.length < frei && (!x.art || (wie[x.art] = (wie[x.art] || 0) + 1) <= 2)) offen.push(x); for (const x of rest) if (offen.length < frei && !offen.includes(x)) offen.push(x);
  return { key: W.key, n, ok, offen, dann: rest.filter(x => !offen.includes(x)).slice(0, n), alle: ps.length };
}
function imKarte() {
  const W = imWoche(), ro = ROLE === 'viewer'; if (!W.alle) return ''; const l = [...W.ok, ...W.offen];
  const zeile = x => `<div class="li imz ${x.ok ? 'ok' : ''}"><button class="grow"  data-a="${x.ok && !x.x.kurz && !ro ? 'gsEdit' : 'gsPrep'}" data-id="${esc(x.ok && !x.x.kurz && !ro ? x.x.id : x.p.id)}"><b>${esc(x.p.short || x.p.name)}</b><small>${esc(x.t)}</small></button>${ro ? '' : x.ok ? `<button class="btn sm" data-a="imZurueck" data-id="${esc(x.x.id)}" ${x.x.kurz ? '' : 'disabled'} aria-label="${esc(x.p.short || x.p.name)}: gesprochen${x.x.kurz ? ', zurücknehmen' : ''}">✓</button>` : `<button class="iconbtn" data-a="imNein" data-id="${esc(x.p.id)}" aria-label="${esc(x.p.short || x.p.name)}: diese Woche nicht">${icon('x')}</button><button class="btn sm primary" data-a="imOk" data-id="${esc(x.p.id)}" data-g="${esc(x.t)}">Gesprochen</button>`}</div>`;
  return sec('Diese Woche', `<span class="tiny">${W.ok.length} von ${Math.max(W.n, W.ok.length)}</span>${inf('Vier Namen, damit niemand vergessen wird. Zwei Minuten beim Schuhebinden reichen. Name antippen öffnet den Zettel für ein richtiges Gespräch. Den Grund sieht nur das Trainerteam.')}`)
    + `<div class="card list">${l.map(zeile).join('') || '<div class="empty">Für diese Woche ist niemand offen.</div>'}</div>${W.offen.length ? '' : `<p class="imfertig">Geschafft. Nächste Woche sind andere dran.</p>`}${W.dann.length ? `<p class="tiny mute imd">Danach: ${W.dann.map(x => esc(x.p.short || x.p.name)).join(', ')}</p>` : ''}`;
}
Object.assign(window.AX, {
  imOk: el => { const { id, g } = el.dataset; if (Store.put(uid('talk'), 'talk', { player: id, date: D.today(), gut: '', ziel: '', wunsch: '', kurz: 1, grund: g }) === false) return; if (navigator.vibrate) navigator.vibrate(12); render(); },
  imZurueck: el => { const q = Store.data(el.dataset.id); if (!q || !q.kurz) return; Store.remove(el.dataset.id); render(); },
  imNein: el => { const k = D.week(D.today()).key, w = weekData(k); Store.put('week:' + k, 'week', { ...w, gsNein: [...new Set([...(w.gsNein || []), el.dataset.id])] }); render(); toast('Diese Woche nicht mehr vorgeschlagen'); },
});
