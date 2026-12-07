-- controles_tactiles
do $$
declare n int;
begin
  update public.games
  set controls = 'TECLADO / TÁCTIL'
  where id in ('asteroides', 'bloque-buster', 'caida', 'serpentina');
  get diagnostics n = row_count;
  if n <> 4 then raise exception 'GAMES_NOT_FOUND'; end if;
end;
$$;
