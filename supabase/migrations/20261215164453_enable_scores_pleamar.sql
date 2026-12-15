do $$
begin
  update public.games
  set scores_enabled = true, max_score = 10300
  where id = 'pleamar';
  if not found then raise exception 'GAME_NOT_FOUND'; end if;
end;
$$;
