'use strict';
/* Coaching-Werkstatt (Version 5.3), unter dem Wappen: Ballroll-Uhr, Versprechen, Wechselturnier, Lern-Tandems. Alles nur fürs Trainerteam, nichts davon geht auf die Spieler-Seite.
     week.days[d].ball  { r, s, u, max, n }  Sekunden: Ball rollt, Ansprache, Umbau, längste Ansprache; n = Zahl der Unterbrechungen
     promise:<id>       { player, t, on: 'start' | 'spiel' | 'tag', date, created, done }
     wtour:<id>         { date, size, ids: [Spieler], rounds: [{ f: [{ a: [], b: [], x, y }], sit: [] }] }  x/y fehlen = noch nicht gespielt */
window.AX = window.AX || {};
const wkFmt = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

// ── Ballroll-Uhr: läuft im Platz-Modus neben der Blockuhr mit. z = r (rollt) | s (Ansprache) | u (Umbau) ──
const Br = {
  neu: () => ({ z: 'r', t0: 0, r: 0, s: 0, u: 0, cur: 0, max: 0, n: 0 }),
  bank(S, now = Date.now()) { const b = S.br; if (!b || !b.t0) return; const d = Math.max(0, now - b.t0); b[b.z] += d; b.cur += d; b.t0 = now; if (b.z === 's') b.max = Math.max(b.max, b.cur); },
  an(S) { if (!S.br) S.br = this.neu(); S.br.t0 = Date.now(); },
  aus(S) { if (!S.br) return; this.bank(S); S.br.t0 = 0; },
  set(S, z) { if (!S.br) S.br = this.neu(); const b = S.br; this.bank(S); if (b.z === z) return;
    // Versehentlich angetippt: unter drei Sekunden zählt nicht als Unterbrechung
    if (b.z === 's' && b.cur < 3000) { b.s -= b.cur; b.r += b.cur; b.n--; if (b.max === b.cur) b.max = 0; }
    b.z = z; b.cur = 0; if (z === 's') b.n++; },
  // Neuer Block: erst Umbau, bis der Ball wieder rollt. Nur wenn die Uhr heute überhaupt benutzt wird
  block(S) { if (S.br && S.br.n > 0 && S.since) this.set(S, 'u'); },
  fertig(S) { const b = S.br; if (!b || !b.n) return null; const g = b.r + b.s + b.u; if (g < 3e5 || g > 144e5) return null; const q = k => Math.round(b[k] / 1000); return { r: q('r'), s: q('s'), u: q('u'), max: q('max'), n: b.n }; },
};
const brCur = b => (b.cur + (b.t0 ? Math.max(0, Date.now() - b.t0) : 0)) / 1000;
const brQ = b => Math.round(b.r / Math.max(1, b.r + b.s + b.u) * 100);
function brLeiste(S) {
  const b = S.br || Br.neu(), ruht = b.z !== 'r'; if ((!S.since && !b.n) || (!setting().bruhr && !b.n)) return '';
  return `<button class="brb ${ruht ? 'aus' : ''}" data-a="brTap" ${S.since ? '' : 'disabled'} aria-pressed="${ruht}"><i></i><span class="grow"><b>${ruht ? 'Ball rollt wieder' : 'Ich unterbreche'}</b><small>${ruht ? `${b.z === 'u' ? 'Umbau' : 'Ansprache'} · <u id="br-t">${wkFmt(brCur(b))}</u>` : b.n ? `Ball rollt zu ${brQ(b)} % · ${b.n}× unterbrochen` : 'Tippen, wenn du sprichst. Misst, wie lange der Ball rollt'}</small></span></button>`;
}
const brTick = S => { const e = $('#br-t'); if (e && S.br) { const c = brCur(S.br); e.textContent = wkFmt(c); e.closest('.brb').classList.toggle('lang', S.br.z === 's' && c >= 60); } };
const brUhrTog = () => canEdit('setting') ? `<button class="link" data-a="brUhr">${setting().bruhr ? 'Uhr im Platz-Modus ausblenden' : 'Lieber mit dem Handy am Platz messen'}</button>` : '';
const brZeile = dd => dd.ball && dd.ball.hand ? `<div class="sub"><span class="grow">Ball rollte ${Math.round(dd.ball.r / 60)} von ${Math.round((dd.ball.r + dd.ball.u) / 60)} Minuten</span></div>${brBalken(dd.ball)}` : dd.ball ? `<div class="sub"><span class="grow">Ball rollte ${brQ(dd.ball)} %</span></div>${brBalken(dd.ball)}<div class="tiny mute" style="margin-top:5px">${cap(dd.ball.n, 'Unterbrechung', 'Unterbrechungen')} · längste Ansprache ${wkFmt(dd.ball.max)} · Umbau ${wkFmt(dd.ball.u)}</div>` : '';
const brBalken = b => `<span class="brs" role="img" aria-label="Ball rollte ${brQ(b)} Prozent">${[['r', '#15803d'], ['s', '#ca8a04'], ['u', '#8b8fa3']].map(([k, c]) => `<i style="flex:${b[k]};background:${c}"></i>`).join('')}</span>`;
const brAlle = () => { const l = []; for (const w of Store.all('week')) { const k = w.id.slice(5); if (/^\d{4}-W\d\d$/.test(k)) for (const [d, x] of Object.entries(w.days || {})) if (x && x.ball) l.push({ k, d: +d, date: D.add(D.fromKey(k), d - 1), b: x.ball }); } return l.sort((a, b) => b.date.localeCompare(a.date)); };
function wkSpiegel() {
  const l = brAlle(); if (!l.length) return `<div class="card"><b>Wie lange rollt der Ball wirklich?</b><p class="small">Ohne Handy am Platz: Der Co-Trainer nimmt eine Stoppuhr. Ball rollt, Uhr läuft. Du redest oder ihr baut um, Uhr steht. Beim Nachtragen gibst du die eine Zahl ein.</p>${brUhrTog()}</div>`;
  const s = a => a.reduce((o, x) => { for (const k of ['r', 's', 'u']) o[k] += x.b[k]; return o; }, { r: 0, s: 0, u: 0 }), n5 = l.slice(0, 5), uhr = n5.filter(x => !x.b.hand), v5 = l.slice(5, 10), q = brQ(s(n5)), dif = v5.length >= 3 ? q - brQ(s(v5)) : 0;
  return `<div class="card"><div class="kp3"><div><small>Ball rollt</small><b>${q} %</b>${dif ? `<em>${dif > 0 ? '+' : '−'}${Math.abs(dif)} zu davor</em>` : ''}</div>${uhr.length ? `<div><small>Ø Stopps</small><b>${Math.round(uhr.reduce((a, x) => a + x.b.n, 0) / uhr.length)}</b></div><div><small>längste Ansprache</small><b>${wkFmt(Math.max(...uhr.map(x => x.b.max)))}</b></div>` : `<div><small>Minuten je Training</small><b>${Math.round(tcMittel(n5.map(x => x.b.r / 60)))}</b></div>`}</div><div class="tiny mute" style="margin-top:8px">${n5.length === 1 ? 'Letztes Training' : `Letzte ${n5.length} Trainings`}</div></div>
    <div class="card">${l.slice(0, 12).map(x => `<button class="brz" data-a="nzTag" data-week="${x.k}" data-day="${x.d}"><small>${D.wd(x.date)} ${D.short(x.date)}</small>${brBalken(x.b)}<b>${brQ(x.b)} %</b></button>`).join('')}<div class="legend" style="margin-top:9px"><span><span class="dot" style="background:#15803d"></span> Ball rollt</span><span><span class="dot" style="background:#ca8a04"></span> Ansprache</span><span><span class="dot" style="background:#8b8fa3"></span> ${uhr.length ? 'Umbau' : 'Ball ruht'}</span></div></div>${brUhrTog()}`;
}

