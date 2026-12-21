-- FPSManager online, 2.ª parte: código de recuperación (llevar el club a otro dispositivo) y moderación de nombres.

-- ------------------------------------------------------------------ moderación: lista de palabras vetadas
-- tokens: palabras cortas o ambiguas que solo cuentan como palabra entera (así «computadora» no cae por «puta»).
-- raíces: trozos largos e inequívocos que cuentan aunque vayan pegados a otras letras.
create or replace function public._norm_name(t text) returns text language sql immutable as $$
  select regexp_replace(regexp_replace(
    translate(lower(coalesce(t, '')),
      'áàâäãåéèêëíìîïóòôöõúùûüñç013457@$!|',
      'aaaaaaeeeeiiiiooooouuuuncoieastasil'),
    '[^a-z]+', ' ', 'g'), '([a-z])\1+', '\1', 'g')
$$;

create or replace function public._bad_name(t text) returns boolean language plpgsql immutable as $$
declare
  n text := public._norm_name(t);
  glued text := replace(n, ' ', '');
  toks text[] := array[
    'puta','puto','putas','putos','pta','zorra','zorras','guarra','perra','marica','maricas','mierda','coño','cono','polla','pollas','verga','vergas',
    'pene','culo','culos','follar','folla','follo','joder','jodete','cabron','cabrona','cabrones','gilipollas','gilipolla','subnormal','retrasado','mongolo',
    'imbecil','imbeciles','capullo','pajero','pajera','paja','chupamela','chupala','mamon','mamona','malparido','hijueputa','hp','hdp',
    'sudaca','sudacas','panchito','negrata','maricon','bollera','travelo','tortillera','nazi','nazis','facha',
    'hitler','sieg','heil','sex','sexo','porno','porn','anal','tetas','teta','chocho','fuck','fucker','fucking','shit','bitch',
    'bitches','cunt','dick','cock','pussy','whore','slut','fag','fags','faggot','nigga','nigger','retard','rape','rapist','violador','violar','cum','penis',
    'merde','salope','pute','connard','conasse','encule','nique','pede','scheisse','hure','fotze','schwuchtel','wichser','arschloch','cazzo','stronzo',
    'troia','puttana','vaffanculo','caralho','foda','viado','buceta','kurwa','pedofilo','pedo','pederasta'
  ];
  roots text[] := array[
    'hijodeputa','hijaputa','hijoputa','putamadre','tumadre','tuputamadre','mecago','maricon','gilipol','subnormal','malparid','follador','chupapija',
    'chupapolla','comepolla','mamaguevo','sieghe','hitler','holocaust','nigga','faggot','fuck','retarded','pornhub','onlyfans',
    'pedofil','pederast','violador','terroris','yihad','jihad','kukluxklan','whitepower','arschloch','vaffancul','enculer','puttan','fotze','kurwa'
  ];
  w text; nt text[]; nr text[];
begin
  if n = '' then return false; end if;
  -- la lista pasa por la misma normalización (letras repetidas, acentos) que el nombre
  select array_agg(btrim(public._norm_name(x))) into nt from unnest(toks) x;
  select array_agg(replace(public._norm_name(x), ' ', '')) into nr from unnest(roots) x;
  foreach w in array string_to_array(btrim(n), ' ') loop
    if w = any(nt) then return true; end if;
  end loop;
  foreach w in array nr loop
    if position(w in glued) > 0 then return true; end if;
  end loop;
  return false;
end $$;

-- nombre neutro para clubes con nombre vetado o denunciado
create or replace function public._neutral_name() returns text language sql volatile as $$
  select 'Clan ' || (100 + floor(random() * 900)::int)::text
$$;

-- ------------------------------------------------------------------ denuncias
create table if not exists public.reports (
  id bigint generated always as identity primary key,
  club_id uuid not null references public.clubs on delete cascade,
  by_user uuid not null references auth.users on delete cascade,
  reason text,
  created_at timestamptz not null default now(),
  unique (club_id, by_user)
);
alter table public.reports enable row level security;
revoke all on public.reports from anon, authenticated;
alter table public.clubs add column if not exists renamed boolean not null default false; -- renombrado por moderación: ya no se cambia desde el juego

