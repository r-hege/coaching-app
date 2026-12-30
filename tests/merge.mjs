// Zufallstest für misch() in module/zusammen.js: ohne Browser, ohne Datenbank, wenige Sekunden.   node merge.mjs [Anzahl] [Startzahl]
// Drei Stände (vorher, Gerät A, Gerät B) aus zufälligen Wochen, Spielen und Einstellungen. Geprüft werden Eigenschaften, keine Beispiele.
import fs from 'fs'; import path from 'path'; import vm from 'vm'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url)), lies = f => fs.readFileSync(path.join(here, '..', f), 'utf8'), app = lies('app.js');
const zeile = n => { const a = app.indexOf(`const ${n} = `); return app.slice(a, app.indexOf('\n', a)); };
const mess = lies('module/messen.js'), mz = a => { const i = mess.indexOf(a); return mess.slice(i, mess.indexOf('\n', i)); };
const { misch, sameJson, miListe, werMin } = vm.runInNewContext(`const window = globalThis;${mz('const MS_RUNDE')}\n${mz('function werMin(')}\n${zeile('canon')}\n${zeile('sameJson')}\n${lies('module/zusammen.js')}\n;({ misch, sameJson, miListe, werMin })`, { console });
const N = +process.argv[2] || 3000; let z = +process.argv[3] || 20261230; const start = z;
const r = () => (z = z * 16807 % 2147483647) / 2147483647, n = k => Math.floor(r() * k), aus = l => l[n(l.length)], kopie = v => v === undefined ? v : JSON.parse(JSON.stringify(v));
let lauf = 0; const teil = l => l.filter(() => r() < .4), P = Array.from({ length: 12 }, (_, i) => 'player:' + i);
const wert = () => aus([() => 1 + n(90), () => 'Text ' + n(1e6), () => true, () => `${1 + n(9)}:${n(9)}`])();
const termin = () => ({ id: 'ev' + ++lauf, title: 'T' + n(1e6), ...(r() < .5 ? { time: '1' + n(9) + ':00' } : {}) });
const tag = () => { const absent = teil(P); return r() < .3 ? { note: wert() } : { att: true, absent, late: teil(P).filter(x => !absent.includes(x)), players: 20 - absent.length, note: wert(), topics: teil(['a', 'b', 'c']), blocks: ['warm', 'haupt', 'ende'].filter(() => r() < .7).map(k => ({ k, min: 5 + n(30) })), da: { x: 1 + n(5) } }; };
const eintrag = () => aus([
  () => ({ note: wert(), phase: aus(['EBB', 'GBB']), days: Object.fromEntries([2, 4, 6].filter(() => r() < .7).map(d => [d, tag()])), events: Array.from({ length: n(5) }, termin), tasks: { a: true, b: 1 + n(5) } }),
  () => ({ opponent: wert(), kickoff: '1' + n(9) + ':30', mins: Object.fromEntries(teil(P).map(p => [p, 1 + n(70)])), squad: teil(P), tl: Array.from({ length: n(4) }, () => ({ ...termin(), side: 'f' })), subs: Array.from({ length: n(3) }, () => ({ min: 1 + n(60), out: aus(P), in: aus(P) })), prep: { a: wert(), tief: { b: wert(), c: { d: wert() } } } })])();
