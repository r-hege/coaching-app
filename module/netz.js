'use strict';
/* Verknüpfungen (Version 5.0): „Jetzt dran“ in der Kabine, roter Faden Spiel → Woche → Spiel, Netz an jeder Übung, Spielergespräche.
   Spiel: g.fokus = 'ja' | 'teils' | 'nein' (hat das Trainierte im Spiel geklappt?)
   Gespräch: talk:<id> { player, date, gut, ziel, wunsch, done } – nur fürs Trainerteam, nie auf der Spieler-Seite */
window.AX = window.AX || {};

// ── Jetzt dran: ein nächster Schritt, höchstens zwei weitere ──
function jetztListe() {
  const t = D.today(), now = new Date(), L = [], add = (p, i, l, s, a, btn) => L.push({ p, i, l, s, a, btn });
  const tr = trainingOn(t); if (tr && !tr.dd.cancelled && !tr.dd.att && phaseAt(t)) { const end = trainEnd(tr), start = new Date(end - trainingDur(tr.dd) * 60000), v = (start - now) / 60000; if (v <= 90 && now <= end && pzSteps(tr.dd).length) add(0, 'play', v > 0 ? `Training in ${Math.round(v)} Minuten` : 'Training läuft', 'Platz-Modus: Uhr, Skizzen und Coaching-Punkte', `data-a="pzOpen" data-week="${tr.key}" data-day="${tr.wd}"`, 'Starten'); }
  for (const x of attOpen().slice(0, 1)) add(1, 'users', `Training ${WD[x.wd]} nachtragen`, 'Wer war da, wie gut war es?', `data-a="attGo" data-week="${x.key}" data-day="${x.wd}"`, 'Eintragen');
  const past = Store.all('game').filter(g => !g.cancelled && g.date <= t && D.diff(g.date, t) <= 7).sort(byDate), nr = past.filter(needsResult).pop(); if (nr) add(1, 'trophy', `Ergebnis gegen ${shortOpp(nr.opponent)}`, D.long(nr.date), `data-a="quickResult" data-id="${esc(nr.id)}"`, 'Eintragen');
  const lg = past.filter(g => parseResult(g.result) && !noRate(g) && g.date < t).pop(); if (lg && !lg.refl && !lg.goals) add(2, 'edit', `Kurz zurückblicken: ${shortOpp(lg.opponent)}`, 'Tore zuordnen und vier Fragen – daraus wird der nächste Schwerpunkt', `data-a="goalsEdit" data-id="${esc(lg.id)}"`, '1 Minute');
  const ng = nextGame(D.add(t, 1)); if (ng && !dayGames(t).length && D.diff(t, ng.date) <= 3 && players().length) { if (!(ng.squad || []).length) add(D.diff(t, ng.date) <= 1 ? 1 : 3, 'users', `Kader für ${shortOpp(ng.opponent)}`, `${D.long(ng.date)} · mit Vorschlag`, `data-a="kvOpen" data-id="${esc(ng.id)}"`, 'Aufstellen'); else if (!(ng.start11 || []).length) add(3, 'feld', `Startelf gegen ${shortOpp(ng.opponent)}`, D.long(ng.date), `data-a="pickStart" data-id="${esc(ng.id)}"`, 'Aufstellen'); }
  const k0 = D.week(t).key, k1 = D.week(D.add(D.week(t).monday, 7)).key, o0 = plOffen(k0), spaet = (D.parse(t).getDay() + 6) % 7 >= 4; const wk = o0.length ? k0 : spaet && plOffen(k1).length ? k1 : ''; if (wk) { const F = plFocus(wk); add(o0.length && plOffen(k0).some(d => D.diff(t, D.add(D.fromKey(k0), d - 1)) <= 1) ? 1 : 4, 'star', wk === k0 ? 'Diese Woche planen' : 'Nächste Woche planen', `Vorschlag: ${GP[F.ph].s} ${GP[F.ph].l} – ${F.why}`, `data-a="open" data-h="#/training/plan/${wk}"`, 'Ansehen'); }
  { const q = ROLE !== 'viewer' && pmJetzt(); if (q) add(2, 'flag', `Versprochen: ${playerName(q.p.player)}`, `${q.p.t} · ${q.s}`, q.h, 'Ansehen'); }
  { const wt = (D.parse(t).getDay() + 6) % 7; if (ROLE !== 'viewer' && (wt === 6 || (!wt && now.getHours() < 14))) { const T = soTeile(), Z = soZahl(T); if (Z.n - Z.ok > 1 && weekData(T.W.neu).soOk !== t) add(dayGames(t).some(g => !g.cancelled && !hasRes(g)) ? 6 : .5, 'flag', 'Sonntag-Durchlauf', `${Z.n - Z.ok} Punkte, dann steht die Woche`, 'data-a="soOpen"', 'Starten'); } }
  const rm = rmDue()[0]; if (rm) add(5, 'bell', rm.r.title, 'Erinnerung', 'data-a="todoSheet"', 'Ansehen');
  { const v = eoSicher().length; if (v >= 5 && ROLE !== 'viewer') add(7, 'filter', `${v} Übungen mit einem Tipp einordnen`, 'Danach werden die Vorschläge deutlich besser', 'data-a="eoAlle"', 'Prüfen'); }
  if (ROLE !== 'viewer' && players().length >= 8) { const f = gsFaellig(); if (f.length && f.length <= players().length) { const o = f[0]; add(8, 'chat', `Gespräch mit ${o.p.short || o.p.name}`, o.last ? `letztes ${agoText(o.last)}` : `${cap(f.length, 'Spieler', 'Spieler')} noch ohne Gespräch – Vorbereitung ist fertig`, `data-a="gsPrep" data-id="${esc(o.p.id)}"`, 'Ansehen'); } }
  return L.sort((a, b) => a.p - b.p);
}
function jetztKarte() {
  const l = jetztListe(); if (!l.length) return ''; const [a, ...r] = l;
  return `<section class="jz"><button class="jzm" ${a.a}><span class="jzi">${icon(a.i)}</span><span class="grow"><small>Jetzt dran</small><b>${esc(a.l)}</b><em>${esc(a.s)}</em></span><span class="jzb">${esc(a.btn)}</span></button>${r.slice(0, 2).map(x => `<button class="jzr" ${x.a}>${icon(x.i)}<span class="grow">${esc(x.l)}</span>${icon('chev', 'chev')}</button>`).join('')}</section>`;
}

