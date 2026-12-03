do $$
begin
  update public.games
  set scores_enabled = true, max_score = 8920
  where id = 'serpentina';
  if not found then raise exception 'GAME_NOT_FOUND'; end if;
end;
$$;
