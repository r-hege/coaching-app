'use strict';
/* Werkzeuge (Version 3.3): globale Suche, sortierbares Wappen-Menü, Einrichtungs-Assistent, Feiertage, Spiel-Sprechblase im Periodisierungsplan.
     setting:menu { v: 2, order: [Schlüssel], low: [selten genutzt], kat: { Schlüssel: Kategorie } } (kat nur, was der Trainer verschoben hat)  ·  setting:setup { on, done: { aufgabe: true } } */
window.AX = window.AX || {};

// ── Wappen-Menü ──
// Kategorien, oben anfangen: was jede Woche von selbst wieder kommt und an vielem hängt. Danach Training und Spiel, Ziele und Wissen, Verein, App.
// In jeder Kategorie steht vorn, was am stärksten mit anderen Seiten verknüpft ist. Neuer Menüpunkt = hier eintragen, sonst landet er unter „Training und Spiel“.
const MENU_KAT = [['woche', 'Jede Woche', ['sonntag', 'gespraeche', 'weg', 'team', 'spieler', 'erinnerungen', 'ich']], ['platz', 'Training und Spiel', ['werkstatt', 'standards', 'prinzipien', 'video', 'spieltag', 'papiere', 'kabine', 'raetsel', 'mitreden', 'turnierplan']],
  ['wissen', 'Ziele und Wissen', ['ziele', 'lexikon', 'athletik', 'taktik', 'archiv', 'notizen']], ['verein', 'Verein', ['material', 'vereine', 'scouting', 'kontakte']], ['app', 'App', ['kalender', 'einstellungen', 'einrichtung']]];
const menuKat = (k, C = menuCfg()) => { const v = (C.kat || {})[k]; return MENU_KAT.some(x => x[0] === v) ? v : (MENU_KAT.find(x => x[2].includes(k)) || MENU_KAT[1])[0]; };
function menuItems() {
  const n = k => Store.all(k).length, need = Store.all('material').filter(m => !matOk({ ...m })).length, gz = Store.all('goal').filter(g => g.area !== 'ideen'), lr = lastReview(), due = rmDue().length, open = mtOpen().length, cu = Store.all('topic').filter(t => topicCues(t).length).length;
  return [
    ['erinnerungen', 'bell', 'Erinnerungen', due ? `${due} fällig` : 'Für bestimmte Tage – landen in „Zu erledigen“'],
    ['notizen', 'edit', 'Notizen', (() => { const o = notesOpen().length; return o ? `${cap(o, 'Notiz', 'Notizen')} im Eingang` : 'Schnell festhalten, später zuordnen'; })()],
    ...(ROLE === 'viewer' ? [] : [['sonntag', 'cal', 'Sonntag-Durchlauf', 'Rückblick, Spieler und neue Woche in einem Rutsch']]),
    ['weg', 'flag', 'Entwicklungspläne', (() => { const ps = players(), n = ps.filter(p => !ipDue(p.id)).length; return ps.length ? `${n} von ${ps.length} Spielern haben einen Plan` : 'Sechs Wochen je Spieler'; })()],
    ['papiere', 'box', 'Papiere', 'Wochenzettel, Monatsplan und Einschätzungsbogen als PDF'],
    ['spieler', 'chat', 'Spieler-Seite', 'Antworten, Absagen, Zugänge'],
    ['standards', 'board', 'Standards', 'Ecken und Freistöße: wer schießt, wer wohin läuft'],
    ...(ROLE === 'viewer' ? [] : [['ich', 'star', 'Trainer-Coaching', (() => { const z = tzMein(); return z ? z.t : 'Dein Ziel, Versuche, drei Sätze, Beweis'; })()]]),
    ['mitreden', 'chat', 'Die Jungs reden mit', 'Ein Spieler stellt etwas vor, Fragen fürs Profispiel'],
    ['raetsel', 'board', 'Taktik-Rätsel', 'Zehn Szenen: Wohin läufst du? Für die Kabine oder allein'],
    ['turnierplan', 'trophy', 'Turnier planen', 'Spielplan, Schiedsrichter, Einladung und Tabelle für euer Turnier'],
    ['kabine', 'video', 'Kabinen-Bildschirm', 'Training und Spiel laufen auf dem Beamer durch'],
    ['prinzipien', 'flag', 'Prinzipien', (() => { const n = PZ_K.reduce((s, k) => s + pzOf(k).length, 0); return n ? `${n} Sätze, die immer gelten` : 'Was soll bei euch immer gelten?'; })()],
    ['gespraeche', 'chat', 'Spielergespräche', (() => { const n = gsFaellig().length; return n ? `${cap(n, 'Spieler', 'Spieler')} dran – Vorbereitung ist fertig` : players().length ? 'Mit allen gesprochen ✓' : 'Noch keine Spieler'; })()],
    ['werkstatt', 'bolt', 'Werkstatt', (() => { const n = pmOffen().length; return n ? `${cap(n, 'offenes Versprechen', 'offene Versprechen')} · Ballzeit, Turnier, Tandems` : 'Ballzeit, Versprechen, Wechselturnier, Tandems'; })()],
    ['kalender', 'cal', 'Kalender', kalSet().on ? 'Verbunden mit Apple/Google Kalender' : 'Spiele und Trainings in den Handy-Kalender'],
    ['team', 'users', 'Trainerteam', `${cap(staffAll().length, 'Person', 'Personen')} · ${open ? cap(open, 'offener Beschluss', 'offene Beschlüsse') : 'Aufgaben, Meetings, Themen'}`],
    ['spieltag', 'spiele', 'Spieltags-Aufgaben', 'Eigene Aufgaben und Vorlagen je Spielart'],
    ['lexikon', 'training', 'Lexikon', `Taktik & Technik · ${cap(cu, 'Coaching-Karte', 'Coaching-Karten')}`],
    ['archiv', 'eye', 'Trainingsarchiv', (() => { const n = trainingPics().length; return n ? cap(n, 'Foto', 'Fotos') + ' aus Trainings' : 'Ein Foto pro Training, nach Schwerpunkt wiederfinden'; })()],
    ['athletik', 'heute', 'Athletik', `Tests, ${cap(n('athletic'), 'Übung', 'Übungen')}, Einheiten`],
    ['ziele', 'star', 'Ziele', `${cap(gz.length, 'Ziel', 'Ziele')} · ${gz.filter(g => g.pulse === 'new').length} brauchen neue Impulse${lr ? ' · durchgegangen ' + relDay(lr) : ''}`],
    ['taktik', 'board', 'Taktiktafel', 'Aufs Feld malen, als Bild speichern und an die Jungs schicken'],
    ['kontakte', 'phone', 'Kontakte', cap(n('contact'), 'Kontakt', 'Kontakte')],
    ['vereine', 'tests', 'Vereine', `${cap(n('club'), 'Verein', 'Vereine')} · ${Store.all('club').filter(c => clubMissing(c).length).length} unvollständig`],
    ['material', 'box', 'Material', need ? `${need} Dinge fehlen noch` : 'Alles da ✓'],
    ['scouting', 'eye', 'Scouting', cap(n('scout'), 'Spieler', 'Spieler') + ' auf der Liste'],
    ['video', 'video', 'Videoanalyse', (() => { const o = vidOpen().length; return o ? `${cap(o, 'Spiel', 'Spiele')} noch nicht besprochen` : 'Veo-Aufnahmen, Szenen, Gegner-Videos'; })()],
    ['einrichtung', 'flag', 'Einrichtung', (() => { const t = setupTasks(); return `${t.filter(x => x.ok).length} von ${t.length} Schritten fertig`; })()],
    ['einstellungen', 'gear', 'Einstellungen', 'Saisonphasen, Trainingstage & -zeiten, Farbcode, Import/Export']];
}
// Der Co-Trainer darf keine Einstellungen speichern – seine Reihenfolge bleibt auf seinem Gerät
const menuCfg = () => { let c = null; if (ROLE === 'viewer') { try { c = JSON.parse(localStorage.getItem('ca_menu') || 'null'); } catch (_) { } } c = c || Store.data('setting:menu') || {}; // Reihenfolge aus der Zeit vor den Kategorien zählt nicht mehr, „selten genutzt“ bleibt
  return { order: c.v === 2 ? c.order || [] : [], low: c.low || [], kat: c.kat || {}, v: 2 }; };
