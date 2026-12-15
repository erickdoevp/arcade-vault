insert into public.games
  (id, title, short, long, cat, cover, color, controls, sort_order)
select
  'pleamar',
  'PLEAMAR',
  'Tú eres la marea: guía los barcos entre las rocas.',
  'Sube y baja el mar para que los barcos crucen los pasos de roca. Todos flotan a la misma altura, así que salvar a uno puede hundir a otro. Recoge botellas brillantes y completa 8 niveles.',
  'ARCADE', 'cover-pleamar', 'cyan', 'TECLADO', max(sort_order) + 1
from public.games;
