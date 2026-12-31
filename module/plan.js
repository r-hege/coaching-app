'use strict';
/* Wochenplaner (Version 5.0): schlägt eine ganze Trainingswoche vor – Schwerpunkt, Themen, Blöcke, Übungen, Minuten – und erklärt jede Wahl.
   Gespeichert wird erst mit „Übernehmen“. Schon geplante Blöcke bleiben, wie sie sind.
   Grundlagen: Aufbau „Beste Trainingseinheit“ (DFB, Trainingsphilosophie Deutschland: 15 Warm-up, 30 Spielblock, 15 Technik, 30 Spielblock);
   höhere Belastung drei bis vier Tage vor dem Spiel, weniger am Tag davor (Mikrozyklus-Studien im Nachwuchsfußball).
   setting:main.planBau = 'klassisch' | 'dfb' */
window.AX = window.AX || {};
const PL_BAU = { klassisch: [['akt', .17], ['uebung', .22], ['spiel', .33], ['abschluss', .28]], dfb: [['akt', .17], ['spiel', .33], ['uebung', .17], ['abschluss', .33]] };
const PL_BAUL = { klassisch: 'Klassisch', dfb: 'DFB' };
const plBau = () => PL_BAU[UI.plBau] ? UI.plBau : PL_BAU[setting().planBau] ? setting().planBau : 'klassisch';

