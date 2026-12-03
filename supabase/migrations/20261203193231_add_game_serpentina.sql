do $$
begin
  update public.games
  set
    long = 'Una serpiente de luz recorre la grilla buscando frutas. Cada una la alarga y cada cinco la hacen más veloz. Atrapa la carambola antes de que desaparezca y no toques las paredes ni tu propia cola.',
    controls = 'TECLADO'
  where id = 'serpentina';
  if not found then raise exception 'GAME_NOT_FOUND'; end if;
end;
$$;