// ── Roter Faden ──
const FOK = { ja: ['geklappt', '#15803d'], teils: ['teilweise', '#ca8a04'], nein: ['noch nicht', '#d2544a'] };
const fkWeek = g => { const k = D.week(g.date).key, w = weekData(k), tr = Object.entries(w.days || {}).filter(([d, x]) => x && !x.cancelled && D.add(D.fromKey(k), d - 1) < g.date); return { k, w, tr, th: [...new Set(tr.flatMap(([, x]) => x.topics || []))].map(id => Store.get(id)).filter(Boolean) }; };
function fadenSpiel(g) {
  if (g.cancelled) return ''; const F = fkWeek(g), P = GP[F.w.phase]; if (!P && !F.th.length) return ''; const past = g.date <= D.today() && hasRes(g);
  return sec('Trainiert für dieses Spiel') + `<div class="card fkc"><button class="fkw" data-a="open" data-h="#/training/woche/${F.k}">${P ? `<span class="phcode" style="--c:${P.c}">${esc(P.s)}</span>` : ''}<span class="grow"><b>${esc(P ? P.l : 'ohne Schwerpunkt')}</b><small>${cap(F.tr.length, 'Training', 'Trainings')} vor dem Spiel</small></span>${icon('chev', 'chev')}</button>
    ${F.th.length ? `<div>${F.th.map(t => `<button class="topicchip" data-a="topicOpen" data-id="${esc(t.id)}">${esc(t.title)}</button>`).join('')}</div>` : ''}
    ${past ? pzSpiel(g, F.w.phase, [...new Set(F.tr.map(([, x]) => x.prinz).filter(Boolean))]) : ''}${past ? `<div class="fkq"><span>${pzOf(F.w.phase).length ? 'Und insgesamt?' : 'Hat man es im Spiel gesehen?'}</span><div>${Object.entries(FOK).map(([k, [l, c]]) => `<button class="${g.fokus === k ? 'on' : ''}" style="--c:${c}" data-a="fkSet" data-id="${esc(g.id)}" data-v="${k}">${l}</button>`).join('')}</div></div>` : ''}</div>`;
}
// Leiste über der Trainingswoche: letztes Spiel → Schwerpunkt → nächstes Spiel
function fadenWoche(key) {
  const mon = D.fromKey(key), a = Store.all('game').filter(g => !g.cancelled && g.date < mon && D.diff(g.date, mon) <= 10 && hasRes(g)).sort(byDate).pop(), b = Store.all('game').filter(g => !g.cancelled && !g.alt && g.date >= mon && D.diff(mon, g.date) <= 9).sort(byDate)[0], P = GP[weekData(key).phase]; if (!a && !b) return '';
  const box = (g, l) => g ? `<button data-a="open" data-h="${gameHref(g)}"><small>${l}</small><b>${esc(shortOpp(g.opponent))}</b><em ${hasRes(g) && OUT[outcome(g)] ? `style="color:${OUT[outcome(g)].c}"` : ''}>${hasRes(g) ? esc(resText(g)) + (FOK[g.fokus] ? ' · ' + FOK[g.fokus][0] : '') : D.wd(g.date) + ' ' + D.short(g.date)}</em></button>` : `<span><small>${l}</small><b>–</b></span>`;
  return `<div class="fkl">${box(a, 'davor')}<i></i><span class="mid" style="--c:${P ? P.c : '#5b6475'}"><b>${P ? esc(P.s) : '?'}</b></span><i></i>${box(b, 'danach')}</div>`;
}
// War der Schwerpunkt im letzten Spiel noch nicht zu sehen, bleibt er Vorschlag
function fokusSuggest(mon) { const g = Store.all('game').filter(x => x.fokus && !x.cancelled && x.date < mon && D.diff(x.date, mon) <= 10).sort(byDate).pop(); if (!g || g.fokus !== 'nein') return null; const ph = weekData(D.week(g.date).key).phase; return GP_MAIN.includes(ph) || ph === 'STD' ? { ph, why: `war gegen ${shortOpp(g.opponent)} noch nicht zu sehen` } : null; }

