/* Notiz-Eingang, Nachricht an die Sportliche Leitung, Fahrgemeinschaften (Version 4.10)
   Notiz: note { text, created, done, to } – beim Zuordnen entsteht ein eigener Eintrag (Thema, Material, Erinnerung, Aufgabe)
   oder die Notiz bleibt mit pid/gid an Spieler bzw. Spiel hängen.
   Fahrten: game.cars [{ id, who, seats, ids: [playerIds] }] */
const notesOpen = () => Store.all('note').filter(n => !n.done).sort((a, b) => (b.created || '').localeCompare(a.created || '') || byOrder(b, a));
const notesAt = (k, id) => Store.all('note').filter(n => n[k] === id).sort((a, b) => (b.created || '').localeCompare(a.created || ''));
function viewNotizen(parts = []) {
  // Kurzbefehl auf dem iPhone: …#/mehr/notizen/neu/<Text>. Der Text steht nur im Feld, gespeichert wird erst mit dem Knopf
  if (parts[1] === 'neu') { UI.noteVor = parts.slice(2).join('/').slice(0, 2000); setTimeout(() => { if (/notizen\/neu/.test(decodeURIComponent(location.hash))) history.replaceState(history.state, '', '#/mehr/notizen'); }, 0); }
  const o = notesOpen(), z = Store.all('note').filter(n => n.done).sort((a, b) => (b.doneAt || '').localeCompare(a.doneAt || '')).slice(0, 12);
  let h = `<div class="card"><div class="f" style="margin:0"><textarea id="note-t" placeholder="Gedanke festhalten – zuordnen kannst du später" aria-label="Neue Notiz" style="min-height:74px">${esc(UI.noteVor || '')}</textarea></div><button class="btn primary" style="width:100%;justify-content:center;margin-top:9px" data-a="noteSave">Notiz speichern</button></div>`;
  h += sec(`Eingang · ${o.length}`) + (o.length ? o.map(n => `<div class="card noc"><div class="prewrap">${esc(n.text)}</div><div class="row"><span class="tiny mute grow">${esc(relDay(n.created))}</span><button class="iconbtn" data-a="noteDel" data-id="${esc(n.id)}" aria-label="Notiz löschen">${icon('trash')}</button><button class="btn sm primary" data-a="noteTo" data-id="${esc(n.id)}">Zuordnen</button></div></div>`).join('') : '<div class="empty">Alles zugeordnet.</div>');
  if (z.length) h += sec('Zuletzt zugeordnet') + `<div class="card list">${z.map(n => `<div class="li"><div class="grow"><div class="t">${esc(n.text)}</div><div class="s">${esc(n.to || '')}${n.pid ? ' · ' + esc(playerName(n.pid)) : ''}</div></div><button class="link sm" data-a="noteBack" data-id="${esc(n.id)}">zurück</button></div>`).join('')}</div>`;
  h += mehr('nzsiri', 'Notiz per Siri', `<p class="small" style="margin:0 0 8px">Einmal einrichten, danach nur noch sprechen. In der App „Kurzbefehle“ auf dem iPhone:</p><ol class="exul"><li>Neuer Kurzbefehl, Name „Coaching-Notiz“</li><li>Aktion „Text diktieren“</li><li>Aktion „URL codieren“</li><li>Aktion „URL öffnen“: diese Adresse einfügen und direkt dahinter den codierten Text</li></ol><p class="small mute" style="margin:8px 0">Meist geht dabei Safari auf, nicht das Symbol vom Startbildschirm. Melde dich dort einmal an. Der Text steht dann schon im Feld, du tippst nur auf „Notiz speichern“.</p><button class="btn sm" data-a="nzAdr">Adresse kopieren</button>`, 'Kurzbefehl für das iPhone');
  return { title: 'Notizen', back: true, html: h };
}
const NOTE_TO = [['player', 'kader', 'Spieler', 'steht dann in seinem Profil'], ['game', 'spiele', 'Spiel', 'letztes oder nächstes Spiel'], ['topic', 'users', 'Thema fürs Trainerteam', 'kommt auf die Meeting-Agenda'], ['mat', 'box', 'Material', 'kommt auf die Einkaufsliste'], ['rem', 'bell', 'Erinnerung', 'morgen in „Zu erledigen“'], ['task', 'saison', 'Zyklusaufgabe', 'für den aktuellen Zyklus']];
function noteToSheet(id, step) {
  const n = Store.data(id); if (!n) return; let b = `<div class="notq prewrap">${esc(n.text)}</div>`;
  if (step === 'player') b += `<div class="att-sub">Welcher Spieler?</div><div class="att-chips">${players().map(p => `<button class="attc" data-a="noteGo" data-id="${esc(id)}" data-t="player" data-v="${esc(p.id)}">${p.number ? `<i>${esc(p.number)}</i>` : ''}${esc(p.short || p.name)}</button>`).join('')}</div>`;
  else if (step === 'game') { const t = D.today(), g = Store.all('game').filter(x => !x.cancelled).sort(byDate), l = [...g.filter(x => x.date >= t).slice(0, 3).reverse(), ...g.filter(x => x.date < t).slice(-4).reverse()]; b += `<div class="att-sub">Welches Spiel?</div><div class="qlist">${l.map(x => `<button class="qitem" data-a="noteGo" data-id="${esc(id)}" data-t="game" data-v="${esc(x.id)}"><span class="ti">${icon('spiele')}</span><span class="grow"><b>${esc(shortOpp(x.opponent))}</b><small>${D.long(x.date)}</small></span></button>`).join('')}</div>`; }
  else b += `<div class="att-sub">Wohin damit?</div><div class="qlist">${NOTE_TO.map(([k, ic, l, s]) => `<button class="qitem" data-a="noteGo" data-id="${esc(id)}" data-t="${k}"><span class="ti">${icon(ic)}</span><span class="grow"><b>${l}</b><small>${s}</small></span></button>`).join('')}</div>`;
  Sheet.open('Notiz zuordnen', b);
}
// Notizen an Spieler oder Spiel
const noteList = (k, id) => { const l = notesAt(k, id); return l.length ? `<div class="dv-gh" style="margin-top:14px">Notizen</div><div class="list einrows">${l.map(n => `<div class="li"><div class="grow"><div class="t prewrap">${esc(n.text)}</div><div class="s">${D.long(n.created)}</div></div><button class="iconbtn" data-a="noteDel" data-id="${esc(n.id)}" aria-label="Notiz löschen">${icon('trash')}</button></div>`).join('')}</div>` : ''; };