// ── Schwerpunkt der Woche: gesetzt > letztes Spiel > was in der Saison zu kurz kam ──
function plFocus(key, ohne) {
  const w = weekData(key); if (!ohne && GP[w.phase] && w.phase !== 'FREI') return { ph: w.phase, why: 'von dir festgelegt', fix: true };
  const s = weekSuggest(key); if (s) return s;
  const mon = D.fromKey(key), ks = Store.all('week').map(x => x.id.slice(5)).filter(k => /^\d{4}-W\d\d$/.test(k) && D.fromKey(k) < mon && GP_MAIN.includes(weekData(k).phase)).sort(), n = {}; GP_MAIN.forEach(p => n[p] = 0); ks.forEach(k => n[weekData(k).phase]++);
  const last = p => { const i = ks.map(k => weekData(k).phase).lastIndexOf(p); return i < 0 ? -1 : i; };
  const ph = GP_MAIN.slice().sort((a, b) => n[a] - n[b] || last(a) - last(b))[0];
  return { ph, why: ks.length ? n[ph] ? `kam bisher nur in ${n[ph]} von ${ks.length} Wochen vor` : `war in ${ks.length} Wochen noch nie dran` : 'guter Einstieg' };
}
// ── Rolle des Tages: Abstand zum Spiel davor und danach ──
function plTag(date) {
  const l = Store.all('game').filter(g => !g.cancelled && !g.alt && Math.abs(D.diff(date, g.date)) <= 7), nx = l.filter(g => g.date >= date).sort(byDate)[0], pr = l.filter(g => g.date < date).sort(byDate).pop(), bis = nx ? D.diff(date, nx.date) : 99, seit = pr ? D.diff(pr.date, date) : 99;
  if (bis <= 1) return { k: 'frisch', l: 'Frisch bleiben', int: 1, s: bis ? 'morgen ist Spiel: kurze Aktionen, lange Pausen' : 'heute ist auch Spiel' };
  if (seit <= 1) return { k: 'ruhig', l: 'Ruhig rein', int: 0, s: 'gestern war Spiel: Technik statt Tempo' };
  if (bis === 2) return { k: 'mittel', l: 'Dosiert', int: 1, s: 'noch zwei Tage bis zum Spiel' };
  return { k: 'voll', l: 'Vollgas', int: 2, s: nx ? `noch ${bis} Tage bis zum Spiel: Zeit für die harte Einheit` : 'kein Spiel in der Nähe: Zeit für die harte Einheit' };
}
// ── Auswahl: eigene Übungen und Grundformen in einer Form ──
const plLv = x => ({ niedrig: 0, mittel: 1, hoch: 2 })[x] ?? 1;
function plPool() {
  const own = Store.all('exercise').map(e => { const g = eoVorschlag(e); return { id: e.id, own: !e.gf, e, name: exName(e), t: g.t, p: g.p, rate: +(e.tphases || []).length ? 0 : -.6, fit: n => Object.values(e.fit || {}).some(Boolean) ? (e.fit[n] || 0) : -1, int: e.intensity ? plLv(e.intensity) : -1, bau: e.bau || [], stars: +e.rating || 0 }; });
  const da = new Set(own.map(x => x.id));
  return [...own, ...GF.filter(g => !da.has(gfId(g.k))).map(g => { const f = gfFit(g); return { id: gfId(g.k), gf: g.k, own: false, name: g.n, t: [g.t], p: g.p, fit: n => f[n] || 0, int: plLv(g.int), bau: g.bau, stars: 0, th: g.th, rate: 0 }; })];
}
// Letzter Einsatz und Noten der Trainings je Übung
function plUsed(before) { const o = {}; for (const w of Store.all('week')) { const k = w.id.slice(5); if (!/^\d{4}-W\d\d$/.test(k)) continue; for (const [d, x] of Object.entries(w.days || {})) { if (!x || x.cancelled) continue; const dt = D.add(D.fromKey(k), d - 1); if (dt >= before) continue; for (const id of x.exercises || []) { const u = o[id] || (o[id] = { last: '', n: 0, r: [] }); u.n++; if (dt > u.last) u.last = dt; if (+x.rating) u.r.push(+x.rating); } } } return o; }
// Baustellen der Mannschaft: Merkmale, an denen gerade mehrere Spieler arbeiten
function plBaustellen() { const c = {}; for (const p of players()) for (const k of devFocus(p.id) || []) c[k] = (c[k] || 0) + 1; return c; }
function plRate(x, c) {
  const why = [], n = c.n, f = x.fit(n); let s = 0;
  if (!x.t.includes(c.k)) return null; if (f === 0) return null;
  const ph = c.ph;
  if (x.p.includes(ph)) { s += 5; why.push('trainiert ' + gpS(ph)); } else if (x.p.length && c.k !== 'akt') s -= x.gf === 'frei' ? 0 : 3; else if (x.p.length) s -= 1;
  if (f > 0) { s += [0, .4, 1.6, 2.6][f]; if (f === 3) why.push(`ideal für ${n}`); else if (f === 2) why.push(`gut für ${n}`); }
  const th = c.topic && (x.th ? x.th.test(c.topic.title) : c.tex.includes(x.id)); if (th) { s += 2.4; why.push('passt zum Thema'); }
  if (x.int >= 0) s -= Math.abs(x.int - c.tag.int) * 1.3;
  const u = c.used[x.id]; if (u && u.last) { const d = D.diff(u.last, c.date); s -= d < 10 ? 4 : d < 21 ? 1.6 : 0; if (u.r.length) { const q = u.r.reduce((a, b) => a + b, 0) / u.r.length; s += (q - 3) * .7; if (q >= 4) why.push(`lief zuletzt gut (${q.toFixed(1).replace('.', ',')})`); } if (d >= 21) why.push('zuletzt ' + (d > 60 ? 'vor Monaten' : `vor ${Math.round(d / 7)} Wochen`)); }
  const b = x.bau.filter(k => c.bau[k] >= 2); if (b.length) { const k = b.sort((p, q) => c.bau[q] - c.bau[p])[0]; s += Math.min(1.8, c.bau[k] * .3); why.push(`hilft ${c.bau[k]} Spielern: ${DEVA[k].l}`); }
  if (c.klausur && u && u.n) { s += 1.2; }
  { const n = c.nein && c.nein[x.id]; if (n >= 3) { s -= Math.min(4, n * .6); } }
  if (x.own) { s += 1.3; } s += x.stars * .3 + x.rate;
  return { x, s, why: why.slice(0, 3) };
}
// Themen: passend zum Schwerpunkt, am längsten nicht trainiert, gern eine gemeinsame Baustelle
function plThemen(ph, bau, sel, key) {
  const mit = mnThemen(key, ph);
  return Store.all('topic').filter(t => (t.phases || []).includes(ph) && !sel.includes(t.id)).map(t => { const L = topicLast(t.id), b = themaBau(t).reduce((s, k) => s + (bau[k] || 0), 0), ar = topicArea(t), m = mit(t); return { t, L, m: m ? m.y : '', s: (m ? m.p : 0) + (L.last ? Math.min(6, D.diff(L.last, D.today()) / 14) : 6) + Math.min(3, b * .5) + ({ mt: 2, gt: 1.6, it: .8, tech: .8 }[ar] || 0) + (topicCues(t).length ? .4 : 0) }; }).sort((a, b) => b.s - a.s || byOrder(a.t, b.t));
}
// Athletik als eigener Block: je Bereich drei Übungen aus der Athletik-Liste, am längsten nicht genutzt zuerst
function plAth(tag, used) {
  const G = new Map(); for (const a of Store.all('athletic').sort(byOrder)) { const k = a.cat + (a.sub ? ' · ' + a.sub : ''); if (!G.has(k)) G.set(k, []); G.get(k).push(a); }
  const rang = tag.int === 2 ? /sprung|antritt|richtung/i : tag.int === 0 ? /mobil|dehn/i : /antritt|richtung|kraft/i, last = {}; for (const w of Store.all('week')) for (const [d, x] of Object.entries(w.days || {})) for (const id of (x || {}).athletics || []) { const dt = D.add(D.fromKey(w.id.slice(5)), d - 1); if (dt > (last[id] || '')) last[id] = dt; }
  return [...G].filter(([k]) => !/laktazid|ausdauer/i.test(k)).map(([k, l]) => { const s = l.slice().sort((a, b) => (last[a.id] || '').localeCompare(last[b.id] || '')).slice(0, 3); return { x: { id: 'ath:' + k, name: k.split(' · ').pop(), ath: s.map(a => a.id), own: true, p: [], t: [] }, s: (rang.test(k) ? 5 : 0) - (s[0] && last[s[0].id] ? 1 : 0), why: [s.map(a => a.name).join(', ')] }; }).sort((a, b) => b.s - a.s);
}
const plMin = (dur, bau) => { const m = bau.map(([k, q]) => [k, Math.max(5, Math.round(dur * q / 5) * 5)]); let rest = dur - m.reduce((s, x) => s + x[1], 0); m[bau.findIndex(b => b[0] === 'spiel')][1] += rest; return m; };

