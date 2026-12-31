'use strict';
/* Aufträge und Beweis-Treppe (Version 5.5): schließt den Kreis vom Plan über Training und Spiel zurück zum Plan.
   Treppe je Baustelle: 1 allein · 2 gegen einen Gegner · 3 in der Spielform · 4 im Spiel. Gerechnet in tpStand(): Startstufe plus Belege des Trainers.
   Eine Stufe zählt ab zwei Belegen an zwei Tagen. Zweimal hintereinander „noch nicht“ senkt um eine. game.auft ist die Antwort des Spielers und verschiebt nichts.
   idp.satz = Wenn-dann-Satz fürs Spiel · idp.vor = Vorschlag, noch nicht mit dem Spieler besprochen · idp.tr { s, d } = früher von Hand gesetzte Stufe, bleibt der Ausgangspunkt
   week.days[d].tp { Spieler: 3 = in der Spielform gesehen | 0 = beobachtet, noch nicht } · game.auft { Spieler: 'ja' | 'teils' | 'nein' }
   Nur Trainerteam. Was ein Spieler bekommt, ist immer nur sein eigener Auftrag. */
window.AX = window.AX || {};

const WENN = {
  fs: 'Wenn ich freie Sicht habe, dann spiele ich scharf durch die Linie.', wf: 'Wenn der Ball auf meiner schwachen Seite kommt, dann spiele ich ihn auch mit dem schwachen Fuß.', sp: 'Wenn ich passe, dann in den Fuß, der weg vom Gegner ist.', lp: 'Wenn auf einer Seite alles eng ist, dann verlagere ich auf die andere.',
  ctrl: 'Wenn der Ball kommt, dann geht mein erster Kontakt in den freien Raum.', vis: 'Wenn der Pass zum Nachbarn unterwegs ist, dann schaue ich über die Schulter.', posb: 'Wenn mein Mitspieler den Ball annimmt, dann bin ich schon anspielbar.', posn: 'Wenn der Gegner quer spielt, dann schiebe ich sofort mit.',
  mark: 'Wenn der Ball auf der anderen Seite ist, dann suche ich zuerst meinen Gegenspieler.', tack: 'Wenn der Gegner den Ball weit vorlegt, dann greife ich zu.', d1: 'Wenn ein Gegner auf mich zudribbelt, dann stelle ich mich seitlich und lenke ihn nach außen.', o1: 'Wenn nur noch einer vor mir ist, dann gehe ich ins Dribbling.',
  fin: 'Wenn ich im Strafraum an den Ball komme, dann schieße ich nach höchstens zwei Kontakten.', dist: 'Wenn vor dem Strafraum keiner angreift, dann schieße ich.', acc: 'Wenn der Ball frei ist, dann mache ich drei schnelle, kurze Schritte.', spd: 'Wenn wir den Ball gewinnen, dann sprinte ich in die Tiefe.',
  react: 'Wenn ich den Ball verliere, dann gehe ich sofort drei Schritte zum Ball.', mob: 'Wenn ich verteidige, dann gehe ich tief in die Knie.', eff: 'Wenn ein Mitspieler überspielt wird, dann laufe ich für ihn mit.', conc: 'Wenn das Spiel unterbrochen ist, dann schaue ich, wo mein Gegenspieler steht.',
  str: 'Wenn ein Gegner Druck macht, dann stelle ich meinen Körper zwischen ihn und den Ball.', end: 'Wenn meine Beine schwer werden, dann laufe ich den nächsten Weg trotzdem.', lead: 'Wenn wir ein Tor kassieren, dann hole ich die anderen zusammen.', com: 'Wenn mein Mitspieler den Ball bekommt, dann rufe ich „Zeit“ oder „Hintermann“.',
  dec: 'Wenn wir einer mehr sind, dann spiele ich den einfachen Pass.', learn: 'Wenn der Trainer mir etwas sagt, dann probiere ich es bei der nächsten Aktion.', mut: 'Wenn mir etwas misslingt, dann fordere ich sofort den nächsten Ball.', nerv: 'Wenn ich nervös werde, dann atme ich einmal lang aus.',
  kick: 'Wenn ich abschlage, dann suche ich mir vorher ein Ziel aus.', throw: 'Wenn ich den Ball fange, dann geht mein erster Blick nach vorn.', high: 'Wenn die Flanke in den Fünfmeterraum kommt, dann rufe ich laut und gehe hin.', refl: 'Wenn der Gegner ausholt, dann stehe ich still und habe die Hände vorn.',
  gk1: 'Wenn einer allein auf mich zukommt, dann gehe ich raus und bleibe lange stehen.', drib: 'Wenn keiner mich angreift, dann laufe ich mit dem Ball an, bis einer kommt.', anti: 'Wenn wir hoch stehen, dann stehe ich vor meinem Strafraum.' };