// ── Versprechen: erinnern, wenn die Gelegenheit da ist ──
const PM_ON = { start: 'Startelf', spiel: 'Beim nächsten Spiel', tag: 'An einem Tag' };
// „Startelf“ löst sich selbst ein, sobald der Spieler in einem gespielten Spiel nach dem Versprechen von Beginn an dabei war
const pmDone = p => p.done || (p.on === 'start' && (Store.all('game').filter(g => !g.cancelled && g.date >= p.created && g.date < D.today() && (g.start11 || []).includes(p.player)).sort(byDate)[0] || {}).date) || '';
const pmOffen = () => Store.all('promise').filter(p => Store.items.has(p.player) && !pmDone(p)).sort((a, b) => (a.date || a.created).localeCompare(b.date || b.created));
const pmZeile = (p, z) => `<div class="li pmr">${check(!!pmDone(p), `${playerName(p.player)}: ${p.t}`, `data-a="pmTog" data-id="${esc(p.id)}"`, esc(pmDone(p) ? `eingelöst am ${D.short(pmDone(p))}` : z || (p.on === 'tag' && p.date ? `bis ${D.long(p.date)}` : PM_ON[p.on]) + ` · versprochen ${agoText(p.created)}`))}<button class="iconbtn" data-a="pmEdit" data-id="${esc(p.id)}" aria-label="Bearbeiten">${icon('edit')}</button></div>`;
function pmStartelf(g, on) { const l = pmOffen().filter(p => p.on !== 'tag' && !(g.out || []).includes(p.player)); return l.length && g.date >= D.today() ? `<div class="pmh">${icon('flag')}<span><b>Versprochen</b> ${l.map(p => `<em class="${p.on === 'start' && on.includes(p.player) ? 'ok' : ''}">${esc(playerName(p.player))}: ${esc(p.t)}${p.on === 'start' && on.includes(p.player) ? ' ✓' : ''}</em>`).join('')}</span></div>` : ''; }
const pmSpieler = pid => { const l = pmOffen().filter(p => p.player === pid); return l.length ? `<div class="sub">Du hast versprochen</div>${l.map(p => `<div class="notq" style="margin-bottom:6px">${esc(p.t)} · ${agoText(p.created)}</div>`).join('')}` : ''; };
// Für „Jetzt dran“: Startelf-Versprechen kurz vor dem Spiel, Versprechen mit Datum am Tag selbst
function pmJetzt() { const t = D.today(), g = nextGame(t), o = pmOffen(), a = o.find(p => p.on === 'tag' && p.date && p.date <= t); if (a) return { p: a, h: `data-a="open" data-h="#/mehr/werkstatt/versprechen"`, s: 'Heute fällig' };
  const b = g && D.diff(t, g.date) <= 3 && o.find(p => p.on !== 'tag' && !(g.out || []).includes(p.player) && !(p.on === 'start' && (g.start11 || []).includes(p.player))); return b ? { p: b, h: b.on === 'start' ? `data-a="pickStart" data-id="${esc(g.id)}"` : `data-a="open" data-h="#/mehr/werkstatt/versprechen"`, s: `Spiel gegen ${shortOpp(g.opponent)} ${relDay(g.date)}` } : null; }
