do $$
begin
  update public.games
  set
    long = 'Mueve la paleta y rebota la pelota para romper muros de neón. El punto del golpe decide hacia dónde sale. Supera 5 niveles, cada uno más rápido, y guarda tus vidas: al ganar, cada una vale 500 puntos.',
    controls = 'TECLADO'
  where id = 'bloque-buster';
  if not found then raise exception 'GAME_NOT_FOUND'; end if;
end;
$$;
