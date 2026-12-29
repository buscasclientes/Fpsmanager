-- Borrar la cuenta online (derecho de supresión, RGPD art. 17). Lo pide el propio jugador desde el juego.
-- Se borra el usuario de auth y, en cascada, su perfil, su club, sus denuncias, su código de recuperación,
-- su participación en ligas y los partidos de su club (como un equipo retirado: sus resultados se anulan).
-- Las ligas que creó y tienen más equipos pasan a otro miembro para que los demás puedan seguir jugando.
create or replace function public.online_delete_account() returns json
language plpgsql security definer set search_path = public as $$
declare u uuid := public._uid(); c uuid := public._my_club(); l record; heir uuid;
begin
  for l in select id from public.leagues where owner = u for update loop
    select cl.owner into heir from public.league_members m join public.clubs cl on cl.id = m.club_id
      where m.league_id = l.id and cl.owner <> u order by m.joined_at limit 1;
    if heir is not null then update public.leagues set owner = heir where id = l.id; end if;
  end loop;
  delete from public.recovery_tries where by_user = u;
  delete from auth.users where id = u;   -- cascada: profiles, clubs, league_members, league_matches, reports, recovery, ligas sin heredero
  return json_build_object('ok', true, 'club', c);
end $$;

revoke all on function public.online_delete_account() from public, anon;
grant execute on function public.online_delete_account() to authenticated;
