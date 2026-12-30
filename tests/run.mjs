// Aufruf: npm install && npx playwright install chromium && npm test
// Anderer Stand der App:  node run.mjs /pfad/zu/anderer/kopie
// Namensprüfung (Test 7): TESTNAMEN="Name1,Name2" npm test  – die Namen stehen absichtlich nicht in dieser Datei.
import { chromium } from 'playwright'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { execFileSync } from 'child_process';
import { start, T, C } from './server.mjs'; import DATEN, { ohneFlags, FLAGS, TAFELN, KW } from './daten.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(process.argv[2] || path.join(here, '..'));
const S = await start(ROOT), B = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), res = [], extern = [];
const canon = v => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, canon(v[k])])) : v;
const eq = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));
const ok = (c, m) => { if (!c) throw new Error(m); };
const wait = ms => new Promise(r => setTimeout(r, ms));
async function gleich(vor, nach, m = '') { const d = Object.keys(vor).filter(k => !eq(vor[k], nach[k])); ok(!d.length, `${m} ${d.length} vorhandene Einträge verändert/gelöscht: ${d.slice(0, 5).join(', ')}`); }
// Gerät = eigener Browser-Speicher
async function geraet(wer = 'T', opts = {}) {
  const ctx = await B.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true, serviceWorkers: 'block' }); ctx.setDefaultTimeout(6000);
  await ctx.route('**/*', r => { const u = r.request().url(); if (u.startsWith(S.url) || /^(data|blob):/.test(u)) return r.continue(); extern.push(u); return r.abort(); });
  await ctx.addInitScript(([id, tok, ls]) => { if (localStorage.__da) return; localStorage.__da = '1';
    if (id) localStorage['sb-127-auth-token'] = JSON.stringify({ access_token: tok, refresh_token: 'r', token_type: 'bearer', expires_in: 9e5, expires_at: Math.floor(Date.now() / 1000) + 9e5, user: { id, email: 'test@example.invalid' } });
    for (const [k, v] of Object.entries(ls || {})) localStorage[k] = v; }, [opts.local ? null : wer === 'T' ? T : C, 'tok-' + wer, opts.ls]);
  const p = await ctx.newPage(); p.fehler = []; p.dialoge = []; p.antwort = true; p.on('pageerror', e => p.fehler.push(e.message)); p.on('dialog', d => { p.dialoge.push(d.message()); (p.antwort ? d.accept() : d.dismiss()).catch(() => { }); });
  await p.goto(S.url); if (!opts.sofort) await ruhe(p); return p;
}
const ruhe = async (p, ms = 1200) => { await wait(300); let n = 0; for (let i = 0; i < 40; i++) { const b = await p.evaluate(() => Store.syncing || Object.keys(Store.pending).length > 0 && !Store.error); n = b ? 0 : n + 1; if (n * 150 >= ms) return; await wait(150); } };
const E = (p, f, a) => p.evaluate(f, a), zu = p => p.context().close();
const nur = process.env.NUR;
async function test(name, fn) { if (nur && !name.startsWith(nur)) return; await S.reset(); S.lieCount = undefined; S.local = false; const t = Date.now(); let uhr; try { await Promise.race([fn(), new Promise((_, no) => { uhr = setTimeout(() => no(new Error('hängt seit 3 Minuten')), 18e4); })]); res.push([true, name]); console.log(`✓ ${name} (${Date.now() - t} ms)`); } catch (e) { res.push([false, name]); console.log(`✗ ${name}\n    ${e.message.split('\n')[0]}`); } finally { clearTimeout(uhr); } for (const c of B.contexts()) await c.close(); }

