do $$
begin
  update public.games
  set scores_enabled = true, max_score = 3580
  where id = 'bloque-buster';
  if not found then raise exception 'GAME_NOT_FOUND'; end if;
end;
$$;
