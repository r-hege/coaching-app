'use strict';
/* Sonntag-Durchlauf (Version 5.4): ein Pop-up mit drei Seiten – Rückblick, Spieler, Neue Woche.
   Alles Wichtige steht direkt auf der Seite. Fenster zum Eintragen öffnen sich darüber und führen hierher zurück.
   week:<KW>.talks { Tag: [Spieler] } = geplante Gespräche · week:<KW>.soOk = Datum, an dem die Woche fertig vorbereitet war
   Dazu: Zeiten eines Spiels verschieben und die Zählung der App-Nutzung (nur auf dem Gerät, Auswertung Ende April 2027). */
window.AX = window.AX || {};

const paTage = key => weekDays(key).map(d => ({ d, date: D.add(D.fromKey(key), d - 1), dd: ((weekData(key).days || {})[d]) || {} })).filter(x => !x.dd.cancelled && phaseAt(x.date) && !(isHoliday(x.date) && !trainingPlanned(x.dd)));
// ── Gespräche der Woche: wer am längsten keins hatte, zwei pro Training ──
const talksOf = key => (weekData(key).talks || {});
function talksVorschlag(key) { const tg = paTage(key).filter(x => x.date >= D.today()), f = gsFaellig().map(x => x.p.id), o = {}; tg.forEach(x => { const l = f.filter(id => !(x.dd.vorab || []).includes(id) && !Object.values(o).flat().includes(id)).slice(0, 2); if (l.length) o[x.d] = l; }); return o; }
const talkDone = (id, von) => gsOf(id).some(g => g.date >= von);
const talkChips = (key, l) => l.filter(id => Store.items.has(id)).map(id => { const ok = talkDone(id, D.fromKey(key)); return `<button class="attc ${ok ? 'best' : ''}" data-a="gsPrep" data-id="${esc(id)}">${ok ? '<i>✓</i>' : ''}${esc(playerName(id))}</button>`; }).join('');
const talkRow = (key, d) => { const l = (talksOf(key)[d] || []).filter(id => Store.items.has(id)); return l.length ? `<div class="sub"><span class="grow">Gespräche heute</span><button class="link" data-a="talkEdit" data-week="${key}">Ändern</button></div><div class="att-chips">${talkChips(key, l)}<button class="attc pk" data-a="gsTag" data-week="${key}" data-day="${d}">Zettel</button></div>` : ''; };