const AFC = { ja: '#15803d', teils: '#a16207', nein: '#c0392f' };
// ── Beweis-Treppe ──
const TP = [['Allein', 'ohne Gegner sauber'], ['Gegner', 'gegen einen Gegner'], ['Spielform', 'im Training unter Druck'], ['Spiel', 'im Wettkampf']];
// Alle Beobachtungen des Trainers, älteste zuerst: { d: Datum, s: Stufe }, s 0 = angeschaut, auf Stufe n noch nicht gesehen
const TPC = { t: 0, l: null, get() { const n = performance.now(); if (!this.l || n - this.t > 80 || n < this.t) { this.t = n; this.l = {}; const add = (id, d, s, n) => (this.l[id] ||= []).push(s ? { d, s } : { d, s, n });
  for (const w of Store.all('week')) for (const [d, dd] of Object.entries(w.days || {})) if (dd && dd.tp) { const dt = D.add(D.fromKey(w.id.replace(/^.*week:/, '')), d - 1); for (const id in dd.tp) add(id, dt, +dd.tp[id] || 0, 3); }
  for (const g of Store.all('game')) if (g.auftT && !g.cancelled) for (const id in g.auftT) add(id, g.date, 4);
  for (const id in this.l) this.l[id].sort((a, b) => a.d.localeCompare(b.d)); } return this.l; }, leer() { this.l = null; } };