function pmForm(x = {}) {
  openForm({ title: x.id ? 'Versprechen' : 'Neues Versprechen', value: { player: '', t: '', on: 'start', date: '', ...x },
    fields: [{ k: 'player', l: 'Wem?', t: 'select', opts: [['', 'Spieler wählen'], ...players().map(p => [p.id, p.short || p.name])] }, { k: 't', l: 'Was hast du zugesagt?', ph: 'z. B. Du startest im nächsten Spiel' }, { k: 'on', l: 'Woran soll ich dich wann erinnern?', t: 'seg', opts: [['start', 'Startelf'], ['spiel', 'Spiel'], ['tag', 'Datum']] }, { k: 'date', l: 'Datum (nur bei „Datum“)', t: 'date' }],
    onSave: async v => { if (!v.player || !(v.t || '').trim()) return toast('Bitte Spieler und Zusage eintragen'); if (v.on === 'tag' && !v.date) return toast('Bitte ein Datum wählen'); if (Store.put(x.id || uid('promise'), 'promise', { player: v.player, t: v.t.trim(), on: v.on, date: v.on === 'tag' ? v.date : '', created: x.created || D.today(), done: x.done || '' }) === false) return; await Sheet.close(); toast('Gemerkt'); render(); },
    onDelete: x.id ? async () => { if (!confirmDel('Versprechen')) return; Store.remove(x.id); await Sheet.close(); render(); } : null });
}
function wkVersprechen() {
  const o = pmOffen(), d = Store.all('promise').filter(p => Store.items.has(p.player) && pmDone(p)).sort((a, b) => pmDone(b).localeCompare(pmDone(a)));
  return `<button class="addbox" data-a="pmNew">${icon('plus')}<span><b>Versprechen festhalten</b><small>Geht auch in der Schnelleingabe: „${esc(snBsp())} versprochen: startet Samstag“</small></span></button>`
    + (o.length ? sec(`Offen · ${o.length}`) + `<div class="card list">${o.map(p => pmZeile(p)).join('')}</div>` : '<div class="empty">Kein offenes Versprechen.</div>') + (d.length ? `<details class="mlow"><summary>Gehalten · ${d.length}</summary><div class="card list">${d.slice(0, 20).map(p => pmZeile(p)).join('')}</div></details>` : '');
}

