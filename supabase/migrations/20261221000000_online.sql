-- FPSManager online: cuentas anónimas con nick, club subido, ligas con jornadas a hora fija (Europe/Madrid).
-- Los clientes solo LEEN las tablas (columnas públicas) y escriben a través de funciones SECURITY DEFINER.
-- Los partidos los juega tools/online_runner.js (GitHub Actions) con la clave secreta: online_due() + online_apply_result().

create extension if not exists pgcrypto;

-- ------------------------------------------------------------------ tablas
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  nick text not null check (char_length(nick) between 2 and 20),
  created_at timestamptz not null default now()
);

create table if not exists public.clubs (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null unique references auth.users on delete cascade,
  name text not null,
  tag text not null,
  color text not null,
  card jsonb not null,           -- alineación + tácticas por mapa: privada (solo la lee el servidor)
  avg int not null,
  rating int not null default 1000,
  played int not null default 0,
  won int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.leagues (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  owner uuid not null references auth.users on delete cascade,
  is_public boolean not null default false,
  max_teams int not null default 8 check (max_teams between 2 and 12),
  hour int not null default 22 check (hour between 0 and 23),
  status text not null default 'open' check (status in ('open', 'running', 'done')),
  start_day date,
  created_at timestamptz not null default now()
);

create table if not exists public.league_members (
  league_id uuid not null references public.leagues on delete cascade,
  club_id uuid not null references public.clubs on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (league_id, club_id)
);
create index if not exists league_members_club on public.league_members (club_id);

create table if not exists public.league_matches (
  id bigint generated always as identity primary key,
  league_id uuid not null references public.leagues on delete cascade,
  md int not null,
  home uuid not null references public.clubs on delete cascade,
  away uuid not null references public.clubs on delete cascade,
  map text not null,
  seed bigint not null,
  at timestamptz not null,
  score_h int,
  score_a int,
  card_h jsonb,                  -- alineación y táctica con las que se jugó (para ver el partido)
  card_a jsonb,
  played_at timestamptz,
  note text
);
create index if not exists league_matches_due on public.league_matches (at) where played_at is null;
create index if not exists league_matches_league on public.league_matches (league_id, md);

-- ------------------------------------------------------------------ permisos: lectura pública de columnas no sensibles, escritura solo por funciones
alter table public.profiles enable row level security;
alter table public.clubs enable row level security;
alter table public.leagues enable row level security;
alter table public.league_members enable row level security;
alter table public.league_matches enable row level security;

revoke all on public.profiles, public.clubs, public.leagues, public.league_members, public.league_matches from anon, authenticated;
grant select on public.profiles, public.leagues, public.league_members, public.league_matches to anon, authenticated;
grant select (id, owner, name, tag, color, avg, rating, played, won, created_at, updated_at) on public.clubs to anon, authenticated;

drop policy if exists read_all on public.profiles;       create policy read_all on public.profiles for select using (true);
drop policy if exists read_all on public.clubs;          create policy read_all on public.clubs for select using (true);
drop policy if exists read_all on public.leagues;        create policy read_all on public.leagues for select using (true);
drop policy if exists read_all on public.league_members; create policy read_all on public.league_members for select using (true);
drop policy if exists read_all on public.league_matches; create policy read_all on public.league_matches for select using (true);

-- ------------------------------------------------------------------ utilidades
create or replace function public._uid() returns uuid language plpgsql stable as $$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'Necesitas entrar en el modo online' using errcode = 'P0001'; end if;
  return u;
end $$;

create or replace function public._clean_txt(t text, n int) returns text language sql immutable as $$
  select left(btrim(regexp_replace(regexp_replace(coalesce(t, ''), '[^0-9A-Za-zÀ-ÖØ-öø-ÿ _.,()·:+\-]', '', 'g'), '\s+', ' ', 'g')), n)
$$;

create or replace function public._my_club() returns uuid language sql stable security definer set search_path = public as $$
  select id from public.clubs where owner = auth.uid()
$$;

-- ------------------------------------------------------------------ perfil
create or replace function public.online_hello(p_nick text) returns json
language plpgsql security definer set search_path = public as $$
declare u uuid := public._uid(); n text := public._clean_txt(p_nick, 20);
begin
  if char_length(n) < 2 then raise exception 'El nick necesita al menos 2 letras' using errcode = 'P0001'; end if;
  insert into public.profiles (id, nick) values (u, n) on conflict (id) do update set nick = excluded.nick;
  return json_build_object('id', u, 'nick', n, 'club', public._my_club());
end $$;

-- ------------------------------------------------------------------ subir el club (tarjeta de share.js + tácticas por mapa en tcm)
-- Comprobaciones de plausibilidad: 5 jugadores con 8 skills entre 10 y 1100 (×10), tamaño acotado,
-- media inicial ≤ 60 y, después, como mucho +3 de media por día real desde la última subida.
create or replace function public.online_save_club(p_card jsonb) returns json
language plpgsql security definer set search_path = public as $$
declare
  u uuid := public._uid(); old public.clubs; pl jsonb; s jsonb; v numeric; tot numeric := 0; cnt int := 0; a int; cap int; days numeric;
  nm text; tg text; co text;
begin
  if not exists (select 1 from public.profiles where id = u) then raise exception 'Elige antes un nick' using errcode = 'P0001'; end if;
  if p_card is null or jsonb_typeof(p_card) <> 'object' or jsonb_typeof(p_card->'p') <> 'array' or jsonb_array_length(p_card->'p') <> 5 then
    raise exception 'Tu alineación necesita 5 jugadores' using errcode = 'P0001'; end if;
  if pg_column_size(p_card) > 120000 then raise exception 'El club ocupa demasiado' using errcode = 'P0001'; end if;
  for pl in select * from jsonb_array_elements(p_card->'p') loop
    if jsonb_typeof(pl->'s') <> 'array' or jsonb_array_length(pl->'s') <> 8 then raise exception 'Jugador no válido' using errcode = 'P0001'; end if;
    for s in select * from jsonb_array_elements(pl->'s') loop
      if jsonb_typeof(s) <> 'number' then raise exception 'Jugador no válido' using errcode = 'P0001'; end if;
      v := (s #>> '{}')::numeric;
      if v < 10 or v > 1100 then raise exception 'Valores fuera de rango' using errcode = 'P0001'; end if;
      tot := tot + v; cnt := cnt + 1;
    end loop;
  end loop;
  a := round(tot / cnt / 10);
  select * into old from public.clubs where owner = u;
  if old.id is null then cap := 60;
  else
    days := greatest(0, extract(epoch from (now() - old.updated_at)) / 86400.0);
    cap := old.avg + greatest(3, ceil(3 * days)::int);
  end if;
  if a > cap then raise exception 'Tu equipo ha mejorado demasiado deprisa para el modo online (media %, máximo ahora %)', a, cap using errcode = 'P0001'; end if;
  nm := coalesce(nullif(public._clean_txt(p_card->>'n', 22), ''), 'Clan');
  tg := coalesce(nullif(upper(regexp_replace(coalesce(p_card->>'g', ''), '[^0-9A-Za-z]', '', 'g')), ''), 'CLAN');
  tg := left(tg, 5);
  co := case when coalesce(p_card->>'c', '') ~ '^#[0-9a-fA-F]{6}$' then p_card->>'c' else '#888888' end;
  if old.id is null then
    insert into public.clubs (owner, name, tag, color, card, avg) values (u, nm, tg, co, p_card, a) returning * into old;
  else
    update public.clubs set name = nm, tag = tg, color = co, card = p_card, avg = a, updated_at = now() where id = old.id returning * into old;
  end if;
  return json_build_object('club', old.id, 'avg', a);
end $$;

-- ------------------------------------------------------------------ ligas
create or replace function public._new_code() returns text language plpgsql volatile as $$
declare c text; abc text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; i int;
begin
  loop
    c := '';
    for i in 1..6 loop c := c || substr(abc, 1 + floor(random() * length(abc))::int, 1); end loop;
    exit when not exists (select 1 from public.leagues where code = c);
  end loop;
  return c;
end $$;

create or replace function public.online_create_league(p_name text, p_public boolean default false, p_max int default 8) returns json
language plpgsql security definer set search_path = public as $$
declare u uuid := public._uid(); c uuid := public._my_club(); l public.leagues; n text := public._clean_txt(p_name, 30);
begin
  if c is null then raise exception 'Sube antes tu club' using errcode = 'P0001'; end if;
  if (select count(*) from public.leagues where owner = u and status <> 'done') >= 3 then raise exception 'Ya tienes 3 ligas abiertas' using errcode = 'P0001'; end if;
  if (select count(*) from public.league_members m join public.leagues g on g.id = m.league_id where m.club_id = c and g.status <> 'done') >= 3 then
    raise exception 'Ya juegas 3 ligas a la vez' using errcode = 'P0001'; end if;
  if char_length(n) < 2 then n := 'Liga de amigos'; end if;
  insert into public.leagues (code, name, owner, is_public, max_teams) values (public._new_code(), n, u, coalesce(p_public, false), greatest(2, least(12, coalesce(p_max, 8)))) returning * into l;
  insert into public.league_members (league_id, club_id) values (l.id, c);
  return json_build_object('id', l.id, 'code', l.code);
end $$;

-- calendario: liga a doble vuelta (método del círculo), una jornada por día a la hora de la liga (hora de Madrid), empieza mañana
create or replace function public._start_league(p_league uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  l public.leagues; ids uuid[]; n int; rounds int; r int; i int; h uuid; a uuid; d date; arr uuid[]; tmp uuid; md int;
  maps text[] := array['dust2', 'borgo', 'deposito']; moff int := floor(random() * 3)::int;
begin
  select * into l from public.leagues where id = p_league for update;
  if l.status <> 'open' then return; end if;
  select array_agg(club_id order by random()) into ids from public.league_members where league_id = p_league;
  n := coalesce(array_length(ids, 1), 0);
  if n < 2 then raise exception 'Hacen falta al menos 2 clubes' using errcode = 'P0001'; end if;
  if n % 2 = 1 then ids := ids || array[null::uuid]; n := n + 1; end if; -- descansa quien juega contra null
  rounds := n - 1;
  d := (now() at time zone 'Europe/Madrid')::date + 1;
  arr := ids;
  for r in 0..rounds - 1 loop
    for i in 1..n / 2 loop
      h := arr[i]; a := arr[n + 1 - i];
      if h is not null and a is not null then
        if r % 2 = 1 then tmp := h; h := a; a := tmp; end if;
        md := r + 1;
        insert into public.league_matches (league_id, md, home, away, map, seed, at)
          values (p_league, md, h, a, maps[1 + (md + moff) % 3], floor(random() * 4294967295)::bigint, ((d + (md - 1)) + make_time(l.hour, 0, 0)) at time zone 'Europe/Madrid');
        md := r + 1 + rounds; -- vuelta: campos cambiados
        insert into public.league_matches (league_id, md, home, away, map, seed, at)
          values (p_league, md, a, h, maps[1 + (md + moff) % 3], floor(random() * 4294967295)::bigint, ((d + (md - 1)) + make_time(l.hour, 0, 0)) at time zone 'Europe/Madrid');
      end if;
    end loop;
    -- rotar todos menos el primero
    arr := array[arr[1], arr[n]] || arr[2:n - 1];
  end loop;
  update public.leagues set status = 'running', start_day = d where id = p_league;
end $$;
revoke all on function public._start_league(uuid) from public, anon, authenticated;

create or replace function public.online_join(p_code text) returns json
language plpgsql security definer set search_path = public as $$
declare u uuid := public._uid(); c uuid := public._my_club(); l public.leagues; cnt int;
begin
  if c is null then raise exception 'Sube antes tu club' using errcode = 'P0001'; end if;
  select * into l from public.leagues where code = upper(btrim(coalesce(p_code, ''))) for update;
  if l.id is null then raise exception 'No existe ninguna liga con ese código' using errcode = 'P0001'; end if;
  if exists (select 1 from public.league_members where league_id = l.id and club_id = c) then return json_build_object('id', l.id, 'code', l.code); end if;
  if l.status <> 'open' then raise exception 'Esa liga ya ha empezado' using errcode = 'P0001'; end if;
  if (select count(*) from public.league_members m join public.leagues g on g.id = m.league_id where m.club_id = c and g.status <> 'done') >= 3 then
    raise exception 'Ya juegas 3 ligas a la vez' using errcode = 'P0001'; end if;
  select count(*) into cnt from public.league_members where league_id = l.id;
  if cnt >= l.max_teams then raise exception 'La liga está completa' using errcode = 'P0001'; end if;
  insert into public.league_members (league_id, club_id) values (l.id, c);
  if l.is_public and cnt + 1 >= l.max_teams then perform public._start_league(l.id); end if;
  return json_build_object('id', l.id, 'code', l.code);
end $$;

-- liga rápida: te mete en una liga pública abierta con hueco (la más llena) o crea una nueva
create or replace function public.online_quick() returns json
language plpgsql security definer set search_path = public as $$
declare c uuid := public._my_club(); lid uuid; code text;
begin
  if c is null then raise exception 'Sube antes tu club' using errcode = 'P0001'; end if;
  select g.id, g.code into lid, code from public.leagues g
    where g.is_public and g.status = 'open'
      and not exists (select 1 from public.league_members m where m.league_id = g.id and m.club_id = c)
      and (select count(*) from public.league_members m where m.league_id = g.id) < g.max_teams
    order by (select count(*) from public.league_members m where m.league_id = g.id) desc, g.created_at
    limit 1;
  if lid is null then return public.online_create_league('Liga abierta', true, 8); end if;
  return public.online_join(code);
end $$;

create or replace function public.online_start(p_league uuid) returns json
language plpgsql security definer set search_path = public as $$
declare u uuid := public._uid();
begin
  if not exists (select 1 from public.leagues where id = p_league and owner = u) then raise exception 'Solo quien creó la liga puede empezarla' using errcode = 'P0001'; end if;
  perform public._start_league(p_league);
  return json_build_object('ok', true);
end $$;

create or replace function public.online_leave(p_league uuid) returns json
language plpgsql security definer set search_path = public as $$
declare u uuid := public._uid(); c uuid := public._my_club(); l public.leagues;
begin
  select * into l from public.leagues where id = p_league for update;
  if l.id is null then return json_build_object('ok', true); end if;
  if l.status <> 'open' then raise exception 'La liga ya ha empezado: tu equipo jugará hasta el final' using errcode = 'P0001'; end if;
  if l.owner = u then delete from public.leagues where id = p_league; -- quien la creó la cierra
  else delete from public.league_members where league_id = p_league and club_id = c; end if;
  return json_build_object('ok', true);
end $$;

-- ------------------------------------------------------------------ servidor de partidos (solo service_role)
-- ligas públicas abiertas más de 24 h con 4 o más clubes: empiezan solas
create or replace function public.online_autostart() returns int
language plpgsql security definer set search_path = public as $$
declare g record; k int := 0;
begin
  for g in select l.id from public.leagues l where l.is_public and l.status = 'open' and l.created_at < now() - interval '24 hours'
      and (select count(*) from public.league_members m where m.league_id = l.id) >= 4 loop
    perform public._start_league(g.id); k := k + 1;
  end loop;
  return k;
end $$;

-- partidos que ya tocan, con las tarjetas actuales de los dos clubes
create or replace function public.online_due(p_limit int default 30) returns table (id bigint, map text, seed bigint, card_h jsonb, card_a jsonb)
language sql security definer set search_path = public as $$
  select x.id, x.map, x.seed, h.card, a.card
  from public.league_matches x join public.clubs h on h.id = x.home join public.clubs a on a.id = x.away
  where x.played_at is null and x.at <= now()
  order by x.at, x.id limit greatest(1, least(100, p_limit))
$$;

-- guarda el resultado, actualiza el ELO y cierra la liga si ya no quedan partidos
create or replace function public.online_apply_result(p_id bigint, p_sh int, p_sa int, p_card_h jsonb, p_card_a jsonb, p_note text default null) returns json
language plpgsql security definer set search_path = public as $$
declare x public.league_matches; rh int; ra int; e numeric; k int := 32; res numeric; dh int;
begin
  select * into x from public.league_matches where id = p_id for update;
  if x.id is null or x.played_at is not null then return json_build_object('ok', false); end if;
  update public.league_matches set score_h = p_sh, score_a = p_sa, card_h = p_card_h, card_a = p_card_a, played_at = now(), note = left(p_note, 120) where id = p_id;
  select rating into rh from public.clubs where id = x.home;
  select rating into ra from public.clubs where id = x.away;
  e := 1 / (1 + power(10, (ra - rh) / 400.0));
  res := case when p_sh > p_sa then 1 when p_sh < p_sa then 0 else 0.5 end;
  dh := round(k * (res - e));
  update public.clubs set rating = rating + dh, played = played + 1, won = won + (case when p_sh > p_sa then 1 else 0 end) where id = x.home;
  update public.clubs set rating = rating - dh, played = played + 1, won = won + (case when p_sa > p_sh then 1 else 0 end) where id = x.away;
  if not exists (select 1 from public.league_matches where league_id = x.league_id and played_at is null) then
    update public.leagues set status = 'done' where id = x.league_id;
  end if;
  return json_build_object('ok', true, 'elo', dh);
end $$;

-- ------------------------------------------------------------------ quién puede llamar a qué
revoke all on function public.online_hello(text), public.online_save_club(jsonb), public.online_create_league(text, boolean, int),
  public.online_join(text), public.online_quick(), public.online_start(uuid), public.online_leave(uuid) from public, anon;
grant execute on function public.online_hello(text), public.online_save_club(jsonb), public.online_create_league(text, boolean, int),
  public.online_join(text), public.online_quick(), public.online_start(uuid), public.online_leave(uuid) to authenticated;
revoke all on function public.online_autostart(), public.online_due(int), public.online_apply_result(bigint, int, int, jsonb, jsonb, text) from public, anon, authenticated;
grant execute on function public.online_autostart(), public.online_due(int), public.online_apply_result(bigint, int, int, jsonb, jsonb, text) to service_role;
revoke all on function public._my_club(), public._new_code(), public._clean_txt(text, int), public._uid() from public, anon, authenticated;