// Belege gehören zu genau einem Plan und einer Baustelle: Endet am selben Tag der alte Plan, zählt der Tag noch für den alten
function tpBel(pid, x) {
  const start = tpStarts(x), geteilt = ipOf(pid).some(y => y.id !== x.id && y.fazit && y.ende === x.date), tr = x.tr && !start.length ? x.tr.d : '', ab = d => d >= x.date && !(geteilt && d === x.date) && !(x.fazit && x.ende && d > x.ende);
  return [...(TPC.get()[pid] || []).filter(e => ab(e.d) && !(x.tr && !x.tr.s && e.d <= x.tr.d)), ...(x.beo || []).filter(e => e.ba === x.ba)].filter(e => !tr || e.d > tr).sort((a, b) => a.d.localeCompare(b.d));
}
// Stand der Treppe: { s: heute, start: Startstufe oder null, off: { Stufe: Tage gesehen }, runter: { von, auf, d }, n: Beobachtungen }
function tpStand(pid, x) {
  const st = tpStarts(x), bel = tpBel(pid, x), start = st.length ? Math.min(...st.map(e => e.s)) : null, d0 = st.length ? st[0].d : '';
  let s = start ?? (x.tr ? x.tr.s : 0), off = {}, nein = [], runter = null; const tage = {}; for (const e of bel) if (e.d > d0) (tage[e.d] ||= []).push(e);
  for (const d of Object.keys(tage).sort()) {
    const hoch = Math.max(...tage[d].map(e => e.s)), nicht = tage[d].filter(e => !e.s && s && s >= e.n);
    if (hoch > s) { for (let k = s + 1; k <= hoch; k++) off[k] = (off[k] || 0) + 1; while (off[s + 1] >= 2) { delete off[++s]; runter = null; } nein = []; }
    else if (hoch && hoch === s) nein = [];
    else if (nicht.length) { nein.push(d); if (nein.length >= 2) { runter = { von: s, auf: s - 1, d: nein }; s--; off = {}; nein = []; } }
  }
  return { s, start, off, runter, n: bel.length, st };
}
const tpStufe = (pid, x) => tpStand(pid, x).s;
// Was der Spieler selbst sagt, steht daneben und verschiebt nichts
const tpSelbst = (pid, x) => Store.all('game').filter(g => !g.cancelled && g.auft && g.auft[pid] === 'ja' && g.date >= x.date && !(x.fazit && x.ende && g.date > x.ende)).length;
function tpNext(x, s) { const k = (thVon(x.ba) || {}).k, U = IVU[k] || IVU.kontakt; return [`Allein und sauber. ${x.heim}`, `Gegen einen Gegner, am besten im Individualfenster: ${U[0]}`, `In der Spielform: ${x.train}`, `Im Spiel: ${x.spiel}`, 'Im Spiel gesehen. Werte den Plan aus und nimm die nächste Baustelle.'][s]; }
// Was bis zum Umstieg auf der Treppe stand (alte Regel: höchster Beleg zählte, auch die Antwort des Spielers).
// Nur zum Anzeigen, gespeichert oder umgerechnet wird nichts. Späteres zählt hier nicht mit
const TP_UMSTIEG = '2027-01-01';
function tpFrueher(pid, x) {
  const ab = d => d >= x.date && d < TP_UMSTIEG && !(x.tr && d <= x.tr.d) && !(x.fazit && x.ende && d > x.ende); let s = x.tr ? x.tr.s : 0;
  for (const w of Store.all('week')) for (const [d, dd] of Object.entries(w.days || {})) if (dd && dd.tp && ab(D.add(D.fromKey(w.id.replace(/^.*week:/, '')), d - 1))) s = Math.max(s, +dd.tp[pid] || 0);
  return Store.all('game').some(g => !g.cancelled && ((g.auft && g.auft[pid] === 'ja') || (g.auftT && g.auftT[pid])) && ab(g.date)) ? 4 : s;
}
// Der alte Stand bleibt gestrichelt stehen, bis ein Trainer neu urteilt (Startstufe, gesenkt oder „nicht gesehen“)
const tpAlt = (pid, x, S) => { if (S.start !== null || S.runter || (x.beo || []).some(e => e.ba === x.ba && !e.s)) return 0; const a = tpFrueher(pid, x); return a > S.s ? a : 0; };
const tpBox = (p, x) => {
  const S = tpStand(p.id, x), s = S.s, t = D.today(), nur = ROLE === 'viewer' || !!x.fazit, heute = (x.beo || []).filter(e => e.ba === x.ba && e.d === t), id = esc(x.id), selbst = tpSelbst(p.id, x), alt = tpAlt(p.id, x, S), ja = heute.some(e => e.s === alt);
  return `<div class="sub">Wo klappt „${esc(DEVA[x.ba]?.l || '')}“ schon?</div><div class="tps">${TP.map(([l, w], i) => { const k = i + 1, h = heute.some(e => e.s === k); return `<button class="${i < s ? 'ok' : [i === s && 'nx', i < alt && 'alt'].filter(Boolean).join(' ')}" ${nur ? 'disabled' : `data-a="tpSet" data-id="${id}" data-s="${k}"`} aria-pressed="${h}" aria-label="${l}: ${w}${i < s ? ', geschafft' : S.off[k] ? ', einmal gesehen' : ''}">${i < s ? '✓' : S.off[k] ? `<em>${S.off[k]} von 2</em>` : k}<span>${l}</span></button>`; }).join('')}</div>
    ${alt ? `<p class="tpn">Bisher <b>${alt}</b>, noch nicht zweimal gesehen.${nur ? '' : ` <button class="btn sm" data-a="tpSet" data-id="${id}" data-s="${alt}" aria-pressed="${ja}">${ja ? '✓ Heute bestätigt' : 'Stimmt noch'}</button>`}</p>` : ''}
    ${S.start === null ? nur ? '' : `<button class="btn sm tpst" data-a="stOpen" data-id="${esc(p.id)}">Startstufe eintragen</button>` : `<p class="tpn">Start <b>${S.start}</b> am ${D.short(S.st[0].d)} (${S.st.map(e => esc(stName(e.who))).join(', ')}) · heute <b>${s}</b>${!nur && S.st.length < 2 && coaches().length > 1 && D.diff(S.st[0].d, t) <= TPS_TAGE ? ` <button class="link" data-a="stOpen" data-id="${esc(p.id)}">Zweite Einschätzung</button>` : ''}</p>`}
    ${S.runter ? `<p class="tpn">Von ${S.runter.von} auf ${S.runter.auf}: am ${S.runter.d.map(d => D.short(d)).join(' und ')} nicht mehr zu sehen.</p>` : ''}
    ${nur ? '' : `<p class="tpn mute">Heute gesehen? Stufe antippen. Zwei Tage, dann zählt sie.${s ? ` <button class="link" data-a="tpNein" data-id="${id}" aria-pressed="${heute.some(e => !e.s)}">${heute.some(e => !e.s) ? '✓ Stufe ' + (heute.find(e => !e.s).n) + ' heute nicht gesehen' : `Stufe ${s} heute nicht gesehen`}</button>` : ''}</p>`}
    <p class="tpn"><b>Als Nächstes:</b> ${esc(tpNext(x, s))} <span class="mute">${S.n < 2 ? 'Noch zu wenig gesehen.' : `${S.n} Beobachtungen bisher.`}${selbst ? ` Er selbst sagt: ${selbst}× im Spiel geklappt.` : ''}</span></p>`; };