const menuSave = c => { if (ROLE === 'viewer') { try { localStorage.setItem('ca_menu', JSON.stringify(c)); } catch (_) { } } else Store.put('setting:menu', 'setting', c); };
function menuSorted() {
  const C = menuCfg(), std = MENU_KAT.flatMap(x => x[2]), ix = (l, k) => { const i = l.indexOf(k); return i < 0 ? 99 : i; }, s = menuItems().filter(x => x[0] !== 'einrichtung' || setupShow()).map((x, i) => ({ x, i })).sort((a, b) => ix(C.order, a.x[0]) - ix(C.order, b.x[0]) || ix(std, a.x[0]) - ix(std, b.x[0]) || a.i - b.i).map(o => o.x);
  const top = s.filter(x => !C.low.includes(x[0])); return { kat: MENU_KAT.map(([k, l]) => ({ k, l, items: top.filter(x => menuKat(x[0], C) === k) })), low: s.filter(x => C.low.includes(x[0])) };
}
// Aus Listen je Kategorie wieder die Einstellung machen: gespeichert wird nur, was von der Vorgabe abweicht
function menuListen(L, low) { const kat = {}; for (const [k, l] of Object.entries(L)) for (const x of l) if (!(MENU_KAT.find(m => m[0] === k) || [0, 0, []])[2].includes(x)) kat[x] = k; const alt = menuCfg().kat; for (const x of low) if (alt[x]) kat[x] = alt[x]; menuSave({ v: 2, order: [...Object.values(L).flat(), ...low], low, kat }); }
function menuView() {
  const { kat, low } = menuSorted(), ed = UI.menuEdit;
  const erow = ([k, ic, t], i, a, isLow, erst, letzt) => `<div class="li mrow" data-mk="${k}"><span class="grip" data-grip="1" aria-hidden="true">${icon('grip')}</span><span class="actions"><a>${icon(ic)}</a></span><div class="grow"><div class="t">${t}</div></div><button class="iconbtn" data-a="menuMove" data-k="${k}" data-d="-1" ${i || !erst ? '' : 'disabled'} aria-label="${t} nach oben">${icon('up')}</button><button class="iconbtn" data-a="menuMove" data-k="${k}" data-d="1" ${i < a.length - 1 || !letzt ? '' : 'disabled'} aria-label="${t} nach unten">${icon('down')}</button><button class="link sm" data-a="menuLow" data-k="${k}">${isLow ? 'hoch' : 'selten'}</button></div>`;
  const kopf = `<button class="link" data-a="menuEdit">${ed ? '✓ Fertig' : 'Anordnen'}</button>`; let h = `<button class="gsbtn" data-a="gSearch">${icon('search')}<span>Alles durchsuchen …</span></button>`;
  if (ed) h += `<div class="tiny mute" style="margin:10px 4px 0">Am Griff ziehen oder Pfeile antippen, auch in eine andere Kategorie. „selten“ schiebt einen Punkt ganz nach unten.</div>`;
  const MC = { sonntag: '#127f82', weg: '#15803d', papiere: '#5a43bd', werkstatt: '#b45309', prinzipien: '#0e6f6a', kabine: '#7c3aed', standards: '#c99400', gespraeche: '#15803d', spieler: '#c4622d', erinnerungen: '#7a5af0', kalender: '#2f6bdb', team: '#8a3fc4', spieltag: '#5a43bd', lexikon: '#1c8a4c', athletik: '#d9622b', ziele: '#d99a12', taktik: '#138a86', kontakte: '#2b8fc9', vereine: '#b5478f', material: '#8a6a3c', scouting: '#3d59c9', einrichtung: '#0e7490', einstellungen: '#64748b' };
  const cnt = { gespraeche: ROLE === 'viewer' ? 0 : imWoche().offen.length, weg: players().filter(p => ipAkt(p.id) && ipDue(p.id)).length, werkstatt: pmOffen().filter(p => p.date && p.date <= D.today()).length, spieler: Sp.d ? Sp.d.signal.length : 0, erinnerungen: rmDue().length, notizen: notesOpen().length, team: mtOpen().length, material: Store.all('material').filter(q => !matOk({ ...q })).length, einrichtung: setupTasks().filter(q => !q.ok).length }, tile = ([k, ic, t, s]) => `<button class="mt4" style="--mc:${MC[k] || '#5a43bd'}" data-a="open" data-h="#/mehr/${k}" title="${esc(s)}"><span class="ic">${icon(ic)}</span><b>${t.replace('Spieltags-Aufgaben', 'Spieltags-<br>Aufgaben').replace('Kabinen-Bildschirm', 'Kabinen-<br>Bildschirm').replace('Entwicklungspläne', 'Entwicklungs-<br>pläne').replace('Spielergespräche', 'Spieler-<br>gespräche')}</b>${cnt[k] ? `<em>${cnt[k]}</em>` : ''}</button>`;
  const voll = ed ? kat : kat.filter(q => q.items.length);
  voll.forEach((q, n) => { h += sec(q.l, n ? '' : kopf) + (ed ? `<div class="card list medit" data-kat="${q.k}">${q.items.map((x, i, a) => erow(x, i, a, false, !n, n === voll.length - 1)).join('')}</div>` : `<div class="mtiles" data-kat="${q.k}">${q.items.map(tile).join('')}</div>`); });
  if (!voll.length) h += sec('Menü', kopf);
  if (low.length || ed) h += ed ? sec('Selten genutzt') + `<div class="card list medit" data-kat="low">${low.map((x, i, a) => erow(x, i, a, true, true, true)).join('')}</div>` : `<details class="mlow"><summary>Selten genutzt · ${low.length}</summary><div class="mtiles">${low.map(tile).join('')}</div></details>`;
  return h;
}
const MDrag = { el: null };
document.addEventListener('pointerdown', e => { const g = e.target.closest && e.target.closest('[data-grip]'); if (!g) return; e.preventDefault(); MDrag.el = g.closest('.mrow'); MDrag.el.classList.add('drag'); MDrag.y = null; clearInterval(MDrag.t); MDrag.t = setInterval(mDragLauf, 16); try { g.setPointerCapture(e.pointerId); } catch (_) { } });
const mDragPlace = y => { const el = MDrag.el; if (!el) return;
  const L = $$('.medit'), box = L.find(c => y < c.getBoundingClientRect().bottom + 22) || L[L.length - 1], nx = $$('.mrow', box).filter(r => r !== el).find(r => { const b = r.getBoundingClientRect(); return y < b.top + b.height / 2; });
  if (nx) { if (el.nextElementSibling !== nx) box.insertBefore(el, nx); } else if (box.lastElementChild !== el) box.appendChild(el); };