// ── Sonntag ──
const soWochen = () => { const t = D.today(), wt = (D.parse(t).getDay() + 6) % 7, m = D.week(t).monday; return wt >= 4 ? { alt: D.week(t).key, neu: D.week(D.add(m, 7)).key } : { alt: D.week(D.add(m, -7)).key, neu: D.week(t).key }; };
const soKopf = (t, ok, r = '') => `<h3 class="soh"><i class="${ok ? 'ok' : ''}">${ok ? '✓' : ''}</i><span class="grow">${t}</span>${r}</h3>`;
const soBtn = (a, l, p) => `<button class="btn sm ${p ? 'primary' : ''}" ${a}>${l}</button>`;
function soTeile() {
  const W = soWochen(), t = D.today(), mon = D.fromKey(W.alt), A = [], B = [], C = [], add = (L, ok, h) => L.push({ ok, h });
  // Seite 1: Rückblick
  const gs = Store.all('game').filter(g => !g.cancelled && !g.tentative && g.date >= mon && g.date <= t && g.date <= D.add(mon, 6)).sort(byDate);
  if (gs.length) add(A, gs.every(g => hasRes(g) && (g.refl || g.goals || noRate(g) || !parseResult(g.result))), soKopf(gs.length > 1 ? 'Spiele' : 'Spiel', gs.every(g => hasRes(g) && (g.refl || g.goals || noRate(g) || !parseResult(g.result)))) + gs.map(g => { const r = hasRes(g), rf = g.refl || g.goals || noRate(g) || !parseResult(g.result), P = FOK[g.fokus]; return `<div class="sog"><div class="grow"><b>${esc(shortOpp(g.opponent))}</b><small>${D.wd(g.date)} ${D.short(g.date)}${P ? ` · Schwerpunkt ${P[0]}` : ''}</small></div>${r ? `<strong style="color:${(OUT[outcome(g)] || { c: 'inherit' }).c}">${esc(resText(g))}</strong>` : ''}${!r ? soBtn(`data-a="quickResult" data-id="${esc(g.id)}"`, 'Ergebnis', 1) : !rf ? soBtn(`data-a="goalsEdit" data-id="${esc(g.id)}"`, 'Rückblick', 1) : ''}</div>`; }).join(''));
  for (const g of gs) { const Z = aufZahl(g); if (!Z.n || !hasRes(g)) continue; add(A, Z.ok > 0, soKopf('Aufträge im Spiel', Z.ok > 0, `<span class="mute">${Z.ok} von ${Z.n}</span>`) + `<div class="sog"><div class="grow"><small>Hat der Auftrag geklappt? ${gs.length > 1 ? esc(shortOpp(g.opponent)) : 'Eine Antwort je Spieler'}</small></div>${soBtn(`data-a="aufOpen" data-id="${esc(g.id)}"`, Z.ok ? 'Ansehen' : 'Abfragen', !Z.ok)}</div>`); A[A.length - 1].frei = true; }
  const tr = weekDays(W.alt).map(d => ({ d, date: D.add(mon, d - 1), dd: ((weekData(W.alt).days || {})[d]) || {} })).filter(x => x.date <= t && phaseAt(x.date) && !(isHoliday(x.date) && !trainingPlanned(x.dd))), of = attOpen();
  if (tr.length) { const ok = !of.some(o => o.key === W.alt); add(A, ok, soKopf('Trainings', ok) + `<div class="sot">${tr.map(x => { const o = of.some(q => q.key === W.alt && q.wd === x.d), r = +x.dd.rating || 0; return `<button ${o ? `data-a="attGo" data-week="${W.alt}" data-day="${x.d}"` : `data-a="nzTag" data-week="${W.alt}" data-day="${x.d}"`} class="${o ? 'offen' : ''}"><small>${WD[x.d].slice(0, 2)}</small><b>${x.dd.cancelled || (x.dd.attweg && !x.dd.att) ? '–' : o ? 'offen' : r ? r + '/5' : '✓'}</b><em>${x.dd.cancelled ? 'abgesagt' : x.dd.attweg && !x.dd.att ? 'übersprungen' : o ? 'nachtragen' : x.dd.att ? x.dd.players ? `${x.dd.players} da` : '' : ''}</em></button>`; }).join('')}</div>`); }
  // Seite 2: Spieler
  if (players().some(p => devP(p.id))) { const o = rdOffen(), ok = !o.length; add(B, ok, soKopf('Themen der Woche', ok, '<button class="link" data-a="rdWahl">Wählen</button>') + rdThemen()); }
  const tg = paTage(W.neu).filter(x => x.date >= t);
  if (tg.length && players().length >= 8) { const T = talksOf(W.neu), n = Object.values(T).flat().length; add(B, !!n, soKopf('Gespräche', !!n, `<button class="link" data-a="talkEdit" data-week="${W.neu}">${n ? 'Ändern' : 'Selbst wählen'}</button>`) + (n ? tg.map(x => `<div class="soz"><small>${WD[x.d]}</small><div class="att-chips">${talkChips(W.neu, T[x.d] || []) || '<span class="tiny mute">keins</span>'}</div></div>`).join('') : (() => { const v = talksVorschlag(W.neu); return Object.keys(v).length ? tg.map(x => v[x.d] ? `<div class="soz"><small>${WD[x.d]}</small><div class="att-chips">${v[x.d].map(id => `<span class="attc">${esc(playerName(id))}</span>`).join('')}</div></div>` : '').join('') + `<button class="btn primary sob" data-a="soTalks" data-week="${W.neu}">So einplanen</button><div>${wmBtn('talks')}</div>` : '<div class="small mute">Alle waren in den letzten sechs Wochen dran.</div>'; })())); }
  if (players().some(p => devP(p.id))) { const l = players().filter(p => ipDue(p.id)), plan = Object.values(talksOf(W.neu)).flat(), vor = l.slice().sort((a, b) => plan.includes(b.id) - plan.includes(a.id)).slice(0, 6), n = players().length; add(B, !l.length, soKopf('Entwicklungspläne', !l.length, `<span class="mute">${n - l.length} von ${n}</span>`) + (l.length ? `<div class="att-chips">${vor.map(p => `<button class="attc" data-a="ipOpen" data-id="${esc(p.id)}"><i>+</i>${esc(p.short || p.name)}</button>`).join('')}</div>` : '<div class="small mute">Jeder Spieler hat einen laufenden Plan.</div>')); B[B.length - 1].frei = true; }
  if (ROLE !== 'viewer' && haltOffen().length) { add(B, false, soKopf('Hält es noch?', false) + haltHtml()); B[B.length - 1].frei = true; }
  if (ROLE !== 'viewer') { const v = pmOffen().slice(0, 3); if (v.length) { add(B, false, soKopf('Versprochen', false) + v.map(p => pmZeile(p)).join('')); B[B.length - 1].frei = true; } }
  // Seite 3: Neue Woche
  const w = weekData(W.neu), F = plFocus(W.neu), P = GP[w.phase];
  if (tg.length) {
    add(C, !!P, soKopf('Schwerpunkt', !!P) + `${mnKarte(W.neu)}<div class="soph">${GP5.map(k => `<button class="${w.phase === k ? 'on' : ''}" style="--c:${GP[k].c}" data-a="soPh" data-week="${W.neu}" data-v="${k}">${GP[k].s}</button>`).join('')}</div><div class="small ${P ? '' : 'mute'}">${P ? esc(P.l) : `Vorschlag: ${esc(GP[F.ph].l)}, ${esc(F.why)} ${wmBtn('phase', W.neu)}`}</div>`);
    const off = tg.filter(x => !trainingPlanned(x.dd)); add(C, !off.length, soKopf('Trainings', !off.length) + `<div class="sot">${tg.map(x => { const n = pzSteps(x.dd).length; return `<button data-a="nzTag" data-week="${W.neu}" data-day="${x.d}" class="${n ? '' : 'offen'}"><small>${WD[x.d].slice(0, 2)}</small><b>${n ? n : 'offen'}</b><em>${n ? 'Übungen' : ''}</em></button>`; }).join('')}</div>${off.length ? soBtn(`data-a="soWeg" data-h="#/training/plan/${W.neu}"`, 'Woche vorschlagen lassen', 1).replace('btn sm', 'btn sob') : ''}`);
    const iv = tg.filter(x => ivGr(x.dd).length); if (players().some(p => devP(p.id))) add(C, !!iv.length, soKopf('Individualfenster', !!iv.length) + (iv.length ? iv.map(x => `<button class="sol" data-a="ivOpen" data-week="${W.neu}" data-day="${x.d}">${WD[x.d]}: ${ivGr(x.dd).map(g => esc(ivL(g.k))).join(', ')}</button>`).join('') : `<div class="row" style="gap:8px">${tg.map(x => soBtn(`data-a="ivOpen" data-week="${W.neu}" data-day="${x.d}"`, `${WD[x.d].slice(0, 2)} Gruppen bilden`)).join('')}</div>`));
  }
  const ng = Store.all('game').filter(g => !g.cancelled && !g.tentative && g.date >= t && g.date <= D.add(D.fromKey(W.neu), 6)).sort(byDate);
  if (ng.length && players().length) add(C, ng.every(g => (g.squad || []).length), soKopf(ng.length > 1 ? 'Nächste Spiele' : 'Nächstes Spiel', ng.every(g => (g.squad || []).length)) + ng.slice(0, 3).map(g => `<div class="sog"><div class="grow"><b>${esc(shortOpp(g.opponent))}</b><small>${D.wd(g.date)} ${D.short(g.date)}${g.kickoff && !g.kickoffU ? `, ${esc(g.kickoff)}` : ''}${(g.squad || []).length ? ` · ${g.squad.length} im Kader` : ''}${(g.start11 || []).length ? ' · Startelf steht' : ''}</small></div>${(g.squad || []).length ? (g.start11 || []).length ? '' : soBtn(`data-a="pickStart" data-id="${esc(g.id)}"`, 'Startelf') : soBtn(`data-a="kvOpen" data-id="${esc(g.id)}"`, 'Kader', 1)}</div>`).join(''));
  if (tg.length) add(C, !!w.zettelAt, soKopf('Wochenzettel', !!w.zettelAt) + soBtn(`data-a="soZettel" data-v="${W.neu}"`, 'Ansehen und teilen'));
  if (ROLE !== 'viewer' && (A.length || C.length)) { const ok = !!Store.data('satz:' + W.alt); add(C, ok, soKopf('Drei Sätze für dich', ok) + tcSo(W.alt)); C[C.length - 1].frei = true; }
  return { W, s: [{ l: 'Rückblick', t: A }, { l: 'Spieler', t: B }, { l: 'Neue Woche', t: C }].filter(x => x.t.length) };
}
const soZahl = T => { const l = T.s.flatMap(x => x.t).filter(x => !x.frei); return { ok: l.filter(x => x.ok).length, n: l.length }; };
function soHtml() {
  const T = soTeile(); if (!T.s.length) return '<div class="empty">Gerade ist nichts vorzubereiten.</div>'; const i = Math.min(UI.so || 0, T.s.length - 1), S = T.s[i], Z = soZahl(T), fertig = Z.ok === Z.n, off = x => x.t.filter(y => !y.ok && !y.frei).length;
  return `<div class="so"><div class="sotabs">${T.s.map((x, j) => `<button class="${j === i ? 'on' : ''}" data-a="soTab" data-i="${j}"><b>${x.l}</b><small>${off(x) ? `${off(x)} offen` : 'fertig'}</small></button>`).join('')}</div><span class="prog"><i style="width:${Z.n ? Z.ok / Z.n * 100 : 0}%"></i></span>${S.t.map(x => `<section class="${x.ok ? 'ok' : ''}">${x.h}</section>`).join('')}
    <button class="btn primary sow" data-a="${i < T.s.length - 1 ? 'soTab' : 'soFertig'}" data-i="${i + 1}" data-week="${T.W.neu}">${i < T.s.length - 1 ? `Weiter: ${T.s[i + 1].l}` : fertig ? 'Die Woche steht' : 'Für heute fertig'}</button></div>`;
}
const soSheet = () => Modal.open('Sonntag-Durchlauf', soHtml(), 'so');
const viewSonntag = () => ({ title: 'Sonntag', back: true, html: soHtml() });
const soAuf = () => { render(); };
Object.assign(window.AX, {
  soOpen: () => { const s = soTeile().s, i = s.findIndex(x => x.t.some(y => !y.ok && !y.frei)); UI.so = Math.max(0, i); soSheet(); },   // gleich zur ersten Seite, auf der etwas offen ist
  soTab: el => { UI.so = +el.dataset.i; if (Modal.isOpen()) { soSheet(); const b = $('#modal .mdl-b'); if (b) b.scrollTop = 0; } else { render(); window.scrollTo(0, 0); } },
  soPh: el => { const k = el.dataset.week, w = weekData(k); Store.put('week:' + k, 'week', { ...w, phase: w.phase === el.dataset.v ? '' : el.dataset.v, phaseAuto: false }); soAuf(); },
  soTalks: el => { const k = el.dataset.week; Store.put('week:' + k, 'week', { ...weekData(k), talks: talksVorschlag(k) }); toast('Gespräche eingeplant'); soAuf(); },
  soWeg: async el => { await Modal.close(); go(el.dataset.h); },
  soFertig: async el => { const k = el.dataset.week; Store.put('week:' + k, 'week', { ...weekData(k), soOk: D.today() }); if (Modal.isOpen()) await Modal.close(); else go('#/heute'); toast('Gute Woche'); render(); },
  soZettel: el => { const k = el.dataset.v; Store.put('week:' + k, 'week', { ...weekData(k), zettelAt: D.today() }); render(); UI.pa = { k: 'woche', v: k }; paSheet(); },
  talkEdit: el => { const k = el.dataset.week, tg = paTage(k), alt = talksOf(k), leer = !Object.values(alt).flat().length, v = leer ? talksVorschlag(k) : alt; if (!tg.length) return toast('In dieser Woche ist kein Training'); const l = players().map(p => ({ p, d: (gsOf(p.id)[0] || {}).date || '' })).sort((a, b) => a.d.localeCompare(b.d) || byName(a.p, b.p));
    openForm({ title: 'Gespräche der Woche', value: Object.fromEntries(tg.map(x => ['t' + x.d, v[x.d] || []])), top: '<div class="tiny mute" style="margin-bottom:8px">Vorn steht, wer am längsten kein Gespräch hatte.</div>', fields: tg.map(x => ({ k: 't' + x.d, l: `${WD[x.d]} ${D.short(x.date)}`, t: 'chips', opts: l.map(({ p }) => [p.id, p.short || p.name]) })),
      onSave: async q => { if (Store.put('week:' + k, 'week', { ...weekData(k), talks: Object.fromEntries(tg.map(x => [x.d, q['t' + x.d]]).filter(([, l]) => l.length)) }) === false) return; await Sheet.close(); render(); toast('Gespräche eingeplant'); } }); },

  // ── Zeiten verschieben: fester Schritt, eigene Minuten oder neue Uhrzeit ──
  zvOpen: el => { UI.zv = { id: el.dataset.id, d: 0 }; zvSheet(); }, zvSet: el => { UI.zv.d = +el.dataset.v; zvSheet(); },
  zvPlus: el => { UI.zv.d = Math.max(-720, Math.min(720, UI.zv.d + +el.dataset.v)); zvSheet(); },
  zvSave: async () => { const Z = UI.zv, l = zvListe(Z); if (!Z.d) return toast('Bitte erst eine neue Zeit wählen'); const txt = zvText(l, Z.d); for (const g of l) { const p = {}; for (const k of ['meet', 'kickoff']) if (zvOk(g, k)) p[k] = zvUm(g[k], Z.d); if (Store.patch(g.id, 'game', p) === false) return; } await Sheet.close(); render(); textSheet('Neue Zeiten schicken', txt, 'Treffen, Anstoß, Aufgaben und Kalender sind schon angepasst.'); },
  nutzAn: () => { const N = Nutz.get(); N.on = !N.on; Nutz.save(); render(); },
});
const zvOk = (g, k) => !g[k + 'U'] && /^\d\d:\d\d$/.test(g[k] || '');
const zvMin = t => +t.slice(0, 2) * 60 + +t.slice(3), zvUm = (t, d) => { const v = Math.max(0, Math.min(1439, zvMin(t) + d)); return String(Math.floor(v / 60)).padStart(2, '0') + ':' + String(v % 60).padStart(2, '0'); };
const zvListe = Z => { const g = Store.get(Z.id); return lvGroup(g) || [g]; };
const zvText = (l, d) => { const g = l[0]; return `⏰ Neue Zeiten für ${l.length > 1 ? 'den Leistungsvergleich' : shortOpp(g.opponent)} am ${D.long(g.date)}\n${zvOk(g, 'meet') ? `\nTreffen: ${zvUm(g.meet, d)} Uhr (statt ${g.meet})` : ''}${l.filter(x => zvOk(x, 'kickoff')).map(x => `\n${l.length > 1 ? shortOpp(x.opponent) : 'Anstoß'}: ${zvUm(x.kickoff, d)} Uhr (statt ${x.kickoff})`).join('')}${g.venue ? `\n\n📍 ${g.venue}` : ''}`; };
function zvSheet() {
  const Z = UI.zv, l = zvListe(Z), g = l[0], ko = l.find(x => zvOk(x, 'kickoff')), wort = v => { const a = Math.abs(v), h = Math.floor(a / 60), m = a % 60; return `${v > 0 ? '+' : '−'}${a > 90 || a === 60 ? `${h} Std.${m ? ' ' + m : ''}` : `${a} Min.`}`; };
  if (!ko && !zvOk(g, 'meet')) return Sheet.open('Zeiten verschieben', '<div class="small">Für dieses Spiel stehen noch keine Zeiten fest.</div>', `<button class="btn primary" data-a="editGame" data-id="${esc(g.id)}">Zeiten eintragen</button>`);
  const row = (n, t) => `<div class="zvr"><span class="grow">${esc(n)}</span><s>${esc(t)}</s><b>${Z.d ? zvUm(t, Z.d) : esc(t)}</b></div>`;
  Sheet.open('Zeiten verschieben', `<div class="att-chips">${[-30, -15, 15, 30, 45, 60, 90].map(v => `<button class="attc pk ${Z.d === v ? 'on' : ''}" data-a="zvSet" data-v="${v}">${wort(v)}</button>`).join('')}</div>
    <div class="zve"><div><small>Eigene Minuten</small><span class="stepper"><button data-a="zvPlus" data-v="-5" aria-label="5 Minuten früher">−</button><b>${Z.d ? wort(Z.d) : '0'}</b><button data-a="zvPlus" data-v="5" aria-label="5 Minuten später">+</button></span></div>${ko ? `<div><label for="zv-t">${l.length > 1 ? 'Erstes Spiel um' : 'Anstoß um'}</label><input id="zv-t" type="time" value="${zvUm(ko.kickoff, Z.d)}"></div>` : ''}</div>
    <div class="card zvc ${Z.d ? 'on' : ''}">${zvOk(g, 'meet') ? row('Treffen', g.meet) : ''}${l.filter(x => zvOk(x, 'kickoff')).map(x => row(l.length > 1 ? shortOpp(x.opponent) : 'Anstoß', x.kickoff)).join('')}</div>`, `<button class="btn primary" data-a="zvSave" ${Z.d ? '' : 'disabled'}>Verschieben und Text zeigen</button>`);
}
document.addEventListener('change', e => { if (e.target.id !== 'zv-t' || !/^\d\d:\d\d$/.test(e.target.value) || !UI.zv) return; const ko = zvListe(UI.zv).find(x => zvOk(x, 'kickoff')); UI.zv.d = zvMin(e.target.value) - zvMin(ko.kickoff); zvSheet(); });