// ── Wechselturnier: jede Runde neue Teams ──
const wtMix = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const wtOk = f => Number.isInteger(f.x) && Number.isInteger(f.y);
// Neue Runde: Pausen gerecht verteilen, dann von vielen Zufallsrunden die mit den wenigsten Wiederholungen nehmen
function wtRunde(T) {
  const s = T.size, felder = Math.floor(T.ids.length / (2 * s)), pause = Object.fromEntries(T.ids.map(i => [i, 0])), mit = {}, geg = {}, key = (a, b) => a < b ? a + '|' + b : b + '|' + a; if (!felder) return null;
  for (const r of T.rounds) { r.sit.forEach(i => pause[i]++); for (const f of r.f) { for (const t of [f.a, f.b]) t.forEach((x, i) => t.slice(i + 1).forEach(y => { const k = key(x, y); mit[k] = (mit[k] || 0) + 1; })); f.a.forEach(x => f.b.forEach(y => { const k = key(x, y); geg[k] = (geg[k] || 0) + 1; })); } }
  const sit = wtMix(T.ids).sort((a, b) => pause[a] - pause[b]).slice(0, T.ids.length - felder * 2 * s), da = T.ids.filter(i => !sit.includes(i)); let best = null, bw = Infinity;
  for (let v = 0; v < 400 && bw > 0; v++) { const l = wtMix(da), f = []; let w = 0; for (let i = 0; i < felder; i++) f.push({ a: l.slice(i * 2 * s, i * 2 * s + s), b: l.slice(i * 2 * s + s, (i + 1) * 2 * s) });
    for (const q of f) { for (const t of [q.a, q.b]) t.forEach((x, i) => t.slice(i + 1).forEach(y => { w += 4 * (mit[key(x, y)] || 0) ** 2; })); q.a.forEach(x => q.b.forEach(y => { w += (geg[key(x, y)] || 0) ** 2; })); } if (w < bw) { bw = w; best = f; } }
  return { f: best, sit };
}
// Wert je Spieler: Tordifferenz seiner Teams, bereinigt um die Stärke der Mit- und Gegenspieler (Ausgleichsrechnung, höchstens ±4 je Spiel)
function wtWerte(T) {
  const G = T.rounds.flatMap(r => r.f).filter(wtOk).map(f => ({ a: f.a, b: f.b, d: Math.max(-4, Math.min(4, f.x - f.y)) })), v = Object.fromEntries(T.ids.map(i => [i, 0])), n = Object.fromEntries(T.ids.map(i => [i, 0])); G.forEach(g => [...g.a, ...g.b].forEach(i => n[i]++));
  for (let k = 0; k < 120; k++) for (const i of T.ids) { let z = 0; for (const g of G) { const A = g.a.includes(i); if (!A && !g.b.includes(i)) continue; const e = g.d - g.a.reduce((s, x) => s + v[x], 0) + g.b.reduce((s, x) => s + v[x], 0); z += A ? e + v[i] : v[i] - e; } v[i] = z / (n[i] + 2); }
  return T.ids.filter(i => n[i]).map(i => ({ i, v: v[i], n: n[i] })).sort((a, b) => b.v - a.v);
}
function wkTurnier() {
  const all = Store.all('wtour').sort((a, b) => (b.date + b.id).localeCompare(a.date + a.id)), T = UI.wtId && all.find(x => x.id === UI.wtId), nm = l => l.filter(i => Store.items.has(i)).map(i => esc(playerName(i))).join('<br>');
  if (!T) return `<button class="addbox" data-a="wtNew">${icon('plus')}<span><b>Neues Wechselturnier</b><small>Jede Runde neue Teams. Du trägst nur Ergebnisse ein und siehst, wer seine Teams besser macht</small></span></button>${all.length ? `<div class="card list">${all.map(x => `<div class="li" data-a="wtOpen" data-id="${esc(x.id)}"><div class="grow"><div class="t">${x.size} gegen ${x.size} · ${D.long(x.date)}</div><div class="s">${cap(x.rounds.length, 'Runde', 'Runden')} · ${x.ids.length} Spieler</div></div>${icon('chev', 'chev')}</div>`).join('')}</div>` : ''}`;
  const n = T.rounds.length, R = Math.max(0, Math.min(n - 1, UI.wtR ?? n - 1)), r = T.rounds[R], ro = ROLE === 'viewer', W = wtWerte(T), mx = Math.max(.5, ...W.map(x => Math.abs(x.v))), st = (i, s, v) => `<div class="wts"><button data-a="wtTor" data-f="${i}" data-s="${s}" data-d="-1" ${ro || !v ? 'disabled' : ''} aria-label="Tor zurück">−</button><b>${v ?? '–'}</b><button data-a="wtTor" data-f="${i}" data-s="${s}" data-d="1" ${ro ? 'disabled' : ''} aria-label="Tor dazu">+</button></div>`;
  return `<div class="row" style="margin:2px 0 10px"><button class="link" data-a="wtOpen" data-id="">Alle Turniere</button><span class="grow"></span>${ro ? '' : `<button class="link" data-a="wtDel">Löschen</button>`}</div><div class="wtnav"><button data-a="wtR" data-v="${R - 1}" ${R ? '' : 'disabled'} aria-label="Runde davor">${icon('left')}</button><b>Runde ${R + 1}<small>von ${n}</small></b><button data-a="wtR" data-v="${R + 1}" ${R < n - 1 ? '' : 'disabled'} aria-label="Runde danach">${icon('right')}</button></div>
    ${r.f.map((f, i) => `<div class="card wtf ${wtOk(f) ? 'ok' : ''}"><small>Feld ${i + 1}</small><div><p>${nm(f.a)}</p><div class="wtm">${st(i, 'x', f.x)}<i>:</i>${st(i, 'y', f.y)}</div><p>${nm(f.b)}</p></div></div>`).join('')}${r.sit.length ? `<div class="tiny mute" style="margin:0 4px 10px"><b>Pause:</b> ${r.sit.map(i => esc(playerName(i))).join(', ')}</div>` : ''}
    ${ro ? '' : `<button class="btn primary" style="width:100%;justify-content:center;min-height:50px" data-a="wtNext">${R < n - 1 ? 'Zur nächsten Runde' : 'Neue Runde auslosen'}</button>`}
    ${W.length ? `<details class="card wtw" ${UI.wtAus ? 'open' : ''} data-wtaus="1"><summary><span class="grow"><b>Wer macht seine Teams besser?</b><small>${n < 6 ? `Erst ${cap(n, 'Runde', 'Runden')}: noch viel Zufall, ab sechs wird es brauchbar` : 'Zweite Meinung zu deinem Auge, keine Note'}</small></span>${icon('chev', 'chev')}</summary>${W.map(x => `<div class="wtb"><span>${esc(playerName(x.i))}</span><i><u style="${x.v < 0 ? 'right' : 'left'}:50%;width:${Math.abs(x.v) / mx * 50}%;background:${x.v < 0 ? '#b4532a' : '#15803d'}"></u></i><small>${x.n} Sp.</small></div>`).join('')}<div class="tiny mute" style="margin-top:8px">Nur fürs Trainerteam. Mit- und Gegenspieler sind herausgerechnet.</div></details>` : ''}`;
}
function wtNeu() {
  const tr = trainingOn(D.today()), ab = tr ? [...new Set([...spAb(spTid(D.today())), ...(tr.dd.vorab || []), ...(tr.dd.absent || [])])] : [];
  openForm({ title: 'Wechselturnier', value: { size: '4', sel: players().map(p => p.id).filter(i => !ab.includes(i)) }, saveLabel: 'Auslosen', fields: [{ k: 'size', l: 'Teamgröße', t: 'seg', opts: [['2', '2 gegen 2'], ['3', '3 gegen 3'], ['4', '4 gegen 4'], ['5', '5 gegen 5']] }, { k: 'sel', l: 'Wer spielt mit?', t: 'multi', opts: players().map(p => ({ v: p.id, l: p.short || p.name })) }],
    onSave: async v => { const T = { date: D.today(), size: +v.size, ids: v.sel || [], rounds: [] }, r = wtRunde(T); if (!r) return toast(`Für ${v.size} gegen ${v.size} brauchst du mindestens ${2 * v.size} Spieler`); T.rounds.push(r); const id = uid('wtour'); if (Store.put(id, 'wtour', T) === false) return; UI.wtId = id; UI.wtR = 0; UI.wtAus = false; await Sheet.close(); render(); } });
}

