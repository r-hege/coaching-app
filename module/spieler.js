'use strict';
/* Spieler-Seite, Trainer-Teil (Version 4.1). Die Spieler haben eine eigene kleine Seite (spieler.html) mit eigenem Login.
   Antworten, Absagen und Zugänge liegen im Datenbank-Bereich „spieler“, nie in items. Diese Datei liest und schreibt sie nur über die spt_-Funktionen aus SP_SQL.
     setting:spieler { on } – erst danach spricht die App mit dem neuen Bereich
     week.days[d].conf { d: Datum, plan: [{ n, m, k }] } – beim Bestätigen gespeicherte Kopie, nur sie sehen die Spieler */
window.AX = window.AX || {};
const SP_SQL = `-- Coaching-App: Spieler-Seite. Darf mehrfach ausgeführt werden, vorhandene Daten bleiben.
-- Alles liegt in einem eigenen, nicht öffentlichen Bereich „spieler“. Von außen geht nur, was die Funktionen unten erlauben.
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create schema if not exists spieler;
create table if not exists spieler.zugang (id uuid primary key default gen_random_uuid(), owner uuid not null, team text not null, spieler text not null, name text not null,
  login text not null unique, pw text not null, gesperrt boolean not null default false, fehler int not null default 0, warte timestamptz, angelegt timestamptz not null default now(), zuletzt timestamptz, unique (owner, team, spieler));
create table if not exists spieler.sitzung (hash text primary key, zugang uuid not null references spieler.zugang on delete cascade, bis timestamptz not null);
create table if not exists spieler.termin (owner uuid not null, team text not null, id text not null, art text not null check (art in ('T','G','E')), datum date not null, zeit text, ende text,
  aus boolean not null default false, weg boolean not null default false, data jsonb not null default '{}', intern jsonb not null default '{}', primary key (owner, team, id));
create table if not exists spieler.absage (zugang uuid not null references spieler.zugang on delete cascade, termin text not null, ab boolean not null, am timestamptz not null, wer text not null, primary key (zugang, termin));
create table if not exists spieler.abwesend (id uuid primary key default gen_random_uuid(), zugang uuid not null references spieler.zugang on delete cascade, von date not null, bis date not null, am timestamptz not null, wer text not null);
create table if not exists spieler.antwort (zugang uuid not null references spieler.zugang on delete cascade, termin text not null, art text not null, datum date not null, data jsonb not null, am timestamptz not null, primary key (zugang, termin));
create table if not exists spieler.signal (id uuid primary key default gen_random_uuid(), zugang uuid not null references spieler.zugang on delete cascade, am timestamptz not null, gesehen timestamptz);
alter table spieler.zugang enable row level security; alter table spieler.sitzung enable row level security; alter table spieler.termin enable row level security;
alter table spieler.absage enable row level security; alter table spieler.abwesend enable row level security; alter table spieler.antwort enable row level security; alter table spieler.signal enable row level security;

-- ── Hilfen ──
create or replace function spieler.jetzt() returns timestamptz language sql stable set search_path = '' as $$ select now() $$;
create or replace function spieler.heute() returns date language sql stable set search_path = '' as $$ select (spieler.jetzt() at time zone 'Europe/Berlin')::date $$;
create or replace function spieler.um(p_tag date, p_zeit text) returns timestamptz language sql stable set search_path = '' as $$ select (p_tag + p_zeit::time) at time zone 'Europe/Berlin' $$;
-- Absagefrist: Training 12 Uhr am selben Tag, Spiel am Wochenende Mittwoch 18 Uhr, sonst vier Tage vorher
create or replace function spieler.frist(p_art text, p_tag date) returns timestamptz language sql stable set search_path = '' as $$
  select case when p_art = 'T' then spieler.um(p_tag, '12:00') when p_art = 'G' and extract(isodow from p_tag) >= 6 then spieler.um(p_tag - (extract(isodow from p_tag)::int - 3), '18:00') when p_art = 'G' then spieler.um(p_tag - 4, '18:00') end $$;
-- Rückmeldung offen bis 12 Uhr am nächsten Trainingstag, höchstens sieben Tage
create or replace function spieler.offen_bis(p_owner uuid, p_team text, p_tag date) returns timestamptz language sql stable set search_path = '' as $$
  select spieler.um(least(coalesce(min(t.datum), p_tag + 7), p_tag + 7), '12:00') from spieler.termin t where t.owner = p_owner and t.team = p_team and t.art = 'T' and not t.weg and not t.aus and t.datum > p_tag $$;
create or replace function spieler.stand(p_zugang uuid) returns table (termin text, ab boolean, spaet boolean) language sql stable set search_path = '' as $$
  select t.id, coalesce(a.ab, w.am is not null), case when a.ab then a.wer = 's' and a.am > spieler.frist(t.art, t.datum) when a.ab is null and w.am is not null then w.wer = 's' and w.am > spieler.frist(t.art, t.datum) else false end
  from spieler.zugang z join spieler.termin t on t.owner = z.owner and t.team = z.team and t.art in ('T','G') and not t.weg
  left join spieler.absage a on a.zugang = z.id and a.termin = t.id
  left join lateral (select x.am, x.wer from spieler.abwesend x where x.zugang = z.id and t.datum between x.von and x.bis order by x.am limit 1) w on true
  where z.id = p_zugang $$;
create or replace function spieler.offen(p_zugang uuid) returns table (id text, art text, datum date, bis timestamptz, titel text, ziel text) language sql stable set search_path = '' as $$
  select t.id, t.art, t.datum, spieler.offen_bis(z.owner, z.team, t.datum), t.data->>'t', null::text
  from spieler.zugang z join spieler.termin t on t.owner = z.owner and t.team = z.team and t.art in ('T','G') and not t.weg and not t.aus and t.datum between spieler.heute() - 14 and spieler.heute()
  join spieler.stand(z.id) s on s.termin = t.id
  where z.id = p_zugang and spieler.jetzt() >= spieler.um(t.datum, coalesce(t.ende, '21:00')) and (z.spieler = 'test' or spieler.jetzt() < spieler.offen_bis(z.owner, z.team, t.datum))
    and case when t.intern ? 'fehlt' then not (t.intern->'fehlt') ? z.spieler else not s.ab end
    and (z.spieler = 'test' or not t.intern ? 'kader' or (t.intern->'kader') ? z.spieler)
    and not exists (select 1 from spieler.antwort a where a.zugang = z.id and a.termin = t.id)
  union all
  select 'H' || (m.mo - 7), 'H', m.mo - 7, spieler.um(m.mo + 1, '12:00'), null, (select a.data->>'ziel' from spieler.antwort a where a.zugang = z.id and a.art = 'G' and a.datum between m.mo - 14 and m.mo - 8 and a.data ? 'ziel' order by a.datum desc limit 1)
  from spieler.zugang z, (select date_trunc('week', spieler.heute()::timestamp)::date as mo) m
  where z.id = p_zugang and (z.spieler = 'test' or spieler.jetzt() < spieler.um(m.mo + 1, '12:00'))
    and exists (select 1 from spieler.termin t where t.owner = z.owner and t.team = z.team and not t.weg and t.datum between m.mo - 14 and m.mo + 13)
    and not exists (select 1 from spieler.antwort a where a.zugang = z.id and a.termin = 'H' || (m.mo - 7)) $$;
-- Alles, was ein Spieler sieht: nur er selbst, die Termine und seine offenen Fragen
create or replace function spieler.seite(p_zugang uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('name', z.name, 'team', z.team, 'jetzt', spieler.jetzt(), 'heute', spieler.heute(),
    'termine', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'art', t.art, 'datum', t.datum, 'zeit', t.zeit, 'aus', t.aus, 'd', t.data, 'ab', coalesce(s.ab, false), 'spaet', coalesce(s.spaet, false), 'frist', spieler.frist(t.art, t.datum), 'vorbei', spieler.jetzt() >= spieler.um(t.datum, coalesce(t.zeit, '23:59'))) order by t.datum, t.zeit)
      from spieler.termin t left join spieler.stand(z.id) s on s.termin = t.id where t.owner = z.owner and t.team = z.team and not t.weg and t.datum between date_trunc('week', spieler.heute()::timestamp)::date and date_trunc('week', spieler.heute()::timestamp)::date + 20), '[]'),
    'offen', coalesce((select jsonb_agg(to_jsonb(o) order by o.art = 'H', o.datum, o.art) from spieler.offen(z.id) o), '[]'),
    'ziel', (select a.data->>'ziel' from spieler.antwort a where a.zugang = z.id and a.art = 'G' and a.data ? 'ziel' and a.datum >= date_trunc('week', spieler.heute()::timestamp)::date - 7 order by a.datum desc limit 1),
    'abwesend', coalesce((select jsonb_agg(jsonb_build_object('id', w.id, 'von', w.von, 'bis', w.bis) order by w.von) from spieler.abwesend w where w.zugang = z.id and w.bis >= spieler.heute()), '[]'),
    'signal', exists (select 1 from spieler.signal g where g.zugang = z.id and g.gesehen is null))
  from spieler.zugang z where z.id = p_zugang $$;
create or replace function spieler.wer(p_token text) returns uuid language sql stable set search_path = '' as $$
  select z.id from spieler.sitzung s join spieler.zugang z on z.id = s.zugang where s.hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex') and s.bis > spieler.jetzt() and not z.gesperrt $$;
-- Trainerteam: der Trainer selbst und wer in team_access steht. Zugänge verwalten nur der Trainer und Konten mit vollen Rechten
create or replace function spieler.darf(p_owner uuid, p_voll boolean) returns void language plpgsql stable set search_path = '' as $$ begin
  if auth.uid() is null or not (auth.uid() = p_owner or exists (select 1 from public.team_access t where t.member = auth.uid() and t.owner = p_owner and (not p_voll or to_jsonb(t)->>'role' = 'full'))) then raise exception 'Kein Zugriff' using errcode = '42501'; end if; end $$;
-- Antworten prüfen: nur erlaubte Felder und Werte kommen in die Datenbank, sonst null
create or replace function spieler.pruefen(p_art text, p_ziel text, d jsonb) returns jsonb language plpgsql stable set search_path = '' as $$
declare th text[] := array['Athletik','Technik','Mental','Taktik']; was text[] := array['Mit dem Ball','Mobilisation','Kraft','Dehnen','Laufen','Spiel geschaut','Nichts']; txt text := left(trim(coalesce(d->>'text', '')), 300); l jsonb; begin
  if d is null or jsonb_typeof(d) <> 'object' then return null; end if;
  if p_art = 'T' then
    if coalesce(d->>'spass', '') !~ '^[1-5]$' or coalesce(d->>'anstr', '') !~ '^([1-9]|10)$' or jsonb_typeof(d->'gelernt') is distinct from 'array' then return null; end if;
    if jsonb_array_length(d->'gelernt') not between 1 and 4 or exists (select 1 from jsonb_array_elements_text(d->'gelernt') x where x is null or not x = any(th)) then return null; end if;
    return jsonb_build_object('spass', (d->>'spass')::int, 'anstr', (d->>'anstr')::int, 'gelernt', d->'gelernt', 'text', txt);
  elsif p_art = 'G' then
    if coalesce(d->>'team', '') !~ '^[1-5]$' then return null; end if;
    if d->>'dabei' = 'false' then return jsonb_build_object('dabei', false, 'team', (d->>'team')::int, 'text', txt); end if;
    if coalesce(d->>'ich', '') !~ '^[1-5]$' or coalesce(d->>'anstr', '') !~ '^([1-9]|10)$' or not coalesce(d->>'ziel', '') = any(th) then return null; end if;
    return jsonb_build_object('dabei', true, 'ich', (d->>'ich')::int, 'team', (d->>'team')::int, 'anstr', (d->>'anstr')::int, 'ziel', d->>'ziel', 'text', txt);
  elsif p_art = 'H' then
    if jsonb_typeof(d->'was') is distinct from 'array' then return null; end if;
    if jsonb_array_length(d->'was') not between 1 and 6 then return null; end if;
    if p_ziel is not null and not coalesce(d->>'geklappt', '') = any(array['Ja','Ein bisschen','Noch nicht']) then return null; end if;
    if exists (select 1 from jsonb_array_elements(d->'was') x where jsonb_typeof(x) <> 'object' or not coalesce(x->>'l', '') = any(was) or (x->>'l' <> 'Nichts' and length(trim(coalesce(x->>'t', ''))) < 3) or (x->>'l' = 'Nichts' and jsonb_array_length(d->'was') > 1)) then return null; end if;
    if (select count(distinct x->>'l') from jsonb_array_elements(d->'was') x) <> jsonb_array_length(d->'was') then return null; end if;
    select jsonb_agg(jsonb_build_object('l', x->>'l', 't', case when x->>'l' = 'Nichts' then '' else left(trim(x->>'t'), 200) end)) into l from jsonb_array_elements(d->'was') x;
    return jsonb_strip_nulls(jsonb_build_object('was', l, 'ziel_war', p_ziel, 'geklappt', case when p_ziel is not null then d->>'geklappt' end));
  end if; return null; end $$;

-- ── Für die Spieler ──
create or replace function public.sp_login(p_login text, p_pw text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare z spieler.zugang; tok text; begin
  select * into z from spieler.zugang where login = lower(trim(coalesce(p_login, ''))) for update;
  if not found then perform extensions.crypt(left(coalesce(p_pw, ''), 72), extensions.gen_salt('bf', 10)); return jsonb_build_object('fehler', 'falsch'); end if;
  if z.warte > spieler.jetzt() then return jsonb_build_object('fehler', 'warte'); end if;
  if extensions.crypt(left(coalesce(p_pw, ''), 72), z.pw) is distinct from z.pw then
    update spieler.zugang set fehler = case when z.fehler >= 4 then 0 else z.fehler + 1 end, warte = case when z.fehler >= 4 then spieler.jetzt() + interval '15 minutes' end where id = z.id;
    return jsonb_build_object('fehler', 'falsch'); end if;
  if z.gesperrt then return jsonb_build_object('fehler', 'gesperrt'); end if;
  tok := encode(extensions.gen_random_bytes(32), 'hex');
  delete from spieler.sitzung where bis < spieler.jetzt() or hash in (select s.hash from spieler.sitzung s where s.zugang = z.id order by s.bis desc offset 4);
  insert into spieler.sitzung values (encode(sha256(convert_to(tok, 'UTF8')), 'hex'), z.id, spieler.jetzt() + interval '180 days');
  update spieler.zugang set fehler = 0, warte = null, zuletzt = spieler.jetzt() where id = z.id;
  return jsonb_build_object('token', tok, 'seite', spieler.seite(z.id)); end $$;
create or replace function public.sp_laden(p_token text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare z uuid := spieler.wer(p_token); begin if z is null then return jsonb_build_object('fehler', 'login'); end if;
  update spieler.zugang set zuletzt = spieler.jetzt() where id = z; update spieler.sitzung set bis = spieler.jetzt() + interval '180 days' where hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
  return jsonb_build_object('seite', spieler.seite(z)); end $$;
create or replace function public.sp_logout(p_token text) returns jsonb language plpgsql security definer set search_path = '' as $$ begin
  delete from spieler.sitzung where hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex'); return '{}'::jsonb; end $$;
create or replace function public.sp_absage(p_token text, p_termin text, p_ab boolean) returns jsonb language plpgsql security definer set search_path = '' as $$
declare z uuid := spieler.wer(p_token); begin if z is null then return jsonb_build_object('fehler', 'login'); end if;
  if not exists (select 1 from spieler.termin t join spieler.zugang y on y.owner = t.owner and y.team = t.team where y.id = z and t.id = p_termin and t.art in ('T','G') and not t.weg and not t.aus and spieler.jetzt() < spieler.um(t.datum, coalesce(t.zeit, '23:59'))) then return jsonb_build_object('fehler', 'vorbei', 'seite', spieler.seite(z)); end if;
  insert into spieler.absage values (z, p_termin, coalesce(p_ab, true), spieler.jetzt(), 's') on conflict (zugang, termin) do update set ab = excluded.ab, am = excluded.am, wer = 's' where spieler.absage.ab <> excluded.ab;
  return jsonb_build_object('seite', spieler.seite(z)); end $$;
create or replace function public.sp_abwesend(p_token text, p_von date, p_bis date) returns jsonb language plpgsql security definer set search_path = '' as $$
declare z uuid := spieler.wer(p_token); begin if z is null then return jsonb_build_object('fehler', 'login'); end if;
  if p_von is null or p_bis is null or p_von < spieler.heute() or p_bis < p_von or p_bis > p_von + 90 or p_von > spieler.heute() + 400 or (select count(*) from spieler.abwesend w where w.zugang = z and w.bis >= spieler.heute()) >= 15 then return jsonb_build_object('fehler', 'daten'); end if;
  insert into spieler.abwesend (zugang, von, bis, am, wer) values (z, p_von, p_bis, spieler.jetzt(), 's');
  delete from spieler.absage a using spieler.termin t, spieler.zugang y where y.id = z and t.owner = y.owner and t.team = y.team and a.zugang = z and a.termin = t.id and not a.ab and t.datum between p_von and p_bis;
  return jsonb_build_object('seite', spieler.seite(z)); end $$;
create or replace function public.sp_abwesend_weg(p_token text, p_id uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare z uuid := spieler.wer(p_token); begin if z is null then return jsonb_build_object('fehler', 'login'); end if;
  update spieler.abwesend set bis = spieler.heute() - 1 where id = p_id and zugang = z and von < spieler.heute() and bis >= spieler.heute();
  delete from spieler.abwesend where id = p_id and zugang = z and von >= spieler.heute(); return jsonb_build_object('seite', spieler.seite(z)); end $$;
create or replace function public.sp_antwort(p_token text, p_termin text, p_daten jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare z uuid := spieler.wer(p_token); o record; d jsonb; begin if z is null then return jsonb_build_object('fehler', 'login'); end if;
  select * into o from spieler.offen(z) x where x.id = p_termin; if not found then return jsonb_build_object('fehler', 'zu', 'seite', spieler.seite(z)); end if;
  d := spieler.pruefen(o.art, o.ziel, p_daten); if d is null then return jsonb_build_object('fehler', 'daten'); end if;
  insert into spieler.antwort values (z, o.id, o.art, o.datum, d, spieler.jetzt()) on conflict do nothing; return jsonb_build_object('seite', spieler.seite(z)); end $$;
create or replace function public.sp_signal(p_token text, p_an boolean) returns jsonb language plpgsql security definer set search_path = '' as $$
declare z uuid := spieler.wer(p_token); begin if z is null then return jsonb_build_object('fehler', 'login'); end if;
  perform 1 from spieler.zugang y where y.id = z for update;
  if p_an then insert into spieler.signal (zugang, am) select z, spieler.jetzt() where not exists (select 1 from spieler.signal g where g.zugang = z and g.gesehen is null);
  else delete from spieler.signal g where g.zugang = z and g.gesehen is null; end if; return jsonb_build_object('seite', spieler.seite(z)); end $$;

-- ── Für das Trainerteam ──
create or replace function public.spt_laden(p_owner uuid, p_team text, p_von date) returns jsonb language plpgsql stable security definer set search_path = '' as $$ begin perform spieler.darf(p_owner, false);
  return jsonb_build_object('v', 1,
    'zugang', coalesce((select jsonb_agg(jsonb_build_object('id', z.id, 'spieler', z.spieler, 'name', z.name, 'login', z.login, 'gesperrt', z.gesperrt, 'zuletzt', z.zuletzt)) from spieler.zugang z where z.owner = p_owner and z.team = p_team), '[]'),
    'termine', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'art', t.art, 'datum', t.datum, 'zeit', t.zeit, 'aus', t.aus, 't', t.data->>'t', 'vorbei', spieler.jetzt() >= spieler.um(t.datum, coalesce(t.ende, '21:00'))) order by t.datum, t.zeit) from spieler.termin t where t.owner = p_owner and t.team = p_team and not t.weg and t.art in ('T','G') and t.datum >= p_von), '[]'),
    'ab', coalesce((select jsonb_agg(jsonb_build_object('z', z.id, 't', s.termin, 's', s.spaet)) from spieler.zugang z cross join lateral spieler.stand(z.id) s join spieler.termin t on t.owner = z.owner and t.team = z.team and t.id = s.termin where z.owner = p_owner and z.team = p_team and s.ab and t.datum >= p_von), '[]'),
    'abwesend', coalesce((select jsonb_agg(jsonb_build_object('id', w.id, 'z', w.zugang, 'von', w.von, 'bis', w.bis) order by w.von) from spieler.abwesend w join spieler.zugang z on z.id = w.zugang where z.owner = p_owner and z.team = p_team and w.bis >= spieler.heute()), '[]'),
    'antwort', coalesce((select jsonb_agg(jsonb_build_object('z', a.zugang, 't', a.termin, 'art', a.art, 'datum', a.datum, 'd', a.data)) from spieler.antwort a join spieler.zugang z on z.id = a.zugang where z.owner = p_owner and z.team = p_team and a.datum >= p_von), '[]'),
    'signal', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'z', g.zugang) order by g.am) from spieler.signal g join spieler.zugang z on z.id = g.zugang where z.owner = p_owner and z.team = p_team and g.gesehen is null), '[]')); end $$;
create or replace function public.spt_spieler(p_owner uuid, p_zugang uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$ begin perform spieler.darf(p_owner, false);
  return jsonb_build_object('antwort', coalesce((select jsonb_agg(jsonb_build_object('t', a.termin, 'art', a.art, 'datum', a.datum, 'd', a.data) order by a.datum desc) from spieler.antwort a join spieler.zugang z on z.id = a.zugang where z.owner = p_owner and z.id = p_zugang), '[]'),
    'ab', coalesce((select jsonb_agg(jsonb_build_object('datum', t.datum, 'art', t.art, 's', s.spaet)) from spieler.zugang z cross join lateral spieler.stand(z.id) s join spieler.termin t on t.owner = z.owner and t.team = z.team and t.id = s.termin where z.owner = p_owner and z.id = p_zugang and s.ab and not t.aus and t.datum <= spieler.heute()), '[]')); end $$;
create or replace function public.spt_termine(p_owner uuid, p_team text, p_von date, p_bis date, p_liste jsonb, p_namen jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$ begin perform spieler.darf(p_owner, false);
  if jsonb_typeof(p_liste) is distinct from 'array' or jsonb_array_length(p_liste) > 400 then raise exception 'Liste ungültig'; end if;
  insert into spieler.termin (owner, team, id, art, datum, zeit, ende, aus, weg, data, intern)
    select p_owner, p_team, x->>'id', x->>'art', (x->>'datum')::date, case when x->>'zeit' ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then x->>'zeit' end, case when x->>'ende' ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then x->>'ende' end, coalesce((x->>'aus')::boolean, false), false, coalesce(x->'d', '{}'), coalesce(x->'i', '{}') from jsonb_array_elements(p_liste) x
    on conflict (owner, team, id) do update set art = excluded.art, datum = excluded.datum, zeit = excluded.zeit, ende = excluded.ende, aus = excluded.aus, weg = false, data = excluded.data, intern = excluded.intern;
  update spieler.termin t set weg = true where t.owner = p_owner and t.team = p_team and t.datum between p_von and p_bis and not t.weg and not exists (select 1 from jsonb_array_elements(p_liste) x where x->>'id' = t.id);
  update spieler.zugang z set name = left(p_namen->>z.spieler, 40) where z.owner = p_owner and z.team = p_team and coalesce(p_namen->>z.spieler, '') <> '' and z.name <> left(p_namen->>z.spieler, 40);
  return '{}'::jsonb; end $$;
-- Neuer Zugang oder neues Passwort. Alte Anmeldungen enden sofort
create or replace function public.spt_zugang(p_owner uuid, p_team text, p_spieler text, p_name text, p_login text, p_pw text) returns jsonb language plpgsql security definer set search_path = '' as $$ declare z uuid; begin perform spieler.darf(p_owner, true);
  if coalesce(p_login, '') !~ '^[a-z0-9]{3,30}$' or length(coalesce(p_pw, '')) not between 8 and 72 or coalesce(p_spieler, '') = '' or coalesce(p_name, '') = '' then return jsonb_build_object('fehler', 'daten'); end if;
  if exists (select 1 from spieler.zugang y where y.login = p_login and not (y.owner = p_owner and y.team = p_team and y.spieler = p_spieler)) then return jsonb_build_object('fehler', 'vergeben'); end if;
  insert into spieler.zugang (owner, team, spieler, name, login, pw) values (p_owner, p_team, p_spieler, left(p_name, 40), p_login, extensions.crypt(p_pw, extensions.gen_salt('bf', 10)))
    on conflict (owner, team, spieler) do update set login = excluded.login, name = excluded.name, pw = excluded.pw, gesperrt = false, fehler = 0, warte = null returning id into z;
  delete from spieler.sitzung where zugang = z; return jsonb_build_object('id', z); end $$;
create or replace function public.spt_sperren(p_owner uuid, p_zugang uuid, p_zu boolean) returns jsonb language plpgsql security definer set search_path = '' as $$ begin perform spieler.darf(p_owner, true);
  update spieler.zugang set gesperrt = p_zu where id = p_zugang and owner = p_owner; if p_zu then delete from spieler.sitzung s using spieler.zugang z where z.id = s.zugang and z.id = p_zugang and z.owner = p_owner; end if; return '{}'::jsonb; end $$;
create or replace function public.spt_weg(p_owner uuid, p_zugang uuid) returns jsonb language plpgsql security definer set search_path = '' as $$ begin perform spieler.darf(p_owner, true);
  delete from spieler.zugang where id = p_zugang and owner = p_owner; return '{}'::jsonb; end $$;
create or replace function public.spt_saisonende(p_owner uuid, p_team text) returns jsonb language plpgsql security definer set search_path = '' as $$ begin perform spieler.darf(p_owner, true);
  delete from spieler.antwort a using spieler.zugang z where z.id = a.zugang and z.owner = p_owner and z.team = p_team; delete from spieler.signal g using spieler.zugang z where z.id = g.zugang and z.owner = p_owner and z.team = p_team;
  delete from spieler.abwesend w using spieler.zugang z where z.id = w.zugang and z.owner = p_owner and z.team = p_team and w.bis < spieler.heute();
  delete from spieler.absage a using spieler.zugang z where z.id = a.zugang and z.owner = p_owner and z.team = p_team and not exists (select 1 from spieler.termin t where t.owner = p_owner and t.team = p_team and t.id = a.termin and t.datum >= spieler.heute());
  delete from spieler.termin t where t.owner = p_owner and t.team = p_team and t.datum < spieler.heute(); return '{}'::jsonb; end $$;
create or replace function public.spt_absage(p_owner uuid, p_zugang uuid, p_termin text, p_ab boolean) returns jsonb language plpgsql security definer set search_path = '' as $$ begin perform spieler.darf(p_owner, false);
  insert into spieler.absage select z.id, t.id, p_ab, spieler.jetzt(), 't' from spieler.zugang z join spieler.termin t on t.owner = z.owner and t.team = z.team and t.id = p_termin and t.art in ('T','G') where z.id = p_zugang and z.owner = p_owner
    on conflict (zugang, termin) do update set ab = excluded.ab, am = excluded.am, wer = 't'; return '{}'::jsonb; end $$;
create or replace function public.spt_abwesend(p_owner uuid, p_zugang uuid, p_von date, p_bis date) returns jsonb language plpgsql security definer set search_path = '' as $$ begin perform spieler.darf(p_owner, false);
  if p_von is null or p_bis is null or p_bis < p_von or p_bis > p_von + 400 then return jsonb_build_object('fehler', 'daten'); end if;
  insert into spieler.abwesend (zugang, von, bis, am, wer) select z.id, p_von, p_bis, spieler.jetzt(), 't' from spieler.zugang z where z.id = p_zugang and z.owner = p_owner; return '{}'::jsonb; end $$;
create or replace function public.spt_abwesend_weg(p_owner uuid, p_id uuid) returns jsonb language plpgsql security definer set search_path = '' as $$ begin perform spieler.darf(p_owner, false);
  delete from spieler.abwesend w using spieler.zugang z where z.id = w.zugang and z.owner = p_owner and w.id = p_id; return '{}'::jsonb; end $$;
create or replace function public.spt_gesehen(p_owner uuid, p_id uuid) returns jsonb language plpgsql security definer set search_path = '' as $$ begin perform spieler.darf(p_owner, false);
  update spieler.signal g set gesehen = spieler.jetzt() from spieler.zugang z where z.id = g.zugang and z.owner = p_owner and g.id = p_id; return '{}'::jsonb; end $$;

-- ── Rechte: Tabellen und Hilfen sind für niemanden direkt erreichbar ──
revoke all on schema spieler from public, anon, authenticated;
revoke all on all tables in schema spieler from public, anon, authenticated;
revoke all on all functions in schema spieler from public, anon, authenticated;
do $$ declare f record; begin for f in select p.oid::regprocedure as sig, left(p.proname, 4) = 'spt_' as team from pg_catalog.pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = any(array['sp_login','sp_laden','sp_logout','sp_absage','sp_abwesend','sp_abwesend_weg','sp_antwort','sp_signal',
    'spt_laden','spt_spieler','spt_termine','spt_zugang','spt_sperren','spt_weg','spt_saisonende','spt_absage','spt_abwesend','spt_abwesend_weg','spt_gesehen']) loop
  execute format('revoke all on function %s from public, anon, authenticated', f.sig);
  execute format('grant execute on function %s to %s', f.sig, case when f.team then 'authenticated' else 'anon, authenticated' end); end loop; end $$;
select extensions.crypt('probe', extensions.gen_salt('bf', 4)) is not null as fertig;
notify pgrst, 'reload schema';`;
const SP_TH = { Athletik: '#0e7490', Technik: '#2563eb', Mental: '#7c3aed', Taktik: '#1c8a4c' };
const SP_HO = { 'Mit dem Ball': '#2563eb', Mobilisation: '#8a3fc4', Kraft: '#d9622b', Dehnen: '#c0438f', Laufen: '#17935b', 'Spiel geschaut': '#5a43bd', Nichts: '#7b7793' };
const spUrl = () => location.origin + location.pathname.replace(/[^/]*$/, '') + 'spieler.html';
const spOn = () => !!(Store.data('setting:spieler') || {}).on;
const spVoll = () => ROLE !== 'viewer';
// ── Was die Spieler sehen dürfen: Zeit, Gegner, Treffpunkt, Teamevents, bestätigte Übungen. Nie Notizen, Meetings, Bewertungen ──
const spPlan = dd => dayBlocks(dd).flatMap(b => b.k === 'video' ? (b.text ? [{ n: 'Videoanalyse', m: +b.min || 0, k: b.k }] : []) : (b.items || []).map(it => { const q = Store.get(it.id); return q ? { n: b.k === 'ath' ? q.name : exName(q), m: +it.min || 0, k: b.k } : null; }).filter(Boolean));
const spConf = (dd, date) => dd.conf && dd.conf.d === date ? dd.conf : null;
const spConfState = (dd, date) => { const c = spConf(dd, date); return !c ? '' : sameJson(c.plan, spPlan(dd)) ? 'ok' : 'neu'; };
const spEnde = (date, from, min) => { const [d, t] = hmAdd(date, from, min); return d > date ? '23:59' : t; };
function spTermine(a, b) {
  const out = [], lvs = new Set(), t = D.today();
  for (let d = a; d <= b; d = D.add(d, 1)) { const tr = trainingOn(d); if (!tr || !phaseAt(d) || (isHoliday(d) && !trainingPlanned(tr.dd) && !tr.dd.att)) continue;
    const tm = trainTime(tr.key, tr.wd), c = spConf(tr.dd, d), o = { id: 'T' + d, art: 'T', datum: d, zeit: hmOk(tm) ? tm : '', ende: hmOk(tm) ? spEnde(d, tm, trainingDur(tr.dd)) : '', aus: !!tr.dd.cancelled, d: { t: 'Training' }, i: {} };
    if (c && c.plan.length) o.d.plan = c.plan; if (tr.dd.att) o.i.fehlt = tr.dd.absent || []; out.push(o); }
  for (const g of gamesBetween(a, b)) { if (g.tentative) continue; const lv = lvGroup(g); if (lv) { if (lvs.has(g.date)) continue; lvs.add(g.date); }
    const ko = !g.kickoffU && hmOk(g.kickoff) ? g.kickoff : '', me = !g.meetU && hmOk(g.meet) ? g.meet : '', from = ko || me, sq = lv ? [...new Set(lv.flatMap(x => x.squad || []))] : g.squad || [];
    const o = { id: 'G' + (lv ? 'lv:' + g.date : g.id), art: 'G', datum: g.date, zeit: ko || me, ende: from ? spEnde(g.date, from, gameLen(g) + (PLACE_TYPES.includes(g.type) || lv ? 150 : 25)) : '', aus: !!g.cancelled, d: { t: lv ? 'Leistungsvergleich' : shortOpp(g.opponent), ha: g.ha || '', treffen: me, ort: g.venue || '', typ: g.type || '' }, i: {} };
    if (lv) o.d.gegner = lv.map(x => shortOpp(x.opponent)); if (g.date <= t && sq.length) o.i.kader = sq; out.push(o); }
  for (const e of allEvents()) if (e.type === 'event' && !e.idea && e.date >= a && e.date <= b) out.push({ id: 'E' + e.id, art: 'E', datum: e.date, zeit: hmOk(e.time) ? e.time : '', ende: '', d: { t: termTitle(e) }, i: {} });
  return out;
}
// ── Verbindung ──
const Sp = {
  _d: null, _t: '', err: '', at: 0,
  get d() { return this._t === TEAM ? this._d : null; }, // beim Teamwechsel nie die Daten der anderen Mannschaft zeigen
  busy: false, t: null, sig: '', prof: {},
  owner: () => Store.owner || Store.user?.id, von: () => D.add(D.today(), -60),
  live() { return REMOTE && spOn() && !!Store.user && Store.loaded; },
  async rpc(name, args) { await Store.session(); const { data, error } = await Store.sb.rpc(name, args); if (error) throw error; return data; },
  async load(force) { if (!this.live() || this.busy || (!force && this._t === TEAM && Date.now() - this.at < 60000)) return; this.busy = true; const team = TEAM;
    try { const x = await this.rpc('spt_laden', { p_owner: this.owner(), p_team: team, p_von: this.von() }); this.at = Date.now(); this.err = ''; if (team !== TEAM) return; if (this._t !== team) { this.prof = {}; UI.spi = {}; } this._t = team; const neu = JSON.stringify(x) !== JSON.stringify(this._d); this._d = x; if (neu && (!editing() || Sheet.kind === 'tday')) setTimeout(render, 0); }
    catch (e) { this.at = Date.now(); this.err = e.message || String(e); if (location.hash.startsWith('#/mehr/spieler') && !editing()) setTimeout(render, 0); } finally { this.busy = false; } },
  soon() { if (!this.live() || EMBED) return; clearTimeout(this.t); this.t = setTimeout(() => { this.push().catch(() => { }); this.load(); }, 1500); },
  // Termine nur schicken, wenn sich für die Spieler etwas geändert hat
  async push(force) { if (!this.live() || !Store.settled || Store.error) return; const a = D.add(D.today(), -14), b = D.add(D.today(), 34), l = spTermine(a, b), nam = Object.fromEntries(players().map(p => [p.id, p.short || p.name])), s = TEAM + JSON.stringify([a, l, nam]);
    if (!force && s === this.sig) return; const alt = this.sig; this.sig = s; try { await this.rpc('spt_termine', { p_owner: this.owner(), p_team: TEAM, p_von: a, p_bis: b, p_liste: l, p_namen: nam }); } catch (e) { this.sig = alt; this.err = e.message || String(e); throw e; } },
  z(id) { return this.d?.zugang.find(z => z.id === id); }, name(z) { return Store.items.has(z?.spieler) ? playerName(z.spieler) : z?.name || '?'; },
};
const spTid = date => 'T' + date, spGid = g => 'G' + (lvGroup(g) ? 'lv:' + g.date : g.id);
// Spieler-IDs, die für den Termin abgesagt haben (nur wer im Kader steht)
const spAb = tid => Sp.d ? Sp.d.ab.filter(x => x.t === tid).map(x => Sp.z(x.z)?.spieler).filter(id => Store.items.has(id)) : [];
// Zahl der Spieler, die laut Plan kommen. '' = Spieler-Seite nicht in Betrieb oder Termin zu weit weg
const spZu = tid => Sp.d && Sp.d.zugang.some(z => Store.items.has(z.spieler)) && Sp.d.termine.some(t => t.id === tid) ? players().length - spAb(tid).length : '';
const spConfBtn = (key, d, dd, date, cls = '') => { if (!spOn() || dd.cancelled || date < D.today() || !trainingPlanned(dd)) return ''; const s = spConfState(dd, date);
  return `<button class="btn ${s === 'ok' ? 'okd' : 'ok'} ${cls}" data-a="tdayConf" data-week="${key}" data-day="${d}">${s === 'ok' ? '✓ Bestätigt' : s === 'neu' ? 'Neu bestätigen' : 'Bestätigen'}</button>`; };
