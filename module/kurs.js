'use strict';
/* Sind wir auf Kurs? (Version 5.15): Stand je Ziel, „Warum?“ zu Vorschlägen, „Wen übersehen wir?“
   goal.mz = Zahl aus der App (TC_M in ich.js), goal.soll = Zielwert. Ohne Zahl gilt goal.pulse vom letzten Durchgehen. */
window.AX = window.AX || {};
const ZK = { auf: ['Auf Kurs', '#15803d'], nicht: ['Nicht auf Kurs', '#c2410c'], ohne: ['Noch nicht bewertbar', '#64748b'] };
const zkZahl = s => { const n = parseFloat(String(s ?? '').replace(',', '.')); return isFinite(n) ? n : null; };
function zkStand(g) {
  const M = TC_M[g.mz], soll = zkZahl(g.soll);
  if (M && soll != null) { const w = tcWert(g.mz, M.sp ? 70 : 42), a = tcWert(g.mz, M.sp ? 70 : 42, D.add(D.today(), M.sp ? -70 : -42)), ziel = `Ziel ${M.r > 0 ? 'mindestens' : 'höchstens'} ${tcL(g.mz, { v: soll })}`; if (!w) return { k: 'ohne', s: `${ziel}, noch zu wenig Daten` }; const d = a ? (w.v - a.v) * M.r : 0, eng = M.e === '%' ? 2 : .15; return { k: (w.v - soll) * M.r >= -1e-9 ? 'auf' : 'nicht', s: `${tcL(g.mz, w)}, ${ziel}`, n: w.n, tr: !a ? '' : d > eng ? 'wird besser' : d < -eng ? 'wird schlechter' : 'gleich', zahl: true }; }
  if (goalOk(g)) return { k: 'auf', s: 'Erfüllt' };
  if (ZPULSE[g.pulse]) return { k: g.pulse === 'new' ? 'nicht' : 'auf', s: `Euer Gefühl: ${ZPULSE[g.pulse].l}` };
  return { k: 'ohne', s: g.measure ? `Gemessen an: ${g.measure}` : 'Woran merkt ihr es?' };
}
const zkZiele = () => Store.all('goal').filter(g => g.area !== 'ideen');
function zkKarte() {
  const l = zkZiele().map(g => ({ g, s: zkStand(g) })); if (!l.length) return ''; const n = k => l.filter(x => x.s.k === k), an = UI.zk || '';
  return `<div class="card zk"><b>Sind wir auf Kurs?</b><div class="zkt">${Object.entries(ZK).map(([k, [t, c]]) => `<button class="${an === k ? 'on' : ''}" style="--c:${c}" data-a="zkAuf" data-k="${k}" aria-pressed="${an === k}"><b>${n(k).length}</b><small>${t}</small></button>`).join('')}</div>
    ${an ? n(an).map(({ g, s }) => `<div class="sog"><div class="grow"><b>${esc(g.title)}</b><small>${esc(s.s)}${s.tr ? ` · ${s.tr}` : ''}${s.n ? ` · ${s.n}` : ''}</small></div>${canEdit('goal') ? soBtn(`data-a="zkMass" data-id="${esc(g.id)}"`, s.zahl || g.mz ? 'Zahl ändern' : 'Zahl wählen') : ''}</div>`).join('') || '<p class="tpn">Keins.</p>' : `<p class="tpn">${l.filter(x => x.s.zahl).length ? `${cap(l.filter(x => x.s.zahl).length, 'Ziel hat', 'Ziele haben')} schon eine Zahl aus der App. ` : ''}Tippe auf eine Gruppe.</p>`}</div>`;
}
const zkZeile = g => { if (!g.mz || g.area === 'ideen') return ''; const s = zkStand(g); return `<div class="zkz" style="--c:${ZK[s.k][1]}"><i></i><span>${esc(TC_M[g.mz] ? TC_M[g.mz].l : '')}: ${esc(s.s)}${s.tr ? `, ${s.tr}` : ''}</span></div>`; };

