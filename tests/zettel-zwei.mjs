// Zwei Geräte rund um den Trainingszettel: A druckt (Feld „blick“) und überträgt „gesehen“, B trägt gleichzeitig Fehlende und eine Notiz ein.
// Nichts davon darf verloren gehen. Aufruf: CHROMIUM=… node zettel-zwei.mjs [Ordner der App]. Alle Namen sind erfunden.
import { chromium } from 'playwright'; import path from 'path'; import { fileURLToPath } from 'url';
import { start, T, C } from './server.mjs'; import DATEN from './daten.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(process.argv[2] || path.join(here, '..'));
const S = await start(ROOT), B = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
const wait = ms => new Promise(r => setTimeout(r, ms)), ok = (c, m) => { if (!c) throw new Error(m); };
const ruhe = async p => { await wait(300); for (let i = 0, n = 0; i < 80 && n < 6; i++) { n = await p.evaluate(() => Store.syncing || Object.keys(Store.pending).length > 0 && !Store.error) ? 0 : n + 1; await wait(150); } };
async function geraet(wer) {
  const ctx = await B.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true, serviceWorkers: 'block' }); ctx.setDefaultTimeout(8000);
  await ctx.route('**/*', r => { const u = r.request().url(); return u.startsWith(S.url) || /^(data|blob):/.test(u) ? r.continue() : r.abort(); });
  await ctx.addInitScript(([id, tok]) => { localStorage['sb-127-auth-token'] = JSON.stringify({ access_token: tok, refresh_token: 'r', token_type: 'bearer', expires_in: 9e5, expires_at: Math.floor(Date.now() / 1000) + 9e5, user: { id, email: 'test@example.invalid' } }); }, [wer === 'T' ? T : C, 'tok-' + wer]);
  const p = await ctx.newPage(); p.fehler = []; p.on('pageerror', e => p.fehler.push(e.message)); await p.goto(S.url); await ruhe(p); return p;
}
const iso = n => new Date(Date.now() + n * 864e5).toLocaleDateString('sv-SE');
const PLAENE = [1, 2, 3, 4, 5].map(i => ({ id: 'idp:z' + i, kind: 'idp', data: { player: 'player:0' + i, date: iso(-20), st: 'fs', ba: 'ctrl', ziel: 'Test', train: 'Erster Kontakt' } }));
const UEB = { id: 'exercise:z1', kind: 'exercise', data: { name: 'Rondo 5 gegen 2', tphases: ['akt'], phases: ['EBB'] } };

// Frischer Stand: heutiges Training mit einer Übung; zurück kommen beide Geräte und Woche/Tag
async function lage() {
  await S.reset([...DATEN, ...PLAENE, UEB]); const a = await geraet('T');
  const [k, d] = await a.evaluate(() => { const k = D.week(D.today()).key, d = (D.parse(D.today()).getDay() + 6) % 7 + 1; setDay(k, d, { blocks: [{ k: 'akt', min: 15, items: [{ id: 'exercise:z1', min: 15 }] }] }); return [k, d]; }); await ruhe(a);
  const b = await geraet('C'); return { a, b, k, d };
}
const tag = async (k, d) => ((await S.dump())['week:' + k].data.days || {})[d] || {};
const drucken = async (p, k, d) => { await p.evaluate(async ([k, d]) => { UI.pa = { k: 'aufbau', v: `${k}|${d}` }; await paSheet(); }, [k, d]); const w = p.waitForEvent('download'); await p.locator('[data-a=paLaden]').click(); await w; await p.evaluate(() => Sheet.close()); };
const eintragen = (p, k, d, feld) => p.evaluate(([k, d, f]) => { setDay(k, d, f); }, [k, d, feld]);
const uebertragenAuf = (p, k, d) => p.evaluate(([k, d]) => znStart(k, d), [k, d]);
const gesehen = async p => { const id = await p.locator('.znbl [data-a=znBl][data-s="3"]:not([disabled])').first().getAttribute('data-id'); await p.locator(`.znbl [data-a=znBl][data-id="${id}"][data-s="3"]`).click(); return id; };

let fehler = 0;
async function test(name, fn) { let g; try { g = await lage(); await fn(g); ok(!g.a.fehler.length && !g.b.fehler.length, [...g.a.fehler, ...g.b.fehler].join()); console.log('✓ ' + name); } catch (e) { fehler++; console.log('✗ ' + name + ': ' + e.message); } finally { for (const p of [g?.a, g?.b]) if (p) await p.context().close(); } }

await test('B trägt Fehlende und Notiz ein, A druckt mit altem Stand', async ({ a, b, k, d }) => {
  await eintragen(b, k, d, { vorab: ['player:09'], note: 'Notiz von B' }); await ruhe(b); await drucken(a, k, d); await ruhe(a);
  const t = await tag(k, d); ok(t.note === 'Notiz von B' && t.vorab?.includes('player:09'), 'B verloren: ' + JSON.stringify(t)); ok(t.blick?.f.length === 3 && t.teams, 'Zettel fehlt');
});
await test('A druckt ohne Netz, B trägt ein, A kommt zurück', async ({ a, b, k, d }) => {
  await a.context().setOffline(true); await drucken(a, k, d); await eintragen(b, k, d, { vorab: ['player:09'], note: 'Notiz von B' }); await ruhe(b);
  await a.context().setOffline(false); await a.evaluate(() => dispatchEvent(new Event('online'))); await ruhe(a);
  const t = await tag(k, d); ok(t.note === 'Notiz von B' && t.vorab?.includes('player:09') && t.blick?.f.length === 3, JSON.stringify(t));
});
await test('A überträgt „gesehen“, B hat währenddessen Fehlende und Notiz gespeichert', async ({ a, b, k, d }) => {
  await drucken(a, k, d); await ruhe(a); await b.reload(); await ruhe(b); await uebertragenAuf(a, k, d);
  await eintragen(b, k, d, { att: true, absent: ['player:09'], note: 'Notiz von B', players: 19 }); await ruhe(b);
  await a.evaluate(() => refresh(true)); await ruhe(a); // fremder Stand kommt an, während das Fenster offen ist
  const id = await gesehen(a); await a.locator('[data-a=znSave]').click(); await ruhe(a);
  const t = await tag(k, d); ok(t.tp?.[id] === 3, 'gesehen verloren'); ok(t.note === 'Notiz von B', 'Notiz verloren: ' + t.note); ok(t.absent?.includes('player:09'), 'Fehlende verloren'); ok(t.blick?.f.length === 3, 'blick verloren');
});
await test('Beide übertragen fast gleichzeitig: A „gesehen“, B Fehlende und Notiz vom eigenen Fenster', async ({ a, b, k, d }) => {
  await drucken(a, k, d); await ruhe(a); await b.reload(); await ruhe(b); await uebertragenAuf(a, k, d); await uebertragenAuf(b, k, d);
  const id = await gesehen(a); await b.locator('[data-a=znAb][data-id="player:09"]').click(); await b.locator('#zn-note').fill('Notiz von B');
  await b.locator('[data-a=znSave]').click(); await ruhe(b); await a.locator('[data-a=znSave]').click(); await ruhe(a);
  const t = await tag(k, d); ok(t.tp?.[id] === 3, 'gesehen verloren'); ok(t.note === 'Notiz von B', 'Notiz verloren: ' + t.note); ok(t.absent?.includes('player:09'), 'Fehlende verloren');
});
await B.close(); S.close(); console.log(`\n${4 - fehler} von 4 bestanden`); process.exit(fehler ? 1 : 0);