// ── Lern-Tandems: die Stärke des einen ist die Baustelle des anderen ──
function tdPaare(salz = 0) {
  const ps = players(), lv = p => (devP(p.id) || {}).lv || {}, L = [], rnd = s => { let h = salz * 7919; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 9973; return h / 9973; };
  for (const p of ps) for (const { k, sev } of devBau(p.id)) for (const q of ps) { if (q.id === p.id || !DEVA[k]) continue; const a = lv(p)[k], b = lv(q)[k]; if (!b || b < 6 || a && b - a < 2) continue;
    const z = devFocus(q.id).find(x => (lv(p)[x] || 0) >= 6 && (lv(p)[x] || 0) - (lv(q)[x] || 5) >= 2); L.push({ p: p.id, q: q.id, k, z: z || '', s: (b - (a || 5)) + (sev === 'red' ? 2 : 0) + (z ? 4 : 0) + (pgroup(p) === pgroup(q) ? 1 : 0) + (salz ? rnd(p.id + q.id + k) * 5 : 0) }); }
  const weg = new Set(), o = []; for (const x of L.sort((a, b) => b.s - a.s)) if (!weg.has(x.p) && !weg.has(x.q)) { weg.add(x.p); weg.add(x.q); o.push(x); } return o;
}
const tdText = l => 'Tandems diese Woche\n' + l.map(x => `${playerName(x.p)} + ${playerName(x.q)}: ${[x.k, x.z].filter(Boolean).map(k => DEVA[k].l).join(' und ')}`).join('\n');
function wkTandems() {
  const l = tdPaare(UI.tdS || 0); if (!l.length) return `<div class="card"><b>Noch keine Paare möglich</b><p class="small">Dafür brauchen die Spieler Einstufungen und mindestens eine Baustelle aus dem Entwicklungs-Check.</p><button class="btn sm" data-a="open" data-h="#/kader">Zum Kader</button></div>`;
  return `<div class="tiny mute" style="margin:2px 4px 10px">Für Technikform, Aufwärmen oder Partneraufgaben. Im geteilten Text steht nur das Paar mit der Aufgabe, nicht, wer worin schwächer ist.</div><div class="card list">${l.map(x => `<div class="li tdr"><div class="grow"><div class="t">${esc(playerName(x.q))} <i>hilft</i> ${esc(playerName(x.p))}</div><div class="s">${esc(DEVA[x.k].l)}${x.z ? ` · umgekehrt: ${esc(DEVA[x.z].l)}` : ''}</div></div></div>`).join('')}</div><div class="row" style="gap:8px"><button class="btn grow" style="justify-content:center" data-a="tdNeu">Andere Paare</button><button class="btn primary grow" style="justify-content:center" data-a="tdShare">Teilen</button></div>`;
}