// ── Vorschlag für die Woche bauen ──
function plBuild(key, only, ph0) {
  const w = weekData(key), mon = D.fromKey(key), F = ph0 ? { ph: ph0, why: 'von dir gewählt', mein: 1 } : plFocus(key), pool = plPool(), bau = plBaustellen(), used = plUsed(mon), taken = new Set(), sel = [], t = D.today();
  const ATH = F.ph === 'ATH' && Store.all('athletic').length, F2 = F.ph === 'ATH' ? plFocus(key, true) : F, athDa = new Set(); if (F2 !== F) F.why += ` · Spielformen dazu in ${GP[F2.ph].s}`;
  const PZ = pzWoche(F2.ph), alleTage = weekDays(key).filter(d => !((w.days || {})[d] || {}).cancelled);
  const P = { key, F, bau: plBau(), only: only || 0, days: [], sig: plSig(key), team: TEAM };
  const wd = weekDays(key).filter(d => !only || d === only);
  // Themen, die in der Woche schon feststehen, nicht noch einmal vorschlagen
  for (const d of weekDays(key)) for (const id of ((w.days || {})[d] || {}).topics || []) sel.push(id);
  for (const d of wd) {
    const dd = (w.days || {})[d] || {}, date = D.add(mon, d - 1); if (dd.cancelled || (date < t && !only) || dd.rating || (!only && isHoliday(date) && !(GP[w.phase] && w.phase !== 'FREI'))) continue;
    let tag = plTag(date); const vt = P.days[P.days.length - 1]; if (tag.k === 'voll' && vt && vt.tag.k === 'voll' && D.diff(vt.date, date) === 1) tag = { k: 'mittel', l: 'Dosiert', int: 1, s: 'gestern war schon die harte Einheit' }; if (w.klausur && tag.int > 1) tag = { k: 'mittel', l: 'Leichter', int: 1, s: 'Klausurwoche: Bekanntes, nichts Neues' };
    const ab = new Set([...spAb(spTid(date)), ...(dd.vorab || [])]).size, n = dd.players ? +dd.players : ab ? Math.max(6, players().length - ab) : dayPlayers(dd), alt = dayBlocks(dd), voll = b => (b.items || []).length || (b.k === 'video' && b.text);
    const has = (dd.topics || []).map(id => Store.get(id)).filter(Boolean)[0]; let topic = has, tl = null, thl = [];
    if (!has) { thl = plThemen(F2.ph, bau, sel, key); if (thl[0]) { topic = thl[0].t; tl = thl[0].L; sel.push(topic.id); } }
    const tex = topic ? topicExercises(topic).map(e => e.id) : [], fix = alt.filter(voll), dur = trainingDur(dd), frei = dur - fix.reduce((s, b) => s + blockMin(b), 0), plan = PL_BAU[P.bau].map(q => ATH && q[0] === 'uebung' ? ['ath', q[1]] : q).filter(([k]) => !fix.some(b => b.k === k));
    const q = plan.reduce((s, x) => s + x[1], 0) || 1, mins = plan.length && frei > 0 ? !fix.length ? plMin(dur, plan) : plan.map(([k, a]) => [k, Math.max(5, Math.round(frei * a / q / 5) * 5)]) : [];
    const D0 = { d, date, tag, n, on: true, dd, topic, topicFix: !!has, tl, thl: thl.slice(0, 12), ti: 0, fix, dur, blocks: [] }; { const i = alleTage.indexOf(d), n = alleTage.length; D0.schritt = n < 2 ? null : i === 0 ? ['Üben', 'Die Spielform verlangt es, ohne viel zu erklären'] : i === n - 1 ? ['Erinnern', 'Nur wiederholen, was die Woche schon geübt hat'] : ['Benennen', 'Jetzt klar ansagen, höchstens zwei Punkte']; D0.pz = dd.prinz ? pzFind(F2.ph, dd.prinz) : PZ.length ? PZ[Math.max(0, i) % PZ.length] : null; D0.pzl = PZ; }
    for (const [k, min] of mins) {
      const std = tag.k === 'frisch' && k === 'uebung', c = { k, n, ph: std ? 'STD' : F2.ph, topic, tex, tag, used, bau, date, klausur: !!w.klausur, nein: neinEx() };
      if (k === 'ath') { const l = plAth(tag).sort((a, b) => athDa.has(a.x.id) - athDa.has(b.x.id) || b.s - a.s); if (l[0]) athDa.add(l[0].x.id); D0.blocks.push({ k, min, l, i: 0 }); continue; }
      const l = pool.map(x => plRate(x, c)).filter(Boolean).map(q => { if (taken.has(q.x.id)) { q.s -= k === 'abschluss' ? 5 : 20; if (k === 'abschluss') q.why.push('wie diese Woche schon einmal'); } return q; }).sort((a, b) => b.s - a.s); if (l[0]) taken.add(l[0].x.id);
      if (std && l[0]) l[0].why.unshift('Standards vor dem Spiel');
      D0.blocks.push({ k, min, l: l.slice(0, 14), i: 0, std });
    }
    P.days.push(D0);
  }
  return P;
}
const athSheet = x => Sheet.open(x.name, `<div class="list">${x.ath.map(id => Store.get(id)).filter(Boolean).map(a => `<div class="li" data-a="athOpen" data-id="${esc(a.id)}"><div class="grow"><div class="t">${esc(a.name)}</div><div class="s">${esc([a.area, a.dist, a.reps].filter(Boolean).join(' · '))}</div></div>${icon('chev', 'chev')}</div>`).join('')}</div>`);
const plOrd = bau => PL_BAU[bau].flatMap(q => q[0] === 'uebung' ? ['ath', 'uebung'] : [q[0]]);
const plSum = x => x.blocks.reduce((s, b) => s + b.min, 0) + x.fix.reduce((s, b) => s + blockMin(b), 0);
const plPic = x => { const g = x.gf ? gfOf(x.gf) : x.e && x.e.gf ? gfOf(x.e.gf) : null, im = x.e && (x.e.imgs || [])[0]; return im ? Img.tag(im.t || im.p, 'plp') : g ? gfSvg(g, 'plp') : `<span class="plp leer">${icon('training')}</span>`; };
const plOffen = key => { const t = D.today(), w = weekData(key); return weekDays(key).filter(d => { const q = D.add(D.fromKey(key), d - 1); if (!phaseAt(q) || w.phase === 'FREI' || isHoliday(q) && !GP[w.phase]) return false; const dd = (w.days || {})[d] || {}; return !dd.cancelled && !dd.rating && D.add(D.fromKey(key), d - 1) >= t && !trainingPlanned(dd); }); };