// ── Nachricht an die Sportliche Leitung: Stand der letzten zwei Wochen als fertiger Text ──
function slText() {
  const t = D.today(), a = D.add(t, -14), all = Store.all('game').filter(g => !g.cancelled).sort(byDate), war = all.filter(g => g.date >= a && g.date <= t && hasRes(g)), kommt = all.filter(g => g.date > t || (g.date === t && !hasRes(g))).slice(0, 3), bt = beteiligungData(), tr = bt.tr.filter(x => x.date >= D.add(t, -28)), ps = players(), cur = phaseAt(t);
  const q = tr.length && ps.length ? Math.round(tr.reduce((s, x) => s + ps.filter(p => !x.ab.has(p.id)).length / ps.length, 0) / tr.length * 100) : 0, st = {}; for (const x of bt.tr.filter(x => x.date >= a)) for (const id of x.best) st[id] = (st[id] || 0) + 1;
  const stark = Object.entries(st).filter(([id, n]) => n > 1 && Store.items.has(id)).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([id]) => playerName(id)), L = [];
  L.push(`Hallo, hier ein kurzer Stand von der ${teamName()}${cur ? ` (${phaseName(cur)})` : ''}.`);
  L.push('Ergebnisse der letzten zwei Wochen:\n' + (war.length ? war.map(g => `• ${D.short(g.date)} ${g.type || 'Spiel'} gegen ${shortOpp(g.opponent)}: ${resText(g)}`).join('\n') : '• keine Spiele'));
  if (kommt.length) L.push('Als Nächstes:\n' + kommt.map(g => `• ${D.short(g.date)} ${g.type || 'Spiel'} ${g.ha === 'A' ? 'bei' : 'gegen'} ${shortOpp(g.opponent)}`).join('\n'));
  if (q || stark.length) L.push(['Training:', q ? `• Beteiligung ${q} % in den letzten vier Wochen` : '', stark.length ? `• zuletzt stark: ${stark.join(', ')}` : ''].filter(Boolean).join('\n'));
  L.push('Anliegen:\n• '); return L.join('\n\n');
}
const teamName = () => TEAM === 'herren' ? 'Herren-Mannschaft' : 'U14';