for (const d of [0, 1200]) await test(`1 Neues Gerät (Antwortzeit ${d} ms): vorhandene Daten bleiben unverändert`, async () => {
  await S.reset(DATEN); S.delay = d; const v = await S.dump(), p = await geraet(); await ruhe(p, 2500); await gleich(v, await S.dump());
  ok(await E(p, () => Store.data('goal:s01').impulse === 'Eigener Impuls 1'), 'Gerät zeigt falschen Stand'); ok(!p.fehler.length, p.fehler.join());
});
await test('1b Neues Gerät, Migrationsvermerke fehlen in der Datenbank: Ziele, Ideen, Abschlusstexte bleiben', async () => {
  await S.reset(ohneFlags); const v = await S.dump(), p = await geraet(); await ruhe(p); const n = await S.dump();
  const W = k => /^(goal:|ex:|player:|week:|game:|staff:|material:)/.test(k); for (const k of Object.keys(v).filter(W)) { const a = { ...v[k].data }, b = { ...n[k]?.data }; if (k.startsWith('goal:')) for (const f of ['measure', 'auto', 'dev']) if (!(f in a)) delete b[f]; ok(eq(a, b), k + ' verändert'); }
});
await test('2 Leere Datenbank: Startdaten genau einmal, auch bei Neustart und zweitem Gerät', async () => {
  const p = await geraet(); await ruhe(p); const a = await S.dump(), g = Object.keys(a).filter(k => k.startsWith('goal:'));
  ok(g.filter(k => /goal:s/.test(k)).length === 25 && g.filter(k => /goal:i/.test(k)).length === 26, `Startziele: ${g.length}`); ok(Object.keys(a).filter(k => k.startsWith('ex:abschluss-')).length === 5, 'Abschlussspiele fehlen');
  await E(p, () => Store.patch('goal:s01', 'goal', { impulse: 'geändert' })); await ruhe(p); const b = await S.dump(); await p.reload(); await ruhe(p); const q = await geraet(); await ruhe(q); const c = await S.dump(); ok(eq(b, c), 'zweiter Start hat etwas verändert'); ok(c['goal:s01'].data.impulse === 'geändert', 'Impuls überschrieben');
});
await test('2b Zwei Geräte legen gleichzeitig Startdaten an: Datenbank lässt den ersten Stand stehen', async () => {
  let n = 0; S.onSelect = async () => { if (n++ === 0) await S.pg.query('insert into public.items (user_id,id,kind,data) values ($1,$2,$3,$4)', [T, 'goal:s01', 'goal', { area: 'training', title: 'Vom anderen Gerät', impulse: 'bleibt' }]); };
  const p = await geraet(); await ruhe(p, 2000); ok((await S.dump())['goal:s01'].data.impulse === 'bleibt', 'überschrieben'); ok(await E(p, () => Store.data('goal:s01').impulse) === 'bleibt', 'Gerät hat den Stand nicht nachgeladen');
});
await test('3 Offline-Start mit Zwischenspeicher: nichts wird als leer behandelt', async () => {
  await S.reset(DATEN); const p = await geraet(), v = await S.dump(); S.offline = true; await p.reload(); await ruhe(p); const z = await E(p, () => ({ n: Store.all('goal').length, i: Store.data('goal:s01').impulse, pend: Object.keys(Store.pending), loaded: Store.loaded }));
  ok(z.n === 51 && z.i === 'Eigener Impuls 1', 'Daten am Gerät weg'); ok(!z.pend.length, 'ungewollte Schreibvorgänge: ' + z.pend.slice(0, 4)); ok(z.loaded === false, 'gilt als geladen');
  S.offline = false; await E(p, () => dispatchEvent(new Event('online'))); await ruhe(p); await gleich(v, await S.dump());
});
await test('3b Offline-Start auf neuem Gerät: keine Startdaten, kein „Noch keine Daten“', async () => {
  await S.reset(DATEN); const v = await S.dump(); S.offline = true; const p = await geraet(); await wait(2500); const txt = await p.locator('#view').innerText(); ok(!/Noch keine Daten/.test(txt), 'zeigt „Noch keine Daten“'); ok(await E(p, () => Store.items.size === 0 && !Object.keys(Store.pending).length), 'Startdaten angelegt');
  await E(p, () => Store.put('goal:x', 'goal', { title: 'x' })); ok(await E(p, () => !Store.pending['goal:x']), 'Änderung ohne bekannte Rolle vorgemerkt');
  S.offline = false; await E(p, () => dispatchEvent(new Event('online'))); await ruhe(p); await gleich(v, await S.dump()); ok(await E(p, () => Store.all('goal').length) === 51, 'nicht nachgeladen');
});
await test('3c Unvollständige Antwort / Serverfehler / abgelaufene Anmeldung: Gerät behält alles', async () => {
  await S.reset(DATEN); const p = await geraet(), n = await E(p, () => Store.items.size), v = await S.dump();
  for (const [name, f, g] of [['zu wenige Zeilen', () => { S.lieCount = 999; }, () => { S.lieCount = undefined; }], ['Fehler 503', () => { S.status = 503; }, () => { S.status = 0; }], ['ohne Anmeldung = leere Liste', () => { S.anon = true; }, () => { S.anon = false; }]]) {
    f(); const e = await E(p, async () => { try { await Store.fetchAll(); return 'ohne Fehler'; } catch (x) { return x.message; } }); g(); ok(e !== 'ohne Fehler', name + ' nicht erkannt'); ok(await E(p, () => Store.items.size) === n, name + ': Bestand verändert'); }
  await S.reset(DATEN); const w = await S.dump(); S.anon = true; const q = await geraet(); ok(await E(q, () => !Object.keys(Store.pending).length && !Store.ident), 'neues Gerät ohne Anmeldung merkt etwas vor'); S.anon = false; await E(q, () => refresh()); await ruhe(q); await gleich(w, await S.dump());
});
await test('3d Mehr als 1.000 Einträge und kleinere Seitengröße: vollständig geladen', async () => {
  const viele = Array.from({ length: 2300 }, (_, i) => ({ id: 'topic:' + i, kind: 'topic', data: { title: 'Thema ' + i } })); await S.reset([...DATEN, ...viele]); const p = await geraet(); ok(await E(p, () => Store.all('topic').length) === 2300, 'nicht alle geladen'); S.cap = 400; ok(await E(p, async () => { await Store.fetchAll(); return Store.all('topic').length; }) === 2300, 'kleine Seiten: nicht alle geladen');
});
await test('3e Änderung während des Ladens geht nicht durch alten Stand verloren', async () => {
  await S.reset(DATEN); const p = await geraet(); S.delay = 1200; const w = 'week:' + KW; await E(p, async w => { const f = Store.fetchAll(); await new Promise(r => setTimeout(r, 200)); Store.patch(w, 'week', { note: 'neu während Laden' }); await f; }, w); ok(await E(p, w => Store.data(w).note, w) === 'neu während Laden', 'am Gerät zurückgesetzt'); S.delay = 0; await ruhe(p); ok((await S.dump())[w].data.note === 'neu während Laden', 'nicht gespeichert');
});
await test('4 Co-Trainer offline: Änderung landet beim richtigen Eigentümer', async () => {
  await S.reset(DATEN); const p = await geraet('C'); S.offline = true; await p.reload(); await wait(1500); const w = 'week:' + KW; await E(p, w => Store.patch(w, 'week', { note: 'vom Co-Trainer' }), w); await wait(700);
  await p.reload(); await wait(1200); ok(await E(p, w => Store.data(w).note, w) === 'vom Co-Trainer', 'nach Neustart weg'); S.offline = false; await E(p, () => dispatchEvent(new Event('online'))); await ruhe(p);
  ok((await S.dump())[w].data.note === 'vom Co-Trainer', 'kommt beim Trainer nicht an'); ok(!Object.keys(await S.dump(C)).length, 'liegt im eigenen Konto'); ok(await E(p, w => Store.data(w).note, w) === 'vom Co-Trainer', 'am Gerät verschwunden');
});
for (const d of [0, 1200]) await test(`4b Co-Trainer auf neuem Gerät (${d} ms): keine Startdaten, Speichern klappt, eigenes Konto bleibt leer`, async () => {
  await S.reset(DATEN); S.delay = d; const v = await S.dump(), p = await geraet('C'); await ruhe(p, 2500); await gleich(v, await S.dump()); const w = 'week:' + KW; await E(p, w => Store.patch(w, 'week', { note: 'Co' }), w); await ruhe(p); ok((await S.dump())[w].data.note === 'Co', 'nicht gespeichert'); ok(!Object.keys(await S.dump(C)).length, 'Einträge im eigenen Konto'); ok(await E(p, () => ROLE) === 'viewer', 'Rolle falsch');
});
await test('4c Änderung vor dem ersten Laden wird abgelehnt statt falsch zugeordnet', async () => {
  await S.reset(DATEN); S.delay = 2000; const p = await geraet('C', { sofort: true }); await wait(300); await E(p, w => Store.put(w, 'week', { note: 'zu früh' }), 'week:' + KW); const t = await p.locator('#toast').innerText(); await ruhe(p, 3500);
  ok((await S.dump())['week:' + KW].data.note === 'Testwoche', 'überschrieben'); ok(!Object.keys(await S.dump(C)).length, 'im eigenen Konto'); ok(/Nicht gespeichert/.test(t), 'kein Hinweis');
});
await test('4d Rolle wird auch ohne Tabelle team_access richtig erkannt', async () => { await S.reset(DATEN); S.noAccessTable = true; const p = await geraet('C'); ok(await E(p, () => ROLE) === 'viewer', 'Co-Trainer'); const q = await geraet('T'); ok(await E(q, () => ROLE) === 'owner', 'Trainer'); });
await test('4e Wartende Startdaten aus Version 3.2 richten nach dem Update keinen Schaden an', async () => {
  await S.reset(DATEN); const v = await S.dump(), alt = { 'setting:migr15': { op: 'up', kind: 'setting', data: { done: 'x' } }, 'goal:s01': { op: 'up', kind: 'goal', data: { title: 'Startziel', impulse: '' } } };
  for (const [wer, id] of [['T', T], ['C', C]]) { const p = await geraet(wer, { ls: { ['ca_cache_' + id + '_p']: JSON.stringify(alt), ['ca_cache_' + id]: '[]' } }); await ruhe(p, 2000); await gleich(v, await S.dump(), wer); const w = 'week:' + KW; await E(p, ([w, n]) => Store.patch(w, 'week', { note: n }), [w, wer]); await ruhe(p); ok((await S.dump())[w].data.note === wer, wer + ' kann nicht speichern'); v[w] = (await S.dump())[w]; }
});
await test('5 Abgelehnter Eintrag blockiert die anderen nicht, bleibt sichtbar und erhalten', async () => {
  await S.reset(DATEN); const p = await geraet(); // \u0000 lehnt Postgres wirklich ab
  await E(p, () => { for (let i = 0; i < 6; i++) Store.put('topic:t' + i, 'topic', { title: i === 3 ? 'kaputt \u0000' : 'gut ' + i }); }); await ruhe(p); const d = await S.dump(); ok([0, 1, 2, 4, 5].every(i => d['topic:t' + i]), 'andere Einträge blockiert'); ok(!d['topic:t3'], 'Testfehler');
  const z = await E(p, () => ({ r: Store.rejected.map(x => x.id), p: Object.keys(Store.pending), c: document.querySelector('#sync').className, l: Store.logs().some(x => x.msg.includes('topic:t3')) })); ok(z.r[0] === 'topic:t3' && !z.p.length && z.c === 'err' && z.l, JSON.stringify(z));
  await p.reload(); await ruhe(p); ok(await E(p, () => Store.rejected.length) === 1, 'nach Neustart weg'); await p.locator('#sync').dispatchEvent('click'); ok(/Abgelehnt · 1/.test(await p.locator('#sheet').innerText()), 'keine Anzeige');
  await E(p, () => { Store.rejected[0].data.title = 'repariert'; }); await p.locator('[data-a=rejRetry]').click(); await ruhe(p); ok((await S.dump())['topic:t3']?.data.title === 'repariert' && await E(p, () => !Store.rejected.length), 'Erneut senden klappt nicht');
});
await test('5b Co-Trainer: Eintrag ohne Recht blockiert erlaubte nicht (Ablehnung durch die echten Zugriffsregeln)', async () => {
  await S.reset(DATEN); const v = await S.dump(), p = await geraet('C'), w = 'week:' + KW; await E(p, w => { VIEW_EDIT.add('goal'); Store.put('goal:s01', 'goal', { title: 'verboten' }); Store.patch(w, 'week', { note: 'erlaubt' }); }, w); await ruhe(p); const n = await S.dump(); ok(n[w].data.note === 'erlaubt', 'blockiert'); ok(eq(n['goal:s01'], v['goal:s01']), 'RLS umgangen'); ok(await E(p, () => Store.rejected.some(r => r.id === 'goal:s01')), 'nicht vermerkt'); ok(await E(p, () => Store.data('goal:s01').title) === 'Eigenes Ziel 1', 'Gerät zeigt nicht den echten Stand');
});
await test('5c Netz- und Serverfehler: alles bleibt vorgemerkt und kommt später an', async () => {
  await S.reset(DATEN); const p = await geraet(); for (const [f, g] of [[() => { S.status = 503; }, () => { S.status = 0; }], [() => { S.anon = true; }, () => { S.anon = false; }], [() => { S.offline = true; }, () => { S.offline = false; }]]) { f(); const id = 'topic:' + Math.random(); await E(p, id => Store.put(id, 'topic', { title: 'x' }), id); await wait(900); ok(await E(p, id => !!Store.pending[id] && !Store.rejected.length, id), 'nicht mehr vorgemerkt'); g(); await E(p, () => refresh()); await ruhe(p); ok((await S.dump())[id], 'kam nicht an'); }
});
await test('6 Migration mehrfach: zweiter Durchlauf ändert nichts', async () => {
  for (const satz of [DATEN, ohneFlags, []]) { await S.reset(satz); const p = await geraet(); await ruhe(p); const a = await S.dump(); await E(p, () => { migrated = ''; migrateAll(); }); await ruhe(p); ok(eq(a, await S.dump()), 'zweiter Durchlauf verändert Daten');
    if (satz.length) { await S.pg.query(`delete from public.items where id = any($1)`, [FLAGS.map(f => 'setting:' + f)]); const v = await S.dump(); const q = await geraet(); await ruhe(q); const n = await S.dump(); // erlaubt ist nur, bisher fehlende Felder „measure/auto/dev“ bei Zielen zu ergänzen
      for (const k of Object.keys(v)) if (k.startsWith('goal:') && n[k]) for (const f of ['measure', 'auto', 'dev']) if (!(f in v[k].data)) delete n[k].data[f]; await gleich(v, n, 'Vermerke verloren:'); } await zu(p); }
});
await test('7 Datenschutz: keine Beispiel-Entwicklung, keine angelegten Trainer, keine genannten Namen im Quellcode', async () => {
  const js = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8'); ok(!/migr24len|Store\.(put|seed)\('staff:/.test(js) && !/NOTES\s*=\s*\{\s*'20/.test(js), 'Beispieldaten noch im Code');
  const namen = (process.env.TESTNAMEN || '').split(',').map(x => x.trim()).filter(Boolean); if (!namen.length) { console.log('    Hinweis: ohne TESTNAMEN nur Strukturprüfung'); return; }
  let files; try { files = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8' }).trim().split('\n'); } catch { files = fs.readdirSync(ROOT); }
  const hit = []; for (const f of files) { const q = path.join(ROOT, f); if (!fs.existsSync(q) || !fs.statSync(q).isFile()) continue; const t = fs.readFileSync(q).toString('latin1').toLowerCase(); namen.forEach((n, i) => { if (t.includes(Buffer.from(n).toString('latin1').toLowerCase())) hit.push(`${f} (Name Nr. ${i + 1})`); }); } ok(!hit.length, hit.join(', ')); console.log(`    ${namen.length} Namen in ${files.length} Dateien gesucht, kein Treffer`);
});
const sichern = async p => { const [d] = await Promise.all([p.waitForEvent('download'), E(p, () => { A.export(); })]); return fs.readFileSync(await d.path(), 'utf8'); };
const laden = async (p, txt) => { await E(p, t => { importFile(new File([t], 's.json')); }, typeof txt === 'string' ? txt : JSON.stringify(txt)); await wait(600); };
await test('8 Sicherung: alles inkl. Taktiktafeln sichern und in leerer Datenbank wiederherstellen', async () => {
  await S.reset([...DATEN, ...TAFELN]); const p = await geraet(), v = await S.dump(), txt = await sichern(p), f = JSON.parse(txt); ok(f.boards?.length === 3, 'Taktiktafeln fehlen in der Datei'); ok(f.items.length + 3 === Object.keys(v).length, 'Einträge fehlen'); await zu(p);
  await S.reset(); const q = await geraet(); await ruhe(q); await laden(q, txt); await q.locator('[data-a=impAll]').click(); await ruhe(q); const n = await S.dump(); await gleich(v, n); const m = await E(q, async () => { Boards.list = null; await Boards.load(); return Boards.list.length; }); ok(m === 3, 'Tafeln nicht sichtbar');
});
await test('8b Wiederherstellen überschreibt nur nach Bestätigung', async () => {
  await S.reset([...DATEN, ...TAFELN]); const p = await geraet(), txt = await sichern(p); await E(p, () => { Store.patch('goal:s01', 'goal', { impulse: 'NEUER' }); Store.remove('game:1'); }); await ruhe(p); await S.pg.query(`update public.items set data = data || '{"title":"NEUE TAFEL"}' where id='board:t1'`); await S.pg.query(`delete from public.items where id='board:t2'`);
  await laden(p, txt); ok(!(await S.dump())['game:1'], 'schon vor der Auswahl geschrieben'); await p.locator('[data-a=impAdd]').click(); await ruhe(p); let n = await S.dump(); ok(n['game:1'] && n['board:t2'], 'Fehlendes nicht ergänzt'); ok(n['goal:s01'].data.impulse === 'NEUER' && n['board:t1'].data.title === 'NEUE TAFEL', 'ohne Auftrag überschrieben');
  await laden(p, txt); p.antwort = false; await p.locator('[data-a=impAll]').click(); await wait(500); n = await S.dump(); ok(n['goal:s01'].data.impulse === 'NEUER', 'trotz Nein überschrieben'); p.antwort = true; await p.locator('[data-a=impAll]').click(); await ruhe(p); n = await S.dump(); ok(n['goal:s01'].data.impulse === 'Eigener Impuls 1' && n['board:t1'].data.title === 'Testtafel 1', 'nach Ja nicht übernommen');
});
await test('8c Alte Sicherungsdatei (Version 1) lässt sich weiter einspielen; Taktiktafeln bleiben', async () => {
  await S.reset(TAFELN); const p = await geraet(); await ruhe(p); await laden(p, { app: 'coaching-app', version: 1, created: '2026-12-20', items: DATEN }); await p.locator('[data-a=impTeam][data-v=u14]').click(); await p.locator('[data-a=impAll]').click(); await ruhe(p); const n = await S.dump(); await gleich(Object.fromEntries([...DATEN, ...TAFELN].map(r => [r.id, { kind: r.kind, data: r.data }])), n);
});
await test('8d Beschädigte/fremde Datei und Co-Trainer: nichts wird verändert', async () => {
  await S.reset([...DATEN, ...TAFELN]); const p = await geraet(), v = await S.dump(), f = JSON.parse(await sichern(p)); for (const x of ['{kaputt', { items: [{ id: 'x' }] }, { ...f, items: f.items.slice(3) }, { ...f, team: 'herren' }]) { const n = p.dialoge.length; await laden(p, x); ok(p.dialoge.length === n + 1, 'keine Meldung'); } await gleich(v, await S.dump());
  const c = await geraet('C'); await laden(c, f); ok(/nur der Trainer/.test(c.dialoge.at(-1) || ''), 'Co-Trainer darf importieren'); ok(eq(v, await S.dump()), 'verändert');
});
await test('8e Taktiktafeln nicht ladbar: keine stillschweigend unvollständige Sicherung', async () => { await S.reset([...DATEN, ...TAFELN]); const p = await geraet(); S.status = 503; p.antwort = false; await E(p, () => A.export()); await wait(500); ok(p.dialoge.some(x => /OHNE Taktiktafeln/.test(x)), 'keine Warnung'); });
// ── Korrekturen aus Prüfbericht 01A (K1–K5) ──
const datei = (items, boards, mehr) => ({ app: 'coaching-app', version: 2, created: '2026-12-20', team: 'u14', items, boards, counts: { items: items.length, boards: boards.length }, ...mehr });
const neu = (id, kind, data) => S.pg.query('insert into public.items (user_id,id,kind,data) values ($1,$2,$3,$4)', [T, id, kind, data]);
const klick = async (p, a) => { await p.locator(`[data-a=${a}]`).first().click(); await wait(300); await ruhe(p); };
const F1 = datei([{ id: 'topic:neu', kind: 'topic', data: { title: 'aus Datei' } }, { id: 'topic:frei', kind: 'topic', data: { title: 'frei' } }], [TAFELN[1], TAFELN[2]]);
await test('11 K1 Import „Nur Fehlendes“: nach der Vorschau angelegte Einträge und Tafeln bleiben, Konflikt wird angezeigt', async () => {
  await S.reset(DATEN); const p = await geraet(); await laden(p, F1); await neu('topic:neu', 'topic', { title: 'vom anderen Gerät' }); await neu('board:t2', 'board', { title: 'Tafel vom anderen Gerät' }); await klick(p, 'impAdd');
  const n = await S.dump(); ok(n['topic:neu'].data.title === 'vom anderen Gerät', 'Eintrag überschrieben'); ok(n['board:t2'].data.title === 'Tafel vom anderen Gerät', 'Tafel überschrieben'); ok(n['topic:frei'] && n['board:t3'], 'Übriges nicht ergänzt');
  const t = await p.locator('#sheet').innerText(); ok(/2 Konflikte/.test(t) && /topic:neu|aus Datei/.test(t) && /Testtafel 2/.test(t), 'Konflikt nicht verständlich angezeigt'); ok(await E(p, () => Store.data('topic:neu').title) === 'vom anderen Gerät', 'Gerät zeigt falschen Stand');
});
await test('11b K1 Konflikt entsteht erst im Moment des Schreibens: die Datenbank schützt den Eintrag', async () => {
  await S.reset(DATEN); const p = await geraet(); await laden(p, F1); let einmal = true; S.onWrite = async rows => { if (einmal && rows.some(r => /topic:neu$/.test(r.id))) { einmal = false; await neu('topic:neu', 'topic', { title: 'im letzten Moment' }); } }; await klick(p, 'impAdd');
  const n = await S.dump(); ok(!einmal, 'Testfall nicht ausgelöst'); ok(n['topic:neu'].data.title === 'im letzten Moment', 'Eintrag überschrieben'); ok(n['topic:frei'], 'Übriges nicht ergänzt'); ok(/1 Konflikt/.test(await p.locator('#sheet').innerText()), 'nicht angezeigt');
});
await test('11c K1 „Auch überschreiben“: was sich nach der Vorschau geändert hat, bleibt', async () => {
  const f = datei([{ id: 'goal:s01', kind: 'goal', data: { title: 'Datei 1' } }, { id: 'goal:s02', kind: 'goal', data: { title: 'Datei 2' } }, { id: 'goal:s03', kind: 'goal', data: { title: 'Datei 3' } }], [{ ...TAFELN[0], data: { ...TAFELN[0].data, title: 'Datei-Tafel' } }]);
  await S.reset([...DATEN, TAFELN[0]]); const p = await geraet(); await laden(p, f); const spaet = (id, t) => S.pg.query(`update public.items set data = data || $2::jsonb, updated_at = now() where id=$1`, [id, { title: t }]); await spaet('goal:s01', 'zwischendurch'); await spaet('board:t1', 'Tafel zwischendurch');
  let einmal = true; S.onWrite = async rows => { if (einmal && rows.some(r => r.id === 'goal:s02')) { einmal = false; await spaet('goal:s02', 'letzter Moment'); } }; await klick(p, 'impAll');
  const n = await S.dump(); ok(n['goal:s01'].data.title === 'zwischendurch' && n['board:t1'].data.title === 'Tafel zwischendurch', 'spätere Änderung überschrieben'); ok(n['goal:s02'].data.title === 'letzter Moment', 'Änderung im letzten Moment überschrieben'); ok(n['goal:s03'].data.title === 'Datei 3', 'bestätigter Eintrag nicht übernommen'); ok(/3 Konflikte/.test(await p.locator('#sheet').innerText()), 'nicht angezeigt');
});
await test('11d K1 Keine Verbindung beim Bestätigen: nichts wird geschrieben oder vorgemerkt', async () => {
  await S.reset(DATEN); const p = await geraet(), v = await S.dump(); await laden(p, F1); S.offline = true; await klick(p, 'impAdd'); for (let i = 0; i < 60 && !p.dialoge.length; i++) await wait(250); ok(await E(p, () => !Object.keys(Store.pending).length), 'blind vorgemerkt'); ok(p.dialoge.some(x => /nichts übernommen/i.test(x)), 'keine Meldung'); S.offline = false; await E(p, () => refresh()); await ruhe(p); ok(eq(v, await S.dump()), 'verändert');
});
await test('11e K1 Verbindung bricht mitten im Import ab: ehrliches Ergebnis, zweiter Versuch ergänzt den Rest ohne Duplikate', async () => {
  await S.reset(DATEN); const p = await geraet(), f = datei(Array.from({ length: 450 }, (_, i) => ({ id: 'topic:m' + i, kind: 'topic', data: { title: 'Thema ' + i } })), []); let n = 0; S.onWrite = async () => { if (++n === 1) S.status = 503; }; await laden(p, f); await klick(p, 'impAdd'); await p.getByText('Fertig').waitFor({ timeout: 30000 }); const t = await p.locator('#sheet').innerText(); ok(/200 Einträge übernommen/.test(t) && /Nicht sicher übertragen · 250/.test(t), 'Ergebnis falsch: ' + t.replace(/\n/g, ' ').slice(0, 120)); ok(await E(p, () => !Object.keys(Store.pending).length), 'blind vorgemerkt');
  S.status = 0; S.onWrite = null; await E(p, () => Sheet.close()); await E(p, () => refresh()); await laden(p, f); await klick(p, 'impAdd'); ok(Object.keys(await S.dump()).filter(k => k.startsWith('topic:m')).length === 450, 'Rest fehlt'); await E(p, () => Sheet.close()); await E(p, () => Undo.undo()); await ruhe(p); ok(Object.keys(await S.dump()).filter(k => k.startsWith('topic:m')).length === 200, 'Rückgängig nimmt nicht genau den letzten Import zurück');
});
const ohneTeam = { app: 'coaching-app', version: 1, created: '2026-12-01', items: [{ id: 'player:h9', kind: 'player', data: { name: 'Testspieler H' } }] };
await test('12 K2 Sicherung ohne Teamkennung: Warnung, bewusste Auswahl und Bestätigung nötig', async () => {
  await S.reset(DATEN); const p = await geraet(), v = await S.dump(); await laden(p, ohneTeam); const t = await p.locator('#sheet').innerText(); ok(/Achtung/.test(t) && /Team/.test(t) && await p.locator('[data-a=impTeam]').count() === 2, 'keine Warnung/Auswahl'); ok(!await p.locator('[data-a=impAdd]').count(), 'Import ohne Auswahl möglich');
  await klick(p, 'impTeam][data-v=herren'); ok(p.dialoge.some(x => /nichts übernommen/i.test(x)), 'falsches Team nicht abgewiesen'); ok(eq(v, await S.dump()), 'trotzdem geschrieben');
  await laden(p, ohneTeam); p.antwort = false; await klick(p, 'impTeam][data-v=u14'); ok(!await p.locator('[data-a=impAdd]').count(), 'trotz Nein weiter'); p.antwort = true; await klick(p, 'impTeam][data-v=u14'); await wait(500); ok(/U14/.test(await p.locator('#sheet').innerText()), 'Zielteam steht nicht in der Vorschau'); await klick(p, 'impAdd'); ok((await S.dump())['player:h9'], 'nach Bestätigung nicht übernommen');
});
await test('12b K2 Unklare oder unbekannte Teamangabe wird nie stillschweigend übernommen', async () => {
  await S.reset(DATEN); const p = await geraet(), v = await S.dump(); for (const team of ['', null, 0, 'u15', ['u14']]) { const n = p.dialoge.length; await laden(p, { ...ohneTeam, team }); ok(p.dialoge.length > n || await p.locator('[data-a=impTeam]').count() === 2, 'ohne Rückfrage: ' + JSON.stringify(team)); ok(!await p.locator('[data-a=impAdd]').count(), 'Import möglich: ' + JSON.stringify(team)); await E(p, () => Sheet.close()); await wait(150); } ok(eq(v, await S.dump()), 'verändert');
});
const zweites = async p => { const q = await p.context().newPage(); q.fehler = []; q.dialoge = []; q.antwort = true; q.on('dialog', d => { q.dialoge.push(d.message()); d.accept().catch(() => { }); }); await q.goto(S.url); await ruhe(q); return q; };
await test('13 K3 Zwei Fenster: abgelehnte Änderungen bleiben erhalten, in beiden sichtbar, Verwerfen gilt für beide', async () => {
  await S.reset(DATEN); const a = await geraet(), b = await zweites(a); await E(a, () => { Store.put('topic:x', 'topic', { title: 'kaputt \u0000 A' }); }); await ruhe(a); await E(b, () => { Store.put('topic:y', 'topic', { title: 'gut' }); Store.put('topic:z', 'topic', { title: 'kaputt \u0000 B' }); }); await ruhe(b); await E(a, () => { Store.put('topic:w', 'topic', { title: 'gut' }); }); await ruhe(a);
  const l = p => E(p, () => Store.rejected.map(r => r.id).sort().join()); ok(await l(a) === 'topic:x,topic:z' && await l(b) === 'topic:x,topic:z', `Listen: ${await l(a)} | ${await l(b)}`); await a.close(); await b.reload(); await ruhe(b); ok(await l(b) === 'topic:x,topic:z', 'nach Neustart weg: ' + await l(b));
  const c = await zweites(b); await E(b, () => syncSheet()); await klick(b, 'rejDrop'); await wait(200); await E(c, () => { Store.put('topic:v', 'topic', { title: 'gut' }); }); await ruhe(c); await b.reload(); await ruhe(b); ok((await l(b)).split(',').length === 1 && await l(b) === await l(c), 'Verworfenes kommt zurück: ' + await l(b));
});
await test('13b K3 Zwei Fenster offline: Änderungen aus beiden kommen an, auch wenn eines geschlossen wird', async () => {
  await S.reset(DATEN); const a = await geraet(), b = await zweites(a); S.offline = true; await E(a, () => { Store.put('topic:a1', 'topic', { title: 'A' }); }); await wait(200); await E(b, () => { Store.put('topic:b1', 'topic', { title: 'B' }); }); await wait(600); await a.close(); await b.reload(); await wait(1500); S.offline = false; await E(b, () => refresh()); await ruhe(b); const n = await S.dump(); ok(n['topic:a1'] && n['topic:b1'], `angekommen: ${['topic:a1', 'topic:b1'].filter(k => n[k])}`); ok(await E(b, () => !Object.keys(localStorage).some(k => k.includes('_p:'))), 'Warteschlange nicht geleert');
});
await test('13c K3 Zwei Fenster, derselbe Eintrag: die spätere Änderung gewinnt, die ältere wird nicht nachgesendet', async () => {
  await S.reset(DATEN); const a = await geraet(), b = await zweites(a); S.offline = true; await E(a, () => { Store.put('topic:g', 'topic', { title: 'früher (A)' }); }); await wait(500); await E(b, () => { Store.put('topic:g', 'topic', { title: 'später (B)' }); }); await wait(500); S.offline = false; await E(b, () => refresh()); await ruhe(b); await E(a, () => refresh()); await ruhe(a); ok((await S.dump())['topic:g'].data.title === 'später (B)', 'ältere Änderung hat gewonnen: ' + (await S.dump())['topic:g'].data.title); ok(await E(a, () => Store.data('topic:g').title) === 'später (B)', 'Fenster A zeigt alten Stand');
});
await test('13d K3 Zwischenspeicher voll oder gelöscht: offene Änderungen im Fenster gehen nicht verloren', async () => {
  await S.reset(DATEN); const p = await geraet(); S.offline = true; await E(p, () => { window.__set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k.startsWith('ca_cache')) throw new DOMException('voll', 'QuotaExceededError'); return window.__set.call(this, k, v); }; Store.put('topic:voll', 'topic', { title: 'voll' }); }); await wait(600); await E(p, () => { Store.pull(); Storage.prototype.setItem = window.__set; Store.put('topic:weg', 'topic', { title: 'weg' }); Object.keys(localStorage).filter(k => k.startsWith('ca_cache')).forEach(k => localStorage.removeItem(k)); Store.pull(); });
  ok(await E(p, () => !!Store.pending['topic:voll'] && !!Store.pending['topic:weg']), 'verworfen'); S.offline = false; await E(p, () => refresh()); await ruhe(p); const d = await S.dump(); ok(d['topic:voll'] && d['topic:weg'], 'nicht gespeichert');
});
await test('13e K3 Zwei Fenster mit verschiedenen Teams: Listen und Daten vermischen sich nicht', async () => {
  await S.reset([...DATEN, { id: 'herren|player:1', kind: 'player', data: { name: 'Testspieler H' } }]); const a = await geraet(), b = await zweites(a); await E(b, () => A.teamSet({ dataset: { v: 'herren' } })); await ruhe(b); S.offline = true; await E(a, () => { Store.put('topic:u', 'topic', { title: 'U14' }); }); await E(b, () => { Store.put('topic:h', 'topic', { title: 'Herren' }); }); await wait(600); ok(await E(a, () => !Store.pending['topic:h']) && await E(b, () => !Store.pending['topic:u']), 'vermischt'); S.offline = false; await E(a, () => refresh()); await E(b, () => refresh()); await ruhe(a); await ruhe(b); const d = await S.dump(); ok(d['topic:u'] && d['herren|topic:h'] && !d['topic:h'] && !d['herren|topic:u'], 'falsches Team');
});
await test('14 K4 „Erneut“ bei inzwischen gelöschtem oder geändertem Eintrag fragt nach', async () => {
  await S.reset(DATEN); const p = await geraet(); await E(p, () => { Store.put('game:1', 'game', { ...Store.data('game:1'), note: 'kaputt \u0000' }); }); await ruhe(p); ok(await E(p, () => Store.rejected.length) === 1, 'Testfall'); await S.pg.query(`delete from public.items where id='game:1'`); p.antwort = false; const n = p.dialoge.length; await E(p, () => syncSheet()); await klick(p, 'rejRetry'); await wait(500); ok(p.dialoge.length === n + 1 && /gelöscht/.test(p.dialoge.at(-1)), 'keine Rückfrage'); ok(await E(p, () => Store.rejected.length) === 1, 'nach Nein nicht mehr in der Liste'); ok(!(await S.dump())['game:1'], 'wieder angelegt');
});
await test('15 K5 Abbruch beim ersten Anlegen: Vermerke kommen nie vor den Startdaten an', async () => {
  let n = 0; await S.reset(); S.onWrite = async () => { if (++n >= 2) S.status = 503; }; const p = await geraet('T', { sofort: true }); await wait(3000); const a = await S.dump(); const fl = Object.keys(a).filter(k => k.startsWith('setting:migr')), z = Object.keys(a).filter(k => k.startsWith('goal:')).length; ok(!fl.length || z >= 70, `Vermerke ${fl.length} ohne vollständige Startziele (${z})`); await zu(p);
  S.status = 0; S.onWrite = null; const q = await geraet(); await ruhe(q); const b = await S.dump(); ok(Object.keys(b).filter(k => k.startsWith('goal:')).length >= 70 && b['setting:migr15'], `neues Gerät ergänzt Fehlendes nicht: erst ${z}, dann ${Object.keys(b).filter(k => k.startsWith('goal:')).length} Ziele, ${Object.keys(b).filter(k => k.startsWith('setting:migr')).length} Vermerke`);
});
await test('15b Neu gefunden: auch nachträglich ergänzte Startziele (s18–s21) überschreiben nie ein anderes Gerät', async () => {
  let n = 0; S.onSelect = async () => { if (n++ === 0) for (const k of ['s18', 's19', 's20', 's21', 's01']) await neu('goal:' + k, 'goal', { area: 'entw', title: 'Vom anderen Gerät', impulse: 'bleibt' }); };
  const p = await geraet(); await ruhe(p, 2000); const d = await S.dump(), weg = ['s18', 's19', 's20', 's21', 's01'].filter(k => d['goal:' + k].data.impulse !== 'bleibt'); ok(!weg.length, 'überschrieben: ' + weg.join(', '));
});
// ── Zusammenführung mit main (Version 3.2.1 → 3.2.2) ──
// ALT=/pfad/zur/bisherigen/version: Gerät läuft zuerst mit der alten, danach mit der neuen App
const ALT = process.env.ALT && path.resolve(process.env.ALT);
if (ALT) for (const wer of ['T', 'C']) await test(`16 Update von der bisherigen Live-Version (${wer === 'T' ? 'Trainer' : 'Co-Trainer'}): Offenes kommt an, nichts geht verloren`, async () => {
  await S.reset(DATEN); S.root = ALT; try {
    const p = await geraet(wer); await wait(800); await S.reset(DATEN); await E(p, () => { Store.pending = {}; Store.persist(); return Store.fetchAll(); }); const v = await S.dump(), w = 'week:' + KW; S.offline = true; await E(p, w => { Store.patch(w, 'week', { note: 'offline mit alter Version' }); }, w); await wait(700); ok(await E(p, () => typeof misch === 'undefined'), 'ALT ist nicht die alte Version');
    S.root = ROOT; S.offline = false; await p.reload(); await ruhe(p, 2000); ok(await E(p, () => typeof misch === 'function'), 'neue Version lädt nicht'); const n = await S.dump(); ok(n[w].data.note === 'offline mit alter Version', 'offene Änderung verloren'); v[w] = n[w]; await gleich(v, n); ok(!Object.keys(await S.dump(C)).length, 'Einträge im Konto des Co-Trainers'); ok(await E(p, () => !Object.keys(Store.pending).length && !Store.rejected.length && !Object.keys(localStorage).some(k => /_p(:|$)/.test(k))), 'Warteschlange nicht sauber umgezogen'); ok(!p.fehler.length, p.fehler.join());
  } finally { S.root = ROOT; }
});
await test('17 Versionsnummern passen zusammen, Zwischenspeicher lädt genau die eingebundenen Dateien', async () => {
  const l = f => fs.readFileSync(path.join(ROOT, f), 'utf8'), html = l('index.html'), sw = l('sw.js'), refs = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css)(?:\?v=\d+)?)"/g)].map(m => m[1]); ok(refs.length >= 4 && refs.every(r => sw.includes(`'${r}'`)), 'sw.js und index.html verschieden');
  const shell = [...sw.slice(sw.indexOf('SHELL = ['), sw.indexOf('];')).matchAll(/'([^']+)'/g)].map(m => m[1].split('?')[0]), leer = shell.filter(f => !fs.existsSync(path.join(ROOT, f))); ok(!leer.length, 'im Zwischenspeicher, aber keine Datei (dann lädt die App ohne Netz gar nicht): ' + leer); ok(!/<<<<<<<|>>>>>>>/.test(l('app.js') + sw + html + l('styles.css')), 'Konfliktreste');
});
await test('9 Lokaler Testmodus und Teamwechsel funktionieren weiter', async () => {
  S.local = true; const p = await geraet('T', { local: true }); ok(await E(p, () => Store.all('goal').length) > 50 && !p.fehler.length, 'Testmodus'); await laden(p, datei([{ id: 'topic:l', kind: 'topic', data: { title: 'lokal' } }], [TAFELN[0]])); await klick(p, 'impAdd'); ok(await E(p, async () => !!Store.data('topic:l') && (await Boards.fetch()).length === 1), 'Import im Testmodus'); S.local = false;
  await S.reset([...DATEN, { id: 'herren|player:1', kind: 'player', data: { name: 'Testspieler H' } }]); const q = await geraet(), v = await S.dump(); await E(q, () => A.teamSet({ dataset: { v: 'herren' } })); await ruhe(q); ok(await E(q, () => players().length) === 1 && await E(q, () => !Store.all('goal').length), 'Herren'); await E(q, () => A.teamSet({ dataset: { v: 'u14' } })); await ruhe(q); ok(await E(q, () => players().length) === 20, 'U14'); await gleich(v, await S.dump());
  for (const h of ['heute', 'saison', 'saison/spiele', 'saison/periodisierung', 'kader/tiers', 'kader/einsatz', 'training/woche', 'training/uebungen', 'mehr/ziele', 'mehr/ziele/entw', 'mehr/team', 'mehr/taktik', 'mehr/einstellungen']) { await E(q, h => { location.hash = '#/' + h; }, h); await wait(120); ok(!/schiefgelaufen/.test(await q.locator('#view').innerText()), h); } ok(!q.fehler.length, q.fehler.join());
});
// ── Zwei Handys gleichzeitig (Prüfbericht F02): feldweise zusammenführen statt überschreiben ──
const W2 = 'week:' + KW, G1 = 'game:1', tag = d => d[W2].data.days[2];
const SATZ = [...DATEN.filter(r => ![W2, G1].includes(r.id)),
  { id: W2, kind: 'week', data: { phase: 'EBB', note: 'Testwoche', days: { 2: { note: 'Testtraining' } }, events: [{ id: 'ev1', title: 'Termin 1' }, { id: 'ev2', title: 'Termin 2' }] } },
  { id: G1, kind: 'game', data: { opponent: 'SV Musterstadt', date: '2027-02-06', type: 'Liga', ha: 'H', squad: ['player:01', 'player:02'], mins: { 'player:01': 60 }, prep: { goalBall: 'alt' } } }];
