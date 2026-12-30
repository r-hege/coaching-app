'use strict';
/* Spieltag (Version 3.3): eigene Spieltags-Aufgaben + Vorlagen je Spielart, Gegner-Karte, Startelf ↔ Taktiktafel.
     setting:gtasks { custom: [{ k: 'c:…', t, l, s, types: [], only: '' | 'H' | 'A', who, since }], off: { Liga: ['verpfl', …], … } }
                    an: { Liga: ['verpfl', …] } = dazugeschaltet, ab Werk sind nur fünf an (GT5)
     game.xtra      [{ k: 'x:…', t, l }]  – Aufgabe nur für dieses Spiel
     club.teams[jg].scout bzw. game.scout { sys, str, weak, plan, note } – Beobachtungen zum Gegner */
window.AX = window.AX || {};
const gtSet = () => ({ custom: [], off: {}, an: {}, ...(Store.data('setting:gtasks') || {}) });
// Fünf Aufgaben ab Werk. Die übrigen festen Aufgaben schaltet der Trainer je Spielart dazu (setting:gtasks.an), eigene gelten immer
const GT5 = new Set(['teampunkt', 'zusagen', 'gegner', 'kader', 'ergebnis']);
const gtAn = (S, ty, k) => !(S.off[ty] || []).includes(k) && (GT5.has(k) || !GT.some(x => x.k === k) || (S.an[ty] || []).includes(k));
// Aufgaben eines Spiels: die eingeschalteten festen + eigene + einmalige. Schon Abgehaktes bleibt immer stehen
function gtAll(g) {
  const ty = g.type || '', S = gtSet(), off = new Set(S.off[ty] || []);
  return [...GT.filter(x => gtAn(S, ty, x.k) || (g.checks || {})[x.k] || (g.gskip || {})[x.k]), ...S.custom.filter(x => (!(x.types || []).length || x.types.includes(g.type || '')) && !off.has(x.k) && (!x.since || g.date >= x.since)), ...(g.xtra || [])].filter(x => (!x.only || x.only === g.ha) && (!x.cond || x.cond(g)));
}
// Der Rest der festen Liste: ausgeblendet, aber einen Tipp entfernt
const gtRest = g => { const da = new Set(gtAll(g).map(x => x.k)); return GT.filter(x => !da.has(x.k) && (!x.only || x.only === g.ha) && (!x.cond || x.cond(g))); };
const GT_IDEAS = { Turnier: [['set', 'Startgeld überweisen'], ['set', 'Spielplan und Gruppen besorgen'], ['pre', 'Pavillon, Decken und Kühltasche einpacken'], ['pre', 'Verpflegung für den ganzen Tag planen'], ['meet', 'Bei der Turnierleitung anmelden']], LV: [['set', 'Spielplan und Spielzeiten klären'], ['pre', 'Einsatzplan: jeder spielt in jedem Block'], ['meet', 'Kabine und Aufwärmfläche klären']],
  Test: [['set', 'Schiedsrichter organisieren'], ['pre', 'Was wollen wir ausprobieren? (Formation, Positionen)'], ['post', 'Feedback vom Gegnertrainer holen']], Liga: [['pre', 'Spielberichtsbogen / Pässe prüfen'], ['post', 'Tabelle und nächsten Gegner anschauen']], Pokal: [['pre', 'Elfmeterschützen festlegen'], ['pre', 'Verlängerung: Regeln und Wechsel klären']] };