// ── Fahrgemeinschaften bei Auswärtsspielen ──
const cars = g => g.cars || [];
function carsCard(g) {
  if (g.ha !== 'A' || g.cancelled || g.date < D.today()) return ''; const id = esc(g.id), sq = (g.squad || []).filter(x => Store.items.has(x)), l = cars(g), im = new Set(l.flatMap(c => c.ids || [])), frei = sq.filter(x => !im.has(x)), pl = l.reduce((x, c) => x + (+c.seats || 0), 0);
  return sec('Fahrten', `<button class="link" data-a="carEdit" data-id="${id}">+ Fahrer</button>`) + `<div class="card list">${l.map(c => `<div class="li" data-a="carEdit" data-id="${id}" data-c="${esc(c.id)}"><div class="grow"><div class="t">${esc(c.who)}</div><div class="s">${(c.ids || []).filter(x => Store.items.has(x)).map(x => esc(playerName(x))).join(', ') || 'noch niemand eingeteilt'}</div></div><span class="tiny ${(c.ids || []).length > c.seats ? 'mdef' : 'mute'}">${(c.ids || []).length}/${+c.seats || 0}</span></div>`).join('') || '<div class="mute small">Noch keine Fahrer eingetragen.</div>'}
    ${l.length && sq.length ? `<div class="small ${frei.length ? '' : 'mute'}" style="padding-top:8px">${frei.length ? `<b>Noch ohne Platz (${frei.length}):</b> ${frei.map(x => esc(playerName(x))).join(', ')}${pl < sq.length ? ` · es fehlen ${sq.length - pl} Plätze` : ''}` : 'Alle haben einen Platz ✓'}</div>` : ''}</div>`;
}
const carsText = g => cars(g).length ? `🚗 Fahrten:\n${cars(g).map(c => `• ${c.who}: ${(c.ids || []).filter(x => Store.items.has(x)).map(playerName).join(', ') || `${+c.seats || 0} Plätze frei`}`).join('\n')}` : '';
function carSheet() {
  const C = UI.car, g = Store.get(C.gid); if (!g) return; const sq = ((g.squad || []).length ? g.squad : players().map(p => p.id)).filter(x => Store.items.has(x)), wo = {}; for (const c of cars(g)) if (c.id !== C.id) for (const x of c.ids || []) wo[x] = c.who;
  Sheet.open(C.neu ? 'Fahrer eintragen' : 'Fahrt', `<div class="f"><label for="car-who">Wer fährt?</label><input type="text" id="car-who" data-a="carWho" value="${esc(C.who)}" placeholder="z. B. Familie, Trainer"></div>
    <div class="att-n"><span class="grow"><b>${C.ids.size}</b> von ${C.seats} Plätzen vergeben</span><span class="tiny mute">Plätze</span><span class="stepper smini"><button data-a="carSeat" data-d="-1" aria-label="Weniger Plätze">−</button><b>${C.seats}</b><button data-a="carSeat" data-d="1" aria-label="Mehr Plätze">+</button></span></div>
    <div class="att-sub">Wer fährt mit?</div><div class="att-chips">${sq.map(x => `<button class="attc pk ${C.ids.has(x) ? 'on' : ''} ${wo[x] ? 'weg' : ''}" data-a="carTog" data-p="${esc(x)}" ${wo[x] ? `title="schon bei ${esc(wo[x])}"` : ''}>${esc(playerName(x))}</button>`).join('')}</div>`,
    `${C.neu ? '' : `<button class="btn danger" data-a="carDel" aria-label="Fahrt löschen">${icon('trash')}</button>`}<button class="btn primary" data-a="carSave">Speichern</button>`);
}