const zwei = async (x = 'T', y = 'C') => { await S.reset(SATZ); return [await geraet(x), await geraet(y)]; };
// Die App fragt von selbst nach dem letzten Training; solange das Fenster offen ist, wird Fremdes erst danach übernommen
const fensterZu = async p => { await E(p, () => Sheet.close()); await wait(600); await ruhe(p); };
const konf = p => E(p, () => typeof Store.konf === 'function' ? Store.konf() : []);
await test('20 Zwei Geräte online, verschiedene Felder am selben Trainingstag: Anwesenheit und Notiz bleiben', async () => {
  const [a, b] = await zwei(); await E(a, k => { setDay(k, 2, { att: true, absent: ['player:03'], players: 19 }); }, KW); await ruhe(a); await E(b, k => { setDay(k, 2, { note: 'vom Co-Trainer' }); }, KW); await ruhe(b); await E(a, k => { Store.patch('week:' + k, 'week', { note: 'Wochennotiz' }); }, KW); await ruhe(a);
  const n = await S.dump(), d = tag(n); ok(d.att && d.absent?.[0] === 'player:03' && d.players === 19, 'Anwesenheit weg'); ok(d.note === 'vom Co-Trainer', 'Notiz des Co-Trainers weg'); ok(n[W2].data.note === 'Wochennotiz' && n[W2].data.phase === 'EBB' && n[W2].data.events.length === 2, 'Rest der Woche beschädigt');
  await fensterZu(a); ok(await E(a, k => weekData(k).days[2].note, KW) === 'vom Co-Trainer', 'Gerät A zeigt die Notiz nicht'); ok(!(await konf(a)).length && !(await konf(b)).length, 'falscher Hinweis'); ok(!a.fehler.length && !b.fehler.length, [...a.fehler, ...b.fehler].join());
});
await test('20b Anwesenheit je Spieler, Kader und Spielminuten: beide Eingaben bleiben, Anzahl stimmt', async () => {
  const [a, b] = await zwei(); await E(a, ([k, g]) => { setDay(k, 2, { att: true, absent: ['player:03', 'player:04'], late: ['player:07'], players: 18 }); Store.patch(g, 'game', { mins: { 'player:01': 60, 'player:02': 30 }, squad: ['player:01', 'player:02', 'player:05'], prep: { goalBall: 'neu' } }); }, [KW, G1]); await ruhe(a);
  await E(b, ([k, g]) => { setDay(k, 2, { att: true, absent: ['player:04', 'player:06', 'player:07'], late: [], players: 17 }); Store.patch(g, 'game', { mins: { 'player:01': 60, 'player:09': 25 }, squad: ['player:01'], prep: { goalBall: 'alt', goalMental: 'mutig' } }); }, [KW, G1]); await ruhe(b);
  const n = await S.dump(), d = tag(n), g = n[G1].data; ok(d.absent.slice().sort().join() === 'player:03,player:04,player:06,player:07', 'Abwesende: ' + d.absent); ok(!d.late.length, 'steht zugleich als zu spät: ' + d.late); ok(d.players === 16, 'Anzahl ' + d.players);
  ok(eq(g.mins, { 'player:01': 60, 'player:02': 30, 'player:09': 25 }), 'Minuten: ' + JSON.stringify(g.mins)); ok(g.squad.slice().sort().join() === 'player:01,player:05', 'Kader: ' + g.squad); ok(eq(g.prep, { goalBall: 'neu', goalMental: 'mutig' }), JSON.stringify(g.prep));
});
await test('20c Listen mit Kennung: einer ergänzt und löscht, der andere ändert – alles bleibt', async () => {
  const [a, b] = await zwei(); await E(a, w => { const x = Store.data(w); Store.patch(w, 'week', { events: [x.events[0], { id: 'ev3', title: 'neu A' }] }); }, W2); await ruhe(a); await E(b, w => { const x = Store.data(w); Store.patch(w, 'week', { events: [{ ...x.events[0], time: '18:00' }, x.events[1], { id: 'ev4', title: 'neu B' }] }); }, W2); await ruhe(b);
  const e = (await S.dump())[W2].data.events; ok(e.map(x => x.id).sort().join() === 'ev1,ev3,ev4', e.map(x => x.id).join()); ok(e.find(x => x.id === 'ev1').time === '18:00', 'Uhrzeit weg');
});
await test('20d Dasselbe Feld: der Spätere gilt, der verdrängte Wert ist auffindbar und lässt sich zurückholen', async () => {
  const [a, b] = await zwei(); await E(a, k => { setDay(k, 2, { note: 'Fassung A' }); }, KW); await ruhe(a); await E(b, k => { setDay(k, 2, { note: 'Fassung B', topics: ['topic:1'] }); }, KW); await wait(900); const t = await b.locator('#toast').innerText(); await ruhe(b);
  ok(tag(await S.dump()).note === 'Fassung B', 'der Spätere gilt nicht'); const l = await konf(b); ok(l.length === 1 && l[0].alt === 'Fassung A', 'verdrängter Wert nicht gemerkt: ' + JSON.stringify(l)); ok(/gleichzeitig/i.test(t) && /Notiz/.test(t), 'kein Hinweis: ' + t);
  await b.reload(); await ruhe(b); await E(b, () => syncSheet()); ok(/Gleichzeitig geändert/.test(await b.locator('#sheet').innerText()) && /Fassung A/.test(await b.locator('#sheet').innerText()), 'nicht angezeigt'); await b.locator('[data-a=konfHol]').click(); await ruhe(b);
  const n = tag(await S.dump()); ok(n.note === 'Fassung A' && n.topics[0] === 'topic:1', 'nicht zurückgeholt: ' + JSON.stringify(n)); ok(!(await konf(b)).length, 'bleibt in der Liste');
});
await test('20e Offline und zurück: Eigenes kommt dazu, Älteres überschreibt nichts Neueres, nichts verschwindet still', async () => {
  const [a, b] = await zwei(); await a.context().setOffline(true); await E(a, k => { setDay(k, 2, { note: 'offline, früher', rating: 4 }); }, KW); await wait(700); await a.context().setOffline(false).catch(() => { }); await a.context().setOffline(true); await wait(300); await E(b, k => { setDay(k, 2, { note: 'online, später', guests: 2 }); }, KW); await ruhe(b);
  await a.context().setOffline(false); await E(a, () => dispatchEvent(new Event('online'))); await wait(500); await ruhe(a); const d = tag(await S.dump()); ok(d.rating === 4 && d.guests === 2, 'verschiedene Felder verloren: ' + JSON.stringify(d)); ok(d.note === 'online, später', 'ältere Eingabe hat gewonnen'); const l = await konf(a); ok(l.length === 1 && l[0].alt === 'offline, früher', 'eigene Fassung nicht auffindbar'); await fensterZu(a); ok(await E(a, k => weekData(k).days[2].note, KW) === 'online, später', 'Gerät zeigt alten Stand');
});
await test('20f Löschen gegen Ändern: die Eingabe überlebt in beide Richtungen, ungeänderte Einträge werden gelöscht', async () => {
  let [a, b] = await zwei(); await E(b, g => { Store.patch(g, 'game', { note: 'gerade eingetragen' }); }, G1); await ruhe(b); await E(a, g => { Store.remove(g); Store.remove('topic:gibtsnicht'); Store.remove('club:1'); }, G1); await ruhe(a); let n = await S.dump(); ok(n[G1]?.data.note === 'gerade eingetragen', 'Eingabe mit gelöscht'); ok(!n['club:1'], 'Löschen klappt nicht mehr'); ok(await E(a, g => Store.data(g)?.note, G1) === 'gerade eingetragen', 'Gerät A zeigt das Spiel nicht'); await zu(a); await zu(b);
  [a, b] = await zwei(); await E(a, g => { Store.remove(g); }, G1); await ruhe(a); ok(!(await S.dump())[G1], 'nicht gelöscht'); await E(b, g => { Store.patch(g, 'game', { note: 'gerade eingetragen' }); }, G1); await ruhe(b); n = await S.dump(); ok(n[G1]?.data.note === 'gerade eingetragen' && n[G1].data.opponent === 'SV Musterstadt', 'Eingabe weg oder unvollständig');
});
await test('20g Wettlauf: der andere speichert genau zwischen Lesen und Schreiben', async () => {
  const [a] = await zwei(); let n = 0; const dazu = o => S.pg.query(`update public.items set data = data || $2::jsonb, updated_at = clock_timestamp() where id=$1`, [W2, JSON.stringify(o)]); S.onWrite = async rows => { if (rows[0].id === W2 && n < 2) await dazu({ ['x' + n++]: 'dazwischen' }); }; await E(a, w => { Store.patch(w, 'week', { note: 'von A' }); }, W2); await ruhe(a); const d = (await S.dump())[W2].data; ok(n === 2, 'Testfall nicht ausgelöst'); ok(d.note === 'von A' && d.x0 && d.x1, 'im Wettlauf verloren: ' + JSON.stringify(d));
  S.onWrite = null; let m = 0; S.onWrite = async rows => { if (rows[0].id === G1 && rows[0].del && !m++) await S.pg.query(`update public.items set data = data || '{"note":"dazwischen"}', updated_at = clock_timestamp() where id=$1`, [G1]); }; await E(a, g => { Store.remove(g); }, G1); await ruhe(a); ok(m > 0 && (await S.dump())[G1]?.data.note === 'dazwischen', 'Löschen im Wettlauf verliert die Eingabe');
});
await test('20h Antwort geht unterwegs verloren: Zurückstellen danach gilt, kein falscher Hinweis', async () => {
  const [a, b] = await zwei(); S.verschluck = 9; await E(a, g => { Store.patch(g, 'game', { ha: 'A' }); }, G1); await wait(1500); S.verschluck = 0; ok((await S.dump())[G1].data.ha === 'A', 'Testfall: nicht geschrieben'); ok(await E(a, g => !!Store.pending[g], G1), 'gilt als erledigt'); await E(a, g => { Store.patch(g, 'game', { ha: 'H' }); }, G1); await ruhe(a); await E(a, () => refresh()); await ruhe(a); ok((await S.dump())[G1].data.ha === 'H', 'zweite Eingabe verschluckt'); ok(!(await konf(a)).length, 'falscher Hinweis'); await zu(b);
});
await test('20i Offenes Formular: was der andere inzwischen einträgt, wird beim Speichern nicht zurückgedreht', async () => {
  const [a, b] = await zwei(); await E(a, g => { window.__alt = { ...Store.data(g) }; Sheet.open('Test', '<input id="tt">'); }, G1); await E(b, g => { Store.patch(g, 'game', { kickoff: '11:00' }); }, G1); await ruhe(b); await E(a, () => dispatchEvent(new Event('online'))); await ruhe(a); await E(a, async g => { Store.put(g, 'game', { ...window.__alt, note: 'aus dem Formular' }); await Sheet.close(); render(); }, G1); await ruhe(a, 1800);
  const d = (await S.dump())[G1].data; ok(d.note === 'aus dem Formular', 'Formular nicht gespeichert'); ok(d.kickoff === '11:00', 'Anstoßzeit des anderen zurückgedreht'); ok(await E(a, g => Store.data(g).kickoff, G1) === '11:00', 'nach dem Schließen nicht nachgeholt');
});
await test('20j Schnell hintereinander bei langsamem Netz: letzte Eingabe gilt, kein Streit mit sich selbst', async () => {
  const [a] = await zwei(); S.delay = 500; await E(a, async g => { for (const t of ['a', 'ab', 'abc', 'ab', 'a', '']) { Store.patch(g, 'game', { note: t }); await new Promise(r => setTimeout(r, 260)); } const w = Store.data(g); w.prep.goalBall = 'im Objekt geändert'; Store.put(g, 'game', w); }, G1); await ruhe(a, 2500); S.delay = 0; const d = (await S.dump())[G1].data; ok(d.note === '' && d.prep.goalBall === 'im Objekt geändert', JSON.stringify(d)); ok(!(await konf(a)).length, 'Streit mit sich selbst'); ok(await E(a, () => !Object.keys(Store.pending).length), 'bleibt offen');
});
await test('20k Beide legen denselben neuen Eintrag an, Rückgängig nimmt nur das Eigene zurück', async () => {
  const [a, b] = await zwei(); await E(a, () => { Store.put('lvday:2027-03-01', 'lvday', { a: 1 }); }); await ruhe(a); await E(b, () => { Store.put('lvday:2027-03-01', 'lvday', { b: 2 }); }); await ruhe(b); ok(eq((await S.dump())['lvday:2027-03-01'].data, { a: 1, b: 2 }), 'neuer Eintrag überschrieben');
  await E(a, g => { Store.patch(g, 'game', { note: 'A' }); }, G1); await ruhe(a); await E(b, g => { Store.patch(g, 'game', { kickoff: '10:30' }); }, G1); await ruhe(b); await E(a, () => refresh()); await ruhe(a); await E(a, () => Undo.undo()); await ruhe(a); const d = (await S.dump())[G1].data; ok(!d.note, 'nicht rückgängig'); ok(d.kickoff === '10:30', 'Rückgängig nimmt die Eingabe des anderen mit');
});
await test('20l Startelf und Aufstellung bleiben zusammen (nie zwölf Spieler)', async () => {
  const el = n => Array.from({ length: 11 }, (_, i) => 'player:' + String(i + n).padStart(2, '0')), auf = l => ({ start11: l, lineup: Object.fromEntries(l.map((x, i) => [x, { x: i, y: i }])) }); const [a, b] = await zwei(); for (const [p, n] of [[a, 1], [b, 3]]) { await E(p, ([g, x]) => { Store.patch(g, 'game', x); }, [G1, auf(el(n))]); await ruhe(p); } const d = (await S.dump())[G1].data; ok(d.start11.length === 11 && Object.keys(d.lineup).sort().join() === d.start11.slice().sort().join(), `Startelf ${d.start11.length}, Aufstellung ${Object.keys(d.lineup).length}`); ok(d.start11.includes('player:13'), 'der Spätere gilt nicht');
});
await test('20n Dauerprobe: zwei Geräte, 60 zufällige Eingaben, Funklöcher und verlorene Antworten – jede eigene Eingabe kommt an', async () => {
  let z = 7; const zu01 = () => (z = z * 16807 % 2147483647) / 2147483647, ab = await zwei(), soll = [{}, {}], dazu = new Set(), n2 = i => String(i).padStart(2, '0');
  for (let i = 0; i < 60; i++) { const n = zu01() < .5 ? 0 : 1, p = ab[n], f = 'f' + n + Math.floor(zu01() * 3), v = Math.floor(zu01() * 3); if (zu01() < .12) await p.context().setOffline(true); if (zu01() < .3) { await p.context().setOffline(false); } if (zu01() < .15) S.verschluck = 2; S.delay = zu01() < .2 ? 300 : 0;
    soll[n][f] = v; const pid = 'player:' + n2(1 + n + 2 * Math.floor(zu01() * 9)), fehlt = zu01() < .5; dazu[fehlt ? 'add' : 'delete'](pid);
    await E(p, ([k, g, f, v, pid, fehlt, i]) => { const d = (weekData(k).days || {})[2] || {}, l = (d.absent || []).filter(x => x !== pid); setDay(k, 2, { tst: { ...(d.tst || {}), [f]: v }, absent: fehlt ? [...l, pid] : l }); const w = Store.data(g); Store.patch(g, 'game', { xtra: [...(w.xtra || []), { id: 'x' + i, t: v }] }); }, [KW, G1, f, v, pid, fehlt, i]); await wait(Math.floor(zu01() * 500)); }
  S.verschluck = 0; S.delay = 0; for (const r of [1, 2]) for (const p of ab) { await p.context().setOffline(false); await E(p, async () => { await Sheet.close(); await refresh(); }); await ruhe(p); }
  const n = await S.dump(), d = tag(n), g = n[G1].data; ok(eq(d.tst, { ...soll[0], ...soll[1] }), `Felder: ${JSON.stringify(d.tst)} statt ${JSON.stringify({ ...soll[0], ...soll[1] })}`); ok(d.absent.slice().sort().join() === [...dazu].sort().join(), `Abwesende: ${d.absent} statt ${[...dazu]}`); ok(g.xtra.length === 60 && new Set(g.xtra.map(x => x.id)).size === 60, 'Listeneinträge: ' + g.xtra.length);
  for (const p of ab) { ok(eq(await E(p, ([w, g]) => [Store.data(w), Store.data(g)], [W2, G1]), [n[W2].data, g]), 'Geräte zeigen Verschiedenes'); ok(!(await konf(p)).length, 'falscher Hinweis: ' + JSON.stringify((await konf(p))[0])); ok(!p.fehler.length, p.fehler.join()); }
});
// ── Härteprüfung: Wege, auf denen das Zusammenführen selbst Daten verliert, vermischt oder verdoppelt ──
const M3 = (p, b, ich, dort, vorn = true, kind = 'week') => E(p, ([b, i, d, v, kind]) => { const o = { kind, streit: [], ich: v }; return { r: misch(b, i, d, o), s: o.streit }; }, [b, ich, dort, vorn, kind]);
await test('23 Formular mit leeren oder als Text gespeicherten Feldern verdrängt keine fremde Eingabe', async () => {
  const [a, b] = await zwei(); await E(b, ([k, g]) => { Store.patch(g, 'game', { kickoff: '11:00', mins: { 'player:01': 45 }, len: 70 }); setDay(k, 2, { rating: 4, guests: 2, best: ['player:01'], pic: { d: 1 } }); }, [KW, G1]); await ruhe(b);
  await E(a, ([k, g]) => { Store.patch(g, 'game', { kickoff: '', meet: '', mins: { 'player:01': '60' }, note: 'A' }); setDay(k, 2, { rating: 0, guests: 0, best: [], pic: null, note: 'A' }); }, [KW, G1]); await ruhe(a); const n = await S.dump(), g = n[G1].data, d = tag(n);
  ok(g.kickoff === '11:00' && g.mins['player:01'] === 45 && g.len === 70 && g.note === 'A', JSON.stringify(g)); ok(d.rating === 4 && d.guests === 2 && d.best[0] === 'player:01' && d.pic?.d === 1 && d.note === 'A', JSON.stringify(d)); ok(!(await konf(a)).length, 'falscher Hinweis');
});
await test('23b Von Hand geänderte Spielerzahl bleibt, wenn der andere nur eine Notiz schreibt', async () => {
  const p = await geraet(), b = { att: true, absent: ['player:03'], players: 19 }; for (const v of [true, false]) { const x = await M3(p, [b], { ...b, note: 'x' }, { ...b, players: 15 }, v); ok(x.r.players === 15 && x.r.note === 'x', 'fremde Zahl weg: ' + x.r.players); const y = await M3(p, [b], { ...b, players: 15 }, { ...b, note: 'x' }, v); ok(y.r.players === 15, 'eigene Zahl weg: ' + y.r.players); }
});
await test('23c Reihenfolge: am Anfang Eingefügtes bleibt am Anfang, beide umsortiert: der Spätere gilt', async () => {
  const p = await geraet(), o = (...k) => ({ l: k.map(id => ({ id, t: id })) }), f = x => x.r.l.map(y => y.id).join(''); ok(f(await M3(p, [o('a', 'b')], o('x', 'a', 'b'), o('a', 'b', 'y'))) === 'xaby', 'vorn eingefügt'); ok(f(await M3(p, [o('a', 'b')], o('a', 'b', 'y'), o('x', 'a', 'b'))) === 'xaby', 'andersherum'); ok(f(await M3(p, [o('a', 'b')], o('a', 'x', 'b'), o('a', 'b', 'y'))) === 'axby', 'Mitte');
  ok(f(await M3(p, [o('a', 'b', 'c')], o('c', 'b', 'a'), o('b', 'a', 'c'), true)) === 'cba' && f(await M3(p, [o('a', 'b', 'c')], o('c', 'b', 'a'), o('b', 'a', 'c'), false)) === 'bac', 'der Spätere sortiert nicht');
});
await test('23d Beide planen dasselbe Training: kein doppelt langer Ablauf, Übungsliste passt zum Ablauf', async () => {
  const [a, b] = await zwei(), plan = async (p, x) => { await E(p, ([k, x]) => saveBlocks(k, 2, [{ k: 'warm', items: [{ id: 'ex:' + x + '1', min: 15 }] }, { k: 'haupt', items: [{ id: 'ex:' + x + '2', min: 30 }] }]), [KW, x]); await ruhe(p); }; await plan(a, 'a'); await plan(b, 'b'); const d = tag(await S.dump());
  ok(d.blocks.length === 2 && d.blocks.every(x => x.items.length === 1 && x.items[0].id.startsWith('ex:b')), 'Ablauf vermischt: ' + JSON.stringify(d.blocks)); ok(d.exercises.join() === 'ex:b1,ex:b2', 'Übungsliste: ' + d.exercises); const l = await konf(b); ok(JSON.stringify(l).includes('ex:a1') && JSON.stringify(l).includes('ex:a2'), 'anderer Plan nicht aufgehoben');
});
await test('23e Zusammengehöriges: niemand zugleich stark und Impuls, Startelf steht im Kader, Freiwoche nur mit Vermerk', async () => {
  const p = await geraet(); let x = await M3(p, [{ best: [], push: [] }], { best: ['p1'], push: [] }, { best: [], push: ['p1', 'p2'] }); ok(x.r.best.join() === 'p1' && x.r.push.join() === 'p2', 'beides: ' + JSON.stringify(x.r));
  const g = { squad: ['p1', 'p2'], start11: ['p1'], lineup: { p1: {} } }; for (const v of [true, false]) { x = await M3(p, [g], { ...g, squad: ['p1'] }, { ...g, start11: ['p1', 'p2'], lineup: { p1: {}, p2: {} } }, v, 'game'); ok(x.r.start11.every(y => x.r.squad.includes(y)), 'Startelf ohne Kaderplatz: ' + JSON.stringify(x.r)); }
  x = await M3(p, [{}], { phase: 'FREI', phaseAuto: true }, { phase: 'EBB' }, false); ok(x.r.phase === 'EBB' && !x.r.phaseAuto, JSON.stringify(x.r));
});
await test('23f Automatik verdrängt keine Eingabe: weder die des anderen noch still die eigene, noch offene', async () => {
  const [a, b] = await zwei(); await a.context().setOffline(true); await E(a, k => { setDay(k, 2, { note: 'von Hand' }); Store._mig = true; Store.patch('week:' + k, 'week', { migriert: 1 }); Store._mig = false; }, KW); await wait(600); await E(b, k => { setDay(k, 2, { note: 'online' }); }, KW); await ruhe(b); await a.context().setOffline(false); await E(a, () => refresh()); await ruhe(a);
  ok((await S.dump())[W2].data.migriert === 1, 'Testfehler'); ok(tag(await S.dump()).note === 'von Hand' || (await konf(a)).some(x => x.alt === 'von Hand'), 'eigene Eingabe still verschwunden');
  const w = 'week:2027-W05'; await E(b, w => { Store.put(w, 'week', { phase: 'EBB' }); }, w); await ruhe(b); await E(a, () => { const h = Store.data('setting:holidays'); Store.put('setting:holidays', 'setting', { ...h, weeks: { ...h.weeks, '2027-W05': 'frei' } }); render(); }); await ruhe(a); ok((await S.dump())[w].data.phase === 'EBB', 'Automatik überschreibt den gewählten Schwerpunkt: ' + JSON.stringify((await S.dump())[w].data));
});
await test('23g Antwort geht verloren, während ein fremder Wert verdrängt wird: er ist trotzdem aufgehoben', async () => {
  const [a, b] = await zwei(); await E(a, k => { setDay(k, 2, { note: 'Fassung A' }); }, KW); await ruhe(a); S.verschluck = 1; await E(b, k => { setDay(k, 2, { note: 'Fassung B' }); }, KW); await wait(1200); ok(!S.verschluck && tag(await S.dump()).note === 'Fassung B', 'Testfall nicht ausgelöst'); await E(b, () => refresh()); await ruhe(b);
  const l = await konf(b); ok(l.length === 1 && l[0].alt === 'Fassung A', 'verdrängter Wert still verschwunden: ' + JSON.stringify(l));
});
await test('23h Gerätespeicher fast voll: eine Eingabe, die bisher noch hineinpasste, übersteht den Neustart', async () => {
  await S.reset(SATZ); const p = await geraet(); await E(p, () => { Store.put('note:gross', 'note', { text: 'x'.repeat(60000) }); }); await ruhe(p); S.offline = true;
  await E(p, () => { let s = 'y'.repeat(1 << 20), i = 0; while (s.length > 500) { try { localStorage['voll' + i++] = s; } catch (_) { s = s.slice(s.length >> 1); } } delete localStorage.platz; const frei = 60000 + 3000; for (const k of Object.keys(localStorage).filter(k => k.startsWith('voll')).sort((a, b) => localStorage[a].length - localStorage[b].length)) { const l = localStorage[k].length; delete localStorage[k]; if (l > frei) { localStorage[k] = 'y'.repeat(l - frei - 400); break; } } Store.patch('note:gross', 'note', { neu: 'wichtig' }); });
  await p.reload(); await wait(1500); ok(await E(p, () => Store.data('note:gross')?.neu) === 'wichtig', 'Eingabe nach Neustart weg'); S.offline = false; await E(p, () => { Object.keys(localStorage).filter(k => k.startsWith('voll')).forEach(k => delete localStorage[k]); return refresh(); }); await ruhe(p); ok((await S.dump())['note:gross'].data.neu === 'wichtig', 'kommt nicht an');
});
await test('23i Zurückholen, wenn der Eintrag inzwischen gelöscht ist: keine halben Einträge', async () => {
  const [a] = await zwei(); await E(a, ([w, g]) => { Store.konfNeu(w, 'week', [{ p: ['events', '#ev1', 'title'], alt: 'alt', neu: 'neu' }], true); Store.konfNeu(g, 'game', [{ p: ['note'], alt: 'alt', neu: 'neu' }], true); const x = Store.data(w); Store.patch(w, 'week', { events: x.events.filter(e => e.id !== 'ev1') }); Store.remove(g); }, [W2, G1]); await ruhe(a);
  await E(a, () => { for (const x of Store.konf()) A.konfHol({ dataset: { n: x.n } }); }); await ruhe(a); const n = await S.dump(); ok(n[W2].data.events.every(e => e.id), 'Termin ohne Kennung: ' + JSON.stringify(n[W2].data.events)); ok(!n[G1], 'halbes Spiel: ' + JSON.stringify(n[G1]?.data)); ok((await konf(a)).length === 2, 'Wert trotzdem weggeworfen');
});
await test('23j Neuer Eintrag wird während des Sendens im Speicher weiter geändert und dann gespeichert', async () => {
  const [a] = await zwei(); S.delay = 0; S.onWrite = async () => { await wait(700); }; await fensterZu(a); await E(a, async () => { Store.put('note:j', 'note', { l: { a: 1 } }); await new Promise(r => setTimeout(r, 700)); Store.data('note:j').l.b = 2; await new Promise(r => setTimeout(r, 900)); Store.put('note:j', 'note', Store.data('note:j')); }); await ruhe(a); S.onWrite = null; ok(eq((await S.dump())['note:j'].data, { l: { a: 1, b: 2 } }), JSON.stringify((await S.dump())['note:j']?.data));
});
await test('23k Rückgängig: was ein anderer danach in dasselbe Feld schreibt, bleibt', async () => {
  const [a, b] = await zwei(); await E(a, g => { Store.patch(g, 'game', { ha: 'A' }); }, G1); await ruhe(a); await E(b, () => refresh()); await ruhe(b); await E(b, g => { Store.patch(g, 'game', { ha: 'N' }); }, G1); await ruhe(b); await E(a, () => refresh()); await ruhe(a); await E(a, () => Undo.undo()); await ruhe(a); ok((await S.dump())[G1].data.ha === 'N', 'fremde Eingabe zurückgedreht');
});
await test('23l Ungewöhnliche Kennungen (Import) blockieren die Warteschlange nicht', async () => {
  const [a] = await zwei(); await E(a, () => { for (const i of ['ex:4 "Tore"', 'ex:a,b (c)', 'ex:a\\b', 'ex:ä&+%']) Store.put(i, 'exercise', { name: i }); Store.put('note:x', 'note', { t: 1 }); for (let i = 0; i < 110; i++) Store.put('ex:' + 'Übung mit sehr langem Namen '.repeat(6) + i, 'exercise', { name: 'l' + i }); }); await ruhe(a, 2000); const n = await S.dump(); ok(n['note:x'] && n['ex:4 "Tore"'] && n['ex:a,b (c)'] && n['ex:a\\b'] && n['ex:ä&+%'], 'fehlt: ' + await E(a, () => Store.error)); ok(Object.keys(n).filter(k => /langem/.test(k)).length === 110, 'lange Kennungen fehlen');
});
await test('23m Wiederhergestellter Stand springt nicht zurück, auch wenn ein Gerät mit altem Stand danach speichert', async () => {
  const [a, b] = await zwei('T', 'T'); await b.context().setOffline(true); await E(b, g => { Store.patch(g, 'game', { note: 'offline' }); }, G1); await E(a, g => { Store.patch(g, 'game', { opponent: 'falsch', kickoff: '09:00' }); }, G1); await ruhe(a); const f = { app: 'coaching-app', version: 2, team: 'u14', items: SATZ.filter(x => x.id === G1).map(x => ({ ...x, data: { ...x.data, opponent: 'aus Sicherung' } })) };
  await E(a, f => { importFile(new File([JSON.stringify(f)], 's.json')); }, f); await a.locator('[data-a=impAll]').click(); await a.locator('[data-a=sheetClose].primary').waitFor(); await ruhe(a); await b.context().setOffline(false); await E(b, () => refresh()); await ruhe(b); const d = (await S.dump())[G1].data; ok(d.opponent === 'aus Sicherung' && !d.kickoff && d.note === 'offline', JSON.stringify(d));
});
await test('23n Recht fehlt nur für eine Art: nur sie wird abgelehnt, Abmelden und Teamwechsel behalten Offenes', async () => {
  const [a, c] = await zwei(); await E(c, w => { VIEW_EDIT.add('goal'); Store.patch('goal:s01', 'goal', { impulse: 'x' }); Store.patch(w, 'week', { note: 'Co' }); }, W2); await ruhe(c); await ruhe(c); let n = await S.dump(); ok(n['goal:s01'].data.impulse === 'Eigener Impuls 1' && n[W2].data.note === 'Co', 'falsch gespeichert'); ok(await E(c, () => Store.rejected.length === 1 && !Object.keys(Store.pending).length && Store.data('goal:s01').impulse) === 'Eigener Impuls 1', 'nicht sauber abgelehnt');
  S.offline = true; await E(a, w => { Store.patch(w, 'week', { note: 'offen' }); }, W2); await E(a, () => A.teamSet({ dataset: { v: 'herren' } })); await E(a, () => { Store.put('note:h', 'note', { t: 'H' }); }); await wait(600); S.offline = false; await E(a, () => refresh()); await ruhe(a); n = await S.dump(); ok(n['herren|note:h'] && !n['note:h'] && n[W2].data.note === 'Co', 'Teams vermischt'); await E(a, () => A.teamSet({ dataset: { v: 'u14' } })); await ruhe(a); ok((await S.dump())[W2].data.note === 'offen', 'Offenes nach Teamwechsel verloren');
  S.offline = true; await E(a, w => { Store.patch(w, 'week', { note: 'vor Abmelden' }); }, W2); await wait(500); const tok = await E(a, () => { const t = localStorage['sb-127-auth-token']; delete localStorage['sb-127-auth-token']; return t; }); S.offline = false; await a.reload(); await a.locator('#loginForm').waitFor(); await E(a, t => { localStorage['sb-127-auth-token'] = t; }, tok); await a.reload(); await ruhe(a); ok((await S.dump())[W2].data.note === 'vor Abmelden', 'nach dem Anmelden verloren');
});
await test('23o 3000 Einträge auf einmal: vollständig, abbrechbar, Gerät bleibt bedienbar', async () => {
  const viele = Array.from({ length: 3000 }, (_, i) => ({ id: 'topic:' + i, kind: 'topic', data: { title: 'Thema ' + i, text: 'x'.repeat(200) } })); await S.reset([...SATZ, ...viele]); const p = await geraet(); const t = await E(p, () => { const t = performance.now(); Store.bulk(() => { for (let i = 0; i < 3000; i++) Store.patch('topic:' + i, 'topic', { n: i }); }); const z = performance.now() - t; Store.flushSoon(); return z; }); await wait(2500); await p.reload(); const s = Date.now(); for (let i = 0; i < 100; i++) { await wait(1000); if (await E(p, () => Store.loaded && !Store.syncing && !Object.keys(Store.pending).length)) break; }
  const n = await S.dump(), da = Object.values(n).filter(x => x.kind === 'topic' && x.data.n !== undefined && x.data.text).length; console.log(`    vormerken ${Math.round(t)} ms, senden nach Abbruch ${Math.round((Date.now() - s) / 1000)} s`); ok(da === 3000, 'angekommen: ' + da); ok(!(await konf(p)).length, 'falscher Hinweis'); const e = await E(p, async () => { const t = performance.now(); Store.patch('topic:1', 'topic', { n: 'x' }); return performance.now() - t; }); ok(e < 400, `eine Eingabe dauert ${Math.round(e)} ms`);
});
await test('23p Eine neu eingetragene 0 (0 Minuten gespielt) geht nicht still verloren, leere Formularfelder zählen weiter nicht', async () => {
  const [a] = await zwei(); let x = await M3(a, [{ d: 1 }], { d: 1, mins: { 'player:01': 0 } }, { d: 1, mins: { 'player:01': 35 } }, true, 'game'); ok(x.r.mins['player:01'] === 0 && x.s.length === 1 && x.s[0].alt === 35, 'spätere 0: ' + JSON.stringify(x));
  x = await M3(a, [{ d: 1 }], { d: 1, mins: { 'player:01': 0 } }, { d: 1, mins: { 'player:01': 35 } }, false, 'game'); ok(x.r.mins['player:01'] === 35 && x.s.length === 1 && x.s[0].alt === 0, 'frühere 0: ' + JSON.stringify(x)); x = await M3(a, [{}], { rating: 0, guests: '' }, { rating: 4, guests: 2 }); ok(x.r.rating === 4 && x.r.guests === 2 && !x.s.length, 'Formularfeld: ' + JSON.stringify(x));
});
await test('23q Zwei Handys erfassen dasselbe Tor: beide bleiben, die App fragt, ein Tipp löscht genau eins', async () => {
  const [a, b] = await zwei(); for (const [p, id, min, side] of [[a, 'eA', 23, 'f'], [b, 'eB', 24, 'f']]) { await E(p, ([g, e]) => { Store.patch(g, 'game', { tl: [...(Store.data(g).tl || []), e] }); }, [G1, { id, t: 'goal', side, min }]); await ruhe(p); }
  let tl = (await S.dump())[G1].data.tl; ok(tl.filter(e => /^e[AB]$/.test(e.id)).length === 2, 'von selbst gelöscht'); const l = await konf(b); ok(l.length === 1 && l[0].tor, 'fragt nicht: ' + JSON.stringify(l)); await E(b, () => syncSheet()); const t = await b.locator('#sheet').innerText(); if (process.env.BILD) await b.screenshot({ path: process.env.BILD }); ok(/Tor doppelt/.test(t) && /24′ und 23′/.test(t), t);
  await b.locator('[data-a=konfHol]').click(); await ruhe(b); tl = (await S.dump())[G1].data.tl; ok(tl.filter(e => /^e[AB]$/.test(e.id)).map(e => e.id).join() === 'eA', JSON.stringify(tl)); ok(!(await konf(b)).length, 'fragt weiter');
  await E(a, () => refresh()); await ruhe(a); await E(a, g => { Store.patch(g, 'game', { tl: [...Store.data(g).tl, { id: 'eC', t: 'goal', side: 'f', min: 50 }] }); }, G1); await ruhe(a); await E(b, g => { Store.patch(g, 'game', { tl: [...Store.data(g).tl, { id: 'eD', t: 'goal', side: 'a', min: 50 }, { id: 'eE', t: 'goal', side: 'f', min: 58 }] }); }, G1); await ruhe(b); ok(!(await konf(b)).length, 'fragt bei verschiedenen Toren');
});
await test('24 Testabend, Startstufe, gesehen und „Wer hat gespielt?“ auf zwei Handys gleichzeitig: alles bleibt', async () => {
  const D1 = '2026-12-01', T1 = 'mess:slalom-ball:' + D1; await S.reset([...SATZ, { id: 'staff:a', kind: 'staff', data: { name: 'Trainer A', role: 'Trainer' } }, { id: 'staff:b', kind: 'staff', data: { name: 'Trainer B', role: 'Trainer' } }, { id: 'idp:1', kind: 'idp', data: { player: 'player:01', ba: 'pass', date: D1, fazit: '', st: 'x' } }]);
  const a = await geraet(), b = await geraet(), beide = async f => { await f(a); await f(b); }; await beide(p => E(p, () => Sheet.close())); await wait(500); ok(await E(a, () => typeof msStart === 'function'), 'messen.js fehlt');
  // beide haben denselben Abend offen: A tippt Lauf 1, B Lauf 2, dazu jeder einen eigenen Jungen
  await beide(p => E(p, d => msStart('slalom-ball', d), D1)); const feld = (p, s, l, v) => p.locator(`.msr[data-p="player:${s}"] [data-ms="${l}"]`).fill(v);
  await feld(a, '01', 0, '164'); await feld(a, '02', 0, '171'); await feld(b, '01', 1, '160'); await feld(b, '03', 0, '158'); await wait(1800); await ruhe(a); await ruhe(b); await feld(a, '04', 0, '180'); await beide(async p => { await p.locator('[data-a=msFertig]').click(); await wait(500); }); await ruhe(a); await ruhe(b);
  let n = await S.dump(); ok(eq(n[T1].data.w, { 'player:01': [16.4, 16], 'player:02': [17.1], 'player:03': [15.8], 'player:04': [18] }), 'Testwerte: ' + JSON.stringify(n[T1].data.w));
  // Startstufe: jeder Trainer für sich, dazu eine Beobachtung
  await a.reload(); await ruhe(a); await b.reload(); await ruhe(b); await beide(p => E(p, () => Sheet.close())); await wait(500); S.offline = true;
  const stufe = (p, who, s) => E(p, async ([who, s]) => { UI.st = { d: D.today(), who, v: { 'player:01': s } }; stSheet(); await AX.stSave(); }, [who, s]); await stufe(a, 'staff:a', 2); await stufe(b, 'staff:b', 1); await E(a, () => { Store.patch('idp:1', 'idp', { beo: [{ ba: 'pass', d: '2026-12-10', s: 1 }] }); }); await E(b, () => { Store.patch('idp:1', 'idp', { beo: [{ ba: 'pass', d: '2026-12-12', s: 0, n: 1 }] }); });
  // „Wer hat gespielt?“: A setzt Spieler 1 auf Bank, B Spieler 2 auf erste Halbzeit
  const wer = (p, id, v) => E(p, async ([g, id, v]) => { UI.wer = null; werSheet(g); for (const k in UI.wer.v) if (UI.wer.v[k] === '?') UI.wer.v[k] = 'g'; UI.wer.v[id] = v; UI.wer.dann = false; await AX.werSave(); }, [G1, id, v]);
  S.offline = false; await E(a, () => refresh(true)); await ruhe(a); await E(b, () => refresh(true)); await ruhe(b); n = await S.dump(); const i = n['idp:1'].data; ok(i.start.map(x => x.who + x.s).sort().join() === 'staff:a2,staff:b1', 'Startstufen: ' + JSON.stringify(i.start)); ok(i.beo.length === 2, 'Beobachtungen: ' + JSON.stringify(i.beo));
  await wer(a, 'player:01', 'g'); await ruhe(a); await E(b, () => refresh(true)); await ruhe(b); S.offline = true; await wer(a, 'player:01', 'b'); await wer(b, 'player:02', '1'); S.offline = false; await E(a, () => refresh(true)); await ruhe(a); await E(b, () => refresh(true)); await ruhe(b);
  n = await S.dump(); const g = n[G1].data; ok(g.wer['player:01'] === 'b' && g.wer['player:02'] === '1', 'Wer: ' + JSON.stringify(g.wer)); ok(eq(g.mins, await E(b, w => werMin(w, 70), g.wer)), 'Minuten: ' + JSON.stringify(g.mins)); ok(!(await konf(a)).length && !(await konf(b)).length, 'falscher Hinweis: ' + JSON.stringify([...await konf(a), ...await konf(b)]));
  // derselbe Lauf auf beiden Handys: Der Spätere gilt, der andere lässt sich zurückholen
  const lauf = (p, v) => E(p, ([t, v]) => { const m = Store.data(t); Store.put(t, 'messung', { ...m, w: { ...m.w, 'player:01': [16.4, v] } }); }, [T1, v]); await E(b, () => refresh(true)); await ruhe(b); await lauf(a, 15.1); await ruhe(a); await lauf(b, 15.9); await ruhe(b);
  await E(b, () => syncSheet()); const t = await b.locator('#sheet').innerText(); ok(/Spieler 01/.test(t) && /Lauf 2/.test(t) && /15.1/.test(t), 'Hinweis: ' + t); await b.locator('[data-a=konfHol]').click(); await ruhe(b); ok(eq((await S.dump())[T1].data.w['player:01'], [16.4, 15.1]), 'nicht zurückgeholt'); ok(!a.fehler.length && !b.fehler.length, [...a.fehler, ...b.fehler].join());
});
await test('23r Von Hand gewählte Phase bleibt, auch wenn die Automatik eines anderen Geräts später schreibt', async () => {
  const [a] = await zwei(); const x = await M3(a, [{}], { phase: 'EBB' }, { phase: 'FREI', phaseAuto: true }, false); ok(x.r.phase === 'EBB' && !x.r.phaseAuto && !x.s.length, JSON.stringify(x));
});
if (ALT) await test('20m Bisherige Version daneben: ihre Eingaben bleiben, sie kommt mit neuen Daten zurecht', async () => {
  await S.reset(SATZ); S.root = ALT; const b = await geraet('C'); S.root = ROOT; const a = await geraet('T'); ok(await E(b, () => typeof misch === 'undefined') && await E(a, () => typeof misch === 'function'), 'Versionen falsch');
  await E(b, k => { setDay(k, 2, { att: true, absent: ['player:05'] }); }, KW); await ruhe(b); await E(a, k => { setDay(k, 2, { note: 'neu' }); Store.put('topic:n', 'topic', { title: 'N' }); }, KW); await ruhe(a); let d = tag(await S.dump()); ok(d.absent?.[0] === 'player:05' && d.note === 'neu', 'neue Version überschreibt die alte'); await E(b, () => refresh()); await ruhe(b); await E(b, g => { Store.patch(g, 'game', { note: 'alt' }); }, G1); await ruhe(b); const n = await S.dump(); ok(n[G1].data.note === 'alt' && n['topic:n'] && tag(n).note === 'neu', 'alte Version speichert nicht'); ok(!a.fehler.length && !b.fehler.length, [...a.fehler, ...b.fehler].join());
});
// ── Schwaches Netz (F17) und Sicherung auf dem Gerät (F14) ──
await test('21 Schwaches Netz: gespeicherter Stand nach wenigen Sekunden, Fehlerseiten werden nie gespeichert', async () => {
  await S.reset(DATEN); const ctx = await B.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'allow' }), p = await ctx.newPage(); await p.goto(S.url + 'sw.js'); await p.goto(S.url); await E(p, async () => { await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready; }); await wait(1500); await p.reload(); await p.locator('#loginForm').waitFor(); S.traege = 9000;
  let t = Date.now(); await p.goto(S.url, { timeout: 40000 }); await p.locator('#loginForm').waitFor({ timeout: 40000 }); t = Date.now() - t; S.traege = 0; ok(t < 7000, `weiße Seite für ${Math.round(t / 1000)} s`);
  const r = await E(p, async () => { const f = await fetch('gibt-es-nicht.js').then(x => x.status); return [f, !!await caches.match('gibt-es-nicht.js')]; }); ok(r[0] === 404 && !r[1], 'Fehlerseite gespeichert'); S.weg = true; const x = await E(p, async () => { try { const a = await fetch('auch-nicht.js'); return a.status + (await a.text()).slice(0, 20); } catch (e) { return 'fehler'; } }); S.weg = false; ok(!/html/i.test(x), 'Startseite statt Programmdatei: ' + x); await p.goto(S.url); ok(await p.locator('#loginForm').count(), 'lädt nicht mehr');
});
await test('21b Ohne Netz nach abgelaufener Anmeldung: gespeicherter Stand statt Anmeldeseite', async () => {
  await S.reset(DATEN); const p = await geraet(); await E(p, () => { const k = 'sb-127-auth-token', s = JSON.parse(localStorage[k]); s.expires_at = Math.floor(Date.now() / 1000) - 60; localStorage[k] = JSON.stringify(s); }); S.offline = true; const t = Date.now(); await p.reload(); await p.locator('#tabs button').first().waitFor({ timeout: 15000 }); ok(Date.now() - t < 6000, `erst nach ${Math.round((Date.now() - t) / 1000)} s`); ok(await E(p, () => Store.all('goal').length) === 51 && !await p.locator('#loginForm').count(), 'Anmeldeseite'); await E(p, w => { Store.patch(w, 'week', { note: 'ohne Netz' }); }, W2); ok(await E(p, w => !!Store.pending[w], W2), 'nicht vorgemerkt');
});
await test('22 Sicherung auf dem Gerät: wöchentlich, höchstens vier, wiederherstellbar', async () => {
  await S.reset([...DATEN, ...TAFELN]); const p = await geraet(); await wait(800); const l = () => E(p, () => Sicher.liste()); ok((await l()).length === 1, 'keine erste Sicherung'); await E(p, () => refresh()); await ruhe(p); ok((await l()).length === 1, 'zu oft'); await E(p, async () => { for (let i = 1; i <= 5; i++) { await Sicher.jetzt('2026-11-0' + i); } }); ok((await l()).length === 4, 'nicht auf vier begrenzt');
  await E(p, () => { Store.patch('goal:s01', 'goal', { impulse: 'NEUER' }); Store.remove('game:1'); }); await ruhe(p); await E(p, () => { location.hash = '#/mehr/einstellungen'; }); await p.locator('[data-a=sichHol]').first().click(); await p.locator('[data-a=impAdd]').click(); await ruhe(p); const n = await S.dump(); ok(n['game:1'] && n['goal:s01'].data.impulse === 'NEUER', 'nicht ergänzt oder überschrieben'); const c = await geraet('C'); await wait(800); ok(!(await E(c, () => Sicher.liste())).length, 'Co-Trainer-Gerät sichert mit');
});
await test('10 Kein Zugriff nach außen während aller Tests', async () => ok(!extern.length, extern.slice(0, 3).join()));
await B.close(); S.close(); const f = res.filter(r => !r[0]).length; console.log(`\n${res.length - f} von ${res.length} bestanden`); process.exit(f ? 1 : 0);