// ── Warum schlägt die App das vor? Daten, Menge, Sicherheit ──
const WM = { sicher: ['Ziemlich sicher', '#15803d'], hinweis: ['Ein Hinweis', '#ca8a04'], geraten: ['Nur geraten', '#64748b'] };
const wmBtn = (k, v = '') => `<button class="link wm" data-a="warum" data-k="${k}" data-v="${esc(v)}">Warum?</button>`;
const WARUM = {
  phase: key => { const mon = D.fromKey(key), F = plFocus(key, true), l = Store.all('game').filter(x => !x.cancelled && x.date < mon && D.diff(x.date, mon) <= 42), mit = l.filter(x => x.goals || x.refl).slice(-5), spiel = /Spiele/.test(F.why); return { t: `Vorschlag: ${GP[F.ph].l}`, s: F.why, d: spiel ? [`${cap(mit.length, 'Spiel', 'Spiele')} mit Toren oder Rückblick aus sechs Wochen`, 'Woran die Jungs in ihren Plänen arbeiten'] : ['Die Schwerpunkte der letzten Wochen', mit.length ? `${cap(mit.length, 'Spiel', 'Spiele')} mit Toren oder Rückblick: nichts fiel zweimal auf` : 'Noch kein Spiel mit Toren oder Rückblick'], g: spiel && mit.length >= 4 ? 'sicher' : spiel || mit.length >= 2 ? 'hinweis' : 'geraten', r: mit.length < 4 ? 'Trag nach jedem Spiel ein, wie die Gegentore fielen. Ab vier Spielen wird der Vorschlag gut.' : 'Aus wenigen Spielen lässt sich nie sicher sagen, woran es liegt. Dein Eindruck vom Platz zählt mehr.' }; },
  talks: () => { const l = gsFaellig(), nie = l.filter(x => !x.last).length, n = Store.all('talk').length; return { t: 'Gespräche', s: 'Dran ist, wer am längsten kein Gespräch hatte.', d: [cap(n, 'eingetragenes Gespräch', 'eingetragene Gespräche'), `${cap(nie, 'Spieler', 'Spieler')} ohne eingetragenes Gespräch`, 'Wer abgesagt hat, wird übersprungen'], g: n >= players().length ? 'sicher' : 'hinweis', r: 'Die App kennt nur Gespräche, die du einträgst.' }; },
  ueb: () => ({ t: 'Wen übersehen wir?', s: 'Vier Wochen lang kein Gespräch, kein Lob, keine Beobachtung und keine Notiz.', d: ['Gespräche, Sterne und Impulse aus dem Training', 'Beobachtungen, Notizen und Versprechen'], g: 'hinweis', r: 'Das sagt nur, dass nichts eingetragen ist. Vielleicht hast du trotzdem oft mit ihm gesprochen.' }),
};