// Alle Stellen eines Eintrags, die für sich geändert werden können: Felder, auch in Listen mit Kennung
function stellen(v, pfad = [], o = []) {
  if (v && typeof v === 'object' && !Array.isArray(v)) { for (const k of Object.keys(v)) if (!['att', 'players', 'late', 'absent', 'k', 'id'].includes(k)) stellen(v[k], [...pfad, k], o); return o; }
  if (Array.isArray(v) && v.length && v[0] && (v[0].id || v[0].k)) { v.forEach((x, i) => stellen(x, [...pfad, '#' + (x.id || x.k)], o)); return o; }
  o.push(pfad); return o;
}
const finde = (l, k) => l.findIndex(x => (x.id || x.k || x) === k.slice(1));
const hol = (v, p) => p.reduce((x, k) => x === undefined ? x : k[0] === '#' ? x[finde(x, k)] : x[k], v);
const setz = (v, p, w) => { const k = p[p.length - 1], x = hol(v, p.slice(0, -1)); if (w === undefined) delete x[k]; else x[k] = w; };
const neuerWert = alt => Array.isArray(alt) ? [...alt, { min: 1 + n(60), out: aus(P), in: aus(P), z: ++lauf }] : 'neu ' + ++lauf;
const sortiert = v => Array.isArray(v) ? (v.every(x => typeof x === 'string') ? [...v].sort() : v.every(x => x && (x.id || x.k)) ? v.map(sortiert).sort((a, b) => (a.id || a.k) < (b.id || b.k) ? -1 : 1) : v.map(sortiert)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, sortiert(x)])) : v;
const gl = (a, b) => sameJson(sortiert(a) ?? null, sortiert(b) ?? null), streit = (ich, kind = 'week') => ({ kind, ich, streit: [] }), M = (b, i, d, o) => kopie(misch([kopie(b)], kopie(i), kopie(d), o));
// nur die Stellen zeigen, an denen sich die Stände unterscheiden
const kurz = l => { const o = {}, geh = (v, p) => { const w = v.map(x => JSON.stringify(x)); if (new Set(w).size < 2) return; if (v.some(x => !x || typeof x !== 'object' || Array.isArray(x))) { o[p] = w; return; } for (const k of new Set(v.flatMap(x => Object.keys(x)))) geh(v.map(x => x[k]), p + '/' + k); }; geh(l, ''); return Object.entries(o).slice(0, 6).map(([k, w]) => k + ': ' + w.map(x => String(x).slice(0, 160)).join('  |  ')).join('\n   '); };
const fehler = {}, soll = (ok, name, ...x) => { fehler[name] ??= 0; if (!ok && !fehler[name]++) console.log(`✗ ${name}\n   ` + (x.filter(y => y && typeof y === 'object' && !Array.isArray(y)).length > 1 ? kurz(x.filter(y => y && typeof y === 'object' && !Array.isArray(y))) : JSON.stringify(x)?.slice(0, 700))); };
// wilde Änderung: alles, auch Löschen, Umsortieren, leeren, andere Art. Anwesenheit nur so, wie die App sie schreibt: Zahl und Listen, nie gelöscht
function wild(v, tiefe = 0) {
  if (Array.isArray(v)) { let l = v.filter(() => r() > .15).map(x => x && typeof x === 'object' && r() < .3 ? { ...x, ['f' + n(3)]: wert() } : x); if (r() < .3) l.splice(n(l.length + 1), 0, l[0] && typeof l[0] === 'object' ? termin() : aus(P)); if (r() < .15) l.reverse(); if (r() < .05) l = [...l, ...l.slice(0, 1)]; return l; }
  if (v && typeof v === 'object') { const o = { ...v }; for (const k of Object.keys(o)) { if (['players', 'late', 'absent', 'att'].includes(k)) continue; const x = r(); if (x < .08) delete o[k]; else if (x < .12) o[k] = aus([null, '', 0, [], {}, false]); else if (x < .45) o[k] = wild(o[k], tiefe + 1); } if (r() < .3) o['n' + n(4)] = wert(); if (o.att && r() < .4) { o.absent = teil(P); o.late = teil(P).filter(x => !o.absent.includes(x)); o.players = 20 - o.absent.length; } else if (o.att && r() < .1) o.players = 5 + n(20); return o; }
  return aus([wert, () => '', () => null, () => String(v), () => +v || 0])();
}
const t0 = Date.now();
for (let i = 0; i < N; i++) {
  const b = eintrag(), st = stellen(b); if (st.length < 2) continue;
  const A = kopie(b), B = kopie(b), gemischt = st.map(x => [r(), x]).sort((x, y) => x[0] - y[0]).map(x => x[1]), m = 1 + n(Math.min(6, st.length - 1)), ia = [], ib = [];
  gemischt.slice(0, m).forEach(p => { const seite = r() < .5, w = r() < .15 && p[p.length - 1][0] !== '#' ? undefined : neuerWert(hol(b, p)); setz(seite ? A : B, p, w); (seite ? ia : ib).push([p, w]); });
  for (const X of [A, B]) if (b.events?.length && r() < .3) X.events.splice(n(X.events.length + 1), 0, termin());
  const vor = JSON.stringify([b, A, B]), ich = r() < .5, o = streit(ich), x = M(b, A, B, o), o2 = streit(!ich), y = M(b, B, A, o2);
  soll(sameJson(M(b, A, b, streit(ich)), A) && sameJson(M(b, b, A, streit(ich)), A), '1 Änderung nur auf einer Seite kommt genau so an', b, A, M(b, A, b, streit(ich)));
  soll([...ia, ...ib].every(([p, w]) => gl(hol(x, p), w)), '2 verschiedene Felder: beide Änderungen da', b, A, B, x);
  soll(st.filter(p => !gemischt.slice(0, m).includes(p)).every(p => gl(hol(x, p), hol(b, p))), '3 Unberührtes bleibt', b, A, B, x);
  soll(gl(x, y), '4 gleiches Ergebnis, egal wer zuerst sendet', A, B, x, y); soll(!o.streit.length && !o2.streit.length, '5 kein falscher Hinweis', o.streit, o2.streit);
  soll(vor === JSON.stringify([b, A, B]), '6 Eingaben bleiben unverändert');
  // ── beide ändern irgendetwas, auch dasselbe ──
  const C = wild(b), D = wild(b), kind = r() < .1 ? 'setting' : 'week', q = streit(ich, kind), e = M(b, C, D, q), alt = JSON.stringify(q.streit);
  soll(sameJson(M(b, C, b, streit(ich, kind)), C) && sameJson(M(b, b, D, streit(ich, kind)), D), '1b einseitig, beliebige Änderung', b, C, M(b, C, b, streit(ich, kind)));
  const s2 = streit(ich, kind); soll(sameJson(M(b, C, e, s2), e), '7 noch einmal senden (Antwort fehlte) ändert nichts', b, C, D, e, M(b, C, e, streit(ich, kind)));
  soll(s2.streit.length <= q.streit.length, '8 noch einmal senden meldet nichts Neues', b, C, D, e, s2.streit);
  const stimmt = d => d?.att && Array.isArray(d.absent) && d.players === 20 - d.absent.length; for (const d of [2, 4, 6]) { const T = [b, C, D, e].map(v => v.days?.[d]); if (T.slice(0, 3).every(stimmt)) soll(stimmt(T[3]) && !T[3].absent.some(p => (T[3].late || []).includes(p)), '14 Anzahl im Training passt zur Liste', ...T); }
  // Nichts verschwindet still: jeder neu eingetragene Text steht im Ergebnis oder unter den aufgehobenen Werten
  const neu = v => new Set((JSON.stringify(v).match(/"(Text \d+|T\d+|ev\d+)"/g) || [])), B0 = neu(b), da = JSON.stringify(e) + alt; for (const X of [C, D]) for (const w of neu(X)) if (!B0.has(w)) soll(da.includes(w), '9 nichts Neues verschwindet still', w, b, C, D, e, q.streit);
  const kennungen = (v, f) => { if (Array.isArray(v)) { f(v); v.forEach(w => kennungen(w, f)); } else if (v && typeof v === 'object') Object.values(v).forEach(w => kennungen(w, f)); }; const doppelt = l => { const k = l.map(w => w?.id || w?.k || (typeof w === 'string' ? w : null)).filter(Boolean); return new Set(k).size < k.length; };
  let dopp = false, dv = false; kennungen(e, l => { dopp ||= doppelt(l); }); for (const X of [b, C, D]) kennungen(X, l => { dv ||= doppelt(l); }); soll(!dopp || dv, '10 kein doppelter Eintrag in einer Liste', b, C, D, e);
  // Schleife: A und B gleichen abwechselnd ab, nach einer Runde steht überall dasselbe und bleibt so
  const rund = M(C, C, e, streit(true, kind)); soll(sameJson(rund, e) && sameJson(M(D, D, rund, streit(false, kind)), e), '11 kein Hin und Her zwischen zwei Geräten', C, D, e);
}
// Neue Datenformen: Testwerte je Lauf, Startstufen und Beobachtungen ohne id, „Wer hat gespielt?“ mit abgeleiteten Minuten
const fuell = f => Object.fromEntries(P.map(p => [p, f()]).filter(x => x[1] !== undefined)), lz = () => 12 + n(90) / 10;
for (let i = 0; i < N; i++) {
  const zeile = () => aus([() => [lz(), lz()], () => [lz(), null], () => [null, lz()], () => [lz()], () => undefined])(), b = { test: 't', date: '2027-01-11', nass: false, w: fuell(zeile) }, A = kopie(b), B = kopie(b), soll16 = kopie(b);
  for (const p of P) for (const l of [0, 1]) { const x = r(); if (x > .6) continue; const X = x < .3 ? A : B, v = lz(); for (const Y of [X, soll16]) { const q = Y.w[p] ||= []; while (q.length < l) q.push(null); q[l] = v; } }
  const o = streit(r() < .5, 'messung'), e = M(b, A, B, o), k = v => Object.fromEntries(Object.entries(v.w).map(([p, q]) => [p, [q[0] ?? null, q[1] ?? null]]));
  soll(gl(k(e), k(soll16)) && !o.streit.length, '15 Testwerte: jeder Lauf für sich', b, A, B, e);
  const st = (who, s) => ({ ba: 'x', s, d: '2027-01-11', who }), idp = { ba: 'x', start: r() < .5 ? [st('c0', n(5))] : [], beo: [{ ba: 'x', d: '2027-01-12', s: 1 }] }, I = kopie(idp), J = kopie(idp); I.start.push(st('c1', n(5))); J.start.push(st('c2', n(5))); I.beo.push({ ba: 'x', d: '2027-01-14', s: 2 }); J.beo = [{ ba: 'x', d: '2027-01-14', s: 0, n: 1 }];
  const o2 = streit(r() < .5, 'idp'), f = M(idp, I, J, o2); soll(gl(f.start.map(x => x.who).sort(), [...idp.start.map(x => x.who), 'c1', 'c2'].sort()) && !o2.streit.length, '16 Startstufen von zwei Trainern bleiben beide', idp, I, J, f); soll(f.beo.length === 2 && f.beo.every(x => x.d === '2027-01-14'), '17 Beobachtungen: ergänzt und gelöscht', f.beo);
  const w = () => fuell(() => aus(['g', '1', '2', 'b', undefined])), sp = v => ({ opponent: 'x', wer: v, mins: werMin(v, 70), minsLen: 70 }), g0 = r() < .5 ? { opponent: 'x' } : sp(w()), G = g0.wer ? [0, 1].map(() => sp({ ...g0.wer, [aus(P)]: aus(['g', '1', '2', 'b']) })) : [sp(w()), sp(w())], o3 = streit(r() < .5, 'game'), g = M(g0, ...G, o3);
  soll(sameJson(g.mins, werMin(g.wer, 70)), '18 Minuten passen zu „Wer hat gespielt?“', g0, ...G, g); soll(!o3.streit.some(x => x.p[0] === 'mins') && P.every(p => G[0].wer[p] === G[1].wer[p] || g.wer[p] === G[0].wer[p] || g.wer[p] === G[1].wer[p]), '19 „Wer hat gespielt?“: kein doppelter Hinweis, kein fremder Wert', o3.streit);
}
{ const T0 = { att: true, absent: ['player:1'], late: [], players: 13 }, k = l => ({ days: { 2: l } }), x = M(k(T0), k({ ...T0, absent: ['player:1', 'player:2'], players: 12 }), k({ ...T0, late: ['player:2'] }), streit(false)).days[2];
  soll(x.absent.length === 1 && x.late.length === 1 && x.players === 13, '20 einer sagt „fehlt“, der Spätere „zu spät“: die Anzahl folgt der gültigen Liste', x); }