document.addEventListener('pointermove', e => { if (!MDrag.el) return; e.preventDefault(); MDrag.y = e.clientY; mDragPlace(e.clientY); });
// Nah am oberen oder unteren Rand läuft die Liste mit, damit man auch lange Wege ziehen kann
const mDragLauf = () => { const y = MDrag.y, v = y == null ? 0 : y < 120 ? -10 : y > innerHeight - 120 ? 10 : 0; if (v) { scrollBy(0, v); mDragPlace(y); } };
const mDragEnd = () => { if (!MDrag.el) return; clearInterval(MDrag.t); MDrag.el.classList.remove('drag'); MDrag.el = null; const L = Object.fromEntries($$('.medit').map(c => [c.dataset.kat, $$('.mrow', c).map(r => r.dataset.mk)])), low = L.low || []; delete L.low; menuListen(L, low); render(); };
document.addEventListener('pointerup', mDragEnd); document.addEventListener('pointercancel', mDragEnd);

// ── Globale Suche ──
function searchIndex() {
  const o = [], add = (g, t, s, a, d, x = '') => o.push({ g, t: String(t || ''), s: String(s || ''), a, d, q: norm(t + ' ' + s + ' ' + x) });
  for (const p of players()) add('Spieler', p.short || p.name, [p.number ? '#' + p.number : '', GROUPL[pgroup(p)], tierOf(p.tier).l].filter(Boolean).join(' · '), 'devPlayer', { id: p.id }, posText(p));
  for (const g of Store.all('game').sort((a, b) => b.date.localeCompare(a.date))) add('Spiele', g.opponent, [D.full(g.date), g.type, resText(g), g.cancelled ? 'abgesagt' : ''].filter(Boolean).join(' · '), 'go', { h: '#/spiele/' + encodeURIComponent(g.id) }, [g.venue, g.note, g.review, g.reviewTrain].filter(Boolean).join(' '));
  for (const c of Store.all('club')) add('Vereine', c.name, clubPlace(c), 'openClub', { id: c.id }, c.note || '');
  for (const c of Store.all('contact')) add('Kontakte', c.name || c.team || c.club, [c.role, c.club, c.team, c.jahrgang].filter(Boolean).join(' · '), 'editContact', { id: c.id }, c.phone || '');
  for (const e of Store.all('exercise')) add('Übungen', exName(e), [e.cat, fitRange(e)].filter(Boolean).join(' · '), 'exOpen', { id: e.id }, [e.setup, e.rules, e.coach, e.expl].filter(Boolean).join(' ').slice(0, 600));
  for (const e of Store.all('athletic')) add('Athletik', e.name, [e.cat, e.sub].filter(Boolean).join(' · '), 'athOpen', { id: e.id }, e.area || '');
  for (const t of Store.all('topic')) add('Lexikon', t.title, LEXL[topicArea(t)], 'topicOpen', { id: t.id }, topicCues(t).join(' '));
  for (const g of Store.all('goal')) add(g.area === 'ideen' ? 'Ideen' : 'Ziele', g.title, g.sub || (ZAREAS.find(a => a.k === g.area) || {}).l, 'editGoal', { id: g.id }, g.text || '');
  for (const e of allEvents().reverse()) add('Termine', termTitle(e), [D.full(e.date), e.time, termOf(e).l].filter(Boolean).join(' · '), 'termEdit', { week: e.key, id: e.id }, e.note || '');
  for (const r of reminders()) add('Erinnerungen', r.title, D.full(r.date), 'rmEdit', { id: r.id }, r.note || '');
  for (const x of Store.all('ptask')) add('Aufgaben', x.title, [(Store.data(x.phase) || {}).label, x.done ? 'erledigt' : 'offen'].filter(Boolean).join(' · '), 'editPtask', { id: x.id });
  for (const x of mtasks()) add('Beschlüsse', x.title, x.done ? 'erledigt' : mtWhen(x), 'mtEdit', { id: x.id });
  for (const x of Store.all('stopic')) add('Trainerteam-Themen', x.title, x.done ? 'besprochen' : 'offen', 'editStopic', { id: x.id }, x.note || '');
  for (const x of Store.all('material')) add('Material', x.name, `${+x.have || 0} von ${matNeed(x)}`, 'editMat', { id: x.id });
  for (const x of Store.all('scout')) add('Scouting', x.name, [x.club, x.pos].filter(Boolean).join(' · '), 'editScout', { id: x.id });
  for (const x of staffAll()) add('Trainerteam', x.name, x.role, 'editStaff', { id: x.id });
  for (const [k, , t, s] of menuItems()) add('Seiten', t, s, 'go', { h: '#/mehr/' + k });
  for (const [t, s, h] of [['Zyklen & Aufgaben', 'Saison', '#/saison/zyklen'], ['Wochenübersicht', 'Saison', '#/saison/woche'], ['Alle Spiele, Formkurve', 'Saison', '#/saison/spiele'], ['Testspielplanung, Gegnerpool', 'Saison', '#/saison/spiele/tests'], ['Periodisierung, Ferien', 'Saison', '#/saison/periodisierung'], ['Tiers, Einstufung', 'Kader', '#/kader/tiers'], ['Feld, Positionen', 'Kader', '#/kader/feld'], ['Trainingsbeteiligung', 'Kader', '#/kader/beteiligung'], ['Einsatzzeiten', 'Kader', '#/kader/einsatz'], ['Trainingswoche', 'Training', '#/training/woche'], ['Übungen', 'Training', '#/training/uebungen'], ['Spielerentwicklung, Entwicklungs-Check', 'Ziele', '#/mehr/ziele/entw']]) add('Seiten', t, s, 'go', { h });
  return o;
}
const GS_ORDER = ['Seiten', 'Spieler', 'Spiele', 'Vereine', 'Kontakte', 'Übungen', 'Lexikon'];
function searchHtml(q) {
  const ws = norm(q).trim().split(' ').filter(Boolean); if (!ws.length) return `<div class="tiny mute" style="padding:8px 4px">Spieler, Spiele, Vereine, Kontakte, Übungen, Lexikon, Ziele, Termine, Aufgaben, Material … Auch Notizen und Coachingpunkte werden durchsucht.<br><br><b>Oder frag die App:</b> Wann ist das nächste Spiel? Wer fehlt beim Training? Wie ging es gegen … aus?</div>`;
  const hit = (UI.gs || (UI.gs = searchIndex())).filter(x => ws.every(w => x.q.includes(w))).map(x => { const t = norm(x.t); return { x, s: ws.reduce((n, w) => n + (t.startsWith(' ' + w) ? 5 : t.includes(' ' + w) ? 3 : t.includes(w) ? 2 : 0), 0) }; }).sort((a, b) => b.s - a.s);
  if (!hit.length) return `<div class="empty">Nichts gefunden zu „${esc(q)}“.</div>`; const gr = new Map(); for (const h of hit) { if (!gr.has(h.x.g)) gr.set(h.x.g, []); gr.get(h.x.g).push(h); }
  const rank = ([g, l]) => l[0].s * 10 - (GS_ORDER.indexOf(g) < 0 ? 9 : GS_ORDER.indexOf(g));
  return [...gr.entries()].sort((a, b) => rank(b) - rank(a)).map(([g, l]) => `<div class="sub"><span class="grow">${esc(g)}</span><span class="tiny mute">${l.length}</span></div><div class="card list">${l.slice(0, UI.gsAll === g ? 60 : 5).map(({ x }) => `<div class="li" data-a="gsGo" data-x="${x.a}" ${Object.entries(x.d).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}><div class="grow"><div class="t">${esc(x.t)}</div>${x.s ? `<div class="s">${esc(x.s)}</div>` : ''}</div>${icon('chev', 'chev')}</div>`).join('')}${l.length > 5 && UI.gsAll !== g ? `<button class="link sm" data-a="gsMore" data-v="${esc(g)}">alle ${l.length} zeigen</button>` : ''}</div>`).join('');
}
function searchSheet() { UI.gs = null; UI.gsAll = ''; const q = UI.gsq || ''; Sheet.open('Suche', `<input class="search gsin" id="gs-q" type="search" placeholder="Wonach suchst du?" value="${esc(q)}" autocomplete="off" enterkeyhint="search"><div id="gs-r">${frHtml(q)}${searchHtml(q)}</div>`, '', () => { const i = $('#gs-q'); i.focus(); i.select(); }); }

