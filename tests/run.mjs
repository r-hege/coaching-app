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
async function test(name, fn) { if (nur && !name.startsWith(nur)) return; await S.reset(); S.lieCount = undefined; S.local = false; const t = Date.now(); try { await fn(); res.push([true, name]); console.log(`✓ ${name} (${Date.now() - t} ms)`); } catch (e) { res.push([false, name]); console.log(`✗ ${name}\n    ${e.message.split('\n')[0]}`); } for (const c of B.contexts()) await c.close(); }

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
  await S.reset(TAFELN); const p = await geraet(); await ruhe(p); await laden(p, { app: 'coaching-app', version: 1, created: '2026-12-20', items: DATEN }); await p.locator('[data-a=impAll]').click(); await ruhe(p); const n = await S.dump(); await gleich(Object.fromEntries([...DATEN, ...TAFELN].map(r => [r.id, { kind: r.kind, data: r.data }])), n);
});
await test('8d Beschädigte/fremde Datei und Co-Trainer: nichts wird verändert', async () => {
  await S.reset([...DATEN, ...TAFELN]); const p = await geraet(), v = await S.dump(), f = JSON.parse(await sichern(p)); for (const x of ['{kaputt', { items: [{ id: 'x' }] }, { ...f, items: f.items.slice(3) }, { ...f, team: 'herren' }]) { const n = p.dialoge.length; await laden(p, x); ok(p.dialoge.length === n + 1, 'keine Meldung'); } await gleich(v, await S.dump());
  const c = await geraet('C'); await laden(c, f); ok(/nur der Trainer/.test(c.dialoge.at(-1) || ''), 'Co-Trainer darf importieren'); ok(eq(v, await S.dump()), 'verändert');
});
await test('8e Taktiktafeln nicht ladbar: keine stillschweigend unvollständige Sicherung', async () => { await S.reset([...DATEN, ...TAFELN]); const p = await geraet(); S.status = 503; p.antwort = false; await E(p, () => A.export()); await wait(500); ok(p.dialoge.some(x => /OHNE Taktiktafeln/.test(x)), 'keine Warnung'); });
await test('9 Lokaler Testmodus und Teamwechsel funktionieren weiter', async () => {
  S.local = true; const p = await geraet('T', { local: true }); ok(await E(p, () => Store.all('goal').length) > 50 && !p.fehler.length, 'Testmodus'); S.local = false;
  await S.reset([...DATEN, { id: 'herren|player:1', kind: 'player', data: { name: 'Testspieler H' } }]); const q = await geraet(), v = await S.dump(); await E(q, () => A.teamSet({ dataset: { v: 'herren' } })); await ruhe(q); ok(await E(q, () => players().length) === 1 && await E(q, () => !Store.all('goal').length), 'Herren'); await E(q, () => A.teamSet({ dataset: { v: 'u14' } })); await ruhe(q); ok(await E(q, () => players().length) === 20, 'U14'); await gleich(v, await S.dump());
  for (const h of ['heute', 'saison', 'saison/spiele', 'saison/periodisierung', 'kader/tiers', 'kader/einsatz', 'training/woche', 'training/uebungen', 'mehr/ziele', 'mehr/ziele/entw', 'mehr/team', 'mehr/taktik', 'mehr/einstellungen']) { await E(q, h => { location.hash = '#/' + h; }, h); await wait(120); ok(!/schiefgelaufen/.test(await q.locator('#view').innerText()), h); } ok(!q.fehler.length, q.fehler.join());
});
await test('10 Kein Zugriff nach außen während aller Tests', async () => ok(!extern.length, extern.slice(0, 3).join()));
await B.close(); S.close(); const f = res.filter(r => !r[0]).length; console.log(`\n${res.length - f} von ${res.length} bestanden`); process.exit(f ? 1 : 0);
