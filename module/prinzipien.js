'use strict';
/* Unsere Prinzipien (Version 5.1): je Spielphase kurze „Immer“-Sätze mit Zuruf, dazu feste Wochenrituale. Der Trainer trägt sie ein, im Code stehen keine.
   setting:prinzipien { EBB: [[Name, Unterzeile, Zuruf]], …, RIT: [[Name, Unterzeile]] }
   Im Training: week.days[d].prinz = Name des Prinzips dieses Tages · week.rit = { Name: true } abgehakte Rituale · Im Spiel: g.pz = { Name: 1 | 2 | 3 } */
window.AX = window.AX || {};
const PZ_K = ['EBB', 'GBB', 'UBV', 'UBG', 'STD'];
const pzAll = () => Store.data('setting:prinzipien') || {};
const pzOf = ph => (pzAll()[ph] || []).filter(x => x && x[0]);
const pzFind = (ph, n) => pzOf(ph).find(x => x[0] === n) || PZ_K.flatMap(pzOf).find(x => x[0] === n) || null;
// Bewertungen aus Spielen: Schnitt der letzten fünf (1 = selten, 2 = manchmal, 3 = oft gesehen)
const pzStand = n => { const l = Store.all('game').filter(g => !g.cancelled && (g.pz || {})[n]).sort(byDate).slice(-5).map(g => g.pz[n]); return l.length ? { n: l.length, q: l.reduce((a, b) => a + b, 0) / l.length } : null; };
const pzLast = n => { let last = '', c = 0; for (const w of Store.all('week')) { const k = w.id.slice(5); if (/^\d{4}-W\d\d$/.test(k)) for (const [d, x] of Object.entries(w.days || {})) if (x && !x.cancelled && x.prinz === n) { const dt = D.add(D.fromKey(k), d - 1); c++; if (dt <= D.today() && dt > last) last = dt; } } return { last, n: c }; };
// Reihenfolge für die Woche: was im Spiel am seltensten zu sehen war, dann was am längsten nicht dran war
const pzWoche = ph => pzOf(ph).map((x, i) => { const s = pzStand(x[0]), l = pzLast(x[0]); return { x, s: (s ? s.q : 2.2) * 2 + (l.last ? Math.max(0, 3 - D.diff(l.last, D.today()) / 14) : 0) + i * .01 - (pzDue(x[0]) ? 2 : 0) }; }).sort((a, b) => a.s - b.s).map(o => o.x);
const pzZeile = (x, c = '') => `<div class="pzl ${c}"><div class="grow"><b>${esc(x[0])}</b>${x[1] ? `<small>${esc(x[1])}</small>` : ''}</div>${x[2] ? `<span>${esc(x[2])}</span>` : ''}</div>`;
// Trainingswoche: Prinzipien des Schwerpunkts und Rituale zum Abhaken
function pzWeek(key) {
  const w = weekData(key), l = pzOf(w.phase), r = pzOf('RIT'); if (!l.length && !r.length) return ''; const P = GP[w.phase];
  return `<details class="card pzw"><summary><span class="grow">${l.length ? `<b>Unsere Prinzipien ${esc(P.s)}</b><small>${esc(l.map(x => x[0]).join(' · '))}</small>` : '<b>Wochenrituale</b>'}</span>${icon('chev', 'chev')}</summary>${l.map(x => pzZeile(x)).join('')}<button class="link sm" data-a="open" data-h="#/mehr/prinzipien">Alle Prinzipien</button></details>`
    + (r.length ? `<div class="pzr">${r.map(x => `<button class="${(w.rit || {})[x[0]] ? 'on' : ''}" data-a="pzRit" data-week="${key}" data-v="${esc(x[0])}" title="${esc(x[1] || '')}" aria-pressed="${!!(w.rit || {})[x[0]]}"><i></i>${esc(x[0])}</button>`).join('')}</div>` : '');
}
// Spiel: war das Prinzip zu sehen? Drei Stufen, je ein Tipp
function pzSpiel(g, ph, names) {
  const l = names.length ? names.map(n => pzFind(ph, n)).filter(Boolean) : pzOf(ph); if (!l.length) return '';
  return `<div class="pzg"><small>Wie oft war es zu sehen?</small>${l.slice(0, 6).map(x => `<div><span>${esc(x[0])}</span>${[[1, 'selten'], [2, 'manchmal'], [3, 'oft']].map(([v, t]) => `<button class="${(g.pz || {})[x[0]] === v ? 'on v' + v : ''}" data-a="pzSet" data-id="${esc(g.id)}" data-n="${esc(x[0])}" data-v="${v}">${t}</button>`).join('')}</div>`).join('')}</div>`;
}
function viewPrinzipien() {
  const A0 = pzAll(), leer = ![...PZ_K, 'RIT'].some(k => pzOf(k).length), v = ROLE !== 'viewer';
  let h = leer ? `<div class="card"><b>Was soll bei euch immer gelten?</b><p class="small">Drei bis sechs kurze Sätze pro Spielphase, jeder mit einem Zuruf. Sie tauchen dann im Wochenplaner, im Platz-Modus und nach dem Spiel auf.</p></div>` : '';
  for (const k of PZ_K) { const l = pzOf(k); h += `<section class="card pzs" style="--c:${GP[k].c}"><header><span class="phcode">${esc(GP[k].s)}</span><b class="grow">${esc(GP[k].l)}</b>${v ? `<button class="link sm" data-a="pzEdit" data-k="${k}">${l.length ? 'Ändern' : '+ Eintragen'}</button>` : ''}</header>${l.map(x => { const s = pzStand(x[0]), t = pzLast(x[0]); return pzZeile(x) + (s || t.n ? `<div class="pzi">${t.last ? `Training ${agoText(t.last)}` : ''}${s ? `${t.last ? ' · ' : ''}im Spiel ${s.q >= 2.5 ? 'oft' : s.q >= 1.6 ? 'manchmal' : 'selten'} gesehen (${cap(s.n, 'Spiel', 'Spiele')})` : ''}</div>` : ''); }).join('')}</section>`; }
  const r = pzOf('RIT'); h += `<section class="card pzs" style="--c:#0e6f6a"><header><b class="grow">Rituale jede Woche</b>${v ? `<button class="link sm" data-a="pzEdit" data-k="RIT">${r.length ? 'Ändern' : '+ Eintragen'}</button>` : ''}</header>${r.map(x => pzZeile(x)).join('')}</section>`;
  if (!leer) h += '<button class="btn block" data-a="ideeZeig">Unsere Spielidee auf einem Blatt</button>';
  return { title: 'Prinzipien', back: true, html: h };
}
Object.assign(window.AX, {
  pzEdit: el => { const k = el.dataset.k, l = pzOf(k); openForm({ title: k === 'RIT' ? 'Rituale jede Woche' : GP[k].l, value: { t: l.map(x => x.filter((q, i) => q || i < 2).join(' | ')).join('\n') }, fields: [{ k: 't', l: k === 'RIT' ? 'Pro Zeile: Name | kurze Erklärung' : 'Pro Zeile: Name | Unterzeile | Zuruf', t: 'textarea', ph: k === 'RIT' ? 'Name | Erklärung' : 'Name | kurzer Satz | Zuruf!' }],
    onSave: async v => { const n = (v.t || '').split('\n').map(z => z.split('|').map(q => q.trim())).filter(z => z[0]).map(z => [z[0], z[1] || '', z[2] || '']); if (k !== 'RIT') for (const x of n.filter(x => !l.some(y => y[0] === x[0]))) { const q = pzDoppelt(x, k); if (q && !confirm(`„${x[0]}“ klingt wie euer Prinzip „${q}“. Für die Jungs ist ein Wort je Sache leichter. Trotzdem so speichern?`)) return; } if (Store.put('setting:prinzipien', 'setting', { ...pzAll(), [k]: n }) === false) return; await Sheet.close(); toast('Gespeichert'); render(); } }); },
  pzRit: el => { const { week: k, v } = el.dataset, w = weekData(k); Store.put('week:' + k, 'week', { ...w, rit: { ...(w.rit || {}), [v]: !(w.rit || {})[v] } }); render(); },
  pzSet: el => { const { id, n, v } = el.dataset, q = { ...((Store.data(id) || {}).pz || {}) }; if (q[n] === +v) delete q[n]; else q[n] = +v; Store.patch(id, 'game', { pz: q }); render(); },
});