// ── Feiertage NRW (bewegliche aus dem Osterdatum) ──
function easter(y) { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mo = Math.floor((h + l - 7 * m + 114) / 31), da = (h + l - 7 * m + 114) % 31 + 1; return `${y}-${String(mo).padStart(2, '0')}-${String(da).padStart(2, '0')}`; }
const feiertage = y => { const o = easter(y); return [[`${y}-01-01`, 'Neujahr'], [D.add(o, -2), 'Karfreitag'], [D.add(o, 1), 'Ostermontag'], [`${y}-05-01`, 'Tag der Arbeit'], [D.add(o, 39), 'Christi Himmelfahrt'], [D.add(o, 50), 'Pfingstmontag'], [D.add(o, 60), 'Fronleichnam'], [`${y}-10-03`, 'Tag der Einheit'], [`${y}-11-01`, 'Allerheiligen'], [`${y}-12-25`, '1. Weihnachtstag'], [`${y}-12-26`, '2. Weihnachtstag']]; };
const holName = date => { const v = holDays()[date]; return typeof v === 'string' ? v : ''; };
// einzelne freie Tage einer Woche (ohne ganze Ferienwochen)
const holSingles = m => holidays()[D.week(m).key] ? [] : [0, 1, 2, 3, 4, 5, 6].map(i => D.add(m, i)).filter(isHoliday);

