// Test-Server: liefert die App aus (config.js wird nur in der Auslieferung ersetzt, nie in der Datei) und
// spielt die Datenbank-Schnittstelle nach. Dahinter läuft ein echtes Postgres (PGlite, im Arbeitsspeicher)
// mit den Tabellen und Zugriffsregeln (RLS) aus der Einrichtungsdoku. Keine Verbindung nach außen.
import { PGlite } from '@electric-sql/pglite'; import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import http from 'http'; import fs from 'fs'; import path from 'path';
export const T = '00000000-0000-4000-8000-000000000001', C = '00000000-0000-4000-8000-000000000002';
const KINDS = `('slot','club','week','exercise','athletic','athsession','topic','game','lvday')`;
const ACC = `exists (select 1 from public.team_access a where a.owner = items.user_id and a.member = auth.uid())`;
const SQL = `
create role authenticated; create role anon; create schema auth;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.sub', true), '')::uuid $$;
grant usage on schema auth, public to authenticated, anon;
insert into auth.users values ('${T}'), ('${C}');
create table public.items (user_id uuid not null default auth.uid() references auth.users(id) on delete cascade, id text not null, kind text not null,
  data jsonb not null default '{}'::jsonb, updated_at timestamptz not null default now(), primary key (user_id, id));
alter table public.items enable row level security;
create policy "nur eigene lesen" on public.items for select using (auth.uid() = user_id);
create policy "nur eigene anlegen" on public.items for insert with check (auth.uid() = user_id);
create policy "nur eigene ändern" on public.items for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "nur eigene löschen" on public.items for delete using (auth.uid() = user_id);
create table public.team_access (owner uuid not null references auth.users(id), member uuid not null references auth.users(id), primary key (owner, member));
alter table public.team_access enable row level security;
create policy "zugang sehen" on public.team_access for select using (member = auth.uid() or owner = auth.uid());
create policy "zuschauer lesen" on public.items for select using (${ACC});
create policy "zuschauer anlegen" on public.items for insert with check (kind in ${KINDS} and ${ACC});
create policy "zuschauer ändern" on public.items for update using (kind in ${KINDS} and ${ACC}) with check (kind in ${KINDS});
grant select, insert, update, delete on public.items to authenticated; grant select on public.team_access to authenticated;
-- strenger Fall: ohne Anmeldung kommt eine leere Liste, kein Fehler
grant select, insert, update, delete on public.items to anon; grant select on public.team_access to anon;
insert into public.team_access values ('${T}', '${C}');`;
// SQL der Spieler-Seite, genau so wie es der Trainer aus der App kopiert
export const spielerSql = root => { const s = fs.readFileSync(path.join(root, 'module/spieler.js'), 'utf8'), a = s.indexOf('const SP_SQL = `') + 16; return s.slice(a, s.indexOf('`;', a)); };
export async function start(root) {
  const pg = new PGlite({ extensions: { pgcrypto } }); await pg.exec(SQL);
  // wie bei Supabase: neue Funktionen in public darf zunächst jeder aufrufen – das SQL muss es selbst wieder entziehen
  await pg.exec('alter default privileges in schema public grant execute on functions to anon, authenticated; alter default privileges in schema public grant all on tables to anon, authenticated;');
  const S = { pg, root, offline: false, delay: 0, status: 0, anon: false, cap: 0, noAccessTable: false, onSelect: null, onWrite: null, verschluck: 0, traege: 0, log: [],
    async reset(rows = []) { Object.assign(S, { offline: false, delay: 0, status: 0, anon: false, cap: 0, noAccessTable: false, onSelect: null, onWrite: null, verschluck: 0, traege: 0, log: [] }); await pg.exec('delete from public.items');
      for (const r of rows) await pg.query('insert into public.items (user_id,id,kind,data) values ($1,$2,$3,$4)', [r.user || T, r.id, r.kind, r.data]); },
    async dump(user = T) { return Object.fromEntries((await pg.query('select id,kind,data from public.items where user_id=$1 order by id', [user])).rows.map(r => [r.id, { kind: r.kind, data: r.data }])); } };
  let chain = Promise.resolve(); // eine Verbindung → nacheinander
  const as = (user, fn) => { const p = chain.then(() => pg.transaction(async tx => { await tx.exec(`set local role ${user ? 'authenticated' : 'anon'}`); await tx.query(`select set_config('request.sub', $1, true)`, [user || '']); return fn(tx); })); chain = p.catch(() => {}); return p; };
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/json' };
  const srv = http.createServer(async (q, a) => {
    const u = new URL(q.url, 'http://x'), p = decodeURIComponent(u.pathname);
    if (!/^\/(rest|auth|storage)\//.test(p)) {
      if (p === '/config.js') { a.writeHead(200, { 'content-type': 'text/javascript' }); return a.end(S.local ? 'window.APP_CONFIG={}' : `window.APP_CONFIG={supabaseUrl:location.origin,supabaseKey:'test'}`); }
      if (S.weg) return q.socket.destroy();
      if (S.traege) await new Promise(z => setTimeout(z, S.traege)); // sehr schwaches Netz
      const f = path.join(S.root, p === '/' ? 'index.html' : p); if (!f.startsWith(S.root) || !fs.existsSync(f)) { a.writeHead(404); return a.end(); }
      a.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); return a.end(fs.readFileSync(f));
    }
    if (S.offline) return q.socket.destroy();
    let body = ''; for await (const c of q) body += c;
    // verschluck: die Datenbank hat geschrieben, aber die Antwort kommt nicht mehr an
    const send = (st, o, h = {}) => { if (S.verschluck && q.method !== 'GET' && p === '/rest/v1/items') { S.verschluck--; return q.socket.destroy(); } a.writeHead(st, { 'content-type': 'application/json', ...h }); a.end(o === undefined ? '' : JSON.stringify(o)); };
    if (S.status) return send(S.status, { message: 'Testfehler', code: '' });
    const tok = (q.headers.authorization || '').replace('Bearer ', ''), user = S.anon ? null : { 'tok-T': T, 'tok-C': C }[tok] || null, prefer = q.headers.prefer || '', sp = u.searchParams;
    if (p === '/auth/v1/user') return user ? send(200, { id: user, aud: 'authenticated', email: 'test@example.invalid' }) : send(401, { msg: 'invalid JWT' });
    try {
      if (p === '/rest/v1/team_access') {
        if (S.noAccessTable) return send(404, { code: 'PGRST205', message: 'Could not find the table' });
        return send(200, (await as(user, tx => tx.query('select owner from public.team_access where member=$1', [sp.get('member').slice(3)]))).rows);
      }
      if (p.startsWith('/rest/v1/rpc/')) { // Funktionen mit benannten Angaben, wie PostgREST
        const fn = p.slice(13), a = JSON.parse(body || '{}'), k = Object.keys(a), f = (await pg.query(`select proargnames n, (select array_agg(format_type(x, null) order by o) from unnest(proargtypes::oid[]) with ordinality u(x, o)) t from pg_proc where pronamespace = 'public'::regnamespace and proname = $1`, [fn])).rows[0];
        if (!f || k.some(x => !f.n.includes(x))) return send(404, { code: 'PGRST202', message: 'Could not find the function ' + fn });
        S.log.push({ op: 'rpc', fn, user });
        const r = await as(user, tx => tx.query(`select public.${fn}(${k.map((x, i) => `${x} => $${i + 1}::${f.t[f.n.indexOf(x)]}`).join(', ')}) r`, k.map(x => a[x] !== null && typeof a[x] === 'object' ? JSON.stringify(a[x]) : a[x]))); return send(200, r.rows[0].r);
      }
      if (p !== '/rest/v1/items') return send(404, { message: 'nicht nachgebildet' });
      const args = [], w = []; for (const [k, v] of sp) { if (!['user_id', 'id', 'kind', 'updated_at'].includes(k)) continue;
        if (v.startsWith('eq.')) { args.push(v.slice(3)); w.push(`${k}=$${args.length}`); } else if (v.startsWith('neq.')) { args.push(v.slice(4)); w.push(`${k}<>$${args.length}`); }
        else if (v.startsWith('in.')) { args.push(JSON.parse('[' + v.slice(4, -1).replace(/(^|,)([^",]+)(?=,|$)/g, '$1"$2"') + ']')); w.push(`${k}=any($${args.length})`); } else throw new Error('Filter? ' + v); }
      const where = w.length ? ' where ' + w.join(' and ') : '';
      if (q.method === 'GET') {
        const off = +(sp.get('offset') || 0), lim = Math.min(+(sp.get('limit') || 1000), S.cap || 1000), ord = sp.get('order') ? ' order by ' + sp.get('order').split(',').map(x => x.split('.')[0]).join(',') : '';
        const r = await as(user, async tx => ({ n: (await tx.query('select count(*)::int n from public.items' + where, args)).rows[0].n, rows: (await tx.query(`select user_id,id,kind,data,to_json(updated_at)#>>'{}' updated_at from public.items${where}${ord} limit ${lim} offset ${off}`, args)).rows }));
        if (S.onSelect) await S.onSelect(off); if (S.delay) await new Promise(z => setTimeout(z, S.delay));
        return send(200, r.rows, { 'content-range': `${r.rows.length ? off + '-' + (off + r.rows.length - 1) : '*'}/${prefer.includes('count=exact') ? S.lieCount ?? r.n : '*'}` });
      }
      if (q.method === 'POST') {
        const rows = JSON.parse(body), act = prefer.includes('ignore-duplicates') ? 'do nothing' : 'do update set kind=excluded.kind, data=excluded.data, updated_at=excluded.updated_at';
        S.log.push({ op: act.slice(0, 10), n: rows.length, user, owner: rows[0].user_id });
        // wie PostgREST: eine Anweisung für alle Zeilen – scheitert eine, scheitern alle
        if (S.onWrite) await S.onWrite(rows);
        const back = prefer.includes('return=representation'); // liefert wie PostgREST nur die wirklich geschriebenen Zeilen
        const out = await as(user, tx => tx.query(`insert into public.items (user_id,id,kind,data,updated_at) select user_id,id,kind,data,updated_at from jsonb_populate_recordset(null::public.items, $1::jsonb) on conflict (user_id,id) ${act}${back ? ' returning id' : ''}`, [body]));
        return back ? send(201, out.rows) : send(201);
      }
      if (q.method === 'PATCH') {
        if (S.onWrite) await S.onWrite([{ id: (sp.get('id') || '').slice(3) }]);
        const b = JSON.parse(body), i = args.length; S.log.push({ op: 'update', n: 1, user });
        const out = await as(user, tx => tx.query(`update public.items set kind=$${i + 1}, data=$${i + 2}::jsonb, updated_at=$${i + 3}${where} returning id`, [...args, b.kind, JSON.stringify(b.data), b.updated_at]));
        return send(200, out.rows);
      }
      if (q.method === 'DELETE') { if (S.onWrite) await S.onWrite([{ id: (sp.get('id') || '').slice(3), del: true }]); const back = prefer.includes('return=representation'), out = await as(user, tx => tx.query('delete from public.items' + where + (back ? ' returning id' : ''), args)); return back ? send(200, out.rows) : send(204); }
    } catch (e) { return send(e.code === '42501' ? (user ? 403 : 401) : 400, { code: e.code, message: e.message }); }
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); S.url = `http://127.0.0.1:${srv.address().port}/`; S.close = () => srv.close(); return S;
}