// ── Ursachen-Kette: Was steckt oft hinter einer Baustelle? ──
const KETTE = { wf: ['ctrl', 'mob'], sp: ['vis', 'posb', 'ctrl'], lp: ['fs', 'vis'], ctrl: ['vis', 'posb'], fin: ['ctrl', 'nerv', 'fs'], dist: ['fs', 'mut'], o1: ['mut', 'acc', 'ctrl'], d1: ['posn', 'mob', 'acc'], tack: ['d1', 'posn'], mark: ['posn', 'conc'], posb: ['vis', 'dec'], posn: ['vis', 'conc'], dec: ['vis', 'ctrl'], vis: ['conc'], spd: ['acc', 'str'], acc: ['str', 'react'], react: ['conc', 'eff'], mut: ['nerv'], com: ['vis', 'mut'], lead: ['com', 'mut'], conc: ['end'], str: ['mob'],
  high: ['anti', 'com', 'mut'], gk1: ['anti', 'mut'], refl: ['anti', 'react'], kick: ['fs'], throw: ['vis'], drib: ['mut', 'fs'], anti: ['vis', 'conc'] };
const ketteVon = (pid, ba) => { const lv = (devP(pid) || {}).lv || {}; return (KETTE[ba] || []).filter(k => devK(pid).includes(k) && AUFTRAG[k] && (!lv[k] || !lv[ba] || lv[k] <= lv[ba] + 1)); };
const ketteBox = S => { const l = ketteVon(S.player, S.ba); return l.length ? `<div class="ktt"><span>Steckt etwas anderes dahinter?</span><div class="att-chips">${l.map(k => `<button class="attc pk" data-a="ipSet" data-k="ba" data-v="${k}">${esc(DEVA[k].l)}</button>`).join('')}</div>${akVersuch(l)}</div>` : ''; };

