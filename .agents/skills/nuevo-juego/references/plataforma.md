# Guía del catálogo y del leaderboard

## Qué ya funciona

`scores`, `check_score`, `leaderboard` y `game_stats` sirven para cualquier juego. La ficha, el Salón y la biblioteca leen de ahí. No crees tablas, vistas ni funciones por juego.

Un juego necesita:

1. Su fila en `games`.
2. Una portada en `app/globals.css`.
3. Su motor y su jugador.
4. Su id conectado en la ruta de jugar.
5. El ranking activado al final.

## Por qué el ranking se activa al final

Un juego sin motor usa la simulación, que suma puntos sola. Si se activa antes, cualquiera puede guardar puntos falsos.

El proyecto usa una sola base de datos remota. Un cambio hecho desde local también llega a la web publicada. Por eso hay dos migraciones:

| Migración | Cuándo |
| --- | --- |
| `add_game_{id}`: crea o cambia la fila, con ranking apagado | Cuando existe la portada |
| `enable_scores_{id}`: pone el máximo y activa el ranking | Tras probar el motor y, si hay web publicada, tras desplegarlo |

Un juego nuevo aparece en la web publicada tras renovarse la caché, aunque aún no esté su código. Antes de aplicar cada migración, di qué cambiará y espera la confirmación del usuario. Si hay web publicada, recomienda desplegar antes el código y la portada.

## Migración 1: catálogo

Usa el orden real de la base de datos. `cat` y `color` solo aceptan:

- `ARCADE`, `PUZZLE`, `SHOOTER`, `VERSUS`.
- `cyan`, `magenta`, `green`, `yellow`.

El id usa minúsculas, números y guiones. No cambia después.

Juego nuevo, al final:

```sql
insert into public.games
  (id, title, short, long, cat, cover, color, controls, sort_order)
select
  '{id}', '{TÍTULO}', '{frase corta}', '{descripción}',
  '{CATEGORÍA}', 'cover-{id}', '{color}', 'TECLADO / TÁCTIL', max(sort_order) + 1
from public.games;
```

Para ponerlo en otra posición, primero haz hueco en dos pasos. `sort_order` no admite repetidos, y sumar 1 directamente puede fallar:

```sql
update public.games set sort_order = sort_order + 1000 where sort_order >= {posición};
update public.games set sort_order = sort_order - 999 where sort_order >= 1000;
```

Después inserta con `sort_order = {posición}`. Todo va en la misma migración.

Juego simulado que pasa a ser real:

```sql
update public.games
set short = '{frase}', long = '{descripción}', controls = 'TECLADO / TÁCTIL'
where id = '{id}';
```

Conserva su id, portada y posición salvo que la spec diga lo contrario.

## Migración 2: ranking

```sql
do $$
begin
  update public.games
  set scores_enabled = true, max_score = {máximo}
  where id = '{id}';
  if not found then raise exception 'GAME_NOT_FOUND'; end if;
end;
$$;
```

Para apagarlo si algo va mal, crea otra migración con `scores_enabled = false`. Las marcas se conservan. Nunca las borres sin permiso.

### Elegir el máximo

`max_score` es obligatorio y entero. Calcula una partida excelente y deja margen: puntos por minuto × minutos razonables × 2 o 3. Si el juego tiene final, usa el máximo posible. Escribe la cuenta en la spec.

El ranking acepta puntos de 1 al máximo y ordena de mayor a menor. Si importa el tiempo, conviértelo en puntos con una fórmula. Si de verdad debe ganar el tiempo menor, hace falta otra spec.

El servidor no comprueba la partida. El ranking no sirve para dar premios.

## Aplicar por MCP

1. Mirar tablas y migraciones existentes.
2. Pedir confirmación y usar `apply_migration`.
3. Leer la versión real con `list_migrations`.
4. Guardar el mismo SQL en `supabase/migrations/{versión}_{nombre}.sql`.
5. Comprobar la fila y los avisos de seguridad con `get_advisors`.

Si solo cambian filas, no hace falta generar tipos. Las pruebas de SQL van en una transacción que termina en `rollback`.

El catálogo tarda cerca de una hora en renovarse. En local, si ves datos viejos, para el servidor, borra solo `.next/` y vuelve a compilar. Un juego nuevo requiere compilar de nuevo.

## Portada

- Clase `cover-{id}` en `app/globals.css`, hecha con CSS o SVG en línea.
- Usa los colores de la plataforma y `/frontend-design`.
- Debe distinguirse en miniatura, a 375 px y en la ficha.

## Pruebas

Usa Playwright y guarda las capturas en `.playwright-screenshots/`, a 1440 y 375 px. Comprueba el juego nuevo, ASTEROIDES y un juego simulado. No guardes marcas falsas en la web sin permiso.