// ── Seite unter dem Wappen ──
const spTag = (l, c) => `<span class="fbt" style="--c:${c}">${esc(l)}</span>`;
const spNum = z => { const p = Store.data(z?.spieler); return `<span class="num" style="background:${p ? tierOf(p.tier).c : '#7b7793'}">${esc(p?.number || '–')}</span>`; };
const spAvg = a => a.length ? (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1).replace('.', ',') : '–';
const spBars = (o, col) => { const e = Object.entries(o).filter(x => x[1]).sort((x, y) => y[1] - x[1]), m = Math.max(1, ...e.map(x => x[1])); return e.length ? `<div class="card">${e.map(([l, v]) => `<div class="dt-row"><span>${esc(l)}</span><span class="dt-bar"><i style="width:${v / m * 100}%;background:${col[l] || '#5a43bd'}"></i></span><b>${v}</b></div>`).join('')}</div>` : ''; };
const spCount = (a, f) => { const o = {}; for (const x of a) for (const l of f(x)) o[l] = (o[l] || 0) + 1; return o; };
const spHero = (cls, d, t, r, k, st = '') => `<div class="card dcard ${cls}" style="cursor:default;${st}"><div class="dc-h"><div class="grow"><small>${d}</small><b>${esc(t)}</b></div><span class="tm">${r}</span></div><div class="dc-b"><div class="kp3">${k.map(([l, v]) => `<div><small>${l}</small><b>${v}</b></div>`).join('')}</div></div></div>`;
const spSort = zs => zs.slice().sort((a, b) => Sp.name(a).localeCompare(Sp.name(b), 'de'));
function spSignale() { if (!Sp.d) return ''; return Sp.d.signal.map(g => `<div class="card sig"><span class="sigi">${icon('chat')}</span><b class="grow">${esc(Sp.name(Sp.z(g.z)))} beschäftigt etwas</b><button class="btn sm" data-a="spSeen" data-id="${esc(g.id)}">Gesehen</button></div>`).join(''); }
function spAntworten() {
  const w = UI.spw || 'T', t = D.today(), zs = spSort(Sp.d.zugang), an = Sp.d.antwort.filter(x => x.art === w);
  let h = spSignale() + `<div class="seg sub4">${[['T', 'Training'], ['G', 'Spiel'], ['H', 'Zu Hause']].map(([k, l]) => `<button class="${w === k ? 'on' : ''}" data-a="spW" data-v="${k}">${l}</button>`).join('')}</div>`;
  const list = w === 'H' ? [...new Set([D.week(D.add(t, -7)).monday || D.fromKey(D.week(D.add(t, -7)).key), ...an.map(x => x.datum)])].map(d => ({ id: 'H' + d, datum: d })) : Sp.d.termine.filter(x => x.art === w && x.vorbei && !x.aus);
  list.sort((a, b) => b.datum.localeCompare(a.datum)); const i = Math.max(0, Math.min((UI.spi || {})[w] || 0, list.length - 1)), T = list[i];
  if (!T) return h + `<div class="empty">Noch keine Rückmeldungen</div>`;
  const by = Object.fromEntries(an.filter(x => x.t === T.id).map(x => [x.z, x.d])), da = Object.values(by), ab = new Set(Sp.d.ab.filter(x => x.t === T.id).map(x => x.z)), wd = d => `${WD[dayIdx(d)]}, ${D.short(d)}`;
  const nav = `<div class="wk7-n spnav"><button class="iconbtn" data-a="spNav" data-d="1" ${i < list.length - 1 ? '' : 'disabled'} aria-label="Früher">${icon('left')}</button><div class="grow"><b>${w === 'H' ? `Woche ${D.short(T.datum)}–${D.short(D.add(T.datum, 6))}` : wd(T.datum)}</b></div><button class="iconbtn" data-a="spNav" data-d="-1" ${i ? '' : 'disabled'} aria-label="Später">${icon('right')}</button></div>`;
  const row = (z, sub, vals) => `<div class="li" style="cursor:default">${spNum(z)}<div class="grow"><div class="t">${esc(Sp.name(z))}</div><div class="s">${sub}</div></div>${vals.map(v => `<b class="fbv ${v ? '' : 'z'}">${v || '–'}</b>`).join('')}</div>`, head = a => `<div class="fbh"><span class="grow"></span>${a.map(x => `<span>${x}</span>`).join('')}</div>`, von = `${da.length}<i class="von"> / ${zs.length - (w === 'H' ? 0 : ab.size)}</i>`, leer = z => ab.has(z.id) ? 'abgesagt' : 'keine Antwort';
  h += nav;
  if (w === 'T') { const tr = trainingOn(T.datum);
    h += spHero('', wd(T.datum), 'Training', von, [['Du', tr?.dd.rating || '–'], ['Spaß', spAvg(da.map(x => x.spass))], ['Anstrengung', spAvg(da.map(x => x.anstr))]]);
    if (da.length) h += sec('Gelernt') + spBars(spCount(da, x => x.gelernt), SP_TH);
    h += sec('Alle Antworten') + `<div class="card list">${head(['Spaß', 'Anstr.'])}${zs.map(z => { const x = by[z.id]; return row(z, x ? x.gelernt.map(l => spTag(l, SP_TH[l])).join('') + esc(x.text) : leer(z), x ? [x.spass, x.anstr] : [0, 0]); }).join('')}</div>`;
  } else if (w === 'G') { const sp = da.filter(x => x.dabei);
    h += spHero('g', wd(T.datum), T.t || 'Spiel', von, [['Mit sich', spAvg(sp.map(x => x.ich))], ['Team', spAvg(da.map(x => x.team))], ['Anstrengung', spAvg(sp.map(x => x.anstr))]]);
    if (sp.length) h += sec('Wochenziele') + spBars(spCount(sp, x => [x.ziel]), SP_TH);
    h += sec('Alle Antworten') + `<div class="card list">${head(['Ich', 'Team', 'Anstr.'])}${zs.map(z => { const x = by[z.id]; return row(z, x ? (x.dabei ? spTag(x.ziel, SP_TH[x.ziel]) : spTag('nicht gespielt', '#7b7793')) + esc(x.text) : leer(z), x ? [x.ich, x.team, x.anstr] : [0, 0, 0]); }).join('')}</div>`;
  } else { const mit = da.filter(x => x.was.some(y => y.l !== 'Nichts')), gz = da.filter(x => x.geklappt);
    h += spHero('e', `Woche ab ${D.short(T.datum)}`, 'Zu Hause', von, [['aktiv', mit.length], ['Ziel geklappt', gz.length ? `${gz.filter(x => x.geklappt === 'Ja').length}<i> / ${gz.length}</i>` : '–'], ['offen', zs.length - da.length]], '--tc:#8a3fc4');
    if (da.length) h += sec('Was gemacht') + spBars(spCount(da, x => x.was.map(y => y.l)), SP_HO);
    h += sec('Alle Antworten') + `<div class="card list">${zs.map(z => { const x = by[z.id]; return `<div class="li" style="cursor:default;align-items:flex-start">${spNum(z)}<div class="grow"><div class="t">${esc(Sp.name(z))}${x?.geklappt ? ` <span class="mute spz">Ziel ${esc(x.ziel_war)}: ${esc(x.geklappt)}</span>` : ''}</div>${x ? x.was.map(y => `<div class="s" style="margin-top:4px">${spTag(y.l, SP_HO[y.l])}${esc(y.t)}</div>`).join('') : '<div class="s">keine Antwort</div>'}</div></div>`; }).join('')}</div>`; }
  if (i === 0 && da.length < zs.length) h += `<button class="btn block" data-a="spErin" data-v="${w}" style="margin-top:12px">Erinnerung für die Gruppe</button>`;
  return h;
}
function spAbsagen() {
  const t = D.today(), up = Sp.d.termine.filter(x => x.datum >= t && x.datum <= D.add(t, 20) && !x.aus).slice(0, 10);
  let h = up.map(T => { const ab = Sp.d.ab.filter(x => x.t === T.id), n = players().length - spAb(T.id).length;
    return `<div class="card dcard ${T.art === 'G' ? 'g' : ''}" data-a="spWer" data-id="${esc(T.id)}"><div class="dc-h"><div class="grow"><small>${WD[dayIdx(T.datum)]}, ${D.short(T.datum)}${T.zeit ? ' · ' + esc(T.zeit) : ''}</small><b>${esc(T.t || 'Training')}</b></div><span class="tm">${n}</span></div><div class="dc-b spab">${ab.map(x => `<span class="pill ${x.s ? 'late' : ''}">${esc(Sp.name(Sp.z(x.z)))}${x.s ? ' · zu spät' : ''}</span>`).join('') || '<span class="mute">Alle dabei</span>'}</div></div>`; }).join('') || '<div class="empty">Keine Termine in den nächsten drei Wochen</div>';
  h += sec('Abwesend', Sp.d.zugang.length ? '<button class="link" data-a="spAbwNeu">+ Eintragen</button>' : '') + `<div class="card list">${Sp.d.abwesend.map(a => `<div class="li" style="cursor:default">${spNum(Sp.z(a.z))}<div class="grow t">${esc(Sp.name(Sp.z(a.z)))}</div><span class="mute">${D.short(a.von)}–${D.short(a.bis)}</span><button class="iconbtn" data-a="spAbwWeg" data-id="${esc(a.id)}" aria-label="Löschen">${icon('trash')}</button></div>`).join('') || '<div class="mute small">Niemand</div>'}</div>`;
  return h;
}
function spZugaenge() {
  const v = spVoll(), zs = Sp.d.zugang, by = Object.fromEntries(zs.map(z => [z.spieler, z])), ps = players(), ohne = ps.filter(p => !by[p.id]), rest = zs.filter(z => !Store.items.has(z.spieler));
  const zl = z => `<div class="s">${esc(z.login)} · ${z.zuletzt ? 'zuletzt ' + relDay(D.iso(new Date(z.zuletzt))) : 'noch nie eingeloggt'}</div>`;
  const row = (z, p) => `<div class="li" ${v && z ? `data-a="spZug" data-id="${esc(z.id)}"` : 'style="cursor:default"'}>${spNum(z || { spieler: p.id })}<div class="grow"><div class="t">${esc(p ? p.short || p.name : z.name)}</div>${z ? zl(z) : '<div class="s">kein Zugang</div>'}</div>${z?.gesperrt ? spTag('gesperrt', '#dc2f2f') : ''}${z ? (v ? icon('chev', 'chev') : '') : v ? `<button class="btn sm" data-a="spNeu" data-id="${esc(p.id)}">Erstellen</button>` : ''}</div>`;
  let h = `<div class="card"><div class="row"><b class="grow">${zs.filter(z => Store.items.has(z.spieler)).length} von ${ps.length} Spielern haben einen Zugang</b><button class="btn sm" data-a="spLink">Link kopieren</button></div></div>`;
  if (v && !by.test) h += `<button class="btn primary block" data-a="spNeu" data-id="test" style="margin-bottom:12px">Testspieler erstellen</button>`;
  if (rest.length) h += sec('Nicht im Kader') + `<div class="card list">${rest.map(z => row(z)).join('')}</div>`;
  h += sec('Kader') + `<div class="card list">${ps.map(p => row(by[p.id], p)).join('')}</div>`;
  if (v) h += `${ohne.length ? `<button class="btn block" data-a="spAlle" style="margin-top:12px">Zugänge für alle ${ohne.length} erstellen</button>` : ''}<button class="btn danger block" data-a="spEnde" style="margin-top:12px">Saisonende: alle Antworten löschen</button>`;
  return h;
}
function viewSpieler(parts) {
  const s = ['absagen', 'zugaenge'].includes(parts[1]) ? parts[1] : 'antworten', out = html => ({ title: 'Spieler-Seite', back: true, html });
  if (!REMOTE) return out('<div class="empty">Im Testmodus ohne Datenbank nicht verfügbar</div>');
  if (!spOn()) return out(spVoll() ? `<div class="card alert"><h3>Einmal einrichten</h3><ol class="ksteps"><li>Tippe auf „SQL kopieren“</li><li>Öffne in Supabase links <b>SQL Editor</b>, füge den Text ein und klicke <b>Run</b>. Fragt Supabase nach, bestätige mit <b>Run this query</b></li><li>Unten steht <b>fertig: true</b>. Dann hier auf „Prüfen“ tippen</li></ol><div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn primary sm" data-a="spSql">SQL kopieren</button><button class="btn sm" data-a="spPruef">Prüfen</button></div><div class="tiny mute" style="margin-top:10px">Legt einen eigenen Bereich für die Spieler an. Deine bisherigen Daten bleiben unberührt.</div></div>` : '<div class="empty">Die Spieler-Seite richtet der Trainer ein</div>');
  setTimeout(() => Sp.load(), 0);
  const seg = `<div class="seg">${[['antworten', 'Antworten'], ['absagen', 'Absagen'], ['zugaenge', 'Zugänge']].map(([k, l]) => `<button class="${s === k ? 'on' : ''}" data-a="open" data-h="#/mehr/spieler/${k}">${l}</button>`).join('')}</div>`;
  const err = Sp.err ? `<div class="warnbox">Gerade nicht aktuell: ${esc(Sp.err)} <button class="link sm" data-a="spNeuLaden">Nochmal</button></div>` : '';
  if (!Sp.d) return out(seg + (err || '<div class="empty">Lädt …</div>'));
  return out(seg + err + (Sp.d.zugang.length || s === 'zugaenge' ? { antworten: spAntworten, absagen: spAbsagen, zugaenge: spZugaenge }[s]() : `<div class="empty">Noch keine Zugänge<br><button class="btn primary" data-a="open" data-h="#/mehr/spieler/zugaenge" style="margin-top:12px">Testspieler erstellen</button></div>`));
}
// ── Trainingsprofil: Absagen, Spaß, Anstrengung, Gelerntes ──
function spProfil(pid) {
  const z = Sp.d?.zugang.find(x => x.spieler === pid); if (!z) return '';
  const P = Sp.prof[z.id]; if (!P || Date.now() - P.at > 60000) { if (!P?.l) { Sp.prof[z.id] = { ...(P || {}), l: true, at: P?.at || 0 }; Sp.rpc('spt_spieler', { p_owner: Sp.owner(), p_zugang: z.id }).then(x => { Sp.prof[z.id] = { ...x, at: Date.now() }; const el = $('#spprof'); if (el && el.dataset.id === pid) el.innerHTML = spProfilIn(Sp.prof[z.id]); }, () => { Sp.prof[z.id] = { at: 0 }; }); } }
  return `<div id="spprof" data-id="${esc(pid)}">${P?.antwort ? spProfilIn(P) : ''}</div>`;
}
function spProfilIn(P) {
  const T = P.antwort.filter(x => x.art === 'T'), G = P.antwort.filter(x => x.art === 'G' && x.d.dabei), H = P.antwort.filter(x => x.art === 'H'), sp = P.ab.filter(x => x.s).length, tx = P.antwort.filter(x => x.d.text).slice(0, 6);
  if (!P.antwort.length && !P.ab.length) return sec('Seine Rückmeldungen') + '<div class="card mute">Noch keine</div>';
  return sec('Seine Rückmeldungen') + `<div class="card"><div class="kp3 soft"><div><small>Spaß</small><b>${spAvg(T.map(x => x.d.spass))}</b></div><div><small>Anstrengung</small><b>${spAvg(T.map(x => x.d.anstr))}</b></div><div><small>Abgesagt</small><b>${P.ab.length}${sp ? `<i> · ${sp} zu spät</i>` : ''}</b></div></div></div>`
    + (T.length ? `<div class="sub">Gelernt</div>${spBars(spCount(T, x => x.d.gelernt), SP_TH)}` : '') + (G.length ? `<div class="sub">Wochenziele</div>${spBars(spCount(G, x => [x.d.ziel]), SP_TH)}` : '') + (H.length ? `<div class="sub">Zu Hause</div>${spBars(spCount(H, x => x.d.was.map(y => y.l)), SP_HO)}` : '')
    + (tx.length ? `<div class="sub">Zuletzt geschrieben</div><div class="card list">${tx.map(x => `<div class="li" style="cursor:default"><div class="grow"><div class="t" style="white-space:normal">${esc(x.d.text)}</div><div class="s">${D.short(x.datum)} · ${x.art === 'T' ? 'Training' : 'Spiel'}</div></div></div>`).join('')}</div>` : '');
}
// ── Zugänge ──
const SP_W = 'anker apfel birne blitz boje brise delfin dino drache eiche falke feder fuchs funke garten gipfel hafen hammer hecht hirsch igel insel kaktus kiesel komet koala krone kugel lachs lampe luchs mango marder mond muschel nebel otter palme panda pinsel planet puma rabe rakete regen robbe rubin sattel segel sonne stern storch tiger tonne turm vulkan wal welle wiese wolke wolf zange zebra zimt'.split(' ');
const spRnd = n => { const a = new Uint32Array(1), m = Math.floor(4294967296 / n) * n; do crypto.getRandomValues(a); while (a[0] >= m); return a[0] % n; };
const spPw = () => [0, 0, 0].map(() => SP_W[spRnd(SP_W.length)]).join('-') + '-' + (10 + spRnd(90));
const spLogin = n => (norm(n).replace(/ /g, '').slice(0, 14) || 'spieler') + (10 + spRnd(90));
const spText = x => `Hallo ${x.name}, das ist dein Zugang zur ${TEAMS[TEAM]}-Seite:\n${spUrl()}\n\nBenutzername: ${x.login}\nPasswort: ${x.pw}\n\nLeg dir die Seite auf den Startbildschirm. Gib dein Passwort nicht weiter.`;
async function spMake(pid, login) {
  const p = Store.data(pid), name = pid === 'test' ? 'Testspieler' : p.short || p.name, pw = spPw();
  for (let i = 0; i < 8; i++) { const l = login || (pid === 'test' ? 'test' + (100 + spRnd(900)) : spLogin(name)), r = await Sp.rpc('spt_zugang', { p_owner: Sp.owner(), p_team: TEAM, p_spieler: pid, p_name: name, p_login: l, p_pw: pw }); if (!r.fehler) return { name, login: l, pw }; if (r.fehler !== 'vergeben' || login) throw new Error('Das hat nicht geklappt'); }
  throw new Error('Kein freier Benutzername');
}
const spZeig = list => { UI.spneu = list; Sheet.open(list.length === 1 ? 'Zugang für ' + list[0].name : 'Neue Zugänge', `<div class="warnbox">Das Passwort siehst du nur jetzt. Schick es dem Spieler direkt.</div>${list.map((x, i) => `<div class="card"><div class="row"><div class="grow"><b>${esc(x.name)}</b><div class="spcred">${esc(x.login)}<br>${esc(x.pw)}</div></div><button class="btn sm primary" data-a="spSend" data-i="${i}">Teilen</button></div></div>`).join('')}`, '<button class="btn" data-a="spZu">Fertig</button>'); };
async function spDo(fn, msg) { try { const r = await fn(); if (r && r.fehler) throw new Error('Bitte Eingaben prüfen'); await Sp.load(true); render(); if (msg) toast(msg); return true; } catch (e) { toast('Nicht gespeichert: ' + (e.message || e), 3500); return false; } }
const spId = el => ({ p_owner: Sp.owner(), p_zugang: el.dataset.id });
Object.assign(window.AX, {
  spSql: async () => { try { await navigator.clipboard.writeText(SP_SQL); toast('SQL kopiert'); } catch (_) { textSheet('SQL für Supabase', SP_SQL); } },
  spPruef: async () => { toast('Wird geprüft …'); try { await Sp.rpc('spt_laden', { p_owner: Sp.owner(), p_team: TEAM, p_von: D.today() }); } catch (e) { return toast(/find the function|PGRST202|404/i.test(e.message + e.code) ? 'Noch nicht gefunden. Lief das SQL durch?' : 'Fehler: ' + e.message, 4000); }
    if (!Store.put('setting:spieler', 'setting', { ...(Store.data('setting:spieler') || {}), on: true })) return; try { await Sp.push(true); } catch (_) { } await Sp.load(true); location.hash = '#/mehr/spieler/zugaenge'; render(); toast('Die Spieler-Seite läuft'); },
  spNeuLaden: () => { Sp.push(true).catch(() => { }); Sp.load(true); },
  spW: el => { UI.spw = el.dataset.v; render(); }, spNav: el => { const w = UI.spw || 'T'; UI.spi = { ...(UI.spi || {}), [w]: Math.max(0, ((UI.spi || {})[w] || 0) + +el.dataset.d) }; render(); },
  spSeen: el => spDo(() => Sp.rpc('spt_gesehen', { p_owner: Sp.owner(), p_id: el.dataset.id })),
  spErin: el => textSheet('Erinnerung', `Jungs, bitte tragt noch kurz eure Rückmeldung ein (${{ T: 'Training', G: 'Spiel', H: 'letzte Woche zu Hause' }[el.dataset.v]}). Dauert eine Minute:\n${spUrl()}`),
  spLink: async () => { try { await navigator.clipboard.writeText(spUrl()); toast('Link kopiert'); } catch (_) { textSheet('Link', spUrl()); } },
  spNeu: async el => { const pid = el.dataset.id; if (pid !== 'test' && !confirm('Echten Zugang erstellen? Erst wenn Verein und Eltern einverstanden sind.')) return; el.disabled = true; try { const x = await spMake(pid); await Sp.load(true); render(); spZeig([x]); } catch (e) { toast(e.message || String(e), 3500); render(); } },
  spAlle: async () => { const l = players().filter(p => !Sp.d.zugang.some(z => z.spieler === p.id)); if (!l.length || !confirm(`${l.length} Zugänge erstellen? Erst wenn Verein und Eltern einverstanden sind. Danach musst du jedem seinen Zugang schicken.`)) return; const out = []; try { for (const p of l) { toast(`${out.length + 1} von ${l.length} …`); out.push(await spMake(p.id)); } } catch (e) { toast(e.message || String(e), 3500); } await Sp.load(true); render(); if (out.length) spZeig(out); },
  spSend: el => shareText(spText(UI.spneu[+el.dataset.i])), spZu: async () => { UI.spneu = null; await Sheet.close(); },
  spZug: el => { const z = Sp.z(el.dataset.id); if (!z) return; const b = (a, l, c = '') => `<button class="btn block ${c}" data-a="${a}" data-id="${esc(z.id)}" style="margin-top:10px">${l}</button>`; Sheet.open(Sp.name(z), `<div class="card"><div class="mute">Benutzername</div><b class="spcred">${esc(z.login)}</b></div>${b('spPwNeu', 'Neues Passwort')}${b('spLock', z.gesperrt ? 'Zugang öffnen' : 'Zugang sperren')}${b('spWeg', 'Zugang und alle Antworten löschen', 'danger')}`); },
  spPwNeu: async el => { const z = Sp.z(el.dataset.id); if (!z || !confirm(`Neues Passwort für ${Sp.name(z)}? Das alte geht dann nicht mehr.`)) return; try { const x = await spMake(z.spieler, z.login); await Sp.load(true); spZeig([x]); } catch (e) { toast(e.message || String(e), 3500); } },
  spLock: async el => { const z = Sp.z(el.dataset.id); if (!z) return; await Sheet.close(); spDo(() => Sp.rpc('spt_sperren', { ...spId(el), p_zu: !z.gesperrt }), z.gesperrt ? 'Zugang geöffnet' : 'Zugang gesperrt'); },
  spWeg: async el => { const z = Sp.z(el.dataset.id); if (!z || !confirm(`Zugang von ${Sp.name(z)} mit allen Antworten und Absagen endgültig löschen?`)) return; await Sheet.close(); spDo(() => Sp.rpc('spt_weg', spId(el)), 'Gelöscht'); },
  spEnde: () => { if (confirm('Alle Antworten und vergangenen Absagen dieser Mannschaft endgültig löschen? Die Zugänge bleiben.')) spDo(() => Sp.rpc('spt_saisonende', { p_owner: Sp.owner(), p_team: TEAM }), 'Alle Antworten gelöscht').then(() => { Sp.prof = {}; Sp.push(true).catch(() => { }); }); },
  spWer: el => { const T = Sp.d.termine.find(x => x.id === el.dataset.id); if (!T) return; const ab = new Set(Sp.d.ab.filter(x => x.t === T.id).map(x => x.z)); Sheet.open(`${T.t || 'Training'} · ${D.short(T.datum)}`, `<div class="att-sub">Wer fehlt? <small>antippen zum Ändern</small></div><div class="att-chips">${spSort(Sp.d.zugang).map(z => `<button class="attc ${ab.has(z.id) ? 'on' : ''}" data-a="spWerTog" data-id="${esc(z.id)}" data-t="${esc(T.id)}" data-v="${ab.has(z.id) ? '' : 1}">${esc(Sp.name(z))}</button>`).join('')}</div>`); },
  spWerTog: async el => { const t = el.dataset.t; el.disabled = true; if (await spDo(() => Sp.rpc('spt_absage', { ...spId(el), p_termin: t, p_ab: !!el.dataset.v }))) window.AX.spWer({ dataset: { id: t } }); },
  spAbwNeu: () => openForm({ title: 'Abwesend', value: { von: D.today(), bis: D.today() }, saveLabel: 'Eintragen', fields: [{ k: 'z', l: 'Spieler', t: 'select', opts: spSort(Sp.d.zugang).map(z => [z.id, Sp.name(z)]) }, [{ k: 'von', l: 'Von', t: 'date' }, { k: 'bis', l: 'Bis', t: 'date' }]],
    onSave: async v => { if (!v.z || !v.von || !v.bis || v.bis < v.von) return toast('Bitte Spieler und Zeitraum wählen'); await Sheet.close(); spDo(() => Sp.rpc('spt_abwesend', { p_owner: Sp.owner(), p_zugang: v.z, p_von: v.von, p_bis: v.bis }), 'Eingetragen'); } }),
  spAbwWeg: el => { if (confirm('Abwesenheit löschen?')) spDo(() => Sp.rpc('spt_abwesend_weg', { p_owner: Sp.owner(), p_id: el.dataset.id })); },
  // Training bestätigen: erst dann sehen die Spieler die Übungen. Nochmal tippen nimmt es zurück, nach Änderungen wird neu bestätigt
  tdayConf: el => { const { week: k, day: d } = el.dataset, dd = ((weekData(k).days || {})[d]) || {}, date = D.add(D.fromKey(k), +d - 1), s = spConfState(dd, date); setDay(k, +d, { conf: s === 'ok' ? null : { d: date, plan: spPlan(dd) } }); render(); toast(s === 'ok' ? 'Zurückgenommen: die Spieler sehen keine Übungen' : 'Bestätigt: die Spieler sehen die Übungen'); Sp.push().catch(() => toast('Noch nicht bei den Spielern: keine Verbindung')); },
});