// Größe und Tempo
const gross = Object.fromEntries(Array.from({ length: 300 }, (_, i) => ['f' + i, { t: 'x'.repeat(900), l: Array.from({ length: 20 }, (_, j) => ({ id: 'i' + j, v: j })) }])), g1 = kopie(gross), g2 = kopie(gross); g1.f1.l[3].v = 'A'; g2.f1.l[4].v = 'B'; let t = Date.now(); const g = M(gross, g1, g2, streit(true)); const tg = Date.now() - t; soll(g.f1.l[3].v === 'A' && g.f1.l[4].v === 'B', '12 großer Eintrag'); soll(tg < 1500, '12b großer Eintrag zu langsam', tg);
const lang = Array.from({ length: 3000 }, (_, i) => ({ id: 'x' + i, v: i })); t = Date.now(); const lg = M({ l: lang }, { l: [{ id: 'neu' }, ...lang] }, { l: [...lang, { id: 'neu2' }] }, streit(true)); soll(lg.l.length === 3002 && lg.l[0].id === 'neu' && Date.now() - t < 1500, '13 lange Liste', lg.l.length, Date.now() - t);
const f = Object.values(fehler).filter(Boolean).length; console.log(`${N} Durchgänge in ${((Date.now() - t0) / 1000).toFixed(1)} s, Startzahl ${start}: ${Object.keys(fehler).length - f} von ${Object.keys(fehler).length} Eigenschaften erfüllt${f ? ' – Fehler: ' + JSON.stringify(fehler) : ''}, großer Eintrag ${tg} ms`); process.exit(f ? 1 : 0);