// ── Spiel-Labor: jedes Testspiel hat eine Frage, die wichtiger ist als das Ergebnis. game.frage, game.antw 'ja' | 'teils' | 'nein', game.antwT ──
const FRAGEN = { EBB: ['Können wir unter Druck flach von hinten aufbauen?', 'Finden wir den freien Spieler zwischen den Linien?'], GBB: ['Lenken wir den Gegner gemeinsam nach außen?', 'Bleiben unsere Abstände auch nach 20 Minuten eng?'], UBG: ['Spielen wir nach Ballgewinn sofort nach vorn?', 'Kommen wir in zehn Sekunden zum Abschluss?'], UBV: ['Jagen wir nach Ballverlust alle sofort los?', 'Sind wir abgesichert, wenn wir angreifen?'], STD: ['Kommen wir nach Ecken zum Abschluss?'] };
function frageKarte(g) {
  if (g.type !== 'Test' || g.cancelled || g.tentative) return ''; const past = g.date < D.today() || hasRes(g), id = esc(g.id); if (!g.frage && past) return '';
  const ph = weekData(D.week(g.date).key).phase, vor = [...(FRAGEN[ph] || []), ...Object.entries(FRAGEN).filter(([k]) => k !== ph).map(([, l]) => l[0])].slice(0, 5);
  return sec('Frage des Spiels', g.frage ? `<button class="link" data-a="frEdit" data-id="${id}">Ändern</button>` : inf('Ein Testspiel ist ein Versuch. Leg vorher eine Frage fest, danach beantwortest du nur diese eine.')) + (g.frage ? `<div class="card frk"><b>${esc(g.frage)}</b>${past ? `<div class="ipq">${Object.entries({ ja: 'Ja', teils: 'Teilweise', nein: 'Noch nicht' }).map(([k, l]) => `<button class="${g.antw === k ? 'on' : ''}" style="--c:${AFC[k]}" data-a="frAntw" data-id="${id}" data-v="${k}" aria-pressed="${g.antw === k}">${l}</button>`).join('')}</div>${g.antwT ? `<p>${esc(g.antwT)}</p>` : ''}` : '<p>Sag sie den Jungs vor dem Spiel. Danach zählt die Antwort mehr als das Ergebnis.</p>'}</div>` : `<div class="card frk">${vor.map(f => `<button data-a="frSet" data-id="${id}" data-v="${esc(f)}">${esc(f)}</button>`).join('')}<button class="link" data-a="frEdit" data-id="${id}">Eigene Frage</button></div>`);
}

// ── Aufträge zum Spiel ──
const aufIds = g => (g.squad || []).filter(id => Store.items.has(id)).map(id => ({ id, x: ipOf(id).find(x => x.date <= g.date && (!x.fazit || (x.ende || '') >= g.date)) })).filter(o => o.x);
const aufZahl = g => { const l = aufIds(g); return { n: l.length, ok: l.filter(o => (g.auft || {})[o.id]).length }; };
const aufText = (g, id, x) => `Hi ${playerName(id)}, dein Auftrag für ${D.wd(g.date)} gegen ${shortOpp(g.opponent)}:\n\n🎯 ${x.spiel}${x.satz ? `\n\n💬 Dein Satz: ${x.satz}` : ''}\n\n💪 Und zeig deine Stärke: ${DEVA[x.st].l}`;
function aufListe(g) {
  const past = g.date < D.today() || hasRes(g), l = aufIds(g), A = g.auft || {}; if (!l.length) return '';
  return `<div class="card auf">${l.map(({ id, x }) => `<section><div class="row"><b class="grow">${esc(playerName(id))}</b>${past ? '' : `<button class="iconbtn" data-a="aufTeilen" data-id="${esc(g.id)}" data-p="${esc(id)}" aria-label="${esc(playerName(id))} den Auftrag schicken">${icon('chat')}</button>`}</div><p>${esc(x.spiel)}</p>${past ? `<div class="ipq">${Object.entries(FOK).map(([k, [n]]) => `<button class="${A[id] === k ? 'on' : ''}" style="--c:${AFC[k]}" data-a="aufSet" data-id="${esc(g.id)}" data-p="${esc(id)}" data-v="${k}" aria-pressed="${A[id] === k}">${n}</button>`).join('')}</div><button class="attc pk ${(g.auftT || {})[id] ? 'on' : ''} aufs" data-a="aufSelbst" data-id="${esc(g.id)}" data-p="${esc(id)}" aria-pressed="${!!(g.auftT || {})[id]}">Ich habe es selbst gesehen</button>` : ''}</section>`).join('')}</div>`;
}
function aufSpiel(g) { if (g.cancelled || g.tentative || g.date > D.add(D.today(), 6) || g.date < D.add(D.today(), -21)) return ''; const h = aufListe(g); if (!h) return ''; const Z = aufZahl(g), past = g.date < D.today() || hasRes(g);
  return sec('Aufträge der Spieler', inf(past ? 'Frag jeden kurz: Hat dein Auftrag geklappt? Seine Antwort steht nur daneben. Auf der Treppe zählt, was du selbst gesehen hast, an zwei Tagen.' : 'Jeder hat genau einen Auftrag aus seinem Entwicklungsplan. Die Sprechblase schickt ihm nur seinen eigenen.')) + `<details class="gtd aufd" ${UI.aufAuf === g.id ? 'open' : ''}><summary data-a="aufAuf" data-id="${esc(g.id)}"><span class="grow"><b>${past ? `${Z.ok} von ${Z.n} gefragt` : `${cap(Z.n, 'Spieler hat', 'Spieler haben')} einen Auftrag`}</b></span>${icon('chev', 'chev')}</summary>${h}</details>`; }
