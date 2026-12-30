'use strict';
/* Einer sagt ab (P04): Passt eine geplante Übung bei der neuen Spielerzahl nicht mehr „Gut“ oder „Ideal“, schlägt die App Ersatz vor. Sonst bleibt sie still.
   Spielerzahl = das Kleinere aus der Zahl am Trainingstag und den Spielern, die nicht abgemeldet sind. Übungen ohne hinterlegte Zahlen werden nie gemeldet.
   Der Tausch steht im Ablauf: items[].id = neue Übung, items[].war = vorherige, damit ein Tipp genügt, um zurückzugehen. */
window.AX = window.AX || {};
const taZahl = (key, d, dd) => Math.min(dayPlayers(dd), ztWeg(key, d, dd).size ? ztDa(key, d, dd).length : 99);
const taFit = (e, n) => Object.values(e.fit || {}).some(Boolean) ? e.fit[n] || 0 : -1;
const taDran = (key, d, dd) => !dd.cancelled && !dd.att && D.add(D.fromKey(key), d - 1) >= D.today();
function taListe(key, d, dd = ppDd(key, d)) {
  if (!taDran(key, d, dd)) return []; const n = taZahl(key, d, dd);
  return dayBlocks(dd).flatMap((b, i) => ['ath', 'video', 'extra'].includes(b.k) ? [] : (b.items || []).map((it, j) => { const e = Store.get(it.id), f = e ? taFit(e, n) : -1; return { b: i, i: j, k: b.k, e, f, n, war: it.war && Store.get(it.war) }; }).filter(x => x.e && (x.war || (x.f >= 0 && x.f < 2))));
}
const taOffen = (key, d, dd) => taListe(key, d, dd).filter(x => x.f >= 0 && x.f < 2);
// Ersatz: gleicher Trainingsteil, passt „Gut“ oder „Ideal“ (gibt es das nicht und die alte geht gar nicht: auch „Möglich“), gleicher Schwerpunkt vor anderem; sonst dieselbe Wertung wie im Wochenplaner
function taErsatz(key, d, dd, x) {
  const date = D.add(D.fromKey(key), d - 1), da = new Set(dayBlocks(dd).flatMap(b => (b.items || []).flatMap(it => [it.id, it.war]))), c = { n: x.n, k: x.k, ph: weekData(key).phase, date, tag: plTag(date), used: plUsed(date), bau: plBaustellen(), topic: null, tex: [] }, art = ucArt(x.e, x.k);
  const P = plPool().filter(q => !da.has(q.id)), wahl = min => P.filter(q => q.fit(x.n) >= min).map(q => plRate(q, c)).filter(Boolean).map(r => ({ ...r, s: r.s + (r.x.e && ucArt(r.x.e, x.k) === art ? 1.5 : 0) + r.x.p.filter(p => (x.e.phases || []).includes(p)).length })).sort((a, b) => b.s - a.s).slice(0, 3);
  const gut = wahl(2); return gut.length || x.f ? gut : wahl(1);
}
function taZeile(key, d, dd) {
  const o = taOffen(key, d, dd); if (!o.length || !canEdit('week')) return ''; const n = o[0].n;
  return `<button class="tazz" data-a="taOpen" data-week="${key}" data-day="${d}">${icon('swap')}<span class="grow"><b>Mit ${n} Spielern ${o.length === 1 ? 'passt eine Übung' : `passen ${o.length} Übungen`} nicht mehr gut</b><small>${esc(o.map(x => exName(x.e)).join(', '))}</small></span><em>Tauschen</em></button>`;
}
function taSheet(key, d) {
  const dd = ppDd(key, d), l = taListe(key, d, dd), n = taZahl(key, d, dd), a = `data-week="${key}" data-day="${d}"`;
  Sheet.open('Übung tauschen', `<p class="tiny mute">${WD[d]}, ${cap(n, 'Spieler', 'Spieler')}. Ein Tipp tauscht, Zeit und Reihenfolge bleiben.</p>${l.map(x => { const w = `${a} data-b="${x.b}" data-i="${x.i}"`;
    if (x.f < 0 || x.f >= 2) return `<section class="tas ok"><div class="row"><div class="grow"><b>${esc(exName(x.e))}</b><small>statt ${esc(exName(x.war))}</small></div><button class="btn sm" data-a="taZurueck" ${w}>Zurück</button></div></section>`;
    const E = taErsatz(key, d, dd, x); return `<section class="tas"><div class="row"><div class="grow"><b>${esc(exName(x.e))}</b><small>${esc(tphOf(x.k).l)}${fitRange(x.e) ? ` · gedacht für ${esc(fitRange(x.e))}` : ''}</small></div><span class="fitb fit${x.f}">${x.f ? 'Möglich' : 'Geht nicht'}</span></div>
      ${E.length ? E.map(r => `<button class="tav" data-a="taNimm" ${w} data-id="${esc(r.x.id)}"><span class="grow"><b>${esc(r.x.name)}</b><small>${esc(r.why.join(', ') || FITL[r.x.fit(n)])}</small></span>${icon('swap')}</button>`).join('') : `<p class="tiny mute">Keine passende Übung in der Sammlung. ${x.f ? 'Du kannst sie trotzdem machen.' : ''}</p>`}</section>`; }).join('') || '<div class="empty">Alles passt.</div>'}`, '<button class="btn primary" data-a="sheetClose">Fertig</button>');
  Sheet.kind = 'ta';
}
// Heute oder morgen Training und etwas passt nicht: gehört nach „Jetzt dran“
function taJetzt(add) { if (!canEdit('week')) return; const t = D.today(); for (const x of [t, D.add(t, 1)]) { const tr = trainingOn(x); if (!tr || (x === t && new Date() > trainEnd(tr))) continue; const o = taOffen(tr.key, tr.wd, tr.dd); if (o.length) return add(.8, 'swap', `Mit ${o[0].n} Spielern passt ${o.length === 1 ? exName(o[0].e) : `${o.length}-mal eine Übung`} nicht`, `${x === t ? 'Heute' : 'Morgen'} im Training, Ersatz liegt bereit`, `data-a="taOpen" data-week="${tr.key}" data-day="${tr.wd}"`, 'Tauschen'); } }
const taSetz = (el, f) => { const { week: k, day: d, b, i } = el.dataset, bl = blocksCopy(k, d), it = ((bl[+b] || {}).items || [])[+i]; if (!it) return; f(it); saveBlocks(k, d, bl); render(); taSheet(k, +d); };
Object.assign(window.AX, {
  taOpen: el => taSheet(el.dataset.week, +el.dataset.day),
  taNimm: el => { const id = el.dataset.id; if (id.startsWith('ex:gf-')) gfTake(id.slice(6)); taSetz(el, it => { it.war = it.war || it.id; it.id = id; }); },
  taZurueck: el => taSetz(el, it => { it.id = it.war; delete it.war; }),
});