// ── Periodisierungsplan: erstes Antippen zeigt Gegner + Ergebnis, zweites öffnet das Spiel ──
function pwPop(el) {
  const g = Store.get(el.dataset.id), old = $('#calpop'); if (old) old.remove(); if (!g) return; const lv = lvGroup(g) || [g], p = document.createElement('div'); p.id = 'calpop'; p.className = 'tapp'; p.dataset.for = g.id;
  p.innerHTML = `<div class="cp-d">${D.long(g.date)}${g.type ? ' · ' + esc(g.type) : ''}${g.ha ? ' · ' + (g.ha === 'H' ? 'Heim' : 'Auswärts') : ''}</div>${lv.map(x => { const o = outcome(x); return `<div class="cp-r"><b>${esc(shortOpp(x.opponent))}</b><span class="cp-res" ${o ? `style="color:${OUT[o].c}"` : ''}>${x.cancelled ? 'abgesagt' : hasRes(x) ? esc(resText(x)) : g.date >= D.today() ? esc(kickText(x) || 'noch offen') : 'Ergebnis fehlt'}</span></div>`; }).join('')}<button class="link sm" data-a="open" data-h="${gameHref(g)}">Spiel öffnen ›</button>`;
  document.body.appendChild(p); const r = el.getBoundingClientRect(), w = p.offsetWidth; p.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px'; p.style.top = (r.top - p.offsetHeight - 8 > 60 ? r.top - p.offsetHeight - 8 : r.bottom + 8) + 'px';
}
document.addEventListener('click', e => { const p = $('#calpop'); if (p && p.classList.contains('tapp') && !(e.target.closest && e.target.closest('.pwg[data-id]'))) setTimeout(() => p.remove(), 0); });

