// Sturmtest für den Speicher: der echte Store aus app.js auf zwei bis drei Geräten gegen einen nachgebauten Server, ohne Browser.
//   node sturm.mjs [Läufe] [erste Startzahl]      Eine Startzahl ergibt immer denselben Ablauf. Fehlerfälle werden von selbst verkleinert.
//   ALT=/pfad/zur/bisherigen/version node sturm.mjs    Update, während Eingaben offen sind
//   FENSTER=1: letztes Gerät ist ein zweites Fenster auf dem ersten.  VOLL=9000: Gerätespeicher so klein (dort sind einzelne Fehler bekannt, siehe README)
//   APP=/pfad/zur/anderen/kopie node sturm.mjs    prüft einen anderen Stand
// Zufällig: Eingaben wie in der App, Funklöcher, verlorene Antworten, doppelt zugestellte Anfragen, Neustart mitten im Senden, falsche Uhren, Co-Trainer.
// Jede Eingabe trägt eine sechsstellige Marke. Nach Ruhe steht sie auf dem Server, ist aufgehoben (Store.konf, abgelehnt) oder wurde wissentlich ersetzt.
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const HIER = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
function bau(ROOT) {
const lies = f => { try { return fs.readFileSync(path.join(ROOT, f), 'utf8'); } catch (_) { return ''; } }, app = lies('app.js'), mess = lies('module/messen.js');
const teil = (a, b, q = app) => { const i = q.indexOf(a), j = q.indexOf(b, i); if (i < 0 || j < 0) throw new Error('nicht gefunden: ' + a); return q.slice(i, j); };
return new Function('win', 'localStorage', 'document', 'navigator', 'setTimeout', 'clearTimeout', 'Date', 'Math', 'console', `const REMOTE = true, AX = {}, UI = {}, EMBED = false;
${teil('const uid = ', '\n')}\n${teil('const cap = ', '\n')}\n${teil('const D = {', '\n};')}\n};
const $ = s => ({ hidden: !win.offen, className: '', style: {} }), esc = String, sec = String, toast = () => {}, warn = () => {}, render = () => { win.gezeichnet?.(); }, Sicher = { wochenlauf() {} }, Boards = {}, TIERS = [];
const migratePositions = () => {}, migrate13 = () => {};
${teil('const TEAMS = {', 'const Sync = {')}\nconst Sync = { show() {} };
${mess ? teil('const MS_RUNDE', '\n', mess) + '\n' + teil('function werMin(', '\n', mess) : 'const werMin = null;'}
${lies('module/zusammen.js').replace("'use strict';", '').replace('window.AX = window.AX || {};', '')}
${teil('const weekData = ', '\n')}\n${teil('function setDay(', '\n}')}\n}
${teil('const TPH = [', '\n')}\n${teil('function dayBlocks(', 'function trainingDur(')}
${teil('const Undo = {', '\nfunction clubDetail')}
return { werMin, Store, UI, Undo, D, AX, setDay, weekData, blocksCopy, saveBlocks, TPH, refresh, nachholen: typeof nachholen === 'function' ? nachholen : () => {}, rolle: () => ROLE };`);
}
const BAU = bau(process.env.APP || HIER), VOR = process.env.ALT && bau(process.env.ALT); // ALT: Geräte starten mit der bisherigen Version und bekommen das Update mit offener Warteschlange
const kopie = v => v === undefined ? v : JSON.parse(JSON.stringify(v)), sortiert = v => Array.isArray(v) ? v.map(sortiert) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sortiert(v[k])])) : v, S = v => JSON.stringify(sortiert(v) ?? null);
const zufall = z => { z = z % 2147483646 + 1; for (let i = 0; i < 3; i++) z = z * 16807 % 2147483647; return () => (z = z * 16807 % 2147483647) / 2147483647; };
const marken = v => new Set((typeof v === 'string' ? v : JSON.stringify(v ?? null)).match(/(?<!\d)[1-9]\d{5}(?!\d)/g) || []);
const T = 'trainer', C = 'co', EDIT = new Set(['slot', 'club', 'week', 'exercise', 'athletic', 'athsession', 'topic', 'game', 'lvday']);
const SP = Array.from({ length: 14 }, (_, i) => 'player:' + String(i + 1).padStart(2, '0')), W = 'week:2026-W52', G = ['game:1', 'game:2'], MT = 'mess:slalom:2026-12-28', ID = ['idp:1', 'idp:2'], WS = 'game:3', TR = '2026-12-28';
const pg = t => t.replace(/(\+00:00|Z)$/, '').replace(/\.?0*$/, x => x[0] === '.' ? '' : t.includes('.') ? '' : x) + '+00:00'; // Postgres lässt Nullen am Ende weg
function anfang() {
  const m = new Map(), p = (id, kind, data) => m.set(T + '/' + id, { user_id: T, id, kind, data, updated_at: '2026-12-01T10:00:00.000' });
  SP.forEach((id, i) => p(id, 'player', { name: 'Sp ' + i, number: i + 1, tier: 'good', posv: { ACHT: 1 } }));
  p(W, 'week', { phase: 'EBB', note: 'alt', days: { 2: { note: 'alt', blocks: [{ k: 'akt', items: [{ id: 'ex:a', min: 10 }] }, { k: 'uebung', items: [{ id: 'ex:b', min: 20 }, { id: 'ex:c', min: 20 }] }, { k: 'spiel', items: [] }], exercises: ['ex:a', 'ex:b', 'ex:c'], athletics: [] } }, events: [{ id: 'ev:1', title: 'Elternabend' }] });
  p(G[0], 'game', { opponent: 'Muster', date: '2026-12-20', type: 'Liga', squad: SP.slice(0, 12), start11: SP.slice(0, 11), mins: { [SP[0]]: 70 }, tl: [{ id: 'e1', t: 'goal', side: 'f', min: 5 }], live: { st: 'done', acc: 1, since: 0 } });
  p(G[1], 'game', { opponent: 'Zweiter', date: '2026-12-27' }); p('setting:main', 'setting', { trainingDays: [2, 4], squadMax: 17 }); p('goal:1', 'goal', { title: 'Ziel', impulse: 'alt' }); p('note:1', 'note', { text: 'alt' });
  p(WS, 'game', { opponent: 'Dritter', date: '2026-12-21', squad: SP.slice(0, 9), start11: SP.slice(0, 8) }); ID.forEach((id, i) => p(id, 'idp', { player: SP[i], ba: 'pass', date: '2026-12-01', start: i ? [{ ba: 'pass', s: 1, d: '2026-12-27', who: 'staff:0' }] : [], beo: [{ ba: 'pass', d: '2026-12-26', s: 1 }] }));
  return m;
}
// ───────── Welt: Server, Netz, Uhr, Geräte ─────────
class Welt {
  constructor(o) { this.o = o; this.db = anfang(); this.uhr = Date.parse('2026-12-29T10:00:00Z'); this.netz = []; this.timer = []; this.n = 0; this.nr = 100000; this.tot = new Set(); this.neu = []; this.ein = []; this.tat = []; this.post = new Set(); this.schreib = 0; this.ruhig = false;
    this.g = Array.from({ length: o.geraete }, (_, i) => ({ i, ls: new Map(), alt: !!VOR, wer: o.co && i === 1 ? C : T, uhr: o.uhr && i === 1 ? o.uhr : 0, online: true, gen: 0 })); if (o.fenster) { const a = this.g[0], z = this.g[this.g.length - 1]; z.ls = a.ls; z.wer = a.wer; z.uhr = a.uhr; Object.defineProperty(z, 'online', { get: () => a.online, set: x => { a.online = x; } }); } this.g.forEach(g => this.an(g)); }
  sag(g, k) { if (/_[pr]:/.test(k)) for (const x of this.g) if (x !== g && x.ls === g.ls) this.post.add(x); } // wie das Ereignis „storage“ im Browser
  zustellen() { for (const x of this.post) { this.post.delete(x); x.a.Store.pull(); } }
  marke() { return ++this.nr; }
  an(g) { // App-Start (auch nach Abbruch): alles nur aus dem Gerätespeicher
    const welt = this, gen = ++g.gen, z = zufall(this.o.z * 31 + g.i * 7 + gen); this.timer = this.timer.filter(t => t.g !== g); g.win = { offen: false };
    const ls = { getItem: k => g.ls.has(k) ? g.ls.get(k) : null, setItem: (k, v) => { v = String(v); if (this.o.voll) { let n = v.length; for (const [a, b] of g.ls) if (a !== k) n += b.length; if (n > this.o.voll) throw new Error('QuotaExceeded'); } g.ls.set(k, v); this.sag(g, k); }, removeItem: k => { g.ls.delete(k); this.sag(g, k); }, key: i => [...g.ls.keys()][i] ?? null, get length() { return g.ls.size; } };
    const Uhr = class extends Date { constructor(...a) { if (a.length) super(...a); else super(welt.uhr + g.uhr); } static now() { return welt.uhr + g.uhr; } };
    const M = Object.create(Math, { random: { value: z } }); for (const k of ['floor', 'max', 'min', 'round', 'abs']) M[k] = Math[k];
    g.a = (g.alt ? VOR : BAU)(g.win, ls, { get activeElement() { return null; }, addEventListener() { } }, { get onLine() { return true; } }, (fn, ms) => { const t = { g, id: ++welt.n, um: welt.uhr + (ms || 0), fn }; welt.timer.push(t); return t.id; }, id => { welt.timer = welt.timer.filter(t => t.id !== id); }, Uhr, M, { warn() { }, error(e) { g.fehler = e; } });
    const s = g.a.Store, u = { id: g.wer }; s.user = u;
    s.sb = { auth: { getSession: async () => ({ data: { session: { user: u } } }), getUser: async () => ({ data: { user: u } }) }, from: t => welt.abfrage(g, gen, t) };
    s.restore(); g.start = g.a.refresh(true); g.start.catch(e => { g.fehler = e; });
  }
  abfrage(g, gen, tab) {
    const q = { tab, art: 'select', f: [], wer: g.wer }, b = { select(c) { q.sel = c; return b; }, eq(k, v) { q.f.push([k, v]); return b; }, in(k, v) { q.f.push([k, new Set(v)]); return b; }, neq() { return b; }, order() { return b; }, range(a, z) { q.r = [a, z]; return b; },
      delete() { q.art = 'delete'; return b; }, update(d) { q.art = 'update'; q.d = kopie(d); return b; }, upsert(d, o) { q.art = 'upsert'; q.d = kopie(d); q.nurNeu = o.ignoreDuplicates; return b; },
      then: (ok, no) => new Promise(z => this.netz.push({ g, gen, q, z, hin: true })).then(ok, no) }; return b;
  }
  rechne(q) { // wie Postgres mit den Regeln aus schema.sql
    if (q.tab !== 'items') return { data: q.wer === C ? [{ member: C, owner: T, role: 'viewer' }] : [], error: null, status: 200 };
    const darf = k => q.wer === T || EDIT.has(k), gl = (k, a, b) => b instanceof Set ? b.has(a) : k === 'updated_at' ? pg(a) === pg(b) : a === b;
    if (q.art === 'upsert') { const neu = []; if (q.d.some(r => !darf(r.kind))) return { data: null, error: { code: '42501', message: 'rls' }, status: 403 };
      for (const r of q.d) { const k = r.user_id + '/' + r.id; if (this.db.has(k) && q.nurNeu) continue; this.db.set(k, { ...r, updated_at: r.updated_at.replace('Z', '') }); this.schreib++; neu.push({ id: r.id }); } return { data: neu, error: null, status: 201 }; }
    const l = [...this.db.values()].filter(r => q.f.every(([k, v]) => gl(k, r[k], v)));
    if (q.art === 'select') { const [a, z] = q.r || [0, 1e9]; return { data: kopie(l.sort((x, y) => x.id < y.id ? -1 : 1).slice(a, z + 1)).map(r => ({ ...r, updated_at: pg(r.updated_at) })), count: l.length, error: null, status: 200 }; }
    const m = l.filter(r => darf(r.kind) && (q.art !== 'delete' || q.wer === T)); for (const r of m) { this.schreib++; if (q.art === 'delete') this.db.delete(r.user_id + '/' + r.id); else Object.assign(r, q.d, { updated_at: q.d.updated_at.replace('Z', '') }); }
    return { data: m.map(r => ({ id: r.id })), error: null, status: 200 };
  }
  async takt(r, brav) {
    this.zustellen();    this.uhr += Math.floor(r() * (brav ? 200 : 1500)); const faellig = this.timer.filter(t => t.um <= this.uhr), n = this.netz.length + faellig.length;
    if (!n) { if (!this.timer.length) return false; this.uhr = Math.min(...this.timer.map(t => t.um)); return true; }
    const i = Math.floor(r() * n), weg = { data: null, error: { message: 'Failed to fetch' }, status: 0 };
    if (i >= this.netz.length) { const t = faellig[i - this.netz.length]; this.timer = this.timer.filter(x => x !== t); t.fn(); }
    else { const e = this.netz.splice(i, 1)[0], x = brav ? 1 : r();
      if (e.nur) this.rechne(e.q); // zweite Zustellung derselben Anfrage
      else if (!e.hin) { if (e.gen === e.g.gen) e.z(e.a); }
      else if (!e.g.online || x < .04) { if (e.gen === e.g.gen) e.z(weg); }
      else { const a = this.rechne(e.q); if (x < .09) this.netz.push({ ...e, hin: false, a: weg }); else { this.netz.push({ ...e, hin: false, a }); if (x < .12 && e.q.art === 'update') this.netz.push({ ...e, nur: true }); } } }
    await new Promise(setImmediate); return true;
  }
  // Eingabe merken: neue Marken müssen überleben; was der Mensch dabei vor Augen hatte und ersetzt, darf weg
  tu(g, id, f, sicht) { const s = g.a.Store, alt = sicht || kopie(s.data(id)); if (f() === false) return; this.tat.push({ g: g.i, id }); const a = marken(alt), n = marken(s.data(id)); for (const m of a) if (!n.has(m)) this.tot.add(m); for (const m of n) if (!a.has(m) && +m <= this.nr && !this.neu.includes(m)) this.neu.push(m); }
  merke(g, id, wo, hol) { this.ein.push({ g: g.i, id, wo, hol, wert: S(hol(g.a.Store.data(id))) }); }
}
// ───────── Eingaben, so wie die App sie schreibt ─────────
const tagVon = (d, t) => d?.days?.[t] || {}, bl = (d, t, k) => (tagVon(d, t).blocks || []).find(b => b.k === k);
const AKT = {
  notizTag(w, g, r) { const t = r() < .7 ? 2 : 4, m = 'N' + w.marke(); w.tu(g, W, () => g.a.setDay('2026-W52', t, { note: m })); w.merke(g, W, `days/${t}/note`, d => tagVon(d, t).note); },
  notizWoche(w, g) { const m = 'N' + w.marke(); w.tu(g, W, () => g.a.Store.put(W, 'week', { ...g.a.weekData('2026-W52'), note: m })); w.merke(g, W, 'note', d => d?.note); },
  anwesend(w, g) { const t = 2, dd = tagVon(g.a.Store.data(W), t); g.win.offen = true; g.form = { art: 'att', t, sicht: kopie(g.a.Store.data(W)), A: { absent: new Set(dd.absent || []), late: new Set(dd.late || []), guests: +dd.guests || 0, rating: dd.rating || 0, best: [...(dd.best || [])], push: [...(dd.push || [])] } }; },
  bewertung(w, g, r) { const v = 1 + Math.floor(r() * 5), cur = tagVon(g.a.Store.data(W), 2).rating; w.tu(g, W, () => g.a.setDay('2026-W52', 2, { rating: cur === v ? 0 : v })); w.merke(g, W, 'days/2/rating', d => tagVon(d, 2).rating || 0); },
  anzahl(w, g, r) { const n = 8 + Math.floor(r() * 12); w.vonHand = true; w.tu(g, W, () => g.a.setDay('2026-W52', 2, { players: n })); w.merke(g, W, 'days/2/players', d => tagVon(d, 2).players); },
  block(w, g, r, tag = r() < .7 ? 2 : 4) { const K = '2026-W52', b = g.a.blocksCopy(K, tag), x = r(), voll = b.filter(y => (y.items || []).length), B = b[Math.floor(r() * b.length)], ks = d => (tagVon(d, tag).blocks || []).map(y => y.k); let nach = () => { };
    if (x < .4 && B) { const n = 1 + Math.floor(r() * 2), al = B.items || []; B.items = [...al]; for (let i = 0; i < n; i++) B.items.push({ id: 'ex:t' + w.marke(), min: '' }); }
    else if (x < .6 && voll.length) { const V = voll[Math.floor(r() * voll.length)], it = V.items[Math.floor(r() * V.items.length)], m = w.marke(), k = V.k; it.min = m; nach = () => w.merke(g, W, `days/${tag}/blocks/${k}/${it.id}/min`, d => bl(d, tag, k)?.items.find(y => y.id === it.id)?.min); }
    else if (x < .72 && voll.length) { const V = voll[Math.floor(r() * voll.length)]; V.items = V.items.filter((_, j) => j !== Math.floor(r() * V.items.length)); }
    else if (x < .84 && b.length > 1) { const i = Math.floor(r() * (b.length - 1)); [b[i], b[i + 1]] = [b[i + 1], b[i]]; nach = () => w.merke(g, W, `days/${tag}/ordnung`, ks); }
    else if (x < .92 && voll.length) { const V = voll[Math.floor(r() * voll.length)]; if (V.items.length > 1) V.items.reverse(); }
    else if (B && x < .95) b.splice(b.indexOf(B), 1); else { const k = ['ath', 'extra', 'fun', 'video'].find(y => !b.some(z => z.k === y)); if (!k) return; b.push(k === 'video' ? { k, items: [], text: 'V' + w.marke() } : { k, items: [{ id: 'ex:t' + w.marke(), min: '' }] }); }
    w.tu(g, W, () => g.a.saveBlocks(K, tag, b)); nach(); w.merke(g, W, `days/${tag}/ordnung`, ks); },
  termin(w, g, r) { const d = g.a.weekData('2026-W52'), ev = d.events || [], x = r(); let l; if (x < .5 || !ev.length) l = [...ev, { id: 'ev:' + w.marke(), title: 'T' + w.marke() }]; else if (x < .8) { const i = Math.floor(r() * ev.length); l = ev.map((e, j) => j === i ? { ...e, title: 'T' + w.marke() } : e); } else l = ev.filter((_, j) => j !== Math.floor(r() * ev.length)); w.tu(g, W, () => g.a.Store.put(W, 'week', { ...d, events: l })); },
  aufgabe(w, g, r) { const k = 'ck' + Math.floor(r() * 4), d = { ...g.a.weekData('2026-W52') }; d.tasks = { ...(d.tasks || {}) }; d.tasks[k] = !d.tasks[k]; w.tu(g, W, () => g.a.Store.put(W, 'week', d)); w.merke(g, W, 'tasks/' + k, x => !!x?.tasks?.[k]); },
  tor(w, g, r) { const id = G[Math.floor(r() * 2)], d = g.a.Store.data(id); if (!d) return; const tl = d.tl || [], x = r(); let l; if (x < .5 || !tl.length) l = [...tl, { id: 'e' + w.marke(), t: 'goal', side: r() < .6 ? 'f' : 'a', min: Math.floor(r() * 70) }]; else if (x < .8) { const i = Math.floor(r() * tl.length), s = w.marke(); l = tl.map((e, j) => j === i ? { ...e, who: 'player:' + s } : e); } else l = tl.filter((_, j) => j !== Math.floor(r() * tl.length)); w.tu(g, id, () => g.a.Store.patch(id, 'game', { tl: l })); },
  wechsel(w, g, r) { const id = G[Math.floor(r() * 2)], d = g.a.Store.data(id); if (!d) return; const s = d.subs || []; w.tu(g, id, () => g.a.Store.patch(id, 'game', { subs: r() < .75 || !s.length ? [...s, { min: 1 + Math.floor(r() * 60), out: 'player:' + w.marke(), in: SP[12] }].sort((a, b) => a.min - b.min) : s.slice(1) })); },
  minuten(w, g, r) { const id = G[Math.floor(r() * 2)], p = SP[Math.floor(r() * 5)]; if (!g.a.Store.data(id)) return; const v = r() < .25 ? 0 : w.marke(); w.tu(g, id, () => g.a.Store.patch(id, 'game', { mins: { ...(g.a.Store.data(id).mins || {}), [p]: v } })); w.merke(g, id, 'mins/' + p, d => d?.mins?.[p]); },
  kader(w, g, r) { const id = G[0], d = g.a.Store.data(id), p = SP[Math.floor(r() * 14)]; if (!d) return; const sq = d.squad || [], n = sq.includes(p) ? sq.filter(x => x !== p) : [...sq, p]; w.tu(g, id, () => g.a.Store.patch(id, 'game', { squad: n, start11: (d.start11 || []).filter(x => n.includes(x)) })); },
  ergebnis(w, g, r) { const id = G[Math.floor(r() * 2)]; if (!g.a.Store.data(id)) return; const m = `${w.marke()}:0`; w.tu(g, id, () => g.a.Store.patch(id, 'game', { result: m, cancelled: false })); w.merke(g, id, 'result', d => d?.result); },
  spielForm(w, g) { const id = G[1], d = g.a.Store.data(id); if (!d) return; g.win.offen = true; g.form = { art: 'spiel', id, sicht: kopie(d), v: Object.fromEntries(['opponent', 'date', 'kickoff', 'meet', 'place', 'type', 'ha', 'note'].map(k => [k, d[k] ?? ''])) }; g.form.v.squadMax = d.squadMax === undefined ? '' : +d.squadMax; },
  spieler(w, g, r) { const id = SP[Math.floor(r() * 3)], d = g.a.Store.data(id); if (!d || g.a.rolle() === 'viewer') return; if (r() < .5) { const m = 'S' + w.marke(); w.tu(g, id, () => g.a.Store.patch(id, 'player', { short: m })); w.merke(g, id, 'short', x => x?.short); } else { const t = ['top', 'good', 'okay', 'q'][Math.floor(r() * 4)]; w.tu(g, id, () => g.a.Store.patch(id, 'player', { tier: t })); w.merke(g, id, 'tier', x => x?.tier); } },
  einstellung(w, g, r) { if (g.a.rolle() === 'viewer') return; if (r() < .5) { const m = w.marke(); w.tu(g, 'setting:main', () => g.a.Store.patch('setting:main', 'setting', { snoozeDays: m })); w.merke(g, 'setting:main', 'snoozeDays', d => d?.snoozeDays); } else { const t = [1, 2, 4, 5].filter(() => r() < .5); w.tu(g, 'setting:main', () => g.a.Store.patch('setting:main', 'setting', { trainingDays: t })); w.merke(g, 'setting:main', 'trainingDays', d => d?.trainingDays); } },
  // Neue Datenformen (messen.js, auftrag.js): Testabend, Startstufe je Trainer, von Hand gesehen, „Wer hat gespielt?“
  test(w, g) { if (g.a.rolle() === 'viewer') return; const m = g.a.Store.data(MT) || {}; g.win.offen = true; g.form = { art: 'mess', sicht: kopie(g.a.Store.data(MT)), w: kopie(m.w || {}) }; },
  startstufe(w, g, r) { if (g.a.rolle() === 'viewer') return; const s = g.a.Store, id = ID[Math.floor(r() * 2)], who = 'staff:' + (r() < .8 ? g.i + 1 : 1), v = r() < .1 ? null : Math.floor(r() * 5), l = (s.data(id).start || []).filter(e => !(e.who === who && e.d === TR)); w.tu(g, id, () => s.patch(id, 'idp', { start: v === null ? l : [...l, { ba: 'pass', s: v, d: TR, who }] })); w.merke(g, id, 'start/' + who, d => d?.start?.find(e => e.who === who && e.d === TR)?.s); },
  gesehen(w, g, r) { if (g.a.rolle() === 'viewer') return; const s = g.a.Store, id = ID[Math.floor(r() * 2)], e = { ba: 'pass', d: ['2026-12-26', TR][Math.floor(r() * 2)], s: Math.floor(r() * 3) }, l = s.data(id).beo || [], ist = q => q.d === e.d && q.s === e.s; w.tu(g, id, () => s.patch(id, 'idp', { beo: l.some(ist) ? l.filter(q => !ist(q)) : [...l, e] })); w.merke(g, id, `beo/${e.d}/${e.s}`, d => !!d?.beo?.some(ist)); },
  werSpielte(w, g, r) { const d = g.a.Store.data(WS); g.win.offen = true; g.form = { art: 'wer', sicht: kopie(d), v: d.wer ? kopie(d.wer) : Object.fromEntries((d.squad || []).map(p => [p, (d.start11 || []).includes(p) ? 'g' : '2'])) }; },
  gleicheId(w, g) { const id = 'lvday:2026-12-27', m = 'P' + w.marke(); w.tu(g, id, () => g.a.Store.put(id, 'lvday', { ...(g.a.Store.data(id) || {}), place: m })); w.merke(g, id, 'place', d => d?.place); },
  neu(w, g) { const id = 'topic:' + w.marke(); w.tu(g, id, () => g.a.Store.put(id, 'topic', { title: 'T' + w.marke(), order: 1 })); (w.eigene ||= []).push(id); },
  aendern(w, g, r) { const l = [...g.a.Store.items.values()].filter(x => x.kind === 'topic' || x.kind === 'note'); if (!l.length) return; const x = l[Math.floor(r() * l.length)]; if (x.kind === 'note' && g.a.rolle() === 'viewer') return; w.tu(g, x.id, () => g.a.Store.patch(x.id, x.kind, { text: 'X' + w.marke() })); w.merke(g, x.id, 'text', d => d?.text); },
  weg(w, g, r) { if (g.a.rolle() === 'viewer') return; const l = [...g.a.Store.items.values()].filter(x => x.kind === 'topic' || x.kind === 'note' || r() < .2 && x.id === G[1]); if (!l.length) return; const x = l[Math.floor(r() * l.length)]; w.tu(g, x.id, () => g.a.Store.remove(x.id)); w.merke(g, x.id, '', d => d === undefined ? 'weg' : 'da'); },
  zurueck(w, g) { if (!g.a.Undo.stack.length) return; const vor = kopie([...g.a.Store.items].map(([k, x]) => [k, x.data])); g.a.Undo.undo(); w.zur = true; const n = marken([...g.a.Store.items.values()].map(x => x.data)); for (const m of marken(vor)) if (!n.has(m)) w.tot.add(m); },
  automatik(w, g) { const s = g.a.Store; if (!s.loaded) return; s._mig = true; try { const d = g.a.weekData('2026-W53'); if (!d.phase) s.put('week:2026-W53', 'week', { ...d, phase: 'FREI', phaseAuto: true }, true); s.seed('setting:statab', 'setting', { from: '2027-01-01' }); } finally { s._mig = false; } s.flushSoon(); },
  phase(w, g, r) { const d = { ...g.a.weekData('2026-W53'), phase: ['EBB', 'GBB'][Math.floor(r() * 2)] }; delete d.phaseAuto; w.tu(g, 'week:2026-W53', () => g.a.Store.put('week:2026-W53', 'week', d)); w.merke(g, 'week:2026-W53', 'phase', x => x?.phase); },
  funkloch(w, g) { g.online = !g.online; if (g.online) for (const x of w.g) if (x.ls === g.ls) x.a.refresh(true); }, aufwecken(w, g) { if (!g.win.offen) g.a.refresh(true); },
  neustart(w, g) { w.an(g); g.form = null; },
};
// Offenes Fenster: später speichern oder schließen
function formZu(w, g, r) {
  const F = g.form, s = g.a.Store; g.form = null;
  if (r() < .12) { g.win.offen = false; return g.a.nachholen(); }
  if (F.art === 'spiel') { const k = ['opponent', 'kickoff', 'place', 'note'][Math.floor(r() * 4)], m = 'F' + w.marke(); if (s.data(F.id)) { w.tu(g, F.id, () => s.put(F.id, 'game', { ...s.data(F.id), ...F.v, [k]: m }), F.sicht); w.merke(g, F.id, k, d => d?.[k]); } }
  else if (F.art === 'mess') { const neu = new Set(), an = []; for (let i = 0; i < 1 + Math.floor(r() * 4); i++) { const p = SP[Math.floor(r() * 4)], l = Math.floor(r() * 2), z = F.w[p] = [...(F.w[p] || [])]; while (z.length < l) z.push(null); z[l] = r() < .08 ? null : w.marke(); neu.add(p); an.push([p, l]); } // wie msSichern: nur geänderte Zeilen
    w.tu(g, MT, () => { const m = s.data(MT) || {}, x = { ...(m.w || {}) }; for (const p of neu) if (F.w[p].some(v => v)) x[p] = F.w[p].map(v => v || null); else delete x[p]; return s.put(MT, 'messung', { ...m, test: 'slalom', date: TR, nass: !!m.nass, w: x }); }, F.sicht); for (const [p, l] of an) w.merke(g, MT, `w/${p}/${l}`, d => d?.w?.[p]?.[l] ?? null); }
  else if (F.art === 'wer') { const an = []; for (let i = 0; i < 1 + Math.floor(r() * 3); i++) { const p = SP[Math.floor(r() * 14)]; F.v[p] = ['g', '1', '2', 'b'][Math.floor(r() * 4)]; an.push(p); } // wie werSave: Beim ersten Mal bestätigt „Passt“ auch alles Vorbelegte
    w.tu(g, WS, () => s.patch(WS, 'game', { wer: F.v, mins: g.a.werMin(F.v, 70), minsLen: 70, squad: [...new Set([...(s.data(WS).squad || []), ...Object.keys(F.v)])] }), F.sicht); for (const p of F.sicht.wer ? an : Object.keys(F.v)) w.merke(g, WS, 'wer/' + p, d => d?.wer?.[p]); }
  else { const A = F.A, n = 1 + Math.floor(r() * 3), an = []; for (let i = 0; i < n; i++) { const p = SP[Math.floor(r() * 14)]; if (A.absent.has(p)) { A.absent.delete(p); A.late.add(p); } else if (!A.late.delete(p)) A.absent.add(p); an.push(p); } if (r() < .3) A.guests = Math.max(0, A.guests + (r() < .7 ? 1 : -1)); if (r() < .4) { const p = SP[Math.floor(r() * 14)], k = r() < .5 ? 'best' : 'push', o = k === 'best' ? 'push' : 'best'; if (A[k].includes(p)) A[k] = A[k].filter(x => x !== p); else if (A[k].length < 3) { A[k].push(p); A[o] = A[o].filter(x => x !== p); } }
    const ps = s.all('player'), absent = [...A.absent]; w.tu(g, W, () => g.a.setDay('2026-W52', F.t, { att: true, absent, late: [...A.late].filter(p => !absent.includes(p)), guests: A.guests, guestNames: '', players: ps.length - absent.length + A.guests, rating: A.rating, best: A.best.filter(p => !absent.includes(p)), push: A.push.filter(p => !absent.includes(p)) }), F.sicht);
    w.merke(g, W, 'days/2/players', d => tagVon(d, 2).players); for (const p of an) w.merke(g, W, 'days/2/da/' + p, d => (tagVon(d, 2).absent || []).includes(p) ? 'fehlt' : (tagVon(d, 2).late || []).includes(p) ? 'spät' : 'da'); }
  g.win.offen = false; g.a.nachholen();
}
const GEWICHT = { notizTag: 3, notizWoche: 1, anwesend: 6, bewertung: 1, anzahl: .4, block: 7, termin: 3, aufgabe: 2, tor: 4, wechsel: 2, minuten: 3, kader: 2, ergebnis: 1, spielForm: 3, spieler: 2, einstellung: 2, gleicheId: 1.5, test: 3, startstufe: 2, gesehen: 1.5, werSpielte: 2, neu: 2, aendern: 3, weg: 2, zurueck: 1, automatik: 1, phase: 1, funkloch: 4, aufwecken: 3, neustart: 3 };
const NAMEN = Object.keys(GEWICHT).filter(k => !process.env.OHNE?.split(',').includes(k)), SUMME = NAMEN.reduce((s, k) => s + GEWICHT[k], 0), waehle = r => { let x = r() * SUMME; for (const k of NAMEN) if ((x -= GEWICHT[k]) < 0) return k; return NAMEN[0]; };
export function plan(z) { const r = zufall(z), geraete = r() < .7 ? 2 : 3, o = { z, geraete, co: r() < .25, fenster: !!process.env.FENSTER, voll: +process.env.VOLL || 0, uhr: r() < .15 ? Math.round((r() - .5) * 72e5) : 0 }, n = r() < .06 ? 90 : 3 + Math.floor(r() * 22);
  return { o, s: Array.from({ length: n }, (_, i) => ({ g: Math.floor(r() * geraete), a: waehle(r), z: z * 100 + i, t: r() < .3 ? 0 : Math.floor(r() * 14) })) }; }