// Erste Woche ab heute, in der noch etwas offen ist (höchstens zehn Wochen voraus)
const plNext = () => { const m = D.week(D.today()).monday; for (let i = 0; i < 10; i++) { const k = D.week(D.add(m, 7 * i)).key; if (plOffen(k).length) return k; } return D.week(D.today()).key; };
const plSig = key => TEAM + '|' + D.today() + '|' + players().length + '|' + JSON.stringify(weekData(key)) + mnSaetze(key).map(x => x.g.id + mnSig(x.g));   // hat sich die Woche oder das Team geändert, wird neu gerechnet
function planView(key, only) {
  if (!/^\d{4}-W\d\d$/.test(key || '')) key = plNext(); only = +only || 0;
  if (!UI.pl || UI.pl.key !== key || UI.pl.only !== only || UI.pl.sig !== plSig(key)) UI.pl = plBuild(key, only, UI.pl && UI.pl.key === key && UI.pl.team === TEAM && UI.pl.F.mein ? UI.pl.F.ph : '');
  const P = UI.pl, F = P.F, G0 = GP[F.ph], on = P.days.filter(x => x.on && x.blocks.length), kw = D.week(D.fromKey(key)).week;
  let h = `<div class="plh" style="--c:${G0.c}"><small>${only ? WD[only] : 'KW ' + kw} · Vorschlag</small><b><span class="phcode">${esc(G0.s)}</span> ${esc(G0.l)}</b><p>${esc(F.why)}${F.fix || F.mein ? '' : ' ' + wmBtn('phase', key)}</p>${mnKarte(key)}
    <div class="fgrp">${[...new Set([...GP_MAIN, 'STD', F.ph])].map(k => `<button class="chip ${k === F.ph ? 'on' : ''}" data-a="plPh" data-v="${k}">${esc(GP[k].s)}</button>`).join('')}<span class="grow"></span><button class="chip" data-a="plBau" title="Reihenfolge der Blöcke">${PL_BAUL[P.bau]} ⇄</button></div></div>`;
  if (!P.days.length) return { title: 'Wochenplaner', back: true, html: h + '<div class="empty">In dieser Woche ist nichts mehr zu planen.<br>Vergangene, bewertete und abgesagte Trainings bleiben, wie sie sind.</div>' };
  h += '<div class="plw">'; P.days.forEach((x, i) => {
    h += `<section class="pld ${x.on ? '' : 'off'}"><header><div class="grow"><b>${WD[x.d]}</b> <span>${D.short(x.date)}</span><small><i class="pltag ${x.tag.k}">${x.tag.l}</i>${esc(x.tag.s)}</small></div><button class="pltog" data-a="plTog" data-i="${i}" role="switch" aria-checked="${x.on}" aria-label="${WD[x.d]} mitplanen"><i></i></button></header>`;
    if (x.on) {
      h += `<div class="plm"><span>${x.n} Spieler</span><span>${plSum(x)} Min</span></div>${x.schritt ? `<div class="plst"><b>${x.schritt[0]}</b> ${x.schritt[1]}</div>` : ''}${x.pz ? `<div class="plpz">${pzZeile(x.pz)}${x.pzl.length > 1 ? `<button class="plsw" data-a="plPz" data-i="${i}" aria-label="Anderes Prinzip">⟳</button>` : ''}</div>` : ''}`;
      if (x.topic) h += `<div class="pltop"><button class="grow" data-a="topicOpen" data-id="${esc(x.topic.id)}"><small>Thema</small><b>${esc(x.topic.title)}</b><em>${x.topicFix ? 'von dir gewählt' : ((x.thl[x.ti] || {}).m ? esc(x.thl[x.ti].m) + ' · ' : '') + (x.tl && x.tl.last ? 'zuletzt ' + agoText(x.tl.last) : 'noch nie trainiert')}</em></button>${x.topicFix || x.thl.length < 2 ? '' : `<button class="plsw" data-a="plThema" data-i="${i}" aria-label="Anderes Thema">⟳</button>`}</div>`;
      const row = { fix: b => `<div class="plb fix" style="--bc:${tphOf(b.k).c}"><span class="pll">${esc(tphOf(b.k).l)}</span><div class="grow"><b>${esc(b.k === 'video' ? b.text : (b.items || []).map(it => { const e = Store.get(it.id); return e ? b.k === 'ath' ? e.name : exName(e) : ''; }).filter(Boolean).join(' · '))}</b><small>schon geplant, bleibt</small></div></div>`,
        neu: (b, j) => { const c = b.l[b.i]; return `<div class="plb" style="--bc:${tphOf(b.k).c}"><span class="pll">${esc(tphOf(b.k).l)}<i>${b.min}′</i></span>${c ? `<button class="plx" data-a="plShow" data-i="${i}" data-j="${j}">${plPic(c.x)}<span class="grow"><b>${esc(c.x.name)}</b><small>${esc(c.why.join(' · ') || 'passt zum Block')}</small>${c.x.own ? '' : '<em>Grundform</em>'}</span></button><button class="plsw" data-a="plSwap" data-i="${i}" data-j="${j}" aria-label="Andere Übung">⟳</button>` : `<div class="grow tiny mute">Nichts Passendes für ${x.n} Spieler gefunden</div>`}</div>`; } };
      const ord = plOrd(P.bau); [...x.fix.map(b => ({ k: b.k, h: row.fix(b) })), ...x.blocks.map((b, j) => ({ k: b.k, h: row.neu(b, j) }))].sort((a, b) => ord.indexOf(a.k) - ord.indexOf(b.k)).forEach(b => h += b.h);
    }
    h += '</section>';
  });
  h += '</div>';
  h += `<div class="plgo"><button class="btn primary" data-a="plTake" ${on.length ? '' : 'disabled'}>${only ? 'Training übernehmen' : `Woche übernehmen · ${cap(on.length, 'Training', 'Trainings')}`}</button></div>
    <details class="plq"><summary>Wie kommt der Vorschlag zustande?</summary><p><b>Schwerpunkt:</b> Zuerst zählt, was du festlegst. Sonst das letzte Spiel (Reflexion, Gegentore), sonst die Spielphase, die in der Saison zu kurz kam. Dein Satz aus dem Spiel legt ihn nie fest, er rückt nur passende Themen nach oben.</p><p><b>Übungen:</b> Schwerpunkt, Spielerzahl, Thema, Belastung des Tages, letzter Einsatz, Trainingsnoten und gemeinsame Baustellen der Spieler. Deine eigenen Übungen haben Vorrang.</p>${neinHtml()}<p><b>Aufbau „DFB“:</b> 15 Minuten Warm-up, 30 Spielblock, 15 Technik, 30 Spielblock, angelehnt an die „Beste Trainingseinheit“ (<a class="link" href="https://assets.dfb.de/uploads/000/301/137/original_trainingsphilosophie.pdf" target="_blank" rel="noopener">DFB, Trainingsphilosophie Deutschland</a>).</p><p><b>Belastung:</b> Mehr in der Wochenmitte, weniger am Tag vor dem Spiel. So verteilt sie sich auch in Studien mit Nachwuchsteams (<a class="link" href="https://pubmed.ncbi.nlm.nih.gov/33768776/" target="_blank" rel="noopener">Saisonstudie</a>, <a class="link" href="https://pmc.ncbi.nlm.nih.gov/articles/PMC8669933" target="_blank" rel="noopener">U17-Nationalteam</a>). Das ist eine Faustregel, kein Gesetz.</p><p><b>Lernschritt:</b> Erst üben lassen, dann benennen, am Ende nur erinnern. Das Prinzip des Tages ist das, was ihr im Spiel zuletzt am seltensten gesehen habt.</p></details>`;
  return { title: only ? WD[only] + ' planen' : 'Woche KW ' + kw, back: true, html: h };
}
function plSave() {
  const P = UI.pl, w = { ...weekData(P.key) }; w.days = { ...(w.days || {}) }; let nd = 0;
  const vor = weekData(D.week(D.add(D.fromKey(P.key), -7)).key).days || {};
  for (const x of P.days) { if (!x.on || !x.blocks.length) continue;
    const dd = w.days[x.d] || {}, alt = JSON.parse(JSON.stringify(dayBlocks(dd))), who = Object.fromEntries((vor[x.d]?.blocks || []).filter(b => b.who).map(b => [b.k, { who: b.who, co: b.co }]));
    const neu = x.blocks.map(b => { const c = b.l[b.i], o = alt.find(q => q.k === b.k) || {}; if (c && c.x.gf) gfTake(c.x.gf); return { ...(who[b.k] || {}), ...o, k: b.k, items: c ? c.x.ath ? c.x.ath.map((id, i) => ({ id, min: Math.floor(b.min / c.x.ath.length) + (i < b.min % c.x.ath.length ? 1 : 0) })) : [{ id: c.x.id, min: b.min }] : [] }; });
    const ord = PL_BAU[P.bau].map(q => q[0]), rest = alt.filter(b => !neu.some(q => q.k === b.k)), front = rest.filter(b => b.k === 'video' || !ord.includes(b.k) && alt.indexOf(b) === 0), blocks = [...front, ...[...neu, ...rest.filter(b => ord.includes(b.k))].sort((a, b) => ord.indexOf(a.k) - ord.indexOf(b.k)), ...rest.filter(b => !front.includes(b) && !ord.includes(b.k))];
    const ex = [], ath = []; for (const b of blocks) for (const it of b.items || []) (b.k === 'ath' ? ath : ex).push(it.id);
    w.days[x.d] = { ...dd, blocks, exercises: [...new Set(ex)], athletics: [...new Set(ath)], ...(x.topic && !x.topicFix ? { topics: [...(dd.topics || []), x.topic.id] } : {}), ...(x.n !== dayPlayers(dd) ? { players: x.n } : {}), ...(x.pz ? { prinz: x.pz[0] } : {}) }; nd++; }
  if (!w.phase || P.F.mein || (w.phase === 'FREI' && !P.only)) { w.phase = P.F.ph; delete w.phaseAuto; }
  Store.put('week:' + P.key, 'week', w); return nd;
}
// Kachel in der Trainingswoche und Knopf im Trainings-Pop-up
const plKarte = key => { const o = plOffen(key); return o.length ? `<button class="plcard" data-a="open" data-h="#/training/plan/${key}"><span class="plz">${icon('star')}</span><span class="grow"><b>Woche vorschlagen lassen</b><small>${cap(o.length, 'Training', 'Trainings')} noch offen · Themen, Übungen und Minuten in einem Schritt</small></span>${icon('chev', 'chev')}</button>` : ''; };
const plKnopf = (key, d, dd, date) => date >= D.today() && dayBlocks(dd).filter(b => b.k !== 'video' && b.k !== 'ath').some(b => !(b.items || []).length) ? `<button class="btn sm plk" data-a="plDay" data-week="${key}" data-day="${d}">${icon('star')} Ablauf vorschlagen</button>` : '';