// Trainingstag: wer fehlt voraussichtlich? Einträge aus der Schnelleingabe, hier änderbar
const vorabRow = (key, d, dd) => { const l = (dd.vorab || []).filter(id => Store.items.has(id)); return dd.att ? '' : `<div class="sub"><span class="grow">Fehlt voraussichtlich</span><button class="link" data-a="vorabEdit" data-week="${key}" data-day="${d}">${l.length ? 'Ändern' : '+ Spieler'}</button></div>${l.length ? `<div class="att-chips">${l.map(id => `<button class="attc on" data-a="vorabWeg" data-week="${key}" data-day="${d}" data-id="${esc(id)}" aria-label="${esc(playerName(id))} ist doch da">${esc(playerName(id))} ×</button>`).join('')}</div>` : ''}`; };

// ── Netz an der Übung: Spieler mit passender Baustelle, Trainings ──
function netzUebung(id) {
  const e = Store.get(id); if (!e) return ''; const ks = (e.bau || []).filter(k => DEVA[k]), sp = ks.length ? players().map(p => ({ p, k: devFocus(p.id).filter(k => ks.includes(k)) })).filter(x => x.k.length) : [], tr = [];
  for (const w of Store.all('week')) { const k = w.id.slice(5); if (/^\d{4}-W\d\d$/.test(k)) for (const [d, x] of Object.entries(w.days || {})) if (x && !x.cancelled && (x.exercises || []).includes(id)) tr.push({ k, d: +d, date: D.add(D.fromKey(k), d - 1), r: x.rating }); }
  tr.sort((a, b) => b.date.localeCompare(a.date));
  return (sp.length ? `<div class="sub" style="margin-top:14px">Hilft diesen Spielern</div><div class="att-chips">${sp.map(x => `<button class="attc" data-a="devPlayer" data-tab="entw" data-id="${esc(x.p.id)}" title="${esc(x.k.map(k => DEVA[k].l).join(', '))}">${esc(x.p.short || x.p.name)}</button>`).join('')}</div>` : '')
    + (tr.length ? `<div class="sub" style="margin-top:14px">In diesen Trainings</div><div class="att-chips">${tr.slice(0, 8).map(x => `<button class="attc" data-a="nzTag" data-week="${x.k}" data-day="${x.d}">${D.wd(x.date)} ${D.short(x.date)}${+x.r ? ` · ${x.r}/5` : ''}</button>`).join('')}</div>` : '');
}