const aufSheet = id => { const g = Store.get(id), Z = aufZahl(g); UI.auf = id; Sheet.open('Aufträge im Spiel', `<div class="small mute" style="margin-bottom:10px">${esc(shortOpp(g.opponent))}, ${D.long(g.date)}. ${Z.ok} von ${Z.n} gefragt. Wen du nicht gefragt hast, lässt du offen.</div>${aufListe(g)}`, '<button class="btn primary" data-a="closeSheet">Fertig</button>'); };

// ── Im Training: drei Spieler im Blick. week.days[d].teams.bl hält sie fest, sobald es den Trainingszettel gibt: Papier und Platz-Modus zeigen dieselben ──
// week.days[d].blick { f: [Spieler] } = die Namen auf dem zuletzt gedruckten oder geteilten Zettel. Sie gelten fürs Übertragen, auch wenn danach noch jemand ab- oder zusagt
const blickListe = dd => (dd.blick || {}).f || (dd.teams || {}).bl || [];
// Welche Merkmale üben die Übungen und Themen dieses Tages?
const blickBau = dd => new Set([...dayBlocks(dd).flatMap(b => (b.items || []).map(it => Store.get(it.id)).filter(Boolean)).flatMap(e => e.bau || (gfOf(e.gf) || {}).bau || []), ...(dd.topics || []).map(id => Store.get(id)).filter(Boolean).flatMap(themaBau)]);
// Ein Platz für den am längsten nicht Gesehenen, zwei für Jungs, deren Plan zum Training passt (aus den neun am längsten nicht Gesehenen). Fällt vorher einer aus, rückt einer nach
function blickIds(key, d) {
  const t = D.add(D.fromKey(key), d - 1), dd = ((weekData(key).days || {})[d]) || {}, bl = blickListe(dd), da = new Set(ivDa(key, d)), B = blickBau(dd), plan = {};
  // Wer schon auf einem anderen Zettel steht, der noch nicht übertragen ist, kommt hinten dran
  for (const w of Store.all('week')) for (const [n, x] of Object.entries(w.days || {})) { const l = x && !x.att ? blickListe(x) : [], q = l.length ? D.add(D.fromKey(w.id.replace(/^.*week:/, '')), n - 1) : ''; if (q && q !== t && q >= D.today()) for (const id of l) plan[id] = q; }
  const letzt = id => plan[id] || (TPC.get()[id] || []).filter(e => e.d < t).map(e => e.d).pop() || '';
  const L = players().filter(p => da.has(p.id) && ipAkt(p.id) && ipAkt(p.id).date <= t).sort((a, b) => letzt(a.id).localeCompare(letzt(b.id)) || ipAkt(a.id).date.localeCompare(ipAkt(b.id).date) || byName(a, b)).map(p => p.id), o = bl.filter(id => L.includes(id));
  if (bl.length && (dd.att || t < D.today())) return o; const dazu = l => { for (const id of l) if (o.length < 3 && !o.includes(id)) o.push(id); }, passt = id => { const ba = ipAkt(id).ba; return B.has(ba) || B.has(TWR[ba]); };
  if (!o.includes(bl[0])) dazu(L.filter(id => !o.includes(id)).slice(0, 1)); dazu(L.slice(0, 9).filter(id => !plan[id] && passt(id))); dazu(L); return o;
}
function blickKarte(key, d, dd) {
  const l = dd.blick ? blickListe(dd).filter(id => ivDa(key, d).includes(id) && ipAkt(id)) : blickIds(key, d), T = dd.tp || {}; if (!l.length) return '';
  return `<div class="blick"><h3>Heute im Blick</h3><div class="card auf">${l.map(id => { const x = ipAkt(id), v = T[id]; return `<section><b>${esc(playerName(id))}</b><p>${esc(x.train)}</p><div class="ipq z2">${[[3, 'Gesehen', '#15803d'], [0, 'Noch nicht', '#c0392f']].map(([s, n, c]) => `<button class="${v === s ? 'on' : ''}" style="--c:${c}" data-a="blickSet" data-week="${key}" data-day="${d}" data-p="${esc(id)}" data-s="${s}" aria-pressed="${v === s}">${n}</button>`).join('')}</div></section>`; }).join('')}</div></div>`;
}