// ── Einrichtungs-Assistent ──
const setupCfg = () => ({ on: false, done: {}, ...(Store.data('setting:setup') || {}) });
function setupTasks() {
  const ps = players(), d = setupCfg().done, some = f => ps.length > 0 && ps.every(f);
  return [
    ['saison', 'Saisonphasen anlegen', 'Vorbereitung, Wettkampf, Winterpause', phases().length >= 2, 'step:1'], ['tage', 'Trainingstage und Zeiten', 'daraus entstehen Trainingswoche und Kabine', !!Object.values((Store.data('setting:main') || {}).trainTimes || {}).filter(Boolean).length, 'step:2'],
    ['kader', 'Spieler eintragen', 'Vornamen reichen, gern mit Nummer', ps.length >= 11, 'step:3'], ['spiele', 'Spiele eintragen', 'Liga und Testspiele', Store.all('game').length > 0, 'step:4'],
    ['pos', 'Positionen je Spieler', 'Stamm und „kommt in Frage“ – Grundlage für Feld und Kadervorschlag', some(p => Object.keys(p.posv || {}).length), '#/kader/positionen'], ['tier', 'Spieler einstufen', 'Top, Gut, Okay oder ?', some(p => p.tier), '#/kader/tiers'], ['num', 'Rückennummern', '', some(p => p.number), '#/kader/spieler'],
    ['staff', 'Trainerteam eintragen', 'wer ist dabei?', staffAll().length > 0, '#/mehr/team'], ['duty', 'Zuständigkeiten verteilen', 'wer macht was am Spieltag und im Training?', Object.values((Store.data('setting:duties') || {}).who || {}).some(Boolean), '#/mehr/team/aufgaben'], ['hol', 'Ferien und Feiertage', 'Periodisierung → + Ferien', !!Store.data('setting:holidays'), '#/saison/periodisierung'],
    ['mat', 'Materialliste', 'Standardliste übernehmen oder eigene anlegen', Store.all('material').length > 0, 'do:mat'], ['goals', 'Ziele für die Saison', 'mit Startzielen beginnen und anpassen', Store.all('goal').length > 0, 'do:goals'], ['ex', 'Übungen sammeln', 'aus PowerPoint, Notizen oder von Hand', Store.all('exercise').length >= 8, '#/training/uebungen'], ['kal', 'Kalender verbinden', 'Spiele und Trainings im Handy-Kalender', kalSet().on, '#/mehr/kalender'],
  ].map(([k, l, s, auto, to]) => ({ k, l, s, to, ok: auto || !!d[k], auto }));
}
const setupShow = () => { const c = setupCfg(); return c.on || (!phases().length || players().length < 11); };
function viewSetup() {
  const T = setupTasks(), n = T.filter(x => x.ok).length, next = T.find(x => !x.ok);
  let h = `<div class="khero"><span>${icon('flag')}</span><div class="grow"><b>${esc(TEAMS[TEAM])} einrichten</b><small>${n} von ${T.length} Schritten fertig</small><div class="prog"><i style="width:${n / T.length * 100}%"></i></div></div></div>`;
  if (next) h += `<button class="btn primary block" data-a="suGo" data-to="${next.to}" style="margin-bottom:6px">Weiter: ${esc(next.l)}</button>`; else h += `<div class="alldone card"><span>✓</span><div><b>Alles eingerichtet</b><small>Der Punkt verschwindet aus „Zu erledigen“.</small></div></div>`;
  const row = x => `<div class="li surow ${x.ok ? 'ok' : ''}"><button class="sucheck" data-a="suDone" data-k="${x.k}" ${x.auto ? 'disabled' : ''} aria-label="${x.ok ? 'Erledigt' : 'Als erledigt markieren'}">${x.ok ? '✓' : ''}</button><div class="grow" data-a="suGo" data-to="${x.to}"><div class="t">${esc(x.l)}</div>${x.s ? `<div class="s">${esc(x.s)}</div>` : ''}</div>${icon('chev', 'chev')}</div>`;
  h += sec('Das Wichtigste') + `<div class="card list">${T.slice(0, 4).map(row).join('')}</div>` + sec('Danach, in Ruhe') + `<div class="card list">${T.slice(4).map(row).join('')}</div><div class="tiny mute" style="margin:6px 4px">Erledigtes erkennt die App selbst. Was du nicht brauchst, hakst du links einfach ab.</div>`;
  return { title: 'Einrichtung', back: true, html: h };
}
const suDate = (s, m, d) => { const y = seasonY() + (m < 7 ? 1 : 0); return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; };
const SU_SEASON = [['a', 'Erstes Training der Saison', 7, 20], ['b', 'Erstes Ligaspiel', 9, 5], ['c', 'Beginn der Winterpause', 12, 14], ['d', 'Erstes Training nach der Pause', 1, 11], ['e', 'Erstes Ligaspiel der Rückrunde', 3, 1], ['f', 'Letztes Ligaspiel', 6, 12], ['g', 'Ende der Saison', 6, 27]];
const SU_POS = s => { const x = s.toLowerCase().trim(), P = POSV.find(p => p.l.toLowerCase() === x || p.k.toLowerCase() === x); if (P) return { posv: { [P.k]: 1 }, best: P.k, group: PGRP[P.g] }; const g = /^(tw|tor)/.test(x) ? 'TW' : /^(abw|iv|vert)/.test(x) ? 'Abwehr' : /^(mit|zm|mf)/.test(x) ? 'Mittelfeld' : /^(stu|ang|st|fl)/.test(x) ? 'Sturm' : ''; return g ? { group: g, ...(g === 'TW' ? { posv: { TW: 1 }, best: 'TW' } : {}) } : null; };
function suPlayers(t) { return t.split('\n').map(l => l.replace(/^\s*[-•*]\s*/, '').trim()).filter(Boolean).map(l => { const o = { name: '', number: '', tier: '', group: '', posv: {}, best: '' }; for (const p of l.split(/[,;\t]+/).map(x => x.trim()).filter(Boolean)) { const nm = /^#?(\d{1,2})$/.exec(p); if (nm) { o.number = +nm[1]; continue; } const ps = o.name && SU_POS(p); if (ps) { Object.assign(o, ps); continue; } if (!o.name) { const m = /^#?(\d{1,2})[.)]?\s+(.+)$/.exec(p) || /^(.+?)\s+#?(\d{1,2})$/.exec(p); if (m) { const a = /^\d/.test(m[1]) ? [m[1], m[2]] : [m[2], m[1]]; o.number = +a[0]; o.name = a[1]; } else o.name = p; } } o.short = o.name; return o; }).filter(o => o.name); }
function suGames(t) { return t.split('\n').map(l => l.trim()).filter(Boolean).map(l => { const dm = /(\d{1,2})\.(\d{1,2})\.?(\d{2,4})?/.exec(l); if (!dm) return null; const m = +dm[2], y = dm[3] ? (+dm[3] < 100 ? 2000 + +dm[3] : +dm[3]) : seasonY() + (m < 7 ? 1 : 0), tm = /\b(\d{1,2})[:.](\d{2})\s*(?:uhr)?\b/i.exec(l.replace(dm[0], ' ')), ty = GTYPES.find(x => new RegExp('\\b' + x, 'i').test(l)) || (/freundschaft/i.test(l) ? 'Test' : 'Liga'), ha = /(^|[\s,;(])(h|heim)([\s,;)]|$)/i.test(l) ? 'H' : /(^|[\s,;(])(a|auswärts)([\s,;)]|$)/i.test(l) ? 'A' : '';
  const opp = l.replace(dm[0], ' ').replace(tm ? tm[0] : '', ' ').replace(/(^|[\s,;(])(h|a|heim|auswärts|uhr)(?=[\s,;)]|$)/gi, ' ').replace(new RegExp(`\\b(${GTYPES.join('|')}|testspiel|ligaspiel|pokalspiel|mo|di|mi|do|fr|sa|so)\\b\\.?`, 'gi'), ' ').replace(/[,;()\t]+/g, ' ').replace(/\s+[-–:]\s+/g, ' ').replace(/\s+/g, ' ').trim(); return { opponent: opp || 'Gegner offen', date: `${y}-${String(m).padStart(2, '0')}-${dm[1].padStart(2, '0')}`, kickoff: tm ? tm[1].padStart(2, '0') + ':' + tm[2] : '', ha, type: ty }; }).filter(Boolean); }
function suSheet() {
  const U = UI.su, st = U.step, T = ['', 'Saison', 'Trainingstage', 'Spieler', 'Spiele'], head = `<div class="su-p">${[1, 2, 3, 4].map(i => `<i class="${i < st ? 'done' : i === st ? 'on' : ''}">${i < st ? '✓' : i}</i>`).join('<s></s>')}</div>`;
  let b = '', s = setting();
  if (st === 1) b = phases().length ? `<div class="alldone card"><span>✓</span><div><b>${phases().length} Saisonphasen angelegt</b><small>Ändern unter Wappen → Einstellungen.</small></div></div>` : `<p class="small">Sieben Daten reichen – daraus baut die App Hin- und Rückrunde mit Vorbereitung, Wettkampf und Nachbereitung. Ungefähr ist völlig okay, du kannst später alles ändern.</p>${SU_SEASON.map(([k, l, m, d]) => `<div class="surowd"><label for="su-${k}">${l}</label><input type="date" id="su-${k}" value="${U.v[k] || suDate(0, m, d)}"></div>`).join('')}`;
  if (st === 2) b = `<p class="small">An welchen Tagen trainiert ihr, und wann geht es los?</p>${[1, 2, 3, 4, 5, 6, 7].map(d => { const on = (U.v.days || s.trainingDays || []).includes(d); return `<div class="surowd"><button class="chip ${on ? 'on' : ''}" data-a="suDay" data-d="${d}" aria-pressed="${on}">${WD[d]}</button>${on ? `<input type="time" id="su-t${d}" value="${esc((U.v.times || s.trainTimes || {})[d] || '17:30')}" aria-label="Beginn ${WD[d]}">` : '<span class="tiny mute">frei</span>'}</div>`; }).join('')}<div class="two" style="margin-top:12px"><div class="f"><label for="su-dur">Dauer (Min)</label><input type="number" id="su-dur" value="${esc(U.v.dur || s.trainDuration || 90)}"></div><div class="f"><label for="su-len">Spieldauer (Min)</label><input type="number" id="su-len" value="${esc(U.v.len || s.gameLen || (TEAM === 'herren' ? 90 : 70))}"></div></div>`;
  if (st === 3) { const l = suPlayers(U.v.pl || ''); b = `<p class="small">Ein Spieler pro Zeile. Nummer und Position sind freiwillig, z. B. <b>Max, 7, Sturm</b>. ${players().length ? `Schon eingetragen: ${players().length}.` : 'Nur Vornamen – so bleiben die Daten sparsam.'}</p><textarea id="su-pl" data-a="suLive" class="su-ta" placeholder="Vorname, 7, Sturm&#10;Vorname, 1, TW&#10;Vorname">${esc(U.v.pl || '')}</textarea><div class="tiny mute" id="su-c">${cap(l.length, 'Spieler erkannt', 'Spieler erkannt')}</div>`; }
  if (st === 4) { const l = suGames(U.v.gm || ''); b = `<p class="small">Ein Spiel pro Zeile – am einfachsten aus fussball.de oder Excel kopieren, z. B. <b>12.09. 11:00 H SV Muster Liga</b>. H = Heim, A = auswärts.</p><textarea id="su-gm" data-a="suLive" class="su-ta" placeholder="12.09. 11:00 H SV Muster Liga&#10;19.09. 12:30 A FC Beispiel Liga">${esc(U.v.gm || '')}</textarea><div id="su-c">${suGamePrev(l)}</div>`; }
  Sheet.open(`Einrichtung · ${T[st]}`, head + b, `${st > 1 ? '<button class="btn" data-a="suStep" data-d="-1">Zurück</button>' : ''}<button class="btn" data-a="suStep" data-d="1">Überspringen</button><button class="btn primary" data-a="suSave">${st === 4 ? 'Speichern & fertig' : 'Weiter'}</button>`);
}
const suGamePrev = l => l.length ? `<div class="card list" style="margin-top:8px">${l.slice(0, 40).map(g => `<div class="li"><div class="grow"><div class="t">${esc(g.opponent)}</div><div class="s">${esc([D.long(g.date), g.kickoff, g.ha === 'H' ? 'Heim' : g.ha === 'A' ? 'Auswärts' : '', g.type].filter(Boolean).join(' · '))}</div></div></div>`).join('')}</div>` : '<div class="tiny mute">Noch kein Spiel erkannt.</div>';
function suKeep() { const U = UI.su, v = U.v; if (U.step === 1) for (const [k] of SU_SEASON) { const i = $('#su-' + k); if (i) v[k] = i.value; } if (U.step === 2) { v.times = v.times || { ...(setting().trainTimes || {}) }; for (let d = 1; d <= 7; d++) { const i = $('#su-t' + d); if (i) v.times[d] = i.value; } v.dur = $('#su-dur').value; v.len = $('#su-len').value; } if (U.step === 3) v.pl = $('#su-pl').value; if (U.step === 4) v.gm = $('#su-gm').value; }
Object.assign(window.AX, {
  gSearch: async () => { await Modal.close(); searchSheet(); },
  gsMore: el => { UI.gsAll = el.dataset.v; $('#gs-r').innerHTML = searchHtml(UI.gsq || ''); },
  gsGo: async el => { const { x } = el.dataset; if (x === 'go') { await Sheet.close(); go(el.dataset.h); } else if (A[x]) A[x](el); },
  menuEdit: () => { UI.menuEdit = !UI.menuEdit; render(); },
  // Pfeil am Rand einer Kategorie: weiter in die nächste
  menuMove: el => { const S = menuSorted(), k = el.dataset.k, d = +el.dataset.d, L = Object.fromEntries(S.kat.map(q => [q.k, q.items.map(x => x[0])])), low = S.low.map(x => x[0]), n = Object.keys(L), v = n.find(x => L[x].includes(k)), l = v ? L[v] : low, i = l.indexOf(k), j = i + d; if (i < 0) return;
    if (j >= 0 && j < l.length) [l[i], l[j]] = [l[j], l[i]]; else { const z = v && L[n[n.indexOf(v) + d]]; if (!z) return; l.splice(i, 1); d < 0 ? z.push(k) : z.unshift(k); } menuListen(L, low); render(); },
  menuLow: el => { const S = menuSorted(), k = el.dataset.k, L = Object.fromEntries(S.kat.map(q => [q.k, q.items.map(x => x[0])])), low = S.low.map(x => x[0]); if (low.includes(k)) { low.splice(low.indexOf(k), 1); L[menuKat(k)].push(k); } else { for (const x in L) L[x] = L[x].filter(y => y !== k); low.push(k); } menuListen(L, low); render(); },
  pwGame: el => { const p = $('#calpop'); if (matchMedia('(hover:hover)').matches || (p && p.dataset.for === el.dataset.id)) { if (p) p.remove(); return go(el.dataset.h); } pwPop(el); },
  feierNRW: () => { const ps = phases(), y0 = +ps[0].start.slice(0, 4), y1 = +ps[ps.length - 1].end.slice(0, 4), dd = { ...holDays() }; let n = 0; for (let y = y0; y <= y1; y++) for (const [d, l] of feiertage(y)) if (d >= ps[0].start && d <= ps[ps.length - 1].end && typeof dd[d] !== 'string') { dd[d] = l; n++; } if (n && !Store.put('setting:holidays', 'setting', { ...(Store.data('setting:holidays') || {}), days: dd })) return; toast(n ? `${n} Feiertage eingetragen` : 'Feiertage sind schon drin'); render(); },
  setupStart: () => { if (!setupCfg().on) Store.put('setting:setup', 'setting', { since: D.today(), ...setupCfg(), on: true }); UI.su = { step: phases().length ? 2 : 1, v: {} }; render(); suSheet(); },
  suGo: async el => { const to = el.dataset.to; await Modal.close(); if (to.startsWith('step:')) { UI.su = { step: +to.slice(5), v: {}, one: true }; return suSheet(); } if (to === 'do:mat') { if (players().length && !Store.all('material').length) { Store.data('setting:migr30mat') || migrateMaterial(); Store.flushSoon(); } return go('#/mehr/material'); } if (to === 'do:goals') { if (!Store.all('goal').length) { seedZiele(); Store.flushSoon(); } return go('#/mehr/ziele'); } go(to); },
  suDone: el => { const c = setupCfg(), k = el.dataset.k; Store.put('setting:setup', 'setting', { ...c, on: true, done: { ...c.done, [k]: !c.done[k] } }); render(); },
  suDay: el => { suKeep(); const v = UI.su.v, d = +el.dataset.d, l = new Set(v.days || setting().trainingDays || []); l.has(d) ? l.delete(d) : l.add(d); v.days = [...l].sort(); suSheet(); },
  suStep: async el => { suKeep(); const n = UI.su.step + +el.dataset.d; if (n > 4) { await Sheet.close(); return go('#/mehr/einrichtung'); } UI.su.step = Math.max(1, n); suSheet(); },
  suSave: async () => { suKeep(); const U = UI.su, v = U.v;
    if (U.step === 1 && !phases().length) { const [a, b, c, d, e, f, g] = SU_SEASON.map(x => v[x[0]]), all = [a, b, c, d, e, f, g]; if (all.some(x => !x) || all.some((x, i) => i && x <= all[i - 1])) return toast('Bitte alle Daten eintragen – sie müssen aufeinander folgen', 3000);
      const mo = x => D.week(x).monday, so = x => D.add(D.week(x).monday, 6), N = [['HR', 'vorb', 'Vorbereitung', mo(a), D.add(mo(b), -1)], ['HR', 'wettk', 'Wettkampf', mo(b), D.add(mo(c), -1)], ['HR', 'nachb', 'Nachbereitung', mo(c), D.add(mo(d), -1)], ['RR', 'vorb', 'Vorbereitung', mo(d), D.add(mo(e), -1)], ['RR', 'wettk', 'Wettkampf', mo(e), so(f)], ['RR', 'nachb', 'Nachbereitung', D.add(so(f), 1), so(g)]].filter(x => x[3] <= x[4]); N.forEach(([makro, type, label, start, end]) => Store.put(uid('phase'), 'phase', { makro, type, label, start, end })); }
    if (U.step === 2) { const days = v.days || setting().trainingDays || []; if (!days.length) return toast('Bitte mindestens einen Tag wählen'); Store.put('setting:main', 'setting', { ...setting(), trainingDays: days, trainTimes: Object.fromEntries(days.map(d => [d, (v.times || {})[d] || '17:30'])), trainDuration: +v.dur || 90, gameLen: +v.len || 70 }); }
    if (U.step === 3) { const have = new Set(players().map(p => norm(p.name))), l = suPlayers(v.pl || '').filter(p => !have.has(norm(p.name))); l.forEach(p => Store.put(uid('player'), 'player', p)); v.pl = ''; if (l.length) toast(`${l.length} Spieler angelegt`); }
    if (U.step === 4) { const have = new Set(Store.all('game').map(g => g.date + norm(g.opponent))), l = suGames(v.gm || '').filter(g => !have.has(g.date + norm(g.opponent))); l.forEach(g => Store.put(uid('game'), 'game', g)); v.gm = ''; if (l.length) toast(`${cap(l.length, 'Spiel', 'Spiele')} angelegt`); }
    if (!setupCfg().on) Store.put('setting:setup', 'setting', { since: D.today(), ...setupCfg(), on: true });
    if (U.one || U.step === 4) { await Sheet.close(); go('#/mehr/einrichtung'); return render(); } U.step++; render(); suSheet(); },
});
document.addEventListener('input', e => { const el = e.target; if (el.id === 'gs-q') { UI.gsq = el.value; UI.gsAll = ''; clearTimeout(UI._gs); UI._gs = setTimeout(() => { const r = $('#gs-r'); if (r) r.innerHTML = frHtml(UI.gsq) + searchHtml(UI.gsq); }, 120); }
  if (el.id === 'su-pl') $('#su-c').textContent = cap(suPlayers(el.value).length, 'Spieler erkannt', 'Spieler erkannt'); if (el.id === 'su-gm') $('#su-c').innerHTML = suGamePrev(suGames(el.value)); });
document.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && Store.settled && !Live.open) { e.preventDefault(); if ($('#gs-q')) $('#gs-q').focus(); else if ($('#sheet').hidden) window.AX.gSearch(); } });