create or replace function public.online_report(p_club uuid, p_reason text default null) returns json
language plpgsql security definer set search_path = public as $$
declare u uuid := public._uid(); k int;
begin
  if not exists (select 1 from public.clubs where id = p_club) then raise exception 'Ese club ya no existe' using errcode = 'P0001'; end if;
  if (select count(*) from public.reports where by_user = u and created_at > now() - interval '1 day') >= 10 then
    raise exception 'Has enviado muchas denuncias hoy' using errcode = 'P0001'; end if;
  insert into public.reports (club_id, by_user, reason) values (p_club, u, left(public._clean_txt(p_reason, 80), 80)) on conflict do nothing;
  select count(*) into k from public.reports where club_id = p_club;
  if k >= 3 then -- con 3 denuncias de cuentas distintas el nombre pasa a ser neutro
    update public.clubs set name = public._neutral_name(), tag = 'CLAN', renamed = true where id = p_club and not renamed;
    update public.profiles set nick = 'Mánager ' || (100 + floor(random() * 900)::int)::text where id = (select owner from public.clubs where id = p_club) and public._bad_name(nick);
  end if;
  return json_build_object('ok', true);
end $$;

-- ------------------------------------------------------------------ nick y liga: se rechazan los nombres vetados
create or replace function public.online_hello(p_nick text) returns json
language plpgsql security definer set search_path = public as $$
declare u uuid := public._uid(); n text := public._clean_txt(p_nick, 20);
begin
  if char_length(n) < 2 then raise exception 'El nick necesita al menos 2 letras' using errcode = 'P0001'; end if;
  if public._bad_name(n) then raise exception 'Ese nick no está permitido: elige otro' using errcode = 'P0001'; end if;
  insert into public.profiles (id, nick) values (u, n) on conflict (id) do update set nick = excluded.nick;
  return json_build_object('id', u, 'nick', n, 'club', public._my_club());
end $$;

create or replace function public.online_create_league(p_name text, p_public boolean default false, p_max int default 8) returns json
language plpgsql security definer set search_path = public as $$
declare u uuid := public._uid(); c uuid := public._my_club(); l public.leagues; n text := public._clean_txt(p_name, 30);
begin
  if c is null then raise exception 'Sube antes tu club' using errcode = 'P0001'; end if;
  if public._bad_name(n) then raise exception 'Ese nombre de liga no está permitido' using errcode = 'P0001'; end if;
  if (select count(*) from public.leagues where owner = u and status <> 'done') >= 3 then raise exception 'Ya tienes 3 ligas abiertas' using errcode = 'P0001'; end if;
  if (select count(*) from public.league_members m join public.leagues g on g.id = m.league_id where m.club_id = c and g.status <> 'done') >= 3 then
    raise exception 'Ya juegas 3 ligas a la vez' using errcode = 'P0001'; end if;
  if char_length(n) < 2 then n := 'Liga de amigos'; end if;
  insert into public.leagues (code, name, owner, is_public, max_teams) values (public._new_code(), n, u, coalesce(p_public, false), greatest(2, least(12, coalesce(p_max, 8)))) returning * into l;
  insert into public.league_members (league_id, club_id) values (l.id, c);
  return json_build_object('id', l.id, 'code', l.code);
end $$;

-- club: un nombre vetado no bloquea el modo online, se sustituye por uno neutro (y si moderación lo renombró, se mantiene)
create or replace function public.online_save_club(p_card jsonb) returns json
language plpgsql security definer set search_path = public as $$
declare
  u uuid := public._uid(); old public.clubs; pl jsonb; s jsonb; v numeric; tot numeric := 0; cnt int := 0; a int; cap int; days numeric;
  nm text; tg text; co text; fixed boolean := false;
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
  tg := left(coalesce(nullif(upper(regexp_replace(coalesce(p_card->>'g', ''), '[^0-9A-Za-z]', '', 'g')), ''), 'CLAN'), 5);
  co := case when coalesce(p_card->>'c', '') ~ '^#[0-9a-fA-F]{6}$' then p_card->>'c' else '#888888' end;
  if old.renamed then nm := old.name; tg := old.tag;
  elsif public._bad_name(nm) or public._bad_name(tg) then nm := coalesce(case when old.id is not null and not public._bad_name(old.name) then old.name end, public._neutral_name()); tg := 'CLAN'; fixed := true; end if;
  -- los nombres de los jugadores se ven en los partidos: los vetados se sustituyen
  p_card := jsonb_set(p_card, '{p}', (select jsonb_agg(case when public._bad_name(x->>'n') then jsonb_set(x, '{n}', to_jsonb('jugador' || i::text)) else x end order by i)
                                     from jsonb_array_elements(p_card->'p') with ordinality as t(x, i)));
  p_card := jsonb_set(jsonb_set(p_card, '{n}', to_jsonb(nm)), '{g}', to_jsonb(tg));
  if old.id is null then
    insert into public.clubs (owner, name, tag, color, card, avg) values (u, nm, tg, co, p_card, a) returning * into old;
  else
    update public.clubs set name = nm, tag = tg, color = co, card = p_card, avg = a, updated_at = now() where id = old.id returning * into old;
  end if;
  return json_build_object('club', old.id, 'avg', a, 'name', nm, 'renamed', fixed or old.renamed);