window.AX = Object.assign(window.AX || {}, {
  nzAdr: async () => { const u = location.href.split('#')[0].split('?')[0] + '#/mehr/notizen/neu/'; try { await navigator.clipboard.writeText(u); toast('Adresse kopiert'); } catch (_) { prompt('Adresse kopieren', u); } },
  noteNew: async () => { if (!$('#sheet').hidden) await Sheet.close(); openForm({ title: 'Schnelle Notiz', value: {}, fields: [{ k: 'text', l: 'Gedanke festhalten', t: 'textarea', auto: true, ph: 'zuordnen kannst du später' }], onSave: async v => { if (!v.text) return toast('Bitte etwas eingeben'); Store.put(uid('note'), 'note', { text: v.text, created: D.today(), order: Date.now() % 1e10 }); await Sheet.close(); toast('Liegt im Notiz-Eingang'); render(); } }); },
  noteSave: () => { const v = $('#note-t').value.trim(); if (!v) return toast('Bitte etwas eingeben'); Store.put(uid('note'), 'note', { text: v, created: D.today(), order: Date.now() % 1e10 }); UI.noteVor = ''; toast('Gespeichert'); render(); },
  noteDel: async el => { if (!confirmDel('Notiz')) return; Store.remove(el.dataset.id); if (!$('#sheet').hidden) await Sheet.close(); render(); },
  noteBack: el => { const n = Store.data(el.dataset.id); Store.put(el.dataset.id, 'note', { text: n.text, created: n.created, order: n.order }); toast('Wieder im Eingang'); render(); },
  noteTo: el => noteToSheet(el.dataset.id),
  noteGo: async el => { const { id, t, v } = el.dataset, n = Store.data(id); if (!n) return; if ((t === 'player' || t === 'game') && !v) return noteToSheet(id, t);
    const o = Date.now() % 1e7, cur = phaseAt(D.today()), fertig = (to, x = {}) => Store.put(id, 'note', { ...n, done: true, doneAt: D.today(), to, ...x });
    if (t === 'player') fertig('Spieler', { pid: v }); else if (t === 'game') fertig('Spiel ' + shortOpp(Store.data(v).opponent), { gid: v });
    else if (t === 'topic') { Store.put(uid('stopic'), 'stopic', { title: n.text, created: D.today(), done: false }); fertig('Thema fürs Trainerteam'); }
    else if (t === 'mat') { Store.put(uid('mat'), 'material', { name: n.text, grp: 'Sonstiges', need: 1, have: 0, order: o }); fertig('Material'); }
    else if (t === 'rem') { Store.put(uid('reminder'), 'reminder', { title: n.text, date: D.add(D.today(), 1), repeat: '', done: {}, created: D.today() }); fertig('Erinnerung'); }
    else if (t === 'task') { if (!cur) return toast('Gerade läuft kein Zyklus'); Store.put(uid('ptask'), 'ptask', { phase: cur.id, mode: 'meso', title: n.text, done: false, order: o }); fertig('Zyklusaufgabe'); }
    await Sheet.close(); toast('Zugeordnet'); render(); },
  slMsg: () => textSheet('Stand für die Leitung', slText()),
  carEdit: el => { const g = Store.data(el.dataset.id), c = cars(g).find(x => x.id === el.dataset.c); UI.car = { gid: el.dataset.id, id: c ? c.id : uid('car'), neu: !c, who: c ? c.who : '', seats: c ? +c.seats || 0 : 4, ids: new Set(c ? c.ids : []) }; carSheet(); },
  carSeat: el => { UI.car.who = $('#car-who').value; UI.car.seats = Math.max(1, Math.min(8, UI.car.seats + +el.dataset.d)); carSheet(); },
  carTog: el => { const C = UI.car, p = el.dataset.p; C.who = $('#car-who').value; if (C.ids.has(p)) C.ids.delete(p); else if (C.ids.size >= C.seats) return toast('Alle Plätze sind vergeben'); else C.ids.add(p); carSheet(); },
  carSave: async () => { const C = UI.car, who = $('#car-who').value.trim(); if (!who) return toast('Bitte eintragen, wer fährt'); const l = cars(Store.data(C.gid)).filter(x => x.id !== C.id || !C.neu), neu = { id: C.id, who, seats: C.seats, ids: [...C.ids] };
    const out = C.neu ? [...l, neu] : l.map(x => x.id === C.id ? neu : x); Store.patch(C.gid, 'game', { cars: out.map(x => x.id === C.id ? x : { ...x, ids: (x.ids || []).filter(p => !C.ids.has(p)) }) }); await Sheet.close(); render(); },
  carDel: async () => { const C = UI.car; Store.patch(C.gid, 'game', { cars: cars(Store.data(C.gid)).filter(x => x.id !== C.id) }); await Sheet.close(); render(); },
});