Object.assign(window.AX, {
  plPh: el => { UI.pl = plBuild(UI.pl.key, UI.pl.only, el.dataset.v); render(); },
  plBau: () => { const v = plBau() === 'dfb' ? 'klassisch' : 'dfb'; UI.plBau = v; if (ROLE !== 'viewer') Store.put('setting:main', 'setting', { ...setting(), planBau: v }); const P = UI.pl; UI.pl = plBuild(P.key, P.only, P.F.mein ? P.F.ph : ''); render(); },
  plTog: el => { const x = UI.pl.days[+el.dataset.i]; x.on = !x.on; render(); },
  plSwap: el => { const b = UI.pl.days[+el.dataset.i].blocks[+el.dataset.j], q = b.l[b.i]; if (q && b.i === 0 && b.k !== 'ath' && canEdit('setting')) { const N = neinEx(); Store.put('setting:nein', 'setting', { ex: { ...N, [q.x.id]: (N[q.x.id] || 0) + 1 } }); } b.i = (b.i + 1) % b.l.length; render(); },
  plPz: el => { const x = UI.pl.days[+el.dataset.i], j = x.pzl.findIndex(q => q[0] === x.pz[0]); x.pz = x.pzl[(j + 1) % x.pzl.length]; render(); },
  plThema: el => { const x = UI.pl.days[+el.dataset.i]; x.ti = (x.ti + 1) % x.thl.length; x.topic = x.thl[x.ti].t; x.tl = x.thl[x.ti].L; render(); },
  plShow: el => { const b = UI.pl.days[+el.dataset.i].blocks[+el.dataset.j], x = b.l[b.i].x; if (x.ath) return athSheet(x); x.gf ? gfDetail(x.gf) : exerciseDetail(x.id); },
  plDay: async el => { const { week: k, day: d } = el.dataset; await Sheet.close(); UI.pl = null; go(`#/training/plan/${k}/${d}`); },
  plTake: () => { if (UI.pl.sig !== plSig(UI.pl.key)) { render(); return toast('Die Woche hat sich geändert. Hier ist der neue Vorschlag', 3500); } const k = UI.pl.key, only = UI.pl.only, n = plSave(); UI.pl = null; toast(only ? 'Training geplant' : `${cap(n, 'Training', 'Trainings')} geplant ✓`); go('#/training/woche/' + k); if (only) setTimeout(() => dayPopup(k, only), 60); },
});