function viewSpieltag() {
  const ty = GTYPES.includes(UI.gtT) ? UI.gtT : (UI.gtT = 'Liga'), S = gtSet(), an = x => gtAn(S, ty, x.k), all = [...GT, ...S.custom.filter(x => !(x.types || []).length || x.types.includes(ty))].filter(x => !x.cond || x.cond({ type: ty }));
  const have = new Set(S.custom.map(x => x.l.toLowerCase())), ideas = (GT_IDEAS[ty] || []).filter(([, l]) => !have.has(l.toLowerCase()));
  let h = `<div class="infr">${inf(`Jede Spielart hat ihre eigene Liste. Ab Werk sind höchstens fünf an. Schalte dazu, was dir hilft.`)}</div>${chips(GTYPES.map(x => [x, x === 'Test' ? 'Testspiel' : x === 'LV' ? 'Leistungsvergleich' : x]), ty, 'gtType')}`;
  h += `<div class="gtsum"><b>${all.filter(an).length}</b> Aufgaben bei jedem ${esc({ Test: 'Testspiel', LV: 'Leistungsvergleich', Liga: 'Ligaspiel', Pokal: 'Pokalspiel' }[ty] || ty)}</div>`;
  for (const [t, l] of Object.entries(GT_T)) { const xs = all.filter(x => x.t === t); h += sec(l, `<button class="link" data-a="gtNew" data-t="${t}">+ Aufgabe</button>`) + `<div class="card klist">${xs.map(x => { const own = x.k.startsWith('c:'), sub = [x.only === 'H' ? 'nur Heimspiele' : x.only === 'A' ? 'nur auswärts' : '', x.s].filter(Boolean).join(' · '); return `<div class="gtl"><label class="ksw"><span class="grow"><b>${esc(x.l)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>${own ? '<span class="owntag">eigene</span>' : ''}<input type="checkbox" data-a="gtOff" data-k="${esc(x.k)}" ${an(x) ? 'checked' : ''}><i></i></label>${own ? `<button class="iconbtn" data-a="gtEdit" data-k="${esc(x.k)}" aria-label="Bearbeiten">${icon('edit')}</button>` : ''}</div>`; }).join('') || '<div class="tiny mute" style="padding:8px 0">Nichts zu diesem Zeitpunkt.</div>'}</div>`; }
  if (ideas.length) h += sec('Vorschläge für ' + (ty === 'LV' ? 'den Leistungsvergleich' : ty === 'Test' ? 'Testspiele' : ty)) + `<div class="att-chips">${ideas.map(([t, l]) => `<button class="attc pk" data-a="gtIdea" data-t="${t}" data-l="${esc(l)}">+ ${esc(l)}</button>`).join('')}</div>`;
  h += `<div class="tiny mute" style="margin:14px 4px">Wer zuständig ist, legst du für die festen Aufgaben im <button class="link sm" data-a="open" data-h="#/mehr/team/aufgaben">Trainerteam</button> fest, bei eigenen direkt in der Aufgabe.</div>`;
  return { title: 'Spieltag', back: true, html: h };
}
function gtForm(x, isNew) {
  openForm({ title: isNew ? 'Eigene Spieltags-Aufgabe' : 'Spieltags-Aufgabe', value: { types: [], only: '', ...x },
    fields: [{ k: 'l', l: 'Aufgabe', auto: isNew, ph: 'z. B. Musikbox mitnehmen' }, { k: 's', l: 'Zusatz (optional)' }, { k: 't', l: 'Wann?', t: 'seg', opts: Object.entries(GT_T) }, { k: 'types', l: 'Bei welchen Spielen? (nichts gewählt = alle)', t: 'chips', opts: GTYPES.map(y => [y, y]) }, { k: 'only', l: 'Heim / Auswärts', t: 'seg', opts: [['', 'beides'], ['H', 'nur Heim'], ['A', 'nur auswärts']] }, { k: 'who', l: 'Zuständig', t: 'select', opts: [['', '–'], ...coaches().map(c => [c.id, c.name]), ['team', 'Team']] }],
    onSave: async v => { if (!v.l) return toast('Bitte die Aufgabe eingeben'); const S = gtSet(), n = { since: D.today(), ...x, ...v, k: x.k || uid('c') }; Store.put('setting:gtasks', 'setting', { ...S, custom: [...S.custom.filter(y => y.k !== n.k), n] }); await Sheet.close(); toast('Gespeichert'); render(); },
    onDelete: isNew ? null : async () => { if (!confirmDel('Aufgabe')) return; const S = gtSet(); Store.put('setting:gtasks', 'setting', { ...S, custom: S.custom.filter(y => y.k !== x.k) }); await Sheet.close(); render(); } });
}
// ── Gegner-Karte: alles über den Gegner auf einen Blick ──
const SCOUT_F = [['sys', 'Spielsystem', 'z. B. 4-2-3-1, hohes Pressing'], ['str', 'Stärken', 'z. B. schnelle Außen, starke Ecken'], ['weak', 'Schwächen', 'z. B. Raum hinter den Außenverteidigern'], ['plan', 'So spielen wir dagegen', 'z. B. früh verlagern'], ['note', 'Sonstiges', 'z. B. Kunstrasen, enger Platz']];
function oppData(g) {
  const club = findClub(g.opponent), jg = gameJg(g), t = club ? teamOf(club, jg) : {}, past = Store.all('game').filter(x => x.id !== g.id && !x.cancelled && x.date < g.date && sameClub(x.opponent, g.opponent)).sort(byDate).reverse(), rated = past.filter(x => parseResult(x.result));
  const tot = { S: 0, U: 0, N: 0 }, f = {}, a = {}; let gf = 0, ga = 0; for (const x of rated) { const r = parseResult(x.result); tot[outcome(x)]++; gf += r[0]; ga += r[1]; for (const [k, v] of Object.entries((x.goals || {}).f || {})) f[k] = (f[k] || 0) + v; for (const [k, v] of Object.entries((x.goals || {}).a || {})) a[k] = (a[k] || 0) + v; }
  return { club, jg, t, past, rated, tot, gf, ga, f, a, sc: (club ? t.scout : g.scout) || {}, contacts: contactsFor(club ? club.name : g.opponent).sort((x, y) => (String(y.jahrgang || '') === jg) - (String(x.jahrgang || '') === jg)), scouts: Store.all('scout').filter(x => x.club && sameClub(x.club, g.opponent)) };
}
const gpTop = (o, list) => list.filter(([k]) => o[k] && k !== 'X').sort((x, y) => o[y[0]] - o[x[0]])[0];
function oppSheet(id) {
  const g = Store.get(id); if (!g) return; const O = oppData(g), L = LEVELS.find(l => l.k && l.k === O.t.level), sc = SCOUT_F.filter(([k]) => O.sc[k]), at = gpTop(O.a, GOAL_A), ft = gpTop(O.f, GOAL_F), rv = O.past.filter(x => x.review || x.reviewTrain).slice(0, 3), opp = g.opp || {}, lastOpp = O.past.find(x => x.opp && Object.values(x.opp).some(Boolean));
  let b = `<div class="opp-h"><div class="grow"><b>${esc(shortOpp(g.opponent))}</b><span>${esc([uOf(O.jg), O.club ? clubPlace(O.club) : '', D.long(g.date), g.ha === 'H' ? 'Heim' : g.ha === 'A' ? 'Auswärts' : ''].filter(Boolean).join(' · '))}</span></div>${L ? `<span class="lvb big" style="--lc:${LVC[L.k]}">${esc(L.l)}</span>` : ''}</div>`;
  b += `<div class="opp-b">${O.rated.length ? `<div><b>${O.tot.S}–${O.tot.U}–${O.tot.N}</b><span>S–U–N gegen sie</span></div><div><b>${O.gf}:${O.ga}</b><span>Tore</span></div><div><b>${esc(resText(O.rated[0]))}</b><span>zuletzt, ${D.short(O.rated[0].date)}</span></div>` : `<div style="grid-column:1/-1"><b>–</b><span>Noch kein Ergebnis gegen diesen Gegner</span></div>`}</div>`;
  if (at || ft) b += `<div class="hintline" style="margin:8px 0">${[at ? `Gegen sie kassieren wir vor allem <b>${esc(at[2])}</b> (${O.a[at[0]]})` : '', ft ? `wir treffen vor allem <b>${esc(ft[2])}</b> (${O.f[ft[0]]})` : ''].filter(Boolean).join(' · ')}</div>`;
  b += `<div class="sub"><span class="grow">Beobachtungen</span><button class="link" data-a="oppEdit" data-id="${esc(id)}">${sc.length ? 'Ändern' : '+ Eintragen'}</button></div>${sc.length ? `<div class="card oppsc">${sc.map(([k, l]) => `<div class="${k}"><small>${l}</small>${esc(O.sc[k])}</div>`).join('')}</div>` : '<div class="tiny mute">Spielsystem, Stärken, Schwächen, unser Plan. Bleibt beim Verein gespeichert – beim nächsten Spiel ist es wieder da.</div>'}`;
  if (rv.length) b += `<div class="sub">Was wir damals notiert haben</div><div class="card list">${rv.map(x => `<div class="li" data-a="oppGo" data-h="${gameHref(x)}"><div class="grow"><div class="t">${D.full(x.date)} · ${esc(resText(x) || 'ohne Ergebnis')}</div><div class="s prewrap">${esc([x.review ? '＋ ' + x.review : '', x.reviewTrain ? '→ ' + x.reviewTrain : ''].filter(Boolean).join('\n'))}</div></div></div>`).join('')}</div>`;
  const oi = [['kit', 'Trikots Gegner'], ['pitch', 'Platz'], ['half', 'Aufwärmen'], ['cabin', 'Kabine']].filter(([k]) => opp[k]); b += `<div class="sub"><span class="grow">Absprache mit dem Gegnertrainer</span><button class="link" data-a="gOpp" data-id="${esc(id)}">${oi.length ? 'Ändern' : '+ Notieren'}</button></div>${oi.length ? `<div class="oppinfo" style="margin:0">${oi.map(([k, l]) => `<span><small>${l}</small>${esc(opp[k])}</span>`).join('')}</div>` : lastOpp ? `<div class="tiny mute">Beim letzten Mal (${D.short(lastOpp.date)}): ${esc(Object.values(lastOpp.opp).filter(Boolean).join(' · '))}</div>` : '<div class="tiny mute">Trikots, Platz, Aufwärmhälfte, Kabine</div>'}`;
  if (g.venue) b += `<div class="sub">Ort</div><a class="maplink" href="${esc(mapsUrl(g.venue))}" target="_blank" rel="noopener">${icon('link')} ${esc(g.venue)}</a>`;
  b += `<div class="sub">Kontakt</div>${O.contacts.length ? `<div class="card list">${O.contacts.slice(0, 4).map(contactRow).join('')}</div>` : '<div class="tiny mute">Kein Kontakt gespeichert.</div>'}`;
  if (O.past.length) b += `<div class="sub">Alle Spiele · ${O.past.length}</div><div class="card list">${O.past.slice(0, 8).map(x => { const o = outcome(x); return `<div class="li" data-a="oppGo" data-h="${gameHref(x)}"><div class="grow"><div class="t">${D.full(x.date)}</div><div class="s">${esc([x.type, x.ha === 'H' ? 'Heim' : x.ha === 'A' ? 'Auswärts' : ''].filter(Boolean).join(' · '))}</div></div>${o ? `<b style="color:${OUT[o].c}">${esc(resText(x))}</b>` : ''}</div>`; }).join('')}</div>`;
  if (O.scouts.length) b += `<div class="sub">Auf unserer Scoutingliste</div><div class="card list">${O.scouts.map(x => `<div class="li" data-a="editScout" data-id="${esc(x.id)}"><div class="grow"><div class="t">${esc(x.name)}</div><div class="s">${esc([x.pos, x.prio].filter(Boolean).join(' · '))}</div></div>${icon('chev', 'chev')}</div>`).join('')}</div>`;
  Sheet.open('Gegner-Karte', b, `${O.club ? `<button class="btn" data-a="openClub" data-id="${esc(O.club.id)}">Verein öffnen</button>` : `<button class="btn" data-a="clubFromGame" data-id="${esc(id)}">Verein anlegen</button>`}<button class="btn primary" data-a="oppGo" data-h="${gameHref(g)}">Zum Spiel</button>`);
}
// Kurzfassung im Spiel
function oppTeaser(g) {
  const O = oppData(g), id = esc(g.id), L = LEVELS.find(l => l.k && l.k === O.t.level); return `<button class="card oppt" data-a="oppCard" data-id="${id}"><div class="grow"><b>${esc(shortOpp(g.opponent))}</b><span>${[L ? L.l : '', O.rated.length ? `${O.tot.S} S · ${O.tot.U} U · ${O.tot.N} N gegen sie` : 'erstes Spiel gegen sie', O.contacts.length ? cap(O.contacts.length, 'Kontakt', 'Kontakte') : ''].filter(Boolean).map(esc).join(' · ')}</span>${O.sc.plan ? `<em>Plan: ${esc(O.sc.plan)}</em>` : O.sc.weak ? `<em>Schwäche: ${esc(O.sc.weak)}</em>` : ''}</div>${icon('chev', 'chev')}</button>`;
}
// Tore und Verlauf aus dem Live-Modus im Spiel
function gameLiveCard(g) {
  const id = esc(g.id), t = D.today(); let h = '';
  if (!g.cancelled && g.date === t && !(g.live && g.live.st === 'done')) h += `<button class="livetile big" data-a="liveOpen" data-id="${id}"><span class="lt-l"><i class="${liveOn(g) ? 'on' : ''}"></i>LIVE</span><span class="grow"><b>Live-Modus ${liveOn(g) ? 'läuft' : 'starten'}</b><small>Uhr, Tore, Wechsel und Spielzeiten</small></span>${icon('chev', 'chev')}</button>`;
  if ((g.tl || []).length) h += sec('Spielverlauf') + `<div class="card lv-line">${liveLine(g)}${(g.live || {}).ht ? `<div class="lvht"><small>Halbzeit-Notiz</small>${esc(g.live.ht)}</div>` : ''}</div>`;
  return h;
}
// ── Startelf ↔ Taktiktafel ── (Aufstellung hochkant, Tafel quer: eigenes Tor links)
function lineupToBoard(gid) {
  const g = Store.get(gid), lu = lineupOf(g); if (!Object.keys(lu).length) return toast('Erst Spieler aufs Feld stellen');
  tbOpen({ title: `Startelf ${shortOpp(g.opponent)}`, field: 'full', shapes: Object.entries(lu).map(([id, p]) => { const q = Store.data(id); return { t: 'tok', k: 'r', x: Math.max(.03, Math.min(.97, (100 - p.y) / 100 * .94 + .01)), y: p.x / 100, n: q.number || '', nm: q.short || q.name, pid: id }; }) }); TB.game = gid; tbUi();
}
function boardToLineup() {
  const gid = TB.game, tk = TB.shapes.filter(s => s.pid && Store.items.has(s.pid)); if (!gid || !tk.length) return;
  const lineup = Object.fromEntries(tk.map(s => [s.pid, { x: Math.round(Math.max(6, Math.min(94, s.y * 100))), y: Math.round(Math.max(4, Math.min(96, 100 - (s.x - .01) / .94 * 100))) }])); if (Store.patch(gid, 'game', { lineup, start11: Object.keys(lineup) })) toast('Positionen in die Startelf übernommen');
}
Object.assign(window.AX, {
  gtType: el => { UI.gtT = el.dataset.v; render(); },
  gtOff: el => { const S = gtSet(), ty = UI.gtT, k = el.dataset.k, war = gtAn(S, ty, k), off = new Set(S.off[ty] || []), an = new Set(S.an[ty] || []); war ? off.add(k) : off.delete(k); war ? an.delete(k) : an.add(k); Store.put('setting:gtasks', 'setting', { ...S, off: { ...S.off, [ty]: [...off] }, an: { ...S.an, [ty]: [...an] } }); render(); },
  gtNew: el => gtForm({ t: el.dataset.t, types: [UI.gtT] }, true), gtEdit: el => { const x = gtSet().custom.find(y => y.k === el.dataset.k); if (x) gtForm(x); },
  gtIdea: el => { const S = gtSet(); if (Store.put('setting:gtasks', 'setting', { ...S, custom: [...S.custom, { k: uid('c'), t: el.dataset.t, l: el.dataset.l, s: '', types: [UI.gtT], only: '', who: '', since: D.today() }] })) toast('Hinzugefügt'); render(); },
  gtX: el => { const g = Store.get(el.dataset.id); openForm({ title: 'Aufgabe nur für dieses Spiel', value: { t: 'pre' }, fields: [{ k: 'l', l: 'Aufgabe', auto: true }, { k: 't', l: 'Wann?', t: 'seg', opts: Object.entries(GT_T) }, { t: 'html', html: '<div class="tiny mute">Kommt sie öfter vor? Dann unter Wappen → Spieltags-Aufgaben für eine ganze Spielart anlegen.</div>' }], onSave: async v => { if (!v.l) return toast('Bitte die Aufgabe eingeben'); Store.patch(g.id, 'game', { allDone: false, xtra: [...(g.xtra || []), { k: uid('x'), t: v.t || 'pre', l: v.l }] }); (UI.gto || (UI.gto = new Set())).add(g.id + (v.t || 'pre')); await Sheet.close(); render(); } }); },
  gtXDel: el => { const g = Store.data(el.dataset.id); if (!confirmDel('Aufgabe')) return; Store.patch(el.dataset.id, 'game', { xtra: (g.xtra || []).filter(x => x.k !== el.dataset.k) }); render(); },
  oppCard: async el => { await Modal.close(); oppSheet(el.dataset.id); },
  oppGo: async el => { await Sheet.close(); go(el.dataset.h); },
  oppEdit: el => { const g = Store.get(el.dataset.id), O = oppData(g); openForm({ title: 'Beobachtungen zum Gegner', value: O.sc, top: `<div class="small mute" style="margin-bottom:10px">${O.club ? `Wird bei ${esc(O.club.name)} (${esc(uOf(O.jg))}) gespeichert.` : 'Der Verein ist noch nicht angelegt – wird beim Spiel gespeichert.'} Gegnerische Spieler nur mit Rückennummer notieren.</div>`, fields: SCOUT_F.map(([k, l, ph]) => ({ k, l, ph, t: k === 'sys' ? 'text' : 'textarea' })), onSave: async v => { if (O.club) setTeam(O.club.id, O.jg, { scout: v }); else Store.patch(g.id, 'game', { scout: v }); await Sheet.close(); render(); oppSheet(g.id); } }); },
  luBoard: async el => { const id = el.dataset.id; await Sheet.close(); if (Live.open) await Live.close(); lineupToBoard(id); },
  tbToGame: () => boardToLineup(),
});
