'use strict';
/* Live-Modus im Spiel (Version 3.3): Uhr, Tore, Wechsel per Tipp, Minuten-Ampel, Notizen.
   Wird vor app.js geladen; benutzt deren Funktionen erst beim Aufruf. Aktionen landen über AX in A.
   Gespeichert im Spiel:
     game.live { st: 'run' | 'pause' | 'half' | 'done', half: 1 | 2, halves: 1 | 2, acc: ms gespielt bis zum letzten Start, since: Zeitstempel, ht: Halbzeit-Notiz }
     game.tl   [{ id, t: 'goal' | 'note', side: 'f' | 'a', min, who, as, ph, txt }]   (f = für uns, a = Gegentor)
     game.subs wie bisher [{ min, out, in }] – daraus rechnet minutesOf() die Spielzeiten */
window.AX = window.AX || {};
const LIVE_PRE = 30, LIVE_POST = 45; // Minuten vor Anstoß bzw. nach dem planmäßigen Ende, in denen der Live-Modus von selbst aufgeht
const koDate = g => { if (g.kickoffU || !/^\d\d:\d\d$/.test(g.kickoff || '')) return null; return new Date(g.date + 'T' + g.kickoff); };
const liveOn = g => !!(g && g.live && ['run', 'pause', 'half'].includes(g.live.st));
const liveMs = (g, now = Date.now()) => { const L = g.live; return !L ? 0 : (L.acc || 0) + (L.st === 'run' ? Math.max(0, now - L.since) : 0); };
const liveHalfLen = g => gameLen(g) / ((g.live || {}).halves || 2);
// Spielminute für Tore und Wechsel: angebrochene Minute zählt, Nachspielzeit bleibt bei der letzten Minute der Halbzeit
function liveMinute(g) { const L = g.live || {}, hl = liveHalfLen(g), m = Math.max(1, Math.ceil(liveMs(g) / 60000)); return Math.round(Math.min(m, (L.half || 1) * hl)); }
const liveScore = g => { const o = { f: 0, a: 0 }; for (const e of g.tl || []) if (e.t === 'goal') o[e.side]++; return o; };
const liveClock = g => { const s = Math.floor(liveMs(g) / 1000); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
// Welches Spiel läuft gerade bzw. geht gleich los?
function liveGame(now = new Date()) {
  const gs = dayGames(D.iso(now)), run = gs.find(liveOn); if (run) return run; if (ttOf(D.iso(now))) return null; // Turniertag: dort läuft eine eigene Uhr
 
  return gs.filter(g => { const ko = koDate(g); if (!ko || g.type === 'Turnier' || (g.live && g.live.st === 'done') || parseResult(g.result)) return false;
    const min = (now - ko) / 60000; return min >= -LIVE_PRE && min <= gameLen(g) + 15 + LIVE_POST; })
    .sort((a, b) => Math.abs(koDate(a) - now) - Math.abs(koDate(b) - now))[0] || null;
}
// Wer steht gerade auf dem Platz, wer ist auf der Bank, wie lange hat jeder gespielt?
function liveField(g) {
  const st = (g.start11 || []).filter(id => Store.items.has(id)), sq = [...new Set([...(g.squad || []), ...st])].filter(id => Store.items.has(id));
  const now = Math.min(liveMs(g) / 60000, gameLen(g)), on = {}, mins = Object.fromEntries(sq.map(id => [id, 0])); st.forEach(id => on[id] = 0);
  for (const x of (g.subs || []).slice().sort((a, b) => a.min - b.min)) { if (x.out in on) { mins[x.out] = (mins[x.out] || 0) + x.min - on[x.out]; delete on[x.out]; } if (x.in) on[x.in] = x.min; }
  for (const [id, s] of Object.entries(on)) mins[id] = (mins[id] || 0) + Math.max(0, now - s);
  return { on: Object.keys(on), bench: sq.filter(id => !(id in on)).sort((a, b) => mins[a] - mins[b]), mins, now, st, sq };
}
// Ampel: Anteil an der bisherigen Spielzeit. In den ersten 10 Minuten sagt sie noch nichts aus.
const liveAmpel = (min, now) => now < 10 ? '' : min / now >= 0.6 ? 'g' : min / now >= 0.3 ? 'y' : 'r';

const Live = {
  open: false, id: null, demo: null, sel: null, timer: null, lock: null, pushed: false,
  get() { return this.demo || Store.get(this.id); },
  patch(part) { if (this.demo) Object.assign(this.demo, part); else Store.patch(this.id, 'game', part); },
  el() { let e = $('#live'); if (!e) { e = document.createElement('div'); e.id = 'live'; e.hidden = true; document.body.appendChild(e); } return e; },
  // Geht einmal pro Spiel von selbst auf: beim Öffnen der App oder wenn die App während der Spielzeit wieder nach vorn kommt
  auto() {
    if (this.open || EMBED || !Store.settled) return this.open;
    const g = liveGame(); if (!g || UI.liveAsked === g.id || !$('#sheet').hidden || Modal.isOpen()) return false;
    UI.liveAsked = g.id; setTimeout(() => { if (!this.open && $('#sheet').hidden && !Modal.isOpen()) this.show(g.id); }, 0); return true;
  },
  show(id, demo) {
    this.id = id; this.demo = null; this.sel = null;
    if (demo) { const g = JSON.parse(JSON.stringify(Store.get(id))); this.demo = { ...g, live: null, tl: [], subs: [], result: '' }; if (!(this.demo.squad || []).length) this.demo.squad = players().slice(0, 17).map(p => p.id); if (!(this.demo.start11 || []).length) this.demo.start11 = this.demo.squad.slice(0, 11); }
    const e = this.el(); e.hidden = false; this.open = true; document.body.classList.add('noscroll'); history.pushState({ live: 1 }, ''); this.pushed = true;
    this.draw(); $('.lv-b', e).scrollTop = 0; clearInterval(this.timer); this.timer = setInterval(() => this.tick(), 500); this.awake();
  },
  close() { return new Promise(res => { if (!this.open) return res(); this._res = res; if (this.pushed) { this.pushed = false; history.back(); } else this.hide(); }); },
  hide() {
    clearInterval(this.timer); const e = this.el(); e.hidden = true; e.innerHTML = ''; this.open = false; this.demo = null; this.sel = null; this.pushed = false;
    if ($('#sheet').hidden && !Modal.isOpen()) document.body.classList.remove('noscroll');
    try { this.lock && this.lock.release(); } catch (_) { } this.lock = null;
    const r = this._res; this._res = null; render(); r && r();
  },
  // Bildschirm anlassen, solange der Live-Modus offen ist (wo der Browser es kann)
  async awake() { try { if (navigator.wakeLock && document.visibilityState === 'visible') this.lock = await navigator.wakeLock.request('screen'); } catch (_) { } },
  tick() {
    const g = this.get(); if (!g) return this.close();
    const c = $('#live .lv-time'); if (c) c.textContent = liveClock(g);
    const m = Math.floor(liveMs(g) / 60000); if (m !== this._m) { this._m = m; if (!$('#live :focus-visible')) this.draw(); }
  },
  draw() {
    const g = this.get(), e = this.el(); if (!g || !this.open) return; const old = $('.lv-b', e), y = old ? old.scrollTop : 0;
    e.innerHTML = liveHtml(g); $('.lv-b', e).scrollTop = y;
  },
};
const LV_LBL = g => { const L = g.live; if (!L) { const ko = koDate(g), m = ko ? Math.round((ko - Date.now()) / 60000) : null; return m != null && m > 0 && m < 600 ? `Anstoß in ${m} Min` : 'noch nicht gestartet'; }
  if (L.st === 'done') return 'Abpfiff'; if (L.st === 'half') return 'Halbzeitpause'; const h = (L.halves || 2) === 1 ? 'Spiel läuft' : `${L.half}. Halbzeit`; return L.st === 'pause' ? h + ' · angehalten' : h; };
function liveChip(g, id, F, where) {
  const p = Store.get(id); if (!p) return ''; const m = Math.floor(F.mins[id] || 0), a = liveAmpel(F.mins[id] || 0, F.now), goals = (g.tl || []).filter(x => x.t === 'goal' && x.side === 'f' && x.who === id).length;
  return `<button class="lvp ${where} ${a ? 'a-' + a : ''} ${Live.sel === id ? 'sel' : ''}" data-a="livePick" data-id="${esc(id)}" aria-pressed="${Live.sel === id}"><b>${esc(p.short || p.name)}</b><small>${m}′${goals ? ' · ' + '⚽'.repeat(Math.min(3, goals)) : ''}</small></button>`;
}
// Hinweis unter der Uhr: geplanter Wechsel (aus dem Kadervorschlag) oder Spieler ohne Spielzeit
function liveHint(g, F) {
  if (!g.live || g.live.st === 'done') return '';
  const min = F.now, next = (g.subplan || []).find(x => F.on.includes(x.out) && F.bench.includes(x.in) && x.min <= min + 3);
  if (next) return `<div class="lv-hint"><span class="grow">Geplant ab ${next.min}′: <b>${esc(playerName(next.out))}</b> raus, <b>${esc(playerName(next.in))}</b> rein</span><button class="btn sm" data-a="livePlanDo" data-out="${esc(next.out)}" data-in="${esc(next.in)}">Wechseln</button></div>`;
  const zero = F.bench.filter(id => !F.mins[id] && pgroup(Store.get(id)) !== 'TW');
  return zero.length && min >= gameLen(g) * 0.45 ? `<div class="lv-hint"><span class="grow">Noch ohne Spielzeit: <b>${zero.map(playerName).map(esc).join(', ')}</b></span></div>` : '';
}
function liveLine(g, edit) {
  const gp = (side, k) => ((side === 'f' ? GOAL_F : GOAL_A).find(x => x[0] === k) || [])[1] || '', rows = [];
  for (const e of g.tl || []) {
    if (e.t === 'goal') rows.push({ min: e.min, o: 1, h: `<span class="lvl-i ${e.side}">⚽</span><div class="grow"><b>${e.side === 'f' ? (e.who === 'own' ? 'Eigentor Gegner' : e.who ? esc(playerName(e.who)) : 'Tor für uns') : 'Gegentor'}</b><small>${[e.as ? 'Vorlage ' + esc(playerName(e.as)) : '', gp(e.side, e.ph)].filter(Boolean).join(' · ')}</small></div>${edit ? `<button class="iconbtn" data-a="liveGoalEdit" data-id="${esc(e.id)}" aria-label="Tor bearbeiten">${icon('edit')}</button><button class="iconbtn" data-a="liveDel" data-id="${esc(e.id)}" aria-label="Tor löschen">${icon('trash')}</button>` : ''}` });
    else rows.push({ min: e.min, o: 2, h: `<span class="lvl-i n">✎</span><div class="grow"><b class="nt">${esc(e.txt)}</b></div>${edit ? `<button class="iconbtn" data-a="liveDel" data-id="${esc(e.id)}" aria-label="Notiz löschen">${icon('trash')}</button>` : ''}` });
  }
  (g.subs || []).forEach((x, i) => rows.push({ min: x.min, o: 0, h: `<span class="lvl-i s">⇄</span><div class="grow"><b>${esc(playerName(x.in))}</b><small>für ${esc(playerName(x.out))}</small></div>${edit ? `<button class="iconbtn" data-a="liveSubDel" data-i="${i}" aria-label="Wechsel löschen">${icon('trash')}</button>` : ''}` }));
  return rows.sort((a, b) => b.min - a.min || b.o - a.o).map(r => `<div class="lvl"><span class="lvl-m">${r.min === null ? '' : r.min + '′'}</span>${r.h}</div>`).join('');
}
function liveHtml(g) {
  const L = g.live, F = liveField(g), s = liveScore(g), run = L && L.st === 'run', done = L && L.st === 'done', two = ((L || {}).halves || (PLACE_TYPES.includes(g.type) ? 1 : 2)) === 2;
  const ctl = !L ? `<button class="lvbt go" data-a="liveStart">${icon('play')} Anpfiff</button>`
    : done ? `<button class="lvbt" data-a="liveReopen">Doch weiterspielen</button><button class="lvbt go" data-a="liveFinish">Zum Spielbericht</button>`
      : L.st === 'half' ? `<button class="lvbt go" data-a="liveSecond">${icon('play')} 2. Halbzeit</button><button class="lvbt" data-a="liveEnd">Abpfiff</button>`
        : `<button class="lvbt ${run ? '' : 'go'}" data-a="liveToggle">${icon(run ? 'pause' : 'play')} ${run ? 'Anhalten' : 'Weiter'}</button>${two && L.half === 1 ? `<button class="lvbt" data-a="liveHalf">Halbzeit</button>` : ''}<button class="lvbt" data-a="liveEnd">Abpfiff</button>`;
  const goalB = (side, l) => `<button class="lv-g ${side}" data-a="liveGoal" data-side="${side}" ${!L || done ? 'disabled' : ''} aria-label="${l}: Tor eintragen"><small>${l}</small><b>${s[side]}</b><i>${!L || done ? '' : '+ Tor'}</i></button>`;
  let b = '';
  if (!F.st.length) b += `<div class="card lv-setup"><b>Noch keine Startelf</b><p class="small mute">Mit Startelf zählt die App die Minuten jedes Spielers mit. Uhr und Tore gehen auch ohne.</p><div class="row" style="flex-wrap:wrap;gap:8px"><button class="btn primary sm" data-a="pickStart" data-id="${esc(g.id)}">Startelf aufstellen</button><button class="btn sm" data-a="kvOpen" data-id="${esc(g.id)}">Vorschlag holen</button></div></div>`;
  else {
    const sel = Live.sel, onF = sel && F.on.includes(sel);
    const ord = (a, z) => GROUPS.indexOf(pgroup(Store.get(a))) - GROUPS.indexOf(pgroup(Store.get(z))) || byName(Store.get(a), Store.get(z));
    b += liveHint(g, F);
    b += `<div class="lv-sub ${sel ? 'act' : ''}"><span class="grow">${done ? 'Spielzeiten' : sel ? (onF ? `<b>${esc(playerName(sel))}</b> geht raus – wer kommt rein?` : `<b>${esc(playerName(sel))}</b> kommt rein – für wen?`) : 'Wechsel: Spieler antippen, dann den Partner'}</span>${sel ? '<button class="link sm" data-a="livePick" data-id="">Abbrechen</button>' : ''}</div>`;
    b += `<div class="lv-t">Auf dem Platz <span>${F.on.length}</span></div><div class="lvgrid ${sel && !onF ? 'want' : ''}">${F.on.sort(ord).map(id => liveChip(g, id, F, 'on')).join('')}</div>`;
    b += `<div class="lv-t">Bank <span>${F.bench.length}</span><small>am wenigsten Spielzeit zuerst</small></div><div class="lvgrid ${onF ? 'want' : ''}">${F.bench.map(id => liveChip(g, id, F, 'off')).join('') || '<span class="tiny mute">Niemand auf der Bank – beim Spiel den Kader wählen.</span>'}</div>
      ${F.now >= 10 ? '<div class="lv-leg"><span class="a-g">viel gespielt</span><span class="a-y">mittel</span><span class="a-r">wenig</span></div>' : ''}`;
  }
  const line = liveLine(g, !done);
  b += `<div class="lv-t">Spielverlauf ${L && !done ? '<button class="link sm" data-a="liveNote">+ Notiz</button>' : ''}</div><div class="card lv-line">${line || '<div class="tiny mute">Tore, Wechsel und Notizen erscheinen hier mit Minute.</div>'}</div>`;
  if (L && (L.st === 'half' || L.ht || L.half === 2)) b += mpHalb(g) + `<div class="lv-t">Halbzeit-Notiz</div><div class="card"><textarea class="lv-ht" data-a="liveHt" placeholder="Was sagen wir den Jungs?">${esc(L.ht || '')}</textarea></div>`;
  if (!L) b += `<div class="card small"><div class="row"><span class="grow">Spieldauer</span><span class="stepper smini"><button data-a="liveLen" data-d="-5" aria-label="Kürzer">−</button><b>${gameLen(g)}′</b><button data-a="liveLen" data-d="5" aria-label="Länger">+</button></span></div></div>`;
  return `<div class="lv" role="dialog" aria-label="Live-Modus"><div class="lv-h"><div class="grow"><small>${Live.demo ? '<em>Probe – nichts wird gespeichert</em>' : `<i class="${run ? 'on' : ''}"></i>Live · ${esc([g.type, g.ha === 'H' ? 'Heim' : g.ha === 'A' ? 'Auswärts' : ''].filter(Boolean).join(' · '))}`}</small><b>${esc(shortOpp(g.opponent))}</b></div><button class="mdl-x" data-a="liveHide" aria-label="Live-Modus schließen">${icon('x')}</button></div>
    <div class="lv-s">${goalB('f', 'Wir')}<div class="lv-c"><div class="lv-time" role="timer">${L ? liveClock(g) : '00:00'}</div><small>${esc(LV_LBL(g))}</small>${L && !done ? `<div class="lv-adj"><button data-a="liveAdj" data-d="-1" aria-label="Uhr eine Minute zurück">−1′</button><button data-a="liveAdj" data-d="1" aria-label="Uhr eine Minute vor">+1′</button></div>` : ''}</div>${goalB('a', 'Gegner')}</div>
    <div class="lv-ctl">${ctl}</div><div class="lv-b">${b}</div></div>`;
}
// Kachel ganz oben in der Kabine, solange ein Spiel läuft oder gleich losgeht
function liveTile() {
  const g = liveGame(); if (!g) return '';
  const s = liveScore(g), L = g.live;
  return `<button class="livetile" data-a="liveOpen" data-id="${esc(g.id)}"><span class="lt-l"><i class="${L && L.st === 'run' ? 'on' : ''}"></i>LIVE</span><span class="grow"><b>${esc(shortOpp(g.opponent))}</b><small>${L ? `${esc(LV_LBL(g))} · ${Math.floor(liveMs(g) / 60000)}′` : esc(LV_LBL(g))}</small></span>${L ? `<span class="lt-s">${s.f}:${s.a}</span>` : `<span class="lt-go">Öffnen</span>`}</button>`;
}
// Torschütze, Vorlage, Spielphase – alles freiwillig, das Tor zählt sofort
function liveGoalSheet(id) {
  const g = Live.get(), e = (g.tl || []).find(x => x.id === id); if (!e) return;
  const F = liveField(g), pool = F.sq.length ? [...F.on, ...F.bench] : players().map(p => p.id);
  const ch = (f, list, extra = '') => `<div class="att-chips">${extra}${list.map(p => `<button class="attc pk ${e[f] === p ? 'on' : ''}" data-a="liveGoalSet" data-id="${esc(id)}" data-f="${f}" data-v="${esc(p)}">${esc(playerName(p))}</button>`).join('')}</div>`;
  const ph = e.side === 'f' ? GOAL_F : GOAL_A;
  Sheet.open(`${e.side === 'f' ? 'Tor für uns' : 'Gegentor'} · ${e.min}′`, `${e.side === 'f' ? `<div class="att-sub">Wer hat getroffen?</div>${ch('who', pool, `<button class="attc pk ${e.who === 'own' ? 'on' : ''}" data-a="liveGoalSet" data-id="${esc(id)}" data-f="who" data-v="own">Eigentor</button>`)}
      <div class="att-sub">Vorlage? <small>optional</small></div>${ch('as', pool.filter(p => p !== e.who))}` : ''}
    <div class="att-sub">Wie ist es gefallen?</div><div class="lvph">${ph.map(([k, s, l]) => `<button class="${e.ph === k ? 'on' : ''}" data-a="liveGoalSet" data-id="${esc(id)}" data-f="ph" data-v="${k}"><b>${s}</b><small>${l}</small></button>`).join('')}</div>`,
    `<button class="btn danger" data-a="liveGoalNo" data-id="${esc(id)}">Zurücknehmen</button><button class="btn primary" data-a="sheetClose">Fertig</button>`);
}
// Beim Abpfiff: Ergebnis und Tore nach Spielphase in die normalen Felder übernehmen
function liveResult(g) {
  const s = liveScore(g), goals = { f: {}, a: {} }; for (const e of g.tl || []) if (e.t === 'goal') { const k = e.ph || 'X'; goals[e.side][k] = (goals[e.side][k] || 0) + 1; }
  return { result: `${s.f}:${s.a}`, goals };
}
const lvId = () => uid('e').slice(2);
const liveSub = (out, inn) => { const g = Live.get(), min = Math.min(gameLen(g), liveMinute(g)); if (!g.live) return toast('Erst anpfeifen'); Live.patch({ subs: [...(g.subs || []), { min, out, in: inn }] }); Live.sel = null; toast(`${min}′ ${playerName(inn)} für ${playerName(out)}`); Live.draw(); };
Object.assign(window.AX, {
  liveOpen: async el => { if (!$('#sheet').hidden) await Sheet.close(); await Modal.close(); UI.liveAsked = el.dataset.id; Live.show(el.dataset.id); },
  liveDemo: el => Live.show(el.dataset.id, true),
  liveHide: () => Live.close(),
  liveStart: () => { const g = Live.get(); Live.patch({ live: { st: 'run', half: 1, halves: PLACE_TYPES.includes(g.type) ? 1 : 2, acc: 0, since: Date.now(), ht: '' } }); Live.draw(); },
  liveToggle: () => { const g = Live.get(), L = g.live; Live.patch({ live: L.st === 'run' ? { ...L, st: 'pause', acc: liveMs(g) } : { ...L, st: 'run', since: Date.now() } }); Live.draw(); },
  liveHalf: () => { const g = Live.get(); Live.patch({ live: { ...g.live, st: 'half', acc: liveMs(g) } }); Live.draw(); },
  liveSecond: () => { const g = Live.get(); Live.patch({ live: { ...g.live, st: 'run', half: 2, acc: liveHalfLen(g) * 60000, since: Date.now() } }); Live.draw(); },
  liveAdj: el => { const g = Live.get(), L = g.live, lo = L.half === 2 ? liveHalfLen(g) * 60000 : 0; Live.patch({ live: { ...L, acc: Math.max(lo, liveMs(g) + el.dataset.d * 60000), since: Date.now() } }); Live.draw(); },
  liveLen: el => { const g = Live.get(); Live.patch({ len: Math.max(10, Math.min(120, gameLen(g) + +el.dataset.d)) }); Live.draw(); },
  livePick: el => { const id = el.dataset.id, g = Live.get(), F = liveField(g), s = Live.sel; if (!g.live || g.live.st === 'done') return;
    if (!id || s === id) { Live.sel = null; return Live.draw(); } if (!s || F.on.includes(s) === F.on.includes(id)) { Live.sel = id; return Live.draw(); }
    F.on.includes(s) ? liveSub(s, id) : liveSub(id, s); },
  livePlanDo: el => liveSub(el.dataset.out, el.dataset.in),
  liveSubDel: el => { const g = Live.get(); Live.patch({ subs: (g.subs || []).filter((_, i) => i !== +el.dataset.i) }); Live.draw(); },
  liveGoal: el => { const g = Live.get(), e = { id: lvId(), t: 'goal', side: el.dataset.side, min: liveMinute(g) }; Live.patch({ tl: [...(g.tl || []), e] }); if (navigator.vibrate) navigator.vibrate(30); Live.draw(); liveGoalSheet(e.id); },
  liveGoalEdit: el => liveGoalSheet(el.dataset.id),
  liveGoalSet: el => { const { id, f, v } = el.dataset, g = Live.get(); Live.patch({ tl: (g.tl || []).map(x => x.id !== id ? x : { ...x, [f]: x[f] === v ? '' : v, ...(f === 'who' && x.as === v ? { as: '' } : {}) }) }); Live.draw(); liveGoalSheet(id); },
  liveGoalNo: async el => { AX.liveDel(el); await Sheet.close(); },
  liveDel: el => { const g = Live.get(); Live.patch({ tl: (g.tl || []).filter(x => x.id !== el.dataset.id) }); Live.draw(); },
  liveNote: () => { const g = Live.get(), min = liveMinute(g); Sheet.open(`Notiz · ${min}′`, `<div class="f"><textarea id="lv-note" placeholder="Was ist dir aufgefallen?"></textarea></div><div class="att-chips">${['Großchance für uns', 'Großchance Gegner', 'Gelbe Karte', 'Zeitstrafe', 'Verletzung', 'Stark gepresst', 'Zu weit auseinander'].map(x => `<button class="attc pk" data-a="liveNoteChip">${x}</button>`).join('')}</div>`, `<button class="btn primary" data-a="liveNoteSave" data-min="${min}">Speichern</button>`); },
  liveNoteChip: el => { const t = $('#lv-note'); t.value = (t.value ? t.value.trim() + ' · ' : '') + el.textContent; t.focus(); },
  liveNoteSave: async el => { const txt = $('#lv-note').value.trim(); if (!txt) return toast('Bitte etwas eingeben'); const g = Live.get(); Live.patch({ tl: [...(g.tl || []), { id: lvId(), t: 'note', min: +el.dataset.min, txt }] }); await Sheet.close(); Live.draw(); },
  liveEnd: () => { const g = Live.get(), s = liveScore(g); Sheet.open('Abpfiff?', `<div class="lv-end"><b>${s.f}:${s.a}</b><span>gegen ${esc(shortOpp(g.opponent))}</span></div><p class="small mute" style="text-align:center">Ergebnis, Tore nach Spielphase und Spielzeiten werden ins Spiel übernommen.</p>`, `<button class="btn" data-a="sheetClose">Weiterspielen</button><button class="btn primary" data-a="liveEndGo">Ja, Spiel beenden</button>`); },
  liveEndGo: async () => { const g = Live.get(); Live.patch({ live: { ...g.live, st: 'done', acc: liveMs(g) }, ...liveResult(g) }); await Sheet.close(); Live.sel = null; Live.draw(); toast('Spiel beendet – Ergebnis gespeichert'); },
  liveReopen: () => { const g = Live.get(); Live.patch({ live: { ...g.live, st: 'pause' }, result: '', goals: null }); Live.draw(); },
  liveFinish: async () => { const id = Live.id, demo = Live.demo; await Live.close(); if (!demo) { go('#/spiele/' + encodeURIComponent(id)); toast('Jetzt noch kurz die Reflexion – dann ist das Spiel fertig', 3000); } },
});
document.addEventListener('change', e => { if (e.target.dataset && e.target.dataset.a === 'liveHt') { const g = Live.get(); if (g && g.live) Live.patch({ live: { ...g.live, ht: e.target.value } }); toast('Gespeichert'); } });
document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') return; if (Live.open) { Live.draw(); Live.awake(); } else Live.auto(); });
setInterval(() => { if (document.visibilityState === 'visible' && !Live.open) { const g = Store.settled && $('#sheet').hidden ? liveGame() : null; if (g && !Live.auto() && route().tab === 'heute' && !Modal.isOpen()) { const t = $('.livetile'); if (t) t.outerHTML = liveTile(); else render(); } } }, 20000);
