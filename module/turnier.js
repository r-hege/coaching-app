'use strict';
/* Turniertag (Version 5.5).
   Mehrere kurze Spiele an einem Tag: eine Uhr, Rotation und Torwartwechsel über den ganzen Tag statt je Spiel.
   Gespeichert in lvday:<Datum>.tt:
     { cnt: Spieler auf dem Feld mit Torwart, len: Minuten je Spiel, shift: Wechsel alle … Minuten, ids: [Kader], tw: [Torhüter], out: [fällt gerade aus],
       g: [{ id, gid: verknüpftes Spiel, opp, t: Uhrzeit, f, a, st: '' | 'run' | 'pause' | 'done', acc: ms, since, log: [{ ms, on: [Feld], tw }] }], fin: Datum }
   Die Minuten entstehen nur aus log (wer stand ab wann auf dem Feld), der Plan wird daraus jedes Mal neu gerechnet.
   „Übernehmen“ schreibt am Ende game.mins { Spieler: Minuten } und game.minsLen, damit Einsatz und Hinweise stimmen. */
window.AX = window.AX || {};

const ttOf = d => lvd(d).tt || null;
const ttSave = (d, tt) => Store.put('lvday:' + d, 'lvday', { ...lvd(d), tt });
const ttMs = (x, now = Date.now()) => (x.acc || 0) + (x.st === 'run' ? Math.max(0, now - x.since) : 0);
const ttLine = x => (x.log || [])[(x.log || []).length - 1] || null;
const ttHas = id => Store.items.has(id);
const ttFmt = ms => { const s = Math.max(0, Math.round(ms / 1000)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
const ttM = ms => Math.round(ms / 60000);
// Spielzeit bisher: feld = als Feldspieler, tor = im Tor
function ttMins(tt, now = Date.now()) {
  const feld = {}, tor = {}; tt.ids.forEach(id => { feld[id] = 0; tor[id] = 0; });
  for (const x of tt.g) (x.log || []).forEach((l, i) => { const e = i + 1 < x.log.length ? x.log[i + 1].ms : ttMs(x, now), v = Math.max(0, e - l.ms); l.on.forEach(id => feld[id] = (feld[id] || 0) + v); if (l.tw) tor[l.tw] = (tor[l.tw] || 0) + v; });
  return { feld, tor };
}
const ttPool = tt => tt.ids.filter(id => ttHas(id) && !(tt.out || []).includes(id));
// Nächste Aufstellung: am wenigsten Spielzeit zuerst, bei fast gleicher Zeit gemischte Mannschaftsteile
function ttPick(tt, M, tw, on = []) {
  const n = tt.cnt - (tw ? 1 : 0), pool = ttPool(tt).filter(id => id !== tw && !tt.tw.includes(id)), out = [], grp = {}, sh = tt.shift * 60000;
  while (out.length < n && pool.length) {
    let bi = 0, bv = Infinity; pool.forEach((id, i) => { const v = (M.feld[id] || 0) + (grp[pgroup(Store.get(id))] || 0) * sh * .2 + (on.includes(id) ? sh * .1 : 0) + i * .01; if (v < bv) { bv = v; bi = i; } });
    const id = pool.splice(bi, 1)[0]; out.push(id); const k = pgroup(Store.get(id)); grp[k] = (grp[k] || 0) + 1;
  }
  return out;
}
const ttKeeper = (tt, M) => tt.tw.filter(id => ttHas(id) && !(tt.out || []).includes(id)).sort((a, b) => (M.tor[a] || 0) - (M.tor[b] || 0))[0] || '';
// Vorschau: spielt den Rest des Tages mit den echten Minuten durch
function ttPlan(tt) {
  const M = ttMins(tt), sh = tt.shift * 60000, len = tt.len * 60000, P = {};
  for (const x of tt.g) {
    if (x.st === 'done') continue; const l = ttLine(x); let ms = l ? ttMs(x) : 0, on = l ? l.on : null, tw = l ? l.tw : ttKeeper(tt, M); const list = [];
    if (on) { const next = Math.min(len, l.ms + sh), v = Math.max(0, next - ms); on.forEach(id => M.feld[id] += v); if (tw) M.tor[tw] += v; ms = Math.max(ms, next); }
    while (ms < len - 1000) { on = ttPick(tt, M, tw, on || []); const v = Math.min(sh, len - ms); on.forEach(id => M.feld[id] = (M.feld[id] || 0) + v); if (tw) M.tor[tw] = (M.tor[tw] || 0) + v; list.push({ ms, on, tw }); ms += v; }
    P[x.id] = list;
  }
  return { P, M };
}
const ttNow = tt => tt.g.find(x => x.st === 'run' || x.st === 'pause') || tt.g.find(x => x.st !== 'done') || null;
const ttName = id => esc(playerName(id));
const ttTyp = d => { const g = dayGames(d); return g.length > 1 || g.some(x => PLACE_TYPES.includes(x.type)); };

const Tt = { t: 0, rang: '', sel: '' };
function ttTick() {
  const el = $('#tt-t'); if (!el) { clearInterval(Tt.t); return; }
  const d = el.dataset.d, tt = ttOf(d), x = tt && ttNow(tt); if (!x || !x.log) return; const ms = ttMs(x), l = ttLine(x), due = l.ms + tt.shift * 60000, len = tt.len * 60000, rest = $('#tt-w');
  el.textContent = ttFmt(ms); el.classList.toggle('over', ms >= len);
  if (rest) { const r = due - ms, end = due >= len - 1000; rest.textContent = end ? `noch ${ttFmt(len - ms)}` : r > 0 ? `Wechsel in ${ttFmt(r)}` : 'Jetzt wechseln'; rest.classList.toggle('jetzt', !end && r <= 0); }
  const k = x.id + (ms >= len ? 'e' : l.ms); if (x.st === 'run' && Tt.rang !== k && (ms >= len || (ms >= due && due < len - 1000))) { Tt.rang = k; pzTon(); }
  // Jede volle Minute neu zeichnen, damit Spielzeiten und nächster Wechsel stimmen
  const mi = x.id + Math.floor(ms / 60000); if (x.st === 'run' && Tt.min !== mi) { const alt = Tt.min; Tt.min = mi; if (alt) render(); }
}
function viewTurnier(d) {
  if (!/^\d{4}-\d\d-\d\d$/.test(d || '')) return notFound(); const gs = dayGames(d), tt = ttOf(d), titel = 'Turniertag';
  if (!gs.length && !tt) return notFound();
  if (!tt) return { title: titel, back: true, html: `<div class="card tt0"><b>Alle Spiele des Tages in einem Plan</b><p class="small">Eine Uhr, faire Rotation über den ganzen Tag und der Torwart im Wechsel. Du siehst jederzeit, wer zu wenig gespielt hat.</p><button class="btn primary" data-a="ttNew" data-d="${d}">Turnierplan anlegen</button></div>` };
  clearInterval(Tt.t); Tt.t = setInterval(ttTick, 500);
  const x = ttNow(tt), live = x && (x.st === 'run' || x.st === 'pause'), { P, M: Z } = ttPlan(tt), M = ttMins(tt), done = tt.g.filter(q => q.st === 'done').length, dA = `data-d="${d}"`;
  let h = '';
  if (tt.ids.length <= tt.cnt - 1) h += `<div class="warnbox">Für ${tt.cnt} auf dem Feld fehlen noch Spieler. <button class="link" data-a="ttKader" ${dA}>Kader wählen</button></div>`;
  if (live) {
    const l = ttLine(x), nx = (P[x.id] || [])[0], raus = nx ? l.on.filter(id => !nx.on.includes(id)) : [], rein = nx ? nx.on.filter(id => !l.on.includes(id)) : [], bank = ttPool(tt).filter(id => !l.on.includes(id) && id !== l.tw).sort((a, b) => M.feld[a] - M.feld[b]);
    const chip = (id, w) => `<button class="ttp ${w} ${Tt.sel === id ? 'sel' : ''}" data-a="ttTap" ${dA} data-id="${esc(id)}" aria-pressed="${Tt.sel === id}"><b>${ttName(id)}</b><small>${ttM(M.feld[id] || 0)}′</small></button>`;
    h += `<section class="ttl"><div class="ttl-h"><small>Spiel ${tt.g.indexOf(x) + 1} von ${tt.g.length}</small><b>${esc(x.opp || 'Gegner')}</b></div>
      <div class="ttl-s"><button data-a="ttTor" ${dA} data-s="f" aria-label="Tor für uns"><small>Wir</small><b>${x.f || 0}</b><i>+ Tor</i></button><div><div id="tt-t" ${dA} class="${x.st}">${ttFmt(ttMs(x))}</div><span id="tt-w"></span></div><button data-a="ttTor" ${dA} data-s="a" aria-label="Tor für den Gegner"><small>Gegner</small><b>${x.a || 0}</b><i>+ Tor</i></button></div>
      <div class="ttl-b"><button class="btn" data-a="ttPause" ${dA}>${icon(x.st === 'run' ? 'pause' : 'play')} ${x.st === 'run' ? 'Anhalten' : 'Weiter'}</button><button class="btn" data-a="ttEnde" ${dA}>Abpfiff</button>${(x.f || 0) + (x.a || 0) ? `<button class="btn" data-a="ttTorWeg" ${dA}>Letztes Tor weg</button>` : ''}</div></section>`;
    if (nx && (raus.length || rein.length)) h += `<button class="ttw" data-a="ttWechsel" ${dA}><span class="grow"><small>Nächster Wechsel</small><span class="ttw-r">${rein.map(id => `<b>↑ ${ttName(id)}</b>`).join('')}</span><span class="ttw-o">${raus.map(id => `<em>↓ ${ttName(id)}</em>`).join('')}</span></span><span class="ttw-g">Wechseln</span></button>`;
    h += `<div class="ttg-t">${Tt.sel ? `${ttName(Tt.sel)} tauschen mit …` : 'Auf dem Feld'}<span>${l.on.length + (l.tw ? 1 : 0)}</span></div><div class="ttg">${l.tw ? `<button class="ttp on tw ${Tt.sel === l.tw ? 'sel' : ''}" data-a="ttTap" ${dA} data-id="${esc(l.tw)}"><b>${ttName(l.tw)}</b><small>Tor · ${ttM(M.tor[l.tw] || 0)}′</small></button>` : ''}${l.on.map(id => chip(id, 'on')).join('')}</div>
      <div class="ttg-t">Bank<span>${bank.length}</span></div><div class="ttg">${bank.map(id => chip(id, 'off')).join('') || '<span class="tiny mute">Alle spielen gerade.</span>'}</div>`;
  } else if (x) {
    const s = (P[x.id] || [])[0], st = s && { on: tt.line && tt.line.id === x.id ? tt.line.on.filter(id => ttPool(tt).includes(id)) : s.on, tw: tt.line && tt.line.id === x.id ? tt.line.tw : s.tw };
    h += `<section class="ttn"><small>${done ? 'Als Nächstes' : 'Los geht es mit'}</small><b>${esc(x.opp || `Spiel ${tt.g.indexOf(x) + 1}`)}</b><em>${[x.t && x.t + ' Uhr', `${tt.len} Minuten`, `Wechsel alle ${tt.shift}`].filter(Boolean).join(' · ')}</em>${st ? `<div class="ttn-l">${st.tw ? `<button class="tw ${Tt.sel === st.tw ? 'sel' : ''}" data-a="ttVor" ${dA} data-id="${esc(st.tw)}">${ttName(st.tw)}</button>` : ''}${st.on.map(id => `<button class="${Tt.sel === id ? 'sel' : ''}" data-a="ttVor" ${dA} data-id="${esc(id)}">${ttName(id)}</button>`).join('')}</div>${Tt.sel ? `<div class="ttn-l bank">${ttPool(tt).filter(id => !st.on.includes(id) && id !== st.tw).sort((a, b) => M.feld[a] - M.feld[b]).map(id => `<button data-a="ttVor" ${dA} data-id="${esc(id)}">${ttName(id)} · ${ttM(M.feld[id])}′</button>`).join('')}</div>` : ''}` : ''}<button class="btn primary" data-a="ttStart" ${dA} ${st && st.on.length ? '' : 'disabled'}>${icon('play')} Anpfiff</button></section>`;
  } else h += `<section class="ttn"><small>Alle Spiele gespielt</small><b>${tt.g.filter(q => q.f > q.a).length} S · ${tt.g.filter(q => q.f === q.a).length} U · ${tt.g.filter(q => q.f < q.a).length} N</b><em>Tore ${tt.g.reduce((s, q) => s + (q.f || 0), 0)}:${tt.g.reduce((s, q) => s + (q.a || 0), 0)}</em><button class="btn primary" data-a="ttFin" ${dA}>${tt.fin ? 'Spielzeiten noch einmal übernehmen' : 'Spielzeiten übernehmen'}</button></section>`;
  // Spielzeiten: bis jetzt, dahinter heller der Plan bis Turnierende
  const rows = tt.ids.filter(ttHas).map(id => ({ id, a: (M.feld[id] || 0) + (M.tor[id] || 0), z: (Z.feld[id] || 0) + (Z.tor[id] || 0), out: (tt.out || []).includes(id), tw: tt.tw.includes(id) })).sort((a, b) => a.z - b.z || a.a - b.a), mx = Math.max(1, ...rows.map(r => r.z)), fs = rows.filter(r => !r.tw && !r.out), avg = fs.length ? fs.reduce((s, r) => s + r.z, 0) / fs.length : 0;
  if (rows.length) h += sec('Spielzeit am ganzen Tag', inf('Dunkel ist schon gespielt, hell ist der Plan bis zum letzten Spiel. Antippen nimmt einen Spieler aus der Rotation, zum Beispiel nach einem Tritt, und wieder hinein.')) + `<div class="card ttz">${rows.map(r => `<button class="${r.out ? 'out' : !r.tw && r.z < avg * .7 ? 'low' : ''}" data-a="ttOut" ${dA} data-id="${esc(r.id)}" aria-pressed="${r.out}"><span>${ttName(r.id)}${r.tw ? ' <i>TW</i>' : ''}</span><span class="ttz-b"><i style="width:${r.z / mx * 100}%"></i><b style="width:${r.a / mx * 100}%"></b></span><em>${r.out ? 'Pause' : `${ttM(r.a)}${r.z - r.a > 30000 ? ` / ${ttM(r.z)}` : ''}′`}</em></button>`).join('')}</div>`;
  h += sec('Spiele', `<button class="link" data-a="ttSpiel" ${dA}>+ Spiel</button>`) + `<div class="card list">${tt.g.map((q, i) => `<div class="li" data-a="ttEdit" ${dA} data-i="${i}"><div class="grow"><div class="t">${esc(q.opp || `Spiel ${i + 1}`)}</div><div class="s">${[q.t && q.t + ' Uhr', q.st === 'run' || q.st === 'pause' ? 'läuft' : ''].filter(Boolean).join(' · ') || 'Uhrzeit offen'}</div></div>${q.st === 'done' ? `<b class="lvres" style="color:${OUT[q.f > q.a ? 'S' : q.f < q.a ? 'N' : 'U'].c}">${q.f}:${q.a}</b>` : icon('chev', 'chev')}</div>`).join('')}</div>`;
  h += sec('Einstellungen') + `<div class="card ttc">${[['cnt', 'Auf dem Feld mit Torwart', 3, 11, 1, ''], ['len', 'Minuten pro Spiel', 5, 45, 1, '′'], ['shift', 'Wechsel alle', 1, 45, 1, '′']].map(([k, l, a, b, s, u]) => `<div class="row"><span class="grow">${l}</span><span class="stepper smini"><button data-a="ttSet" ${dA} data-k="${k}" data-v="${-s}" ${tt[k] <= a ? 'disabled' : ''} aria-label="${l}: weniger">−</button><b>${tt[k]}${u}</b><button data-a="ttSet" ${dA} data-k="${k}" data-v="${s}" ${tt[k] >= b ? 'disabled' : ''} aria-label="${l}: mehr">+</button></span></div>`).join('')}
    <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn sm" data-a="ttKader" ${dA}>Kader · ${tt.ids.length}</button><button class="btn sm" data-a="ttText" ${dA}>Spielplan teilen</button><button class="btn sm danger" data-a="ttDel" ${dA}>Plan löschen</button></div></div>`;
  setTimeout(ttTick, 0); return { title: titel, back: true, html: `<div class="tt">${h}</div>` };
}
// Kabine: am Turniertag ersetzt der Turnierplan die normale Live-Kachel
function ttTile() {
  const d = D.today(), tt = ttOf(d); if (!tt) return ttTyp(d) && dayGames(d).some(g => !hasRes(g)) ? `<button class="livetile" data-a="open" data-h="#/spiele/turnier/${d}"><span class="lt-l"><i></i>HEUTE</span><span class="grow"><b>Turnierplan</b><small>Rotation über alle Spiele</small></span><span class="lt-go">Anlegen</span></button>` : '';
  const x = ttNow(tt); if (!x && tt.fin) return ''; return `<button class="livetile" data-a="open" data-h="#/spiele/turnier/${d}"><span class="lt-l"><i class="${x && x.st === 'run' ? 'on' : ''}"></i>TURNIER</span><span class="grow"><b>${esc(x ? x.opp || `Spiel ${tt.g.indexOf(x) + 1}` : 'Alle Spiele gespielt')}</b><small>${tt.g.filter(q => q.st === 'done').length} von ${tt.g.length} gespielt</small></span>${x && x.log ? `<span class="lt-s">${x.f || 0}:${x.a || 0}</span>` : '<span class="lt-go">Öffnen</span>'}</button>`;
}
const ttLink = (d, up) => { const tt = ttOf(d); return !tt && !up ? '' : `<div class="linkrow" data-a="open" data-h="#/spiele/turnier/${d}"><span class="grow"><b>Turnierplan</b> · ${tt ? `${tt.g.filter(q => q.st === 'done').length} von ${tt.g.length} Spielen gespielt` : 'Uhr und faire Rotation über den ganzen Tag'}</span>${icon('chev', 'chev')}</div>`; };
// Ergebnis eines verknüpften Spiels (LV) sofort ins Spiel schreiben
const ttRes = x => { if (x.gid && ttHas(x.gid) && x.st === 'done') Store.patch(x.gid, 'game', { result: `${x.f || 0}:${x.a || 0}` }); };
// Eine Änderung am Plan: Kopie holen, ändern, speichern, neu zeichnen
const ttDo = (el, fn) => { const d = el.dataset.d, tt = JSON.parse(JSON.stringify(ttOf(d) || null)); if (!tt) return; const r = fn(tt, d); if (r === false) return; ttSave(d, tt); render(); };
const ttLog = (x, on, tw) => { const ms = ttMs(x), l = ttLine(x); if (l && ms - l.ms < 1000) x.log[x.log.length - 1] = { ms: l.ms, on, tw }; else x.log.push({ ms, on, tw }); };

Object.assign(window.AX, {
  ttNew: el => {
    const d = el.dataset.d, gs = dayGames(d), lv = gs.length > 1, g0 = gs[0], sq = (gs.find(g => (g.squad || []).length) || {}).squad || [], ids = sq.filter(ttHas), gross = g0.type === 'LV';
    const len = gross ? Math.min(45, gameLen(g0)) : 10, t = { cnt: gross ? 11 : 5, len, shift: gross ? Math.ceil(len / 2) : 2, ids, tw: ids.filter(id => pgroup(Store.get(id)) === 'TW'), out: [], g: [] };
    t.g = lv ? gs.map(g => ({ id: uid('t'), gid: g.id, opp: shortOpp(g.opponent), t: g.kickoffU ? '' : g.kickoff || '', f: 0, a: 0, st: '' })) : [1, 2, 3, 4].map(i => ({ id: uid('t') + i, gid: '', opp: '', t: i === 1 && !g0.kickoffU ? g0.kickoff || '' : '', f: 0, a: 0, st: '' }));
    if (ttSave(d, t) === false) return; render(); if (!ids.length) AX.ttKader({ dataset: { d } });
  },
  ttKader: el => { const d = el.dataset.d, tt = ttOf(d); openForm({ title: 'Kader fürs Turnier', value: { ids: tt.ids, tw: tt.tw }, fields: [{ k: 'ids', l: 'Wer ist dabei?', t: 'chips', opts: players().map(p => [p.id, p.short || p.name]) }, { k: 'tw', l: 'Wer geht ins Tor? Mehrere wechseln sich ab.', t: 'chips', opts: players().sort((a, b) => (pgroup(b) === 'TW') - (pgroup(a) === 'TW')).map(p => [p.id, p.short || p.name]) }],
    onSave: async v => { const ids = [...new Set([...v.ids, ...v.tw])]; if (!ids.length) return toast('Bitte Spieler antippen'); const n = ttOf(d); ttSave(d, { ...n, ids, tw: v.tw, out: (n.out || []).filter(id => ids.includes(id)), line: null }); await Sheet.close(); render(); } }); },
  ttSet: el => ttDo(el, tt => { const k = el.dataset.k; tt[k] += +el.dataset.v; tt.shift = Math.min(tt.shift, tt.len); tt.line = null; }),
  ttSpiel: el => ttDo(el, tt => { tt.g.push({ id: uid('t'), gid: '', opp: '', t: '', f: 0, a: 0, st: '' }); }),
  ttEdit: el => { const d = el.dataset.d, i = +el.dataset.i, q = ttOf(d).g[i], dn = q.st === 'done'; openForm({ title: q.opp || `Spiel ${i + 1}`, value: { opp: q.opp, t: q.t, f: q.f, a: q.a }, fields: [{ k: 'opp', l: 'Gegner' }, { k: 't', l: 'Uhrzeit', t: 'time' }, ...(dn ? [[{ k: 'f', l: 'Wir', t: 'number' }, { k: 'a', l: 'Gegner', t: 'number' }]] : [])],
    onSave: async v => { const tt = JSON.parse(JSON.stringify(ttOf(d))), x = tt.g[i]; Object.assign(x, { opp: v.opp, t: v.t }, dn ? { f: +v.f || 0, a: +v.a || 0 } : {}); ttSave(d, tt); ttRes(x); await Sheet.close(); render(); },
    onDelete: q.log ? null : async () => { const tt = JSON.parse(JSON.stringify(ttOf(d))); tt.g.splice(i, 1); ttSave(d, tt); await Sheet.close(); render(); } }); },
  ttStart: el => ttDo(el, tt => { const x = ttNow(tt), s = (ttPlan(tt).P[x.id] || [])[0]; if (!x || !s) return false; const L = tt.line && tt.line.id === x.id ? { on: tt.line.on.filter(id => ttPool(tt).includes(id)), tw: tt.line.tw } : s; Object.assign(x, { st: 'run', acc: 0, since: Date.now(), f: 0, a: 0, log: [{ ms: 0, on: L.on, tw: L.tw || '' }] }); tt.line = null; Tt.sel = ''; Pz.wach(true); try { pzTon.c = pzTon.c || new (window.AudioContext || window.webkitAudioContext)(); pzTon.c.resume(); } catch (_) { } }),
  // Vor dem Anpfiff: erst einen aus der Aufstellung antippen, dann den Ersatz
  ttVor: el => { const id = el.dataset.id; if (!Tt.sel || Tt.sel === id) { Tt.sel = Tt.sel === id ? '' : id; return render(); } ttDo(el, tt => { const x = ttNow(tt), s = ttPlan(tt).P[x.id][0], L = tt.line && tt.line.id === x.id ? tt.line : { id: x.id, on: s.on, tw: s.tw }, a = Tt.sel; Tt.sel = ''; const inn = [...L.on, L.tw].includes(id), sw = q => q === a ? id : q === id ? a : q; if (!inn || a === L.tw || id === L.tw) tt.line = { ...L, on: L.on.map(sw), tw: sw(L.tw) }; }); },
  ttPause: el => ttDo(el, tt => { const x = ttNow(tt); if (x.st === 'run') Object.assign(x, { acc: ttMs(x), st: 'pause' }); else Object.assign(x, { since: Date.now(), st: 'run' }); }),
  ttTor: el => ttDo(el, tt => { const x = ttNow(tt), s = el.dataset.s; x[s] = (x[s] || 0) + 1; x.last = s; }),
  ttTorWeg: el => ttDo(el, tt => { const x = ttNow(tt), s = x.last && x[x.last] ? x.last : x.f ? 'f' : 'a'; x[s] = Math.max(0, (x[s] || 0) - 1); x.last = ''; }),
  ttWechsel: el => ttDo(el, tt => { const x = ttNow(tt), l = ttLine(x), s = ttPlan(tt).P[x.id][0]; if (!s) return false; Tt.sel = ''; ttLog(x, s.on, l.tw); }),
  ttTap: el => { const id = el.dataset.id; if (!Tt.sel || Tt.sel === id) { Tt.sel = Tt.sel === id ? '' : id; return render(); } const a = Tt.sel; Tt.sel = ''; ttDo(el, tt => { const x = ttNow(tt), l = ttLine(x), drin = q => l.on.includes(q) || l.tw === q; if (drin(a) && drin(id) && a !== l.tw && id !== l.tw || !drin(a) && !drin(id)) { Tt.sel = id; render(); return false; } const sw = q => q === a ? id : q === id ? a : q; ttLog(x, l.on.map(sw), sw(l.tw)); }); },
  // Verletzt oder müde: raus aus der Rotation. Steht er gerade auf dem Feld, kommt sofort der mit der wenigsten Zeit
  ttOut: el => ttDo(el, tt => { const id = el.dataset.id, x = ttNow(tt), l = x && x.log && ttLine(x); tt.out = tt.out || []; if (tt.out.includes(id)) { tt.out = tt.out.filter(q => q !== id); return; } tt.out.push(id); tt.line = null;
    if (l && l.on.includes(id)) { const M = ttMins(tt), r = ttPool(tt).filter(q => !l.on.includes(q) && q !== l.tw && !tt.tw.includes(q)).sort((a, b) => M.feld[a] - M.feld[b])[0]; ttLog(x, l.on.map(q => q === id ? r : q).filter(Boolean), l.tw); toast(r ? `${playerName(r)} kommt für ${playerName(id)}` : `${playerName(id)} ist raus`); }
    else if (l && l.tw === id) { const M = ttMins(tt), r = ttKeeper(tt, M) || ttPool(tt).filter(q => !l.on.includes(q)).sort((a, b) => M.feld[a] - M.feld[b])[0] || ''; ttLog(x, l.on.filter(q => q !== r), r); toast(r ? `${playerName(r)} geht ins Tor` : 'Kein Torwart mehr übrig'); } }),
  ttEnde: el => { const x = ttNow(ttOf(el.dataset.d)); if (ttMs(x) < ttOf(el.dataset.d).len * 48000 && !confirm('Das Spiel ist noch nicht zu Ende. Trotzdem abpfeifen?')) return; ttDo(el, tt => { const q = ttNow(tt); Object.assign(q, { acc: Math.max(ttLine(q).ms, Math.min(ttMs(q), tt.len * 60000 + 180000)), st: 'done' }); /* Abpfiff vergessen: höchstens drei Minuten Nachspielzeit zählen */ Tt.sel = ''; ttRes(q); Pz.wach(false); }); },
  // Spielzeiten in die Spiele übernehmen: beim LV je Spiel, beim Turnier (ein Eintrag) als Summe des Tages
  ttFin: el => ttDo(el, (tt, d) => { const gs = dayGames(d), min = list => { const o = Object.fromEntries(tt.ids.filter(ttHas).map(id => [id, 0])), M = ttMins({ ...tt, g: list }); for (const id in o) o[id] = ttM((M.feld[id] || 0) + (M.tor[id] || 0)); return o; }, lang = list => Math.max(1, list.reduce((s, x) => s + ttM(ttMs(x)), 0));
    for (const g of gs) { const own = tt.g.filter(x => x.st === 'done' && (x.gid === g.id || (gs.length === 1 && !x.gid))); if (own.length) Store.patch(g.id, 'game', { mins: min(own), minsLen: lang(own), squad: (g.squad || []).length ? g.squad : tt.ids }); } tt.fin = D.today(); toast('Spielzeiten stehen jetzt unter Kader → Einsatz'); }),
  ttText: el => { const d = el.dataset.d, tt = ttOf(d), g = dayGames(d)[0] || {}; textSheet('Spielplan teilen', `⚽ ${g.type === 'LV' ? 'Leistungsvergleich' : 'Turnier'} am ${D.long(d)}${g.meet && !g.meetU ? `\n🕒 Treffen: ${g.meet} Uhr` : ''}${g.venue ? `\n📍 ${g.venue}` : ''}\n\n${tt.g.map((x, i) => `${x.t ? x.t + ' Uhr' : `Spiel ${i + 1}`}: ${x.opp || 'Gegner offen'}${x.st === 'done' ? ` (${x.f}:${x.a})` : ''}`).join('\n')}\n\nJeder spielt über den ganzen Tag möglichst gleich viel.`); },
  ttDel: el => { if (!confirmDel('Turnierplan')) return; const d = el.dataset.d, q = { ...lvd(d) }; delete q.tt; Store.put('lvday:' + d, 'lvday', q); render(); },
});
