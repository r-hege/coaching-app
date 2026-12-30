'use strict';
/* Kadervorschlag (Version 3.3): Elf + Bank nach fünf Kriterien, mit Begründung und Wechselplan.
   Alles wird aus vorhandenen Daten gerechnet, nichts davon gespeichert – erst „Übernehmen“ schreibt ins Spiel:
     game.squad, start11, lineup, prep.formation (wenn leer), subplan [{ min, out, in }], out [Spieler, die ausfallen] */
window.AX = window.AX || {};
// Formationen: [Beschriftung, passende Positionen, Ersatz-Positionen, x, y] – y = 90 ist das eigene Tor
const KV_BACK4 = [['LV', ['LV'], ['LS'], 13, 72], ['IV', ['LIV'], ['ZIV', 'RIV'], 37, 77], ['IV', ['RIV'], ['ZIV', 'LIV'], 63, 77], ['RV', ['RV'], ['RS'], 87, 72]];
const KV_BACK3 = [['LIV', ['LIV'], ['ZIV', 'LV'], 27, 76], ['ZIV', ['ZIV'], ['LIV', 'RIV'], 50, 79], ['RIV', ['RIV'], ['ZIV', 'RV'], 73, 76]];
const KV_TW = ['TW', ['TW'], [], 50, 92];
const KV_FORM = {
  '4-3-3': [KV_TW, ...KV_BACK4, ['ZDM', ['SECHS'], ['ACHT'], 50, 60], ['ZM', ['ACHT'], ['SECHS', 'ZEHN'], 30, 47], ['ZOM', ['ZEHN'], ['ACHT', 'ACHTFUENF'], 70, 47], ['LF', ['LF'], ['LS', 'RF'], 15, 25], ['ST', ['NEUN'], ['ACHTFUENF'], 50, 16], ['RF', ['RF'], ['RS', 'LF'], 85, 25]],
  '4-2-3-1': [KV_TW, ...KV_BACK4, ['ZDM', ['SECHS'], ['ACHT'], 36, 58], ['ZM', ['ACHT'], ['SECHS', 'ZEHN'], 64, 58], ['LF', ['LF'], ['LS', 'RF'], 14, 34], ['ZOM', ['ZEHN', 'ACHTFUENF'], ['ACHT'], 50, 36], ['RF', ['RF'], ['RS', 'LF'], 86, 34], ['ST', ['NEUN'], ['ACHTFUENF'], 50, 15]],
  '4-4-2': [KV_TW, ...KV_BACK4, ['LM', ['LF'], ['LS'], 13, 46], ['ZM', ['SECHS'], ['ACHT'], 37, 53], ['ZM', ['ACHT'], ['SECHS', 'ZEHN'], 63, 53], ['RM', ['RF'], ['RS'], 87, 46], ['ST', ['NEUN'], ['ACHTFUENF'], 38, 18], ['8,5', ['ACHTFUENF'], ['NEUN', 'ZEHN'], 62, 24]],
  '3-5-2': [KV_TW, ...KV_BACK3, ['LAV', ['LS'], ['LV', 'LF'], 11, 51], ['ZDM', ['SECHS'], ['ACHT'], 50, 60], ['ZM', ['ACHT'], ['SECHS', 'ZEHN'], 32, 47], ['ZOM', ['ZEHN'], ['ACHT', 'ACHTFUENF'], 68, 45], ['RAV', ['RS'], ['RV', 'RF'], 89, 51], ['ST', ['NEUN'], ['ACHTFUENF'], 38, 18], ['8,5', ['ACHTFUENF'], ['NEUN', 'ZEHN'], 62, 23]],
  '3-4-3': [KV_TW, ...KV_BACK3, ['LAV', ['LS'], ['LV', 'LF'], 11, 52], ['ZDM', ['SECHS'], ['ACHT'], 38, 56], ['ZM', ['ACHT'], ['SECHS', 'ZEHN'], 62, 56], ['RAV', ['RS'], ['RV', 'RF'], 89, 52], ['LF', ['LF'], ['RF', 'ACHTFUENF'], 19, 25], ['ST', ['NEUN'], ['ACHTFUENF'], 50, 15], ['RF', ['RF'], ['LF', 'ACHTFUENF'], 81, 25]] };