end $$;

-- ------------------------------------------------------------------ código de recuperación
create table if not exists public.recovery (
  owner uuid primary key references auth.users on delete cascade,
  code_hash text not null unique,
  created_at timestamptz not null default now()
);
alter table public.recovery enable row level security;
revoke all on public.recovery from anon, authenticated;
create table if not exists public.recovery_tries (
  by_user uuid not null,
  at timestamptz not null default now()
);
alter table public.recovery_tries enable row level security;
revoke all on public.recovery_tries from anon, authenticated;

create or replace function public._code_hash(c text) returns text language sql immutable set search_path = public, extensions as $$
  select encode(extensions.digest(upper(regexp_replace(coalesce(c, ''), '[^0-9A-Za-z]', '', 'g')), 'sha256'), 'hex')
$$;

-- genera (o regenera) el código: el anterior deja de valer. Se devuelve una sola vez; el juego lo guarda en el dispositivo.
create or replace function public.online_new_code() returns json
language plpgsql security definer set search_path = public as $$
declare u uuid := public._uid(); abc text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; c text := ''; i int; b bytea := extensions.gen_random_bytes(16);
begin
  if public._my_club() is null then raise exception 'Sube antes tu club' using errcode = 'P0001'; end if;
  for i in 0..15 loop c := c || substr(abc, 1 + (get_byte(b, i) % 32), 1); end loop;
  insert into public.recovery (owner, code_hash) values (u, public._code_hash(c))
    on conflict (owner) do update set code_hash = excluded.code_hash, created_at = now();
  return json_build_object('code', substr(c, 1, 4) || '-' || substr(c, 5, 4) || '-' || substr(c, 9, 4) || '-' || substr(c, 13, 4));
end $$;

-- recuperar: la cuenta nueva de este dispositivo se queda con el perfil, el club y las ligas de la cuenta del código.
-- Como mucho 10 intentos por hora y cuenta. La cuenta vieja deja de tener club (su sesión en el otro dispositivo ya no sirve).
create or replace function public.online_recover(p_code text) returns json
language plpgsql security definer set search_path = public as $$
declare u uuid := public._uid(); r public.recovery; old uuid; c uuid; nk text;
begin
  if (select count(*) from public.recovery_tries where by_user = u and at > now() - interval '1 hour') >= 10 then
    raise exception 'Demasiados intentos: prueba dentro de una hora' using errcode = 'P0001'; end if;
  insert into public.recovery_tries (by_user) values (u);
  select * into r from public.recovery where code_hash = public._code_hash(p_code);
  if r.owner is null then raise exception 'Ese código no es válido' using errcode = 'P0001'; end if;
  old := r.owner;
  if old = u then return json_build_object('club', public._my_club()); end if;
  if exists (select 1 from public.clubs where owner = u) then
    raise exception 'Este dispositivo ya tiene otro club online' using errcode = 'P0001'; end if;
  select nick into nk from public.profiles where id = old;
  delete from public.profiles where id = u;
  insert into public.profiles (id, nick) values (u, coalesce(nk, 'Mánager'));
  update public.clubs set owner = u where owner = old returning id into c;
  update public.leagues set owner = u where owner = old;
  update public.reports set by_user = u where by_user = old;
  update public.recovery set owner = u where owner = old;
  delete from public.profiles where id = old;
  delete from public.recovery_tries where by_user = u;
  return json_build_object('club', c, 'nick', nk);
end $$;

revoke all on function public.online_report(uuid, text), public.online_new_code(), public.online_recover(text) from public, anon;
grant execute on function public.online_report(uuid, text), public.online_new_code(), public.online_recover(text) to authenticated;
revoke all on function public._norm_name(text), public._bad_name(text), public._neutral_name(), public._code_hash(text) from public, anon, authenticated;
