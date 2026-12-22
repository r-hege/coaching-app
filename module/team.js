'use strict';
/* Trainermeeting-Protokoll (Version 3.3): Themen abhaken, Notizen, Beschlüsse mit Person und Frist.
     week.events[].prot { notes, topics: [stopic-ids], at }  ·  mtask:<id> { title, who, due, done, doneAt, meet: Termin-id, date }
   Offene Beschlüsse stehen in „Zu erledigen“ (Gruppe Trainerteam). */
window.AX = window.AX || {};
const mtasks = () => Store.all('mtask').sort((a, b) => (a.due || '9').localeCompare(b.due || '9') || (a.date || '').localeCompare(b.date || ''));
const mtOpen = () => mtasks().filter(x => !x.done);
const mtWhen = x => !x.due ? 'ohne Frist' : x.due < D.today() ? `überfällig seit ${D.long(x.due)}` : x.due === D.today() ? 'heute fällig' : `bis ${D.long(x.due)}`;
const mtRow = (x, todo) => `<div class="checkwrap ${!x.done && x.due && x.due < D.today() ? 'late' : ''}">${check(!!x.done, x.title, `data-a="mtDone" data-id="${esc(x.id)}"`, esc([x.done ? 'erledigt' : mtWhen(x), 'aus dem Meeting ' + D.short(x.date)].join(' · ')))}${whoChip(x.who, `data-a="mtWho" data-id="${esc(x.id)}"`)}${todo ? snzBtn('mt:' + x.id) : `<button class="iconbtn" data-a="mtEdit" data-id="${esc(x.id)}" aria-label="Bearbeiten">${icon('edit')}</button>`}</div>`;
const meetOf = (week, id) => { const e = (weekData(week).events || []).find(x => x.id === id); return e ? { ...e, key: week, date: D.add(D.fromKey(week), e.d - 1) } : null; };
// Meetings der letzten 5 Tage ohne Protokoll
const protDue = () => { const t = D.today(); return allEvents().filter(e => e.type === 'trainer' && !e.prot && e.date <= t && e.date >= D.add(t, -5) && (e.date < t || !hmOk(e.time) || new Date() >= new Date(e.date + 'T' + e.time))); };
const MT_DUE = [['', 'offen', () => ''], ['tr', 'nächstes Training', nextTr], ['w1', '1 Woche', () => D.add(D.today(), 7)], ['w2', '2 Wochen', () => D.add(D.today(), 14)], ['zy', 'Zyklusende', () => (phaseAt(D.today()) || {}).end || D.add(D.today(), 28)]];
function nextTr() { return nextTrainingDate(); }
function protSave(part) { const P = UI.prot, w = { ...weekData(P.week) }; w.events = (w.events || []).map(e => e.id !== P.id ? e : { ...e, prot: { notes: '', topics: [], ...(e.prot || {}), ...part, at: D.today() } }); return Store.put('week:' + P.week, 'week', w); }
function protSheet() {
  const P = UI.prot, m = meetOf(P.week, P.id); if (!m) return; const pr = m.prot || { notes: '', topics: [] }, done = new Set(pr.topics || []), ts = Store.all('stopic').filter(x => !x.done || done.has(x.id)).sort((a, b) => (a.created || '').localeCompare(b.created || '')), bs = mtasks().filter(x => x.meet === P.id);
  const old = mtOpen().filter(x => x.meet !== P.id);
  Sheet.open('Protokoll', `<div class="att-top"><b>${esc(termTitle(m))}</b><span>${D.long(m.date)}${m.time ? ' · ' + esc(m.time) + ' Uhr' : ''}</span></div>
    ${old.length ? `<details class="pr-old"><summary>Vom letzten Mal noch offen · ${old.length}</summary><div class="list checks one">${old.map(x => mtRow(x)).join('')}</div></details>` : ''}
    <div class="sub">Themen <span class="tiny mute">– besprochen? abhaken</span></div>${ts.length ? `<div class="card list checks one">${ts.map(x => check(done.has(x.id), x.title, `data-a="prTopic" data-id="${esc(x.id)}"`, esc([x.by ? firstName(x.by) : '', x.note].filter(Boolean).join(' · ')))).join('')}</div>` : '<div class="tiny mute">Keine offenen Themen gesammelt.</div>'}
    <div class="sub">Beschlüsse <span class="tiny mute">– werden zu Aufgaben</span></div>${bs.length ? `<div class="card list checks one">${bs.map(x => mtRow(x)).join('')}</div>` : ''}
    <div class="card pr-new"><input id="pr-t" type="text" placeholder="Was haben wir beschlossen?" value="${esc(P.txt || '')}" autocomplete="off"><div class="pr-r"><span class="tiny mute">Wer?</span>${[...coaches().map(c => [c.id, firstName(c.id)]), ['team', 'Team']].map(([v, l]) => `<button class="chip sm ${P.who === v ? 'on' : ''}" data-a="prWho" data-v="${esc(v)}">${esc(l)}</button>`).join('')}</div>
      <div class="pr-r"><span class="tiny mute">Bis?</span>${MT_DUE.map(([v, l]) => `<button class="chip sm ${P.due === v ? 'on' : ''}" data-a="prDue" data-v="${v}">${l}</button>`).join('')}</div><button class="btn primary sm" data-a="prAdd">Beschluss hinzufügen</button></div>
    <div class="f" style="margin-top:14px"><label for="pr-n">Notizen</label><textarea id="pr-n" data-a="prNotes" placeholder="Was war wichtig? Rückblick, Stimmung, Ideen …" style="min-height:96px">${esc(pr.notes || '')}</textarea></div>`,
    `<button class="btn" data-a="prShare">Teilen</button><button class="btn primary" data-a="prDone">Fertig</button>`);
}
function protText(m) {
  const pr = m.prot || {}, ts = (pr.topics || []).map(id => Store.data(id)).filter(Boolean), bs = mtasks().filter(x => x.meet === m.id);
  return [`📋 ${termTitle(m)} · ${D.full(m.date)}`, ts.length ? '\nBesprochen:\n' + ts.map(x => '• ' + x.title).join('\n') : '', bs.length ? '\nBeschlüsse:\n' + bs.map(x => `• ${x.title}${x.who ? ' → ' + firstName(x.who) : ''}${x.due ? ' (bis ' + D.short(x.due) + ')' : ''}`).join('\n') : '', pr.notes ? '\nNotizen:\n' + pr.notes : ''].filter(Boolean).join('\n');
}
function mtForm(x) {
  openForm({ title: 'Beschluss', value: x, fields: [{ k: 'title', l: 'Aufgabe' }, [{ k: 'who', l: 'Wer?', t: 'select', opts: [['', '–'], ...coaches().map(c => [c.id, c.name]), ['team', 'Team']] }, { k: 'due', l: 'Bis wann?', t: 'date' }]],
    onSave: async v => { if (!v.title) return toast('Bitte die Aufgabe eingeben'); Store.patch(x.id, 'mtask', v); await Sheet.close(); render(); }, onDelete: async () => { if (!confirmDel('Beschluss')) return; Store.remove(x.id); await Sheet.close(); render(); } });
}
Object.assign(window.AX, {
  protOpen: async el => { await Modal.close(); UI.prot = { week: el.dataset.week, id: el.dataset.id, who: '', due: '' }; protSheet(); },
  prTopic: el => { const m = meetOf(UI.prot.week, UI.prot.id), s = new Set((m.prot || {}).topics || []), id = el.dataset.id, on = !s.has(id); on ? s.add(id) : s.delete(id); if (protSave({ topics: [...s] })) Store.patch(id, 'stopic', { done: on }); render(); protSheet(); },
  prWho: el => { const P = UI.prot; P.txt = $('#pr-t').value; P.who = P.who === el.dataset.v ? '' : el.dataset.v; protSheet(); },
  prDue: el => { const P = UI.prot; P.txt = $('#pr-t').value; P.due = el.dataset.v; protSheet(); },
  prAdd: () => { const P = UI.prot, t = $('#pr-t').value.trim(), m = meetOf(P.week, P.id); if (!t) return toast('Bitte den Beschluss eingeben'); if (!m.prot) protSave({}); if (Store.put(uid('mtask'), 'mtask', { title: t, who: P.who, due: MT_DUE.find(x => x[0] === P.due)[2](), done: false, meet: P.id, date: m.date })) toast('Steht jetzt in „Zu erledigen“'); Object.assign(P, { txt: '', who: '', due: '' }); render(); protSheet(); },
  prShare: () => { protSave({ notes: $('#pr-n').value }); textSheet('Protokoll teilen', protText(meetOf(UI.prot.week, UI.prot.id))); },
  prDone: async () => { protSave({ notes: $('#pr-n').value }); await Sheet.close(); toast('Protokoll gespeichert'); render(); },
  mtDone: el => { const x = Store.data(el.dataset.id); if (Store.patch(el.dataset.id, 'mtask', { done: !x.done, doneAt: x.done ? '' : D.today() }) && !x.done) toast('Erledigt ✓'); render(); if (UI.prot && $('#pr-t')) protSheet(); },
  mtWho: el => { const x = Store.data(el.dataset.id); Store.patch(el.dataset.id, 'mtask', { who: nextCoach(x.who) }); render(); if (UI.prot && $('#pr-t')) protSheet(); },
  mtEdit: el => mtForm(Store.get(el.dataset.id)),
});
document.addEventListener('change', e => { const a = e.target.dataset && e.target.dataset.a; if (a === 'prNotes') { protSave({ notes: e.target.value }); toast('Gespeichert'); } });