const KV_MODES = [
  { k: 'best', l: 'Beste Elf', i: 'trophy', d: 'Fähigkeiten, Position und Punkte pro Spiel', w: { skill: .64, res: .22, train: .14 } },
  { k: 'fair', l: 'Stark + Spielzeit verteilen', i: 'swap', d: 'Gute Elf, wer zuletzt wenig spielte, kommt früher rein', w: { skill: .42, res: .06, train: .08, need: .44 }, plan: true },
  { k: 'train', l: 'Trainingsfleiß', i: 'training', d: 'Belohnt Beteiligung und starke Trainings', w: { skill: .34, res: .04, train: .62 } },
  { k: 'fresh', l: 'Frische Elf', i: 'bolt', d: 'Rotation: Pause für Vielspieler', w: { skill: .4, train: .1, need: .22, fresh: .28 } },
  { k: 'dev', l: 'Entwicklung', i: 'up', d: 'Neue Positionen, Spätentwickler, zweite Reihe', w: { skill: .18, need: .34, train: .12, learn: .36 }, plan: true }];
const kvDefault = g => isPflicht(g) ? 'best' : ['Test', 'LV', 'Turnier'].includes(g.type) ? 'fair' : 'best';
const kvClamp = x => Math.max(0, Math.min(100, x));
// Minuten je Spieler zwischen zwei Tagen (b nicht mehr eingeschlossen)
function minutesBetween(a, b) {
  const m = {}; let n = 0;
  for (const g of Store.all('game')) { if (g.cancelled || g.date < a || g.date >= b || !zaehlt(g.date) || !((g.squad || []).length || (g.start11 || []).length)) continue; n++; for (const [id, x] of Object.entries(minutesOf(g).mins)) m[id] = (m[id] || 0) + x; }
  return { m, n };
}
// Kennzahlen je Spieler, alle auf 0–100 gebracht (50 = Mannschaftsschnitt, außer Fähigkeiten)
function kvStats(g) {
  const ps = players(), D0 = g.date <= D.today() ? g.date : D.add(D.today(), 1), avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
  const T = devTeam(), PT = { S: 3, U: 1, N: 0 }, base = { top: 92, good: 78, okay: 64, q: 48 };
  // Punkte pro Spiel, gewichtet nach Minuten. Wer wenig Spiele hat, wird zum Mannschaftsschnitt gezogen (4 volle Spiele Gewicht)
  const rated = Store.all('game').filter(x => x.date < D0 && zaehlt(x.date) && x.id !== g.id && !x.cancelled && !noRate(x) && outcome(x) && ((x.squad || []).length || (x.start11 || []).length)), acc = {}, team = rated.map(x => PT[outcome(x)]), tAvg = avg(team);
  for (const x of rated) { const r = minutesOf(x); for (const [id, m] of Object.entries(r.mins)) { if (!m) continue; const o = acc[id] || (acc[id] = { m: 0, p: 0, n: 0, w: 0, goals: 0 }), sh = m / r.len; o.m += sh; o.p += PT[outcome(x)] * sh; o.n++; if (outcome(x) === 'S') o.w++; } for (const e of x.tl || []) if (e.t === 'goal' && e.side === 'f' && e.who && acc[e.who]) acc[e.who].goals++; }
  const bt = beteiligungData().tr.filter(x => x.date < D0 && x.date >= D.add(D0, -42)), wk = bt.filter(x => D.diff(x.date, D0) <= 7);
  const r28 = minutesBetween(D.add(D0, -28), D0), r8 = minutesBetween(D.add(D0, -8), D0), mean = avg(ps.map(p => r28.m[p.id] || 0)), top8 = Math.max(1, ...Object.values(r8.m));
  const imp = Store.all('game').filter(x => isPflicht(x) && x.id !== g.id && !x.cancelled && x.date < D0 && (x.start11 || []).length).sort(byDate).slice(-2);
  const out = {};
  for (const p of ps) {
    const a = devAvgP(p.id), b = base[p.tier] || 58, skill = a && T.avg ? kvClamp(.6 * b + .4 * (74 + (a - T.avg) * 14)) : b, o = acc[p.id];
    const pp = o ? (o.p + 4 * tAvg) / (o.m + 4) : null, n = bt.filter(x => !x.ab.has(p.id)).length, st = bt.filter(x => x.best.includes(p.id)).length, pu = bt.filter(x => x.push.includes(p.id)).length;
    const streak = imp.length === 2 && imp.every(x => x.start11.includes(p.id)), mine = r28.m[p.id] || 0;
    out[p.id] = { p, skill, dev: a, ppg: o && o.n ? o.p / o.m : null, games: o ? o.n : 0, wins: o ? o.w : 0, goals: o ? o.goals : 0, res: pp == null ? 50 : kvClamp(50 + (pp - tAvg) * 60),
      share: bt.length ? n / bt.length : null, trainings: bt.length, st, pu, train: bt.length ? kvClamp(n / bt.length * 88 + st * 6 - pu * 3) : 70,
      missWk: wk.filter(x => x.ab.has(p.id)).length, wk: wk.length, mins: mine, need: r28.n && mean ? kvClamp(50 + (mean - mine) / mean * 50) : 50,
      fresh: kvClamp(100 - (r8.m[p.id] || 0) / top8 * 70 - (streak ? 30 : 0)), streak, late: p.bmonth >= 10,
      learn: kvClamp(({ top: 20, good: 45, okay: 75, q: 70 }[p.tier] || 50) + (p.bmonth >= 10 ? 20 : 0)) };
  }
  return { by: out, mean, games: r28.n, rated: rated.length, trainings: bt.length, tAvg };
}
// Wie gut passt ein Spieler auf einen Platz? 1 = Stammposition … 0 = geht nicht (Feldspieler ins Tor)
function kvFit(p, slot, mode) {
  const pv = p.posv || {}, [, prim, alt] = slot, dev = mode === 'dev'; let f = 0;
  for (const k of prim) f = Math.max(f, pv[k] === 1 ? (dev ? .92 : 1) : pv[k] === 2 ? (dev ? 1 : .82) : 0);
  for (const k of alt) f = Math.max(f, pv[k] === 1 ? .8 : pv[k] === 2 ? .64 : 0);
  const tw = prim[0] === 'TW'; if (tw || pgroup(p) === 'TW') return tw && pgroup(p) === 'TW' ? Math.max(f, .8) : f;
  return f || (pgroup(p) === PGRP[(posvOf(prim[0]) || {}).g] ? .42 : .2);
}
const kvBase = (s, w) => Object.entries(w).reduce((x, [k, v]) => x + v * s[k], 0) / Object.values(w).reduce((x, y) => x + y, 0);
// Ungarische Methode: verteilt 11 Plätze so auf die Spieler, dass die Summe am größten wird (nicht nur Platz für Platz)
function kvAssign(score) {
  const n = score.length, m = score[0].length, u = Array(n + 1).fill(0), v = Array(m + 1).fill(0), p = Array(m + 1).fill(0), way = Array(m + 1).fill(0);
  for (let i = 1; i <= n; i++) { p[0] = i; let j0 = 0; const minv = Array(m + 1).fill(Infinity), used = Array(m + 1).fill(false);
    do { used[j0] = true; const i0 = p[j0]; let d = Infinity, j1 = 0;
      for (let j = 1; j <= m; j++) if (!used[j]) { const c = -score[i0 - 1][j - 1] - u[i0] - v[j]; if (c < minv[j]) { minv[j] = c; way[j] = j0; } if (minv[j] < d) { d = minv[j]; j1 = j; } }
      for (let j = 0; j <= m; j++) if (used[j]) { u[p[j]] += d; v[j] -= d; } else minv[j] -= d;
      j0 = j1; } while (p[j0] !== 0);
    do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0); }
  const r = Array(n).fill(-1); for (let j = 1; j <= m; j++) if (p[j]) r[p[j] - 1] = j - 1; return r;
}
function kvBuild(g, mode, form, out, pins, S) {
  const M = KV_MODES.find(x => x.k === mode), av = players().filter(p => !out.has(p.id)), slots = KV_FORM[form], pool = [...av, null]; while (pool.length < 12) pool.push(null); // null = Platz bleibt offen
  const val = (p, sl) => { if (!p) return -5; const f = kvFit(p, sl, mode); return f ? f * kvBase(S.by[p.id], M.w) : -50; };
  const score = slots.map((sl, i) => pool.map(p => pins[i] ? (p && p.id === pins[i] ? 1e4 : val(p, sl)) : val(p, sl))), as = kvAssign(score);
  const xi = slots.map((sl, i) => { const p = pool[as[i]]; return p && kvFit(p, sl, mode) > 0 ? { sl, id: p.id, fit: kvFit(p, sl, mode), v: val(p, sl) } : { sl, id: null, fit: 0, v: 0 }; });
  const on = new Set(xi.map(x => x.id).filter(Boolean)), max = +setting().squadMax || 17, rest = av.filter(p => !on.has(p.id)).sort((a, b) => kvBase(S.by[b.id], M.w) - kvBase(S.by[a.id], M.w)), bench = [];
  // Bank: Ersatztorwart, dann je Mannschaftsteil mindestens einer, dann nach Kriterium
  for (const gr of GROUPS) { if (bench.length >= max - 11) break; const p = rest.find(x => pgroup(x) === gr && !bench.includes(x)); if (p) bench.push(p); }
  for (const p of rest) if (bench.length < max - 11 && !bench.includes(p)) bench.push(p);
  return { form, xi, bench: bench.map(p => p.id), total: xi.reduce((s, x) => s + x.v, 0), plan: M.plan ? kvPlan(g, xi, bench, S) : [] };
}
// Wechselplan: Bankspieler mit dem größten Rückstand zuerst, jeweils für den passenden Starter mit den meisten Minuten zuletzt
function kvPlan(g, xi, bench, S) {
  const len = gameLen(g), used = new Set(), out = [], list = bench.filter(p => pgroup(p) !== 'TW').sort((a, b) => S.by[b.id].need - S.by[a.id].need);
  list.forEach((p, i) => { const min = i < Math.ceil(list.length / 2) ? Math.round(len / 2) : Math.round(len * .7);
    const c = xi.filter(x => x.id && !used.has(x.id) && x.sl[0] !== 'TW').map(x => ({ x, f: kvFit(p, x.sl) })).sort((a, b) => (b.f * 100 - S.by[b.x.id].need * .35) - (a.f * 100 - S.by[a.x.id].need * .35))[0];
    if (c && c.f >= .4) { used.add(c.x.id); out.push({ min, out: c.x.id, in: p.id }); } });
  const tw = bench.find(p => pgroup(p) === 'TW'), t0 = xi[0].id; if (tw && t0 && !isPflicht(g)) out.push({ min: Math.round(len / 2), out: t0, in: tw.id });
  return out.sort((a, b) => a.min - b.min);
}
function kvCompute() {
  const K = UI.kv, g = Store.get(K.gid), S = kvStats(g), forms = K.form === 'auto' ? Object.keys(KV_FORM) : [K.form];
  const all = forms.map(f => kvBuild(g, K.mode, f, K.out, K.form === 'auto' && !K.lock ? {} : K.pins, S)); let r = all[0]; for (const x of all) if (x.total > r.total + .01) r = x;
  if (K.lock && K.form === 'auto') r = kvBuild(g, K.mode, K.lock, K.out, K.pins, S);
  K.S = S; K.r = r; return r;
}
const kvPct = x => Math.round(x * 100) + ' %', kvNum = (x, d = 1) => x.toFixed(d).replace('.', ',');
// kurze Begründung je Spieler, passend zum Kriterium
function kvWhy(id, mode, fit) {
  const s = UI.kv.S.by[id], o = [tierOf(s.p.tier).s === 'Ohne' ? '' : tierOf(s.p.tier).s];
  if (s.dev && ['best', 'dev'].includes(mode)) o.push('Level ' + kvNum(s.dev));
  if (mode === 'best' && s.games >= 3) o.push(`${kvNum(s.ppg)} Pkt/Spiel (${s.games})`);
  if (['fair', 'fresh', 'dev'].includes(mode) && UI.kv.S.games) o.push(`${Math.round(s.mins)}′ in 4 Wochen`);
  if (s.share != null && ['best', 'train'].includes(mode)) o.push(kvPct(s.share) + ' Training');
  if (mode === 'train' && s.st) o.push(`${s.st}× stark`);
  if (mode === 'dev' && s.late) o.push('spät geboren');
  if (s.goals && mode === 'best') o.push(cap(s.goals, 'Tor', 'Tore'));
  if (fit && fit < .64) o.push('Aushilfe auf der Position');
  return o.filter(Boolean).join(' · ');
}
function kvSheet() {
  const K = UI.kv, g = Store.get(K.gid); if (!g) return; const r = kvCompute(), S = K.S, M = KV_MODES.find(x => x.k === K.mode), nm = id => esc(playerName(id));
  const tok = (x, i) => x.id ? `<button class="ltok onp kvt ${K.pick === i ? 'sel' : ''} ${x.fit < .64 ? 'aus' : ''} ${K.pins[i] ? 'pin' : ''}" style="--tc:${tierOf(S.by[x.id].p.tier).c};left:${x.sl[3]}%;top:${x.sl[4]}%" data-a="kvPick" data-i="${i}">${nm(x.id)}</button>` : `<button class="ltok onp kvt leer" style="left:${x.sl[3]}%;top:${x.sl[4]}%" data-a="kvPick" data-i="${i}">${esc(x.sl[0])}?</button>`;
  const warnL = []; const aus = r.xi.filter(x => x.id && x.fit < .64), leer = r.xi.filter(x => !x.id);
  if (leer.length) warnL.push(`Nicht besetzt: ${leer.map(x => esc(x.sl[0])).join(', ')}`);
  if (aus.length) warnL.push(`Nur Aushilfe auf der Position: ${aus.map(x => `${nm(x.id)} (${esc(x.sl[0])})`).join(', ')}`);
  if (isPflicht(g)) { const st = r.xi.filter(x => x.id && S.by[x.id].streak); if (st.length) warnL.push(`Drittes Pflichtspiel in Folge in der Startelf: ${st.map(x => nm(x.id)).join(', ')}`); }
  const mw = [...r.xi.map(x => x.id), ...r.bench].filter(id => id && S.by[id].wk && S.by[id].missWk === S.by[id].wk); if (mw.length) warnL.push(`Diese Woche noch nicht im Training: ${mw.map(nm).join(', ')}`);
  let alt = '';
  if (K.pick != null) { const x = r.xi[K.pick], c = players().filter(p => !K.out.has(p.id) && p.id !== x.id && kvFit(p, x.sl, K.mode) > .3).sort((a, b) => kvFit(b, x.sl, K.mode) * kvBase(S.by[b.id], M.w) - kvFit(a, x.sl, K.mode) * kvBase(S.by[a.id], M.w)).slice(0, 5), on = r.xi.map(y => y.id);
    alt = `<div class="kv-alt"><div class="row"><b class="grow">${esc(x.sl[0])}: ${x.id ? nm(x.id) : 'offen'} tauschen gegen</b><button class="link sm" data-a="kvPick" data-i="${K.pick}">Schließen</button></div>${c.map(p => `<button data-a="kvSwap" data-id="${esc(p.id)}"><b>${nm(p.id)}</b><small>${on.includes(p.id) ? 'steht schon auf dem Feld · ' : ''}${esc(kvWhy(p.id, K.mode, kvFit(p, x.sl)))}</small></button>`).join('') || '<div class="tiny mute">Keine passende Alternative.</div>'}</div>`; }
  const data = K.mode === 'train' && !S.trainings ? 'Noch keine nachgetragenen Trainings – der Vorschlag beruht fast nur auf den Fähigkeiten.' : ['fair', 'fresh', 'dev'].includes(K.mode) && !S.games ? 'In den letzten 4 Wochen ist kein Kader eingetragen – Spielzeiten fließen deshalb nicht ein.' : K.mode === 'best' && S.rated < 5 ? `Erst ${cap(S.rated, 'gewertetes Spiel', 'gewertete Spiele')} mit Kader – Punkte pro Spiel zählen deshalb nur wenig.` : '';
  Sheet.open(`Kadervorschlag · ${shortOpp(g.opponent)}`, `<div class="kvmodes">${KV_MODES.map(m => `<button class="${m.k === K.mode ? 'on' : ''}" data-a="kvMode" data-v="${m.k}">${icon(m.i)}<b>${m.l}</b><small>${m.d}</small></button>`).join('')}</div>
    <div class="chips kvform">${[['auto', 'Beste Formation' + (K.form === 'auto' ? ': ' + r.form : '')], ...Object.keys(KV_FORM).map(f => [f, f])].map(([v, l]) => `<button class="chip ${K.form === v ? 'on' : ''}" data-a="kvForm" data-v="${v}">${l}</button>`).join('')}</div>
    <button class="kvout ${K.outOpen ? 'open' : ''}" data-a="kvOutOpen"><span class="grow">Wer fällt aus? <b>${K.out.size ? [...K.out].map(nm).join(', ') : 'niemand'}</b></span>${icon(K.outOpen ? 'up' : 'down')}</button>
    ${K.outOpen ? `<div class="att-chips" style="margin-bottom:10px">${players().map(p => `<button class="attc ${K.out.has(p.id) ? 'on' : ''}" data-a="kvOut" data-id="${esc(p.id)}">${nm(p.id)}</button>`).join('')}</div>` : ''}
    <div class="lpitch kvp"><i class="lp-half"></i><i class="lp-circle"></i><i class="lp-box t"></i><i class="lp-box b"></i>${r.xi.map(tok).join('')}</div>${alt}
    <div class="benchlab small mute">Bank · ${r.bench.length}</div><div class="kvbench">${r.bench.map(id => `<span style="--tc:${tierOf(S.by[id].p.tier).c}">${nm(id)}</span>`).join('') || '<span class="tiny mute">niemand übrig</span>'}</div>
    ${warnL.map(x => `<div class="warnbox">${x}</div>`).join('')}${data ? `<div class="tiny mute" style="margin:8px 2px">${data}</div>` : ''}
    ${r.plan.length ? `<div class="sub">Wechselplan <span class="tiny mute">– erinnert dich im Live-Modus</span></div><div class="card list kvplan">${r.plan.map(x => `<div class="li"><b class="submin">${x.min}′</b><div class="grow"><span class="sub-out">↓ ${nm(x.out)}</span> <span class="sub-in">↑ ${nm(x.in)}</span></div></div>`).join('')}</div>` : ''}
    <details class="kvwhy" ${K.why ? 'open' : ''}><summary data-a="kvWhy">Warum diese Elf?</summary><div class="card list">${r.xi.filter(x => x.id).map(x => `<div class="li"><span class="pos l1">${esc(x.sl[0])}</span><div class="grow"><div class="t">${nm(x.id)}</div><div class="s">${esc(kvWhy(x.id, K.mode, x.fit))}</div></div></div>`).join('')}</div>
    <div class="tiny mute" style="margin:6px 2px">„${esc(M.l)}“ gewichtet: ${Object.entries(M.w).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${{ skill: 'Fähigkeiten', res: 'Punkte pro Spiel', train: 'Training', need: 'Spielzeit-Rückstand', fresh: 'Frische', learn: 'Entwicklung' }[k]} ${Math.round(v / Object.values(M.w).reduce((x, y) => x + y, 0) * 100)} %`).join(' · ')}, mal Eignung für die Position. Ein Vorschlag – du kennst die Jungs besser.</div></details>`,
    `<button class="btn" data-a="kvReset" ${Object.keys(K.pins).length ? '' : 'disabled'}>Tausch zurück</button><button class="btn primary" data-a="kvTake">Übernehmen</button>`);
}
Object.assign(window.AX, {
  kvOpen: async el => { const g = Store.get(el.dataset.id); if (!g) return; await Modal.close(); if (players().length < 11) return toast('Dafür braucht es mindestens 11 Spieler im Kader'); const pf = (g.prep || {}).formation; UI.kv = { gid: g.id, mode: kvDefault(g), form: KV_FORM[pf] ? pf : 'auto', out: new Set([...(g.out || []), ...spAb(spGid(g))].filter(id => Store.items.has(id))), pins: {}, pick: null }; kvSheet(); },
  kvMode: el => { Object.assign(UI.kv, { mode: el.dataset.v, pins: {}, pick: null, lock: '' }); kvSheet(); },
  kvForm: el => { Object.assign(UI.kv, { form: el.dataset.v, pins: {}, pick: null, lock: '' }); kvSheet(); },
  kvOutOpen: () => { UI.kv.outOpen = !UI.kv.outOpen; kvSheet(); },
  kvOut: el => { const o = UI.kv.out, id = el.dataset.id; o.has(id) ? o.delete(id) : o.add(id); for (const [i, p] of Object.entries(UI.kv.pins)) if (o.has(p)) delete UI.kv.pins[i]; kvSheet(); },
  kvPick: el => { const i = +el.dataset.i; UI.kv.pick = UI.kv.pick === i ? null : i; kvSheet(); },
  // Tausch: der neue Spieler wird auf dem Platz festgehalten, der Rest ordnet sich neu
  kvSwap: el => { const K = UI.kv, id = el.dataset.id; K.lock = K.r.form; for (const [i, p] of Object.entries(K.pins)) if (p === id) delete K.pins[i]; K.pins[K.pick] = id; K.pick = null; kvSheet(); },
  kvReset: () => { Object.assign(UI.kv, { pins: {}, pick: null, lock: '' }); kvSheet(); },
  kvWhy: el => { UI.kv.why = !UI.kv.why; el.closest('details').open = UI.kv.why; },
  kvTake: async () => { const K = UI.kv, r = K.r, g = Store.data(K.gid), st = r.xi.filter(x => x.id), lineup = Object.fromEntries(st.map(x => [x.id, { x: x.sl[3], y: x.sl[4] }]));
    Store.patch(K.gid, 'game', { squad: [...st.map(x => x.id), ...r.bench], start11: st.map(x => x.id), lineup, subplan: r.plan, out: [...K.out], ...((g.prep || {}).formation ? {} : { prep: { ...(g.prep || {}), formation: r.form } }) });
    UI.kv = null; await Sheet.close(); toast('Übernommen – mit dem Pfeil oben rückgängig', 3000); render(); },
});
