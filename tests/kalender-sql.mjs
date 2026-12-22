// Prüft das SQL aus module/kalender.js gegen ein echtes Postgres im Arbeitsspeicher: node tests/kalender-sql.mjs
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../module/kalender.js', import.meta.url), 'utf8');
const SQL = new Function(src.slice(src.indexOf('const KAL_WER'), src.indexOf('// ── iCalendar')) + 'return KAL_SQL')();
const [T, C, X] = [1, 2, 3].map(n => `00000000-0000-4000-8000-00000000000${n}`), db = new PGlite();
await db.exec(`create role authenticated; create schema auth; create schema storage;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
create table storage.buckets (id text primary key, name text, public boolean); create table storage.objects (id serial, bucket_id text, name text); alter table storage.objects enable row level security;
create table public.team_access (owner uuid, member uuid); insert into public.team_access values ('${T}', '${C}');
grant usage on schema auth, storage to authenticated; grant all on all tables in schema storage, public to authenticated; grant all on all sequences in schema storage to authenticated;`);
await db.exec(SQL); await db.exec(SQL); // zweimal: muss wiederholbar sein
const als = (u, q) => db.transaction(async tx => { await tx.exec(`set local role authenticated; set local test.uid = '${u}'`); return tx.query(q); });
const geht = (u, q) => als(u, q).then(r => r.rows.length || r.affectedRows, () => 0), neu = `insert into storage.objects (bucket_id, name) values ('kalender', '${T}/geheim/u14.ics')`, sieh = 'select * from storage.objects';
let schlecht = 0; const ok = (was, ist, soll) => { if (ist !== soll) schlecht++; console.log(ist === soll ? '✓' : '✗', was); };
ok('Fremdes Konto darf nicht anlegen', await geht(X, neu), 0);
ok('Trainer legt an', await geht(T, neu), 1);
ok('Trainer sieht die Datei', await geht(T, sieh), 1);
ok('Trainerteam sieht die Datei', await geht(C, sieh), 1);
ok('Trainerteam aktualisiert', await geht(C, `update storage.objects set bucket_id = 'kalender'`), 1);
ok('Fremdes Konto sieht nichts', await geht(X, sieh), 0);
ok('Fremdes Konto löscht nichts', await geht(X, 'delete from storage.objects'), 0);
ok('Trainer löscht', await geht(T, 'delete from storage.objects'), 1);
process.exit(schlecht ? 1 : 0);