export async function lauf(p) {
  const w = new Welt(p.o), f = [], soll = (ok, art, m = '') => { if (!ok) f.push(art + (m ? ': ' + m : '')); }, start = zufall(p.o.z); if (VOR || p.o.z % 5) await new Promise(setImmediate); for (let i = 0; i < 400 && (w.netz.length || w.timer.length); i++) await w.takt(start, true);
  if (VOR) for (const g of w.g) g.online = false; // Eingaben im Funkloch, danach Update
  for (const s of p.s) { if (VOR && ['funkloch', 'zurueck'].includes(s.a)) continue; const g = w.g[s.g], r = zufall(s.z); if (!g) continue; w.zustellen(); if (g.form && !['funkloch', 'neustart'].includes(s.a)) formZu(w, g, r); else if (g.a.Store.ident) AKT[s.a](w, g, r); await new Promise(setImmediate); for (let i = 0; i < s.t; i++) await w.takt(r); }
  if (VOR) w.netz = []; if (VOR) for (const g of w.g) { g.alt = false; g.form = null; w.an(g); }
  // Ruhe: alle Fenster zu, Netz gut, jedes Gerät gleicht ab
  const r = zufall(p.o.z + 5); let runde = 0; for (const g of w.g) { g.online = true; if (g.form) { g.form = null; g.win.offen = false; g.a.nachholen(); } }
  const ruhig = async () => { let i = 0; await new Promise(setImmediate); while (i++ < 4000 && (w.netz.length || w.timer.length)) await w.takt(r, true); return i < 4000; };
  soll(await ruhig(), 'kommt nicht zur Ruhe'); for (; runde < 3; runde++) for (const g of w.g) { g.a.refresh(true); soll(await ruhig(), 'kommt nicht zur Ruhe'); }
  const vor = w.schreib; for (const g of w.g) { g.a.refresh(true); await ruhig(); } soll(w.schreib === vor, 'schreibt ohne Eingabe weiter');
  const db = Object.fromEntries([...w.db.values()].map(x => [x.id, x.data])), auf = [], ST = S(db);
  for (const g of w.g) { const s = g.a.Store, m = Object.fromEntries([...s.items.values()].map(x => [x.id, x.data])); soll(!Object.keys(s.pending).length && !s.error, 'bleibt offen', Object.keys(s.pending) + s.error); soll(!g.fehler, 'Absturz', g.fehler?.stack?.slice(0, 300));
    if (S(m) !== ST) soll(false, 'Gerät ungleich Server', `${g.i} ` + Object.keys({ ...m, ...db }).filter(k => S(m[k]) !== S(db[k])).map(k => `${k} ${JSON.stringify(m[k])?.slice(0, 300)} | ${JSON.stringify(db[k])?.slice(0, 300)}`).join(' ; ')); auf.push(...(s.konf?.() || []), ...s.rejected.map(x => ({ id: x.id, p: [], alt: x.data }))); }
  // nichts still verloren, nichts doppelt (abgeleitete Übungslisten zählen nicht)
  const ohneAbl = (k, v) => k === 'exercises' || k === 'athletics' ? undefined : v, dbT = Object.fromEntries(Object.entries(db).map(([k, v]) => [k, JSON.stringify({ k, v }, ohneAbl)])), alles = Object.values(dbT).join('\n'), da = marken(alles), aufT = marken(auf.filter(x => !x.tor));
  for (const m of w.neu) if (!w.tot.has(m) && !da.has(m) && !aufT.has(m)) soll(false, 'still verloren', m);
  for (const [k, t] of Object.entries(dbT)) { const c = {}; for (const m of t.match(/(?<!\d)[1-9]\d{5}(?!\d)/g) || []) if (m !== k.split(':')[1]) c[m] = (c[m] || 0) + 1; for (const [m, n] of Object.entries(c)) if (n > 1) soll(false, 'doppelt', k + ' ' + m); }
  (function geh(v, wo) { if (Array.isArray(v)) { const k = v.map(x => typeof x === 'string' ? x : x?.id || x?.k).filter(Boolean); soll(new Set(k).size === k.length, 'doppelt in Liste', wo + ' ' + k); v.forEach((x, i) => geh(x, wo + '/' + i)); } else if (v && typeof v === 'object') for (const k of Object.keys(v)) if (k !== 'subs') geh(v[k], wo + '/' + k); })(db, '');
  // letzte Eingabe je Feld gilt, wenn nur ein Gerät daran war; sonst eine der letzten Eingaben
  const wo = new Map(); for (const e of w.ein) { const k = e.id + '|' + e.wo; if (!wo.has(k)) wo.set(k, []); wo.get(k).push(e); } const wegIds = new Set(w.ein.filter(e => e.wo === '').map(e => e.id));
  if (!w.zur && !VOR) for (const [k, l] of wo) // offene Eingaben der bisherigen Version gelten als ganzer Eintrag, der andere Stand ist aufgehoben
   { const e = l[l.length - 1], ist = S(e.hol(db[e.id])), wer = new Set(l.map(x => x.g)), letzte = [...wer].map(g => l.filter(x => x.g === g).pop().wert);
    if (e.wo === '') { const alle = w.ein.filter(x => x.id === e.id); if (new Set(w.tat.filter(x => x.id === e.id).map(x => x.g)).size === 1 && alle[alle.length - 1] === e) soll(ist === e.wert, 'Gelöschtes ist wieder da', k); continue; } if (wegIds.has(e.id)) continue;
    const gerettet = auf.some(x => x.id === e.id && (x.p[0] === undefined || k.startsWith(`${e.id}|${x.p.filter(y => y[0] !== '#').slice(0, 3).join('/')}`)));
    if (/ordnung/.test(k)) { if (wer.size === 1 && !gerettet) soll(ist === e.wert, 'Reihenfolge zurückgesprungen', `${k} soll ${e.wert} ist ${ist}`); continue; }
    if (wer.size === 1) { const m = [...marken(e.wert)][0], imBlock = /blocks/.test(k); if (ist !== e.wert && !(imBlock && (w.tot.has(m) || gerettet))) soll(false, 'Eingabe zurückgedreht', `${k} soll ${e.wert} ist ${ist}`);
      else if (!imBlock && !/players|\/da\//.test(k) && auf.some(x => x.id === e.id && x.p.join('/') === e.wo)) soll(false, 'falscher Hinweis', k + ' ' + JSON.stringify(auf.filter(x => x.id === e.id).slice(0, 2))); }
    else if (!/players|blocks/.test(k)) soll(letzte.includes(ist), 'Wert von niemandem', `${k} ist ${ist}, zuletzt ${letzte}`); }
  // Zahlen und Listen passen zusammen
  for (const id of ID) { const l = (db[id].start || []).map(e => e.who + e.d); soll(new Set(l).size === l.length, 'Startstufe doppelt', id + ' ' + l); } if (db[WS]?.wer && !w.zur && !VOR) soll(S(db[WS].mins) === S(w.g[0].a.werMin(db[WS].wer, 70)), 'Minuten passen nicht zu „Wer hat gespielt?“', JSON.stringify(db[WS]).slice(0, 400));
  for (const t of [2, 4]) { const d = tagVon(db[W], t); if (d.blocks) { const e = d.blocks.filter(b => b.k !== 'ath').flatMap(b => (b.items || []).map(x => x.id)); soll(S([...new Set(e)].sort()) === S([...(d.exercises || [])].sort()), 'Übungsliste passt nicht zum Ablauf', `Tag ${t} ${e} | ${d.exercises}`); }
    if (d.att) { if (!w.vonHand && !w.zur) soll(d.players === 14 - d.absent.length + (+d.guests || 0), 'Anzahl passt nicht', JSON.stringify(d)); soll(!d.late.some(p => d.absent.includes(p)), 'fehlt und zu spät'); soll(!(d.best || []).some(p => (d.push || []).includes(p)), 'stark und Impuls'); } }
  return { f, w, db, auf };
}
export async function klein(p, art) { // Fehlerfall verkleinern: Schritte weglassen, solange derselbe Fehler bleibt
  const noch = async q => { try { return (await lauf(q)).f.some(x => x.split(':')[0] === art); } catch (e) { return art === 'Ausnahme'; } }; let n = 2;
  while (p.s.length > 1 && n <= p.s.length * 2) { const k = Math.max(1, Math.ceil(p.s.length / n)); let ok = false; for (let i = 0; i < p.s.length; i += k) { const q = { ...p, s: [...p.s.slice(0, i), ...p.s.slice(i + k)] }; if (await noch(q)) { p = q; ok = true; break; } } if (!ok) { if (k === 1) break; n *= 2; } }
  for (const q of [{ ...p, o: { ...p.o, uhr: 0 } }, { ...p, o: { ...p.o, co: false } }, { ...p, o: { ...p.o, fenster: false } }, { ...p, o: { ...p.o, voll: 0 } }, { ...p, o: { ...p.o, geraete: 2 } }]) if (S(q) !== S(p) && await noch({ ...q, o: { ...p.o, ...q.o } })) p = q; for (const s of p.s) for (const t of [0, 1, 3, 6]) if (t < s.t) { const a = s.t; s.t = t; if (await noch(p)) break; s.t = a; } return p;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const N = +process.argv[2] || 1000, z0 = +process.argv[3] || 1, arten = {}, t0 = Date.now(); let kaputt = 0;
  for (let z = z0; z < z0 + N; z++) { const p = plan(z); let f; try { f = (await lauf(kopie(p))).f; } catch (e) { f = ['Ausnahme: ' + e.stack.slice(0, 400)]; } if (!f.length) continue; kaputt++;
    for (const a of new Set(f.map(x => x.split(':')[0]))) { if (!arten[a] || process.env.ALLE) { const q = await klein(kopie(p), a), r = await lauf(kopie(q)).catch(e => ({ f: [e.stack] })); console.log(`✗ ${a} (Startzahl ${z})\n   ${q.o.geraete} Geräte${q.o.co ? ', Co-Trainer' : ''}${q.o.uhr ? ', Uhr ' + q.o.uhr : ''}${q.o.fenster ? ', letztes Gerät = zweites Fenster' : ''}${q.o.voll ? ', Speicher ' + q.o.voll : ''} · ${q.s.map(s => `${s.g}:${s.a}/${s.z}+${s.t}`).join(' ')}\n   ${r.f.join('\n   ').slice(0, 900)}`); } arten[a] = (arten[a] || 0) + 1; } }
  console.log(`${N} Abläufe in ${((Date.now() - t0) / 1000).toFixed(1)} s ab Startzahl ${z0}: ${N - kaputt} ohne Fehler${kaputt ? ' – ' + JSON.stringify(arten) : ''}`); process.exit(kaputt ? 1 : 0);
}