// ── Nutzung: zählt still mit, Auswertung Ende April ──
const NUTZ_ENDE = '2027-04-30';
const Nutz = { d: null,
  get() { if (!this.d) try { this.d = JSON.parse(localStorage.getItem('ca_nutz') || 'null'); } catch (_) { } return this.d || (this.d = { on: true, seit: D.today(), s: {}, t: {} }); },
  save() { clearTimeout(this.w); this.w = setTimeout(() => { try { localStorage.setItem('ca_nutz', JSON.stringify(this.d)); } catch (_) { } }, 800); },
  seite() { const N = this.get(); if (!N.on || EMBED) return; const p = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean), k = nutzKey(p); if (k === this.l) return; this.l = k; N.s[k] = (N.s[k] || 0) + 1; N.t[D.today()] = 1; this.save(); } };
// Nur Seitennamen, nie Kennungen von Spielern, Spielen oder Wochen
const nutzKey = p => { const a = p[0] || 'heute', b = p[1] || ''; return !b || /[:%\d]/.test(b) ? a === 'spiele' && b ? 'spiele/spiel' : a : a + '/' + b; };
const NUTZ_L = { heute: 'Kabine', saison: 'Saison', 'saison/woche': 'Saison, Woche', 'saison/spiele': 'Spiele', 'saison/periodisierung': 'Periodisierung', 'spiele/spiel': 'Einzelnes Spiel', 'spiele/lv': 'Leistungsvergleich', kader: 'Kader', 'kader/feld': 'Kader, Feld', 'kader/beteiligung': 'Beteiligung', 'kader/einsatz': 'Einsatz', 'kader/spieler': 'Spielerliste', training: 'Training', 'training/woche': 'Trainingswoche', 'training/uebungen': 'Übungen', 'training/plan': 'Wochenplaner', 'training/platz': 'Platz-Modus', 'training/grundformen': 'Grundformen', mehr: 'Wappen-Menü', 'mehr/nutzung': 'Nutzung', 'mehr/neu': 'Neu in der App' };
const nutzName = k => NUTZ_L[k] || (menuItems().find(x => 'mehr/' + x[0] === k) || [])[2] || k;
const nutzDran = () => D.today() >= D.add(NUTZ_ENDE, -3) && D.today() <= D.add(NUTZ_ENDE, 28);
window.addEventListener('hashchange', () => { try { Nutz.seite(); } catch (_) { } }); window.addEventListener('load', () => setTimeout(() => { try { Nutz.seite(); } catch (_) { } }, 1500));
function viewNutzung() {
  const N = Nutz.get(), l = Object.entries(N.s).sort((a, b) => b[1] - a[1]), mx = l.length ? l[0][1] : 1, nie = menuItems().filter(([k]) => !N.s['mehr/' + k] && !['einstellungen', 'einrichtung'].includes(k));
  return { title: 'Nutzung', back: true, html: `<div class="card"><div class="row"><b class="grow">${N.on ? `Zählt mit bis ${D.long(NUTZ_ENDE)}` : 'Zählen ist aus'}</b><button class="btn sm" data-a="nutzAn">${N.on ? 'Ausschalten' : 'Einschalten'}</button></div><p class="small mute" style="margin:8px 0 0">Nur geöffnete Seiten, nur auf diesem Gerät, nie Spieler oder Inhalte. Seit ${D.short(N.seit)}, an ${cap(Object.keys(N.t).length, 'Tag', 'Tagen')}.</p></div>${l.length ? sec('Das nutzt du') + `<div class="card ntz">${l.slice(0, 14).map(([k, n]) => `<div><span>${esc(nutzName(k))}</span><span class="dt-bar"><i style="width:${n / mx * 100}%;background:var(--accent2)"></i></span><b>${n}</b></div>`).join('')}</div>` : ''}${nie.length ? sec(`Noch nie geöffnet: ${nie.length}`) + `<div class="card">${nie.map(x => `<span class="pill">${x[2]}</span>`).join('')}</div>` : ''}` };
}