// ── Alle klaren Übungen auf einmal einordnen ──
const eoSicher = () => eoOffen().map(e => ({ e, v: eoVorschlag(e) })).filter(x => eoOk(x.v.t, x.v.p));
function eoAlleSheet() {
  const l = eoSicher(), S = UI.eoA || (UI.eoA = new Set(l.map(x => x.e.id))), n = l.filter(x => S.has(x.e.id)).length;
  Sheet.open('Übungen einordnen', `<div class="tiny mute" style="margin-bottom:6px">Vorschläge aus deinen Texten. Tippe eine Übung an, um sie auszulassen.</div><div class="list">${l.map(({ e, v }) => `<div class="li eoa ${S.has(e.id) ? 'on' : ''}" data-a="eoATog" data-id="${esc(e.id)}"><span class="eoc">${S.has(e.id) ? '✓' : ''}</span><div class="grow"><div class="t">${esc(exName(e))}</div><div class="s">${esc([...v.t.map(k => tphOf(k).l), ...v.p.map(k => FOCUS[k].s + ' ' + FOCUS[k].l)].join(' · '))}</div></div></div>`).join('') || '<div class="empty">Keine klaren Vorschläge mehr. Der Rest geht einzeln.</div>'}</div>`,
    `<button class="btn" data-a="eoStart">Einzeln</button><button class="btn primary" data-a="eoAGo" ${n ? '' : 'disabled'}>${n} übernehmen</button>`);
}