// ── Wen übersehen wir? Vier Wochen ohne Gespräch, Lob, Beobachtung oder Notiz ──
const UEB = 28;
function uebListe() {
  const t = D.today(), von = D.add(t, -UEB), tr = imTrain(UEB), da = {}, nimm = (id, d) => { if (id && d && d > (da[id] || '')) da[id] = d.slice(0, 10); };
  for (const x of Store.all('talk')) nimm(x.player, x.date); for (const x of Store.all('beob')) nimm(x.player, x.date); for (const n of Store.all('note')) nimm(n.pid, n.created || n.doneAt); for (const p of Store.all('promise')) nimm(p.player, p.created);
  for (const x of beteiligungData().tr) for (const id of [...x.best, ...x.push]) nimm(id, x.date); for (const g of Store.all('game')) for (const id of Object.keys(g.lob || {})) nimm(id, g.date);
  const ps = players(); if (tr.length < 4 || ps.filter(p => (da[p.id] || '') > von).length < Math.max(3, ps.length / 4)) return [];   // fast nichts eingetragen: dann fehlt die Eintragung, nicht der Blick
  const G = Store.all('game').filter(g => !g.cancelled && g.date > von && g.date <= t && minDa(g)).map(minutesOf);
  return ps.filter(p => !((da[p.id] || '') > von)).map(p => { const f = tr.filter(x => x.ab.has(p.id)).length, m = G.length >= 2 ? Math.round(G.reduce((s, r) => s + (r.mins[p.id] || 0), 0)) : null, len = G.reduce((s, r) => s + r.len, 0); return { p, last: da[p.id] || '', w: [f >= 3 ? `${f}-mal gefehlt` : '', m != null && m < len * .35 ? `${m} Minuten in ${G.length} Spielen` : ''].filter(Boolean) }; }).sort((a, b) => b.w.length - a.w.length || a.last.localeCompare(b.last) || byName(a.p, b.p));
}
function uebSheet() {
  const l = uebListe(); Sheet.open('Wen übersehen wir?', l.length ? `<p class="small mute" style="margin:0 0 10px">Seit vier Wochen steht bei ihnen nichts. ${wmBtn('ueb')}</p>${l.map(x => `<div class="sog w"><div class="grow"><b>${esc(playerName(x.p.id))}</b><small>${[x.last ? `zuletzt ${D.short(x.last)}` : 'noch gar nichts eingetragen', ...x.w].join(' · ')}</small></div>${soBtn(`data-a="gsPrep" data-id="${esc(x.p.id)}"`, 'Gespräch')}${soBtn(`data-a="uebBeo" data-id="${esc(x.p.id)}"`, 'Beobachtung')}</div>`).join('')}` : '<div class="empty">Alle waren in den letzten vier Wochen einmal dran.</div>');
}
function uebJetzt(add) { if (ROLE === 'viewer') return; const l = uebListe(); if (l.length) add(4.5, 'eye', `Wen übersehen wir? ${l.slice(0, 2).map(x => playerName(x.p.id)).join(', ')}${l.length > 2 ? ` und ${l.length - 2} weitere` : ''}`, 'Vier Wochen ohne Eintrag', 'data-a="uebOpen"', 'Ansehen'); }

Object.assign(window.AX, {
  zkAuf: el => { UI.zk = UI.zk === el.dataset.k ? '' : el.dataset.k; render(); },
  zkMass: el => { const g = Store.get(el.dataset.id), w = m => { const x = tcWert(m, TC_M[m].sp ? 70 : 42); return `<li>${esc(TC_M[m].l)}: ${tcL(m, x)}</li>`; }; openForm({ title: 'Woran messen wir es?', value: { mz: g.mz || '', soll: g.soll ?? '', measure: g.measure || '' }, top: `<p style="margin:0 0 10px;font-weight:700">${esc(g.title)}</p>`, fields: [{ k: 'mz', l: 'Zahl aus der App', t: 'select', opts: TC_OPT() }, { k: 'soll', l: 'Zielwert', ph: 'z. B. 85' }, { k: 'measure', l: 'Oder in Worten: Woran merkt ihr es?', t: 'textarea' }, { t: 'html', k: '_', html: mehr('zkw', 'So stehen die Zahlen gerade', `<ul class="tcb">${Object.keys(TC_M).map(w).join('')}</ul>`) }],
    onSave: async v => { if (v.mz && zkZahl(v.soll) == null) return toast('Bitte einen Zielwert als Zahl eintragen'); Store.patch(g.id, 'goal', { mz: v.mz, soll: v.mz ? zkZahl(v.soll) : '', measure: v.measure }); await Sheet.close(); toast('Gespeichert'); render(); } }); },
  warum: el => { const x = WARUM[el.dataset.k] && WARUM[el.dataset.k](el.dataset.v), W = x && WM[x.g]; if (!x) return; Sheet.open('Warum?', `<h3 style="margin:0 0 4px">${esc(x.t)}</h3><p style="margin:0 0 12px">${esc(x.s)}</p><div class="wms" style="--c:${W[1]}"><b>${W[0]}</b><small>${esc(x.r)}</small></div><div class="sub">Das hat die App benutzt</div><ul class="exul">${x.d.map(q => `<li>${esc(q)}</li>`).join('')}</ul>`, '<button class="btn primary" data-a="sheetClose">Alles klar</button>'); },
  uebOpen: () => uebSheet(), uebBeo: el => window.AX.beoOpen(el),
});
