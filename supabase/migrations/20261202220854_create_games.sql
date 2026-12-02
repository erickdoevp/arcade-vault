create table public.games (
  id text primary key check (id ~ '^[a-z0-9-]+$'),
  title text not null,
  short text not null,
  long text not null,
  cat text not null check (cat in ('ARCADE', 'PUZZLE', 'SHOOTER', 'VERSUS')),
  cover text not null,
  color text not null check (color in ('cyan', 'magenta', 'green', 'yellow')),
  controls text not null default 'TECLADO / TÁCTIL',
  sort_order integer not null unique,
  scores_enabled boolean not null default false,
  max_score integer check (max_score > 0),
  check (not scores_enabled or max_score is not null)
);

alter table public.games enable row level security;

revoke all on public.games from anon, authenticated;
grant select on public.games to anon, authenticated;

create policy "games_select_public" on public.games
  for select to anon, authenticated using (true);

insert into public.games (sort_order, id, title, short, long, cat, cover, color) values
  (1, 'asteroides', 'ASTEROIDES', 'Rompe asteroides y sobrevive en el vacío.', 'Gira, propulsa y dispara en un espacio sin bordes: lo que sale por un lado vuelve por el otro. Cada asteroide grande se parte en trozos más rápidos. Atrapa el rombo 3x para lanzar disparos triples.', 'SHOOTER', 'cover-asteroides', 'cyan'),
  (2, 'bloque-buster', 'BLOQUE BUSTER', 'Rebota la pelota y destruye muros de neón.', 'Pilota una nave-paleta y rebota un núcleo de plasma para pulverizar muros de bloques cromáticos. Cada nivel reorganiza la grilla en patrones imposibles. ¿Hasta dónde llegará tu racha?', 'ARCADE', 'cover-bricks', 'cyan'),
  (3, 'caida', 'CAÍDA', 'Encaja las piezas antes de que el techo te aplaste.', 'Piezas geométricas descienden desde la oscuridad. Rótalas, encástralas y limpia líneas para sobrevivir. La velocidad aumenta sin piedad cada 10 líneas.', 'PUZZLE', 'cover-tetro', 'magenta'),
  (4, 'serpentina', 'SERPENTINA', 'Crece sin morder tu propia cola.', 'Una serpiente de luz recorre la grilla buscando núcleos magenta. Cada bocado la alarga y la hace más veloz. Un movimiento en falso y se devora a sí misma.', 'ARCADE', 'cover-snake', 'green'),
  (5, 'gloton', 'GLOTÓN', 'Devora puntos y escapa de los fantasmas.', 'Un círculo glotón patrulla un laberinto coleccionando puntos luminosos. Cuatro espectros lo persiguen, pero cada cierto tiempo aparece una píldora que invierte los papeles.', 'ARCADE', 'cover-glot', 'yellow'),
  (6, 'invasores', 'INVASORES', 'Defiende el planeta de filas alienígenas.', 'Olas de pixeles hostiles descienden formación tras formación. Mueve tu cañón en horizontal y abre fuego con precisión, antes de que toquen la superficie.', 'SHOOTER', 'cover-invaders', 'green'),
  (7, 'rocas', 'ROCAS', 'Pulveriza asteroides en gravedad cero.', 'Tu nave triangular flota en vacío absoluto. Dispara y rota para dividir rocas en fragmentos cada vez más pequeños. Cuidado con los OVNIs en el horizonte.', 'SHOOTER', 'cover-rocas', 'yellow'),
  (8, 'ranaria', 'RANARIA', 'Cruza la autopista de pixeles.', 'Salta entre carriles de coches a toda velocidad y troncos a la deriva en el río. Llega a los nenúfares antes de que se acabe el tiempo.', 'ARCADE', 'cover-rana', 'green'),
  (9, 'duelo-pixel', 'DUELO PIXEL', 'Dos paletas. Una pelota. Reflejos máximos.', 'El duelo más puro: dos paletas verticales se enfrentan por rebotar una pelota luminosa. Modo solitario contra la CPU o partida local a dos jugadores.', 'VERSUS', 'cover-duelo', 'cyan');

update public.games
set controls = 'TECLADO', scores_enabled = true, max_score = 1000000
where id = 'asteroides';