// ── Spielergespräche: Vorbereitung aus Training, Spiel und Entwicklung ──
const gsOf = pid => Store.all('talk').filter(x => x.player === pid).sort((a, b) => b.date.localeCompare(a.date));
const gsFaellig = () => players().map(p => ({ p, last: (gsOf(p.id)[0] || {}).date || '' })).filter(x => !x.last || D.diff(x.last, D.today()) > 42).sort((a, b) => a.last.localeCompare(b.last) || byName(a.p, b.p));
function gsDaten(pid) {
  const B = beteiligungData(), tr = B.tr, da = tr.filter(x => !x.ab.has(pid)).length, dp = devP(pid) || {}, lv = Object.entries(dp.lv || {}).filter(([k, v]) => v && DEVA[k]).sort((a, b) => b[1] - a[1]), t = D.today(), gs = Store.all('game').filter(g => !g.cancelled && g.date < t && (g.start11 || []).length); let min = 0, all = 0; for (const g of gs) { const r = minutesOf(g); min += r.mins[pid] || 0; all += r.len; }
  const n = Object.fromEntries(players().map(p => [p.id, 0])); for (const g of gs) { const r = minutesOf(g); for (const id in r.mins) if (id in n) n[id] += r.mins[id] || 0; }
  return { train: tr.length ? Math.round(da / tr.length * 100) : null, team: Math.round(B.avg * 100), stark: tr.filter(x => x.best.includes(pid)).length, impuls: tr.filter(x => x.push.includes(pid)).length, spiel: all ? Math.round(min / all * 100) : null, gut: lv.slice(0, 3), bau: devFocus(pid).slice(0, 3), lob: Store.all('game').filter(g => (g.lob || {})[pid]).sort(byDate).slice(-3).map(g => ({ g, t: g.lob[pid] })) };
}
function gsSheet(pid) {
  const p = Store.get(pid); if (!p) return; const x = gsDaten(pid), alt = gsOf(pid), la = alt[0], nm = p.short || p.name, z = (v, l, s = '') => `<div><small>${l}</small><b>${v}</b>${s ? `<em>${s}</em>` : ''}</div>`;
  const fr = ['Was klappt bei dir gerade richtig gut?', x.bau.length ? `Wie geht es dir mit ${DEVA[x.bau[0]].l}? Was hilft dir dabei?` : 'Woran möchtest du als Nächstes arbeiten?', x.spiel !== null && x.spiel < 40 ? 'Wie erlebst du deine Spielzeit gerade?' : 'Wo fühlst du dich auf dem Platz am wohlsten?', la && la.ziel ? `Letztes Mal: „${la.ziel}“. Wie lief es?` : 'Was brauchst du von uns Trainern?'];
  openForm({ title: 'Gespräch mit ' + nm, value: { date: D.today(), gut: '', ziel: '', wunsch: '', done: '' }, saveLabel: 'Speichern',
    top: `<div class="kp3 gsk">${z(x.train === null ? '–' : x.train + ' %', 'Training', x.train === null ? '' : `Team ${x.team} %`)}${z(x.spiel === null ? '–' : x.spiel + ' %', 'Spielzeit')}${z(x.stark + '×', 'stark', x.impuls ? `${x.impuls}× Impuls` : '')}</div>
      ${x.gut.length ? `<div class="sub">Stärken zum Loben</div><div>${x.gut.map(([k]) => `<span class="topicchip">${esc(DEVA[k].l)}</span>`).join('')}</div>` : ''}${x.lob.length ? `<div class="notq" style="margin-top:6px">${x.lob.map(q => `${esc(typeof q.t === 'string' ? q.t : (q.t || {}).t || '')} <small class="mute">(${esc(shortOpp(q.g.opponent))})</small>`).join('<br>')}</div>` : ''}
      ${x.bau.length ? `<div class="sub">Daran arbeiten wir</div><div>${x.bau.map(k => `<span class="topicchip">${esc(DEVA[k].l)}</span>`).join('')}</div>` : ''}
      <div style="margin-top:12px">${ipKarte(pid)}</div>${pmSpieler(pid)}<div class="sub">Fragen, die das Gespräch öffnen</div><ol class="exnum">${fr.map(q => `<li>${esc(q)}</li>`).join('')}</ol>
      <div class="tiny mute" style="margin:6px 0 12px">Zahlen sind nur für dich zur Vorbereitung. Nichts davon erscheint auf der Spieler-Seite.</div>`,
    fields: [{ k: 'date', l: 'Datum', t: 'date' }, { k: 'gut', l: 'Was er selbst sagt', t: 'textarea' }, { k: 'ziel', l: 'Vereinbarung bis zum nächsten Mal', ph: 'z. B. zweimal pro Woche schwacher Fuß' }, { k: 'wunsch', l: 'Wunsch an uns', ph: 'freiwillig' }, { k: 'done', l: 'Erinnerung zum Nachfragen', t: 'seg', opts: [['', 'keine'], ['14', '2 Wochen'], ['28', '4 Wochen'], ['42', '6 Wochen']] }],
    onSave: async v => { if (!v.gut && !v.ziel && !v.wunsch) return toast('Bitte mindestens ein Feld ausfüllen'); if (Store.put(uid('talk'), 'talk', { player: pid, date: v.date || D.today(), gut: v.gut || '', ziel: v.ziel || '', wunsch: v.wunsch || '' }) === false) return;
      if (+v.done) Store.put(uid('reminder'), 'reminder', { title: `Bei ${nm} nachfragen${v.ziel ? ': ' + v.ziel : ''}`, date: D.add(v.date || D.today(), +v.done), repeat: '', done: {}, created: D.today() }); await Sheet.close(); toast('Gespräch gespeichert'); render(); if ((ipDue(pid) || (ipAkt(pid) || {}).vor) && devP(pid)) { UI.ip = null; const x = ipAkt(pid); if (x && x.vor && !ipDue(pid)) { UI.ip = { ...x, ziel: v.ziel || x.ziel || '' }; return setTimeout(() => ipSheet(pid, true), 60); } if (!x) { UI.ip = ipNeu(pid); UI.ip.ziel = v.ziel || ''; } setTimeout(() => ipSheet(pid), 60); } } });
}
function viewGespraeche() {
  const l = players().map(p => ({ p, a: gsOf(p.id) })).sort((x, y) => ((x.a[0] || {}).date || '').localeCompare((y.a[0] || {}).date || '') || byName(x.p, y.p)), n = l.filter(x => x.a[0] && D.diff(x.a[0].date, D.today()) <= 42).length;
  return { title: 'Gespräche', back: true, html: `<div class="card"><div class="row"><b class="grow">${n} von ${l.length} in den letzten sechs Wochen</b></div><span class="prog" style="display:block;margin-top:8px"><i style="width:${l.length ? n / l.length * 100 : 0}%"></i></span></div>${sec('Wer ist dran?')}<div class="card list">${l.map(({ p, a }) => `<div class="li" data-a="gsPrep" data-id="${esc(p.id)}"><div class="grow"><div class="t">${esc(p.short || p.name)}</div><div class="s">${a[0] ? `${agoText(a[0].date)}${a[0].ziel ? ' · ' + esc(a[0].ziel) : ''}` : 'noch kein Gespräch'}</div></div>${icon('chev', 'chev')}</div>`).join('') || '<div class="empty">Noch keine Spieler im Kader.</div>'}</div>` };
}
const gsProfil = pid => { const l = gsOf(pid); return `<div class="dv-gh" style="margin-top:14px">Gespräche</div>${l.slice(0, 4).map(x => `<div class="notq" style="margin-bottom:6px"><b>${D.long(x.date)}</b>${[x.gut, x.ziel && 'Vereinbart: ' + x.ziel, x.wunsch && 'Wunsch: ' + x.wunsch].filter(Boolean).map(q => `<br>${esc(q)}`).join('')}</div>`).join('')}${ROLE === 'viewer' ? '' : `<button class="btn sm" data-a="gsPrep" data-id="${esc(pid)}">${icon('chat')} Gespräch vorbereiten</button>`}`; };
Object.assign(window.AX, {
  fkSet: el => { const g = Store.data(el.dataset.id), v = g.fokus === el.dataset.v ? '' : el.dataset.v; Store.patch(el.dataset.id, 'game', { fokus: v }); if (v === 'nein') toast('Kommt als Vorschlag für die nächste Woche'); render(); },
  vorabWeg: el => { const { week: k, day: d, id } = el.dataset, dd = (weekData(k).days || {})[d] || {}; setDay(k, +d, { vorab: (dd.vorab || []).filter(x => x !== id) }); render(); },
  vorabEdit: el => { const { week: k, day: d } = el.dataset, dd = (weekData(k).days || {})[d] || {}; openForm({ title: 'Wer fehlt?', value: { sel: dd.vorab || [] }, fields: [{ k: 'sel', t: 'multi', opts: players().map(p => ({ v: p.id, l: p.short || p.name })) }], onSave: async v => { setDay(k, +d, { vorab: v.sel }); await Sheet.close(); render(); } }); },
  nzTag: async el => { const { week: k, day: d } = el.dataset; await Sheet.close(); go('#/training/woche/' + k); setTimeout(() => dayPopup(k, d), 60); },
  gsPrep: el => ROLE === 'viewer' ? devPlayerView(el.dataset.id, 'training') : gsSheet(el.dataset.id),
  eoAlle: () => { UI.eoA = null; eoAlleSheet(); }, eoATog: el => { const S = UI.eoA, id = el.dataset.id; S.has(id) ? S.delete(id) : S.add(id); eoAlleSheet(); },
  eoAGo: async () => { const l = eoSicher().filter(x => UI.eoA.has(x.e.id)); l.forEach(({ e, v }) => Store.patch(e.id, 'exercise', { tphases: v.t, phases: v.p })); UI.eoA = null; await Sheet.close(); toast(`${cap(l.length, 'Übung', 'Übungen')} eingeordnet`); render(); },
});