// ── Block-Vorschau: geht die Rechnung auf? ──
function blockVorschau() {
  let F = fahrplan(), t = D.today(); const tage = f => f.w.flatMap(w => paTage(w.key)).filter(x => x.date >= t && !(x.date === t && x.dd.att)); let tg = tage(F), neu = false; if (!tg.length) { F = fahrplan(D.add(F.bis, 1)); tg = tage(F); neu = true; } if (!tg.length) return '';
  const wo = F.w.filter(w => tg.some(x => D.week(x.date).key === w.key)).length, off = players().filter(p => !gsOf(p.id).some(g => g.date >= F.von)).length, je = Math.ceil(off / tg.length), th = 14 - F.fertig, tw = Math.ceil(th / Math.max(1, wo)), frei = F.w.filter(w => !w.tr && w.key >= D.week(t).key);
  const z = [[tg.length, `${tg.length === 1 ? 'Training' : 'Trainings'} ${neu ? 'im Block' : 'noch in diesem Block'}${frei.length ? `. Ohne Training: ${frei.map(w => 'KW ' + +w.key.slice(6)).join(', ')}` : ''}`], [off, off ? `${off === 1 ? 'Spieler' : 'Spieler'} ohne Gespräch: ${je > 3 ? 'Das passt nicht mehr in die Trainings dieses Blocks. Nimm zuerst die ohne Plan' : `${je} pro Training ${je > 1 ? 'reichen' : 'reicht'}`}` : 'Spieler ohne Gespräch, alle waren dran', je > 3], [th, th ? tw > 4 ? 'Themen offen: Alle schafft ihr in diesem Block nicht mehr. Wähle die wichtigsten' : `Themen offen: ${tw} pro Woche${tw > 3 ? ', das ist viel' : ''}` : 'Themen offen, alles beurteilt', tw > 3]];
  return sec(neu ? `Vorschau auf den Block ab ${D.short(F.von)}` : 'Geht die Rechnung auf?') + `<div class="card vsc">${z.map(([n, s, r]) => `<div class="${r ? 'rot' : ''}"><b>${n}</b><span>${s}.</span></div>`).join('')}</div>`;
}

