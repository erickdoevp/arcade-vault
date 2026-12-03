do $$
begin
  update public.games
  set scores_enabled = true, max_score = 3000000
  where id = 'caida';
  if not found then raise exception 'GAME_NOT_FOUND'; end if;
end;
$$;