// ── Seitenleiste am Laptop: die wichtigsten Seiten direkt ──
function sideX() {
  if (EMBED || !matchMedia('(min-width: 1000px)').matches) return ''; let n = 0; try { n = todoData().n; } catch (_) { }
  const b = (a, i, l, z) => `<button ${a}>${icon(i)}<span>${l}</span>${z ? `<i>${z}</i>` : ''}</button>`, g = (h, i, l, z) => b(`data-a="open" data-h="${h}"`, i, l, z);
  return `<div class="sidex"><small>Schnell</small>${b('data-a="snOpen"', 'bolt', 'Schnelleingabe')}${b('data-a="gSearch"', 'search', 'Suchen')}${b('data-a="todoSheet"', 'flag', 'Zu erledigen', n)}${g('#/training/plan', 'star', 'Woche planen')}</div>
    <div class="sidex"><small>Bereiche</small>${g('#/saison/spiele', 'spiele', 'Spiele')}${g('#/training/grundformen', 'board', 'Grundformen')}${g('#/mehr/lexikon', 'training', 'Lexikon')}${g('#/mehr/gespraeche', 'chat', 'Spielergespräche')}${g('#/mehr/weg', 'flag', 'Entwicklungspläne')}${g('#/mehr/werkstatt', 'bolt', 'Werkstatt')}${g('#/mehr/team', 'users', 'Trainerteam')}${g('#/mehr/taktik', 'board', 'Taktiktafel')}${g('#/mehr', 'mehr', 'Alles andere')}</div>`;
}