// ── Vorschläge für alle auf einmal ──
const aleIds = () => players().filter(p => devP(p.id) && !ipAkt(p.id)).map(p => p.id);
const alleKnopf = () => { const n = aleIds().length; return ROLE === 'viewer' || n < 3 ? '' : `<button class="addbox" data-a="alleOpen">${icon('star')}<span><b>Pläne für ${n} Spieler vorschlagen</b><small>Ansehen, starten und im Gespräch anpassen</small></span></button>`; };
function tpEintrag(id, e) {
  const x = Store.data(id), t = D.today(), l = x.beo || [], heute = q => q.ba === x.ba && q.d === t, da = l.some(q => heute(q) && (e.s ? q.s === e.s : !q.s)), neu = da ? l.filter(q => !(heute(q) && (e.s ? q.s === e.s : !q.s))) : [...l.filter(q => !(heute(q) && !e.s !== !q.s)), { ba: x.ba, d: t, ...e }], vor = tpStufe(x.player, { ...x, id });
  if (Store.patch(id, 'idp', { beo: neu }) === false) return; TPC.leer(); const s = tpStufe(x.player, { ...Store.data(id), id }); render(); ipSheet(x.player); if (!da) toast(tpStarts(x).some(q => q.d === t) ? 'Heute ist der Starttag. Ab dem nächsten Mal zählt es' : s > vor ? `Stufe ${s} geschafft` : s < vor ? `Zurück auf Stufe ${s}` : e.s > s ? 'Einmal gesehen. An einem anderen Tag noch einmal, dann zählt es' : 'Eingetragen');
}
function aufFeld(el, f, v) { const { id, p } = el.dataset, a = { ...(Store.data(id)[f] || {}) }; if (a[p] === v) delete a[p]; else a[p] = v; if (Store.patch(id, 'game', { [f]: a }) === false) return; TPC.leer(); const offen = !$('#sheet').hidden, y = offen ? $('#sheet .sheet-body').scrollTop : 0; render(); if (offen) { aufSheet(id); $('#sheet .sheet-body').scrollTop = y; } }
Object.assign(window.AX, {
  // Antippen = heute gesehen, noch einmal = zurücknehmen. Die Stufe selbst rechnet tpStand() aus
  tpSet: el => tpEintrag(el.dataset.id, { s: +el.dataset.s }), tpNein: el => { const x = Store.data(el.dataset.id); tpEintrag(el.dataset.id, { s: 0, n: tpStufe(x.player, { ...x, id: el.dataset.id }) }); },
  aufSelbst: el => aufFeld(el, 'auftT', 1),
  aufAuf: el => { UI.aufAuf = UI.aufAuf === el.dataset.id ? '' : el.dataset.id; render(); },
  aufOpen: el => aufSheet(el.dataset.id),
  aufTeilen: el => { const g = Store.get(el.dataset.id), id = el.dataset.p, o = aufIds(g).find(q => q.id === id); textSheet(`Auftrag für ${playerName(id)}`, aufText(g, id, o.x), 'Nur sein eigener Auftrag. Bitte einzeln schicken, nicht in die Gruppe.'); },
  aufSet: el => aufFeld(el, 'auft', el.dataset.v),
  blickSet: el => { const { week: k, day: d, p, s } = el.dataset, dd = ((weekData(k).days || {})[d]) || {}, tp = { ...(dd.tp || {}) }; if (tp[p] === +s) delete tp[p]; else tp[p] = +s; setDay(k, +d, { tp }); TPC.leer(); if (navigator.vibrate) navigator.vibrate(12); render(); },
  frSet: el => { Store.patch(el.dataset.id, 'game', { frage: el.dataset.v }); render(); },
  frAntw: el => { const g = Store.data(el.dataset.id); Store.patch(el.dataset.id, 'game', { antw: g.antw === el.dataset.v ? '' : el.dataset.v }); render(); },
  frEdit: el => { const id = el.dataset.id, g = Store.data(id); openForm({ title: 'Frage des Spiels', value: { frage: g.frage || '', antwT: g.antwT || '' }, fields: [{ k: 'frage', l: 'Was wollen wir herausfinden?', ph: 'z. B. Können wir gegen Pressing flach aufbauen?' }, ...(g.date <= D.today() || g.result ? [{ k: 'antwT', l: 'Was haben wir gelernt?', t: 'textarea' }] : [])], onSave: async v => { if (Store.patch(id, 'game', { frage: (v.frage || '').trim(), ...('antwT' in v ? { antwT: v.antwT } : {}) }) === false) return; await Sheet.close(); render(); } }); },
  ipEdit: el => { const x = Store.get(el.dataset.id); UI.ip = { ...x, satz: x.satz || WENN[x.ba] || '' }; ipSheet(x.player, true); },
  alleOpen: () => { const l = aleIds().map(id => ipNeu(id)); UI.alle = l; Sheet.open('Vorschläge für alle', `<div class="small mute" style="margin-bottom:10px">Aus den Merkmalen, der letzten Beurteilung und der Position. Im Gespräch passt du den Plan mit dem Spieler an, bis dahin steht „besprechen“ daneben.</div><div class="card alv">${l.map(x => `<div><b>${esc(playerName(x.player))}</b><span>Stärke <em>${esc(DEVA[x.st].l)}</em><br>Baustelle <em>${esc(DEVA[x.ba].l)}</em></span></div>`).join('')}</div>`, `<button class="btn primary" data-a="alleSave">${l.length} Pläne starten</button>`); },
  alleSave: async () => { let n = 0; for (const x of UI.alle || []) { if (ipAkt(x.player)) continue; if (Store.put(uid('idp') + n, 'idp', { ...x, date: D.today(), fazit: '', vor: true }) === false) break; n++; } UI.alle = null; await Sheet.close(); toast(`${n} Pläne gestartet`); render(); },
});