const WK_T = { spiegel: ['Ballzeit', wkSpiegel], versprechen: ['Zusagen', wkVersprechen], turnier: ['Turnier', wkTurnier], tandems: ['Tandems', wkTandems] };
function viewWerkstatt(sub) { const s = Object.hasOwn(WK_T, sub || '') ? sub : 'spiegel'; return { title: 'Werkstatt', back: true, html: `<div class="seg">${Object.entries(WK_T).map(([k, [l]]) => `<button class="${k === s ? 'on' : ''}" data-a="open" data-h="#/mehr/werkstatt/${k}">${l}</button>`).join('')}</div>${WK_T[s][1]()}` }; }
const wtCur = () => Store.data(UI.wtId);
Object.assign(window.AX, {
  brUhr: () => { Store.patch('setting:main', 'setting', { bruhr: !setting().bruhr }); render(); },
  brTap: () => { const S = Pz.s; if (!S.since) return; Br.set(S, (S.br || {}).z === 'r' || !S.br ? 's' : 'r'); if (navigator.vibrate) navigator.vibrate(25); Pz.save(); render(); },
  pmNew: () => pmForm(), pmEdit: el => pmForm(Store.get(el.dataset.id)),
  pmTog: el => { const p = Store.get(el.dataset.id); if (!p) return; if (!p.done && pmDone(p)) return toast('War in der Startelf – Versprechen gehalten'); Store.patch(p.id, 'promise', { done: p.done ? '' : D.today() }); render(); },
  wtNew: wtNeu, wtOpen: el => { UI.wtId = el.dataset.id; UI.wtR = undefined; UI.wtAus = false; render(); }, wtR: el => { UI.wtR = +el.dataset.v; render(); },
  wtTor: el => { const { f, s, d } = el.dataset, T = wtCur(), R = UI.wtR ?? T.rounds.length - 1; Store.patch(UI.wtId, 'wtour', { rounds: T.rounds.map((r, i) => i !== R ? r : { ...r, f: r.f.map((x, j) => j !== +f ? x : { ...x, x: x.x ?? 0, y: x.y ?? 0, [s]: Math.max(0, (x[s] ?? 0) + +d) }) }) }); render(); },
  wtNext: () => { const T = wtCur(), R = UI.wtR ?? T.rounds.length - 1; if (R < T.rounds.length - 1) { UI.wtR = R + 1; return render(); } const o = T.rounds[R].f.filter(f => !wtOk(f)).length, r = wtRunde(T); Store.patch(UI.wtId, 'wtour', { rounds: [...T.rounds, r] }); UI.wtR = R + 1; if (o) toast(`${cap(o, 'Ergebnis fehlt', 'Ergebnisse fehlen')} noch in Runde ${R + 1}`); render(); window.scrollTo(0, 0); },
  wtDel: () => { if (!confirmDel('Wechselturnier')) return; Store.remove(UI.wtId); UI.wtId = ''; render(); },
  tdNeu: () => { UI.tdS = (UI.tdS || 0) + 1; render(); }, tdShare: () => shareText(tdText(tdPaare(UI.tdS || 0))),
});
document.addEventListener('toggle', e => { if (e.target.dataset && e.target.dataset.wtaus) UI.wtAus = e.target.open; }, true);
