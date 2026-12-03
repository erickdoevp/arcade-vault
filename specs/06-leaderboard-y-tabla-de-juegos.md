# SPEC 06 — Leaderboard real y tabla de juegos

> **Estado:** Implementada
> **Depende de:** SPEC 01, SPEC 02, SPEC 04, SPEC 05
> **Fecha:** 2026-12-02
> **Objetivo:** Guardar el catálogo y las puntuaciones en Supabase para mostrar rankings reales, empezando por ASTEROIDES.

---

## Por qué existe esta spec

Hoy los rankings son inventados y `GUARDAR PUNTUACIÓN` no guarda nada. Ya hay cuentas reales (SPEC 04) y un juego real (SPEC 05), así que se pueden guardar marcas de verdad.

Al 2026-12-02, Supabase solo tiene la tabla `profiles`.

---

## Alcance

**Entra:**

- **Tabla `games`:** los 9 juegos pasan del código a Supabase.
- **Tabla `scores`:** guarda cada puntuación enviada.
- **Guardar con el botón**, solo con cuenta y solo en ASTEROIDES.
- **Invitados:** pueden jugar. Al final ven que deben iniciar sesión antes de jugar para guardar.
- **Ranking:** muestra solo la mejor marca de cada jugador.
- **Límites:** máximo 1.000.000 de puntos y 10 segundos entre envíos.
- **Datos reales** en la ficha, el Salón de la Fama y la biblioteca.
- **Portada:** los 6 juegos de la portada salen de la tabla. Lo demás no cambia.
- **Los otros 8 juegos:** siguen siendo simulados, sin guardar. Su ranking dice `PRONTO`.

**Fuera de alcance (para specs futuras):**

- `ÚLTIMAS PUNTUACIONES` y `TOP JUGADORES · HOY` de la portada.
- Rankings en tiempo real.
- Comprobar en el servidor que la partida fue real.
- Conservar los puntos de un invitado que inicia sesión.
- Rankings por día, semana o de todos los juegos juntos.
- Contar todas las partidas jugadas.
- Panel para editar juegos o borrar marcas.
- Nuevos juegos jugables y tests automatizados.

---

## Modelo de datos

### Tablas

```sql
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

create table public.scores (
  id uuid primary key, -- lo crea el navegador: uno por partida terminada
  game_id text not null references public.games (id),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  score integer not null check (score > 0),
  created_at timestamptz not null default now()
);

create index scores_best_idx on public.scores (game_id, user_id, score desc, created_at);
create index scores_user_idx on public.scores (user_id, created_at desc);
```

- La migración inserta los 9 juegos con los textos y el orden actuales. `sort_order` va del 1 al 9.
- ASTEROIDES lleva `controls = 'TECLADO'`, `scores_enabled = true` y `max_score = 1000000`.
- No se guardan `best` ni `plays`: eran inventados.

### Permisos

```sql
alter table public.games enable row level security;
alter table public.scores enable row level security;

revoke all on public.games, public.scores from anon, authenticated;
grant select on public.games, public.scores to anon, authenticated;
grant insert (id, game_id, score) on public.scores to authenticated;

create policy "games_select_public" on public.games
  for select to anon, authenticated using (true);
create policy "scores_select_public" on public.scores
  for select to anon, authenticated using (true);
create policy "scores_insert_own" on public.scores
  for insert to authenticated with check (user_id = (select auth.uid()));
```

- Cualquiera puede **leer** juegos y marcas.
- Un jugador solo puede **añadir** marcas propias. No elige el jugador ni la fecha.
- Nadie puede cambiar ni borrar marcas o juegos desde la app.

### Límites

```sql
create function public.check_score()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  limit_score integer;
begin
  select g.max_score into limit_score
  from public.games g
  where g.id = new.game_id and g.scores_enabled;

  if not found then raise exception 'SCORES_CLOSED'; end if;
  if new.score > limit_score then raise exception 'SCORE_TOO_HIGH'; end if;

  -- Los envíos del mismo jugador pasan de uno en uno.
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));

  if exists (
    select 1 from public.scores s
    where s.user_id = new.user_id
      and s.created_at > now() - interval '10 seconds'
  ) then
    raise exception 'SCORE_COOLDOWN';
  end if;

  return new;
end;
$$;

revoke execute on function public.check_score() from public, anon, authenticated;

create trigger check_score_before_insert
  before insert on public.scores
  for each row execute function public.check_score();
```

La espera de 10 segundos cuenta para todos los juegos de un mismo jugador.

### Vistas

```sql
create view public.leaderboard with (security_invoker = true) as
select
  b.game_id, b.user_id, p.username, b.score, b.created_at,
  row_number() over (
    partition by b.game_id order by b.score desc, b.created_at, b.id
  ) as rank
from (
  select distinct on (game_id, user_id) id, game_id, user_id, score, created_at
  from public.scores
  order by game_id, user_id, score desc, created_at, id
) b
join public.profiles p on p.id = b.user_id;

create view public.game_stats with (security_invoker = true) as
select game_id, max(score) as best, count(*) as total
from public.scores
group by game_id;

revoke all on public.leaderboard, public.game_stats from anon, authenticated;
grant select on public.leaderboard, public.game_stats to anon, authenticated;
```

Si dos jugadores empatan, gana quien hizo la marca primero.

### Datos en la app

```ts
// lib/games.ts — conserva Category, CategoryFilter, NeonColor y CATS
export type Game = {
  id: string;
  title: string;
  short: string;
  long: string;
  cat: Category;
  cover: string;
  color: NeonColor;
  controls: string;
  scoresEnabled: boolean;
};

// lib/catalog.ts — solo servidor. Lanzan un error si Supabase falla.
export function getGames(): Promise<Game[]>; // en caché, cacheLife("hours")
export function getGame(id: string): Promise<Game | undefined>; // usa getGames()
export type GameStats = { best: number; total: number };
export function getGameStats(): Promise<Record<string, GameStats>>; // sin caché

// lib/scores.ts — navegador
export type ScoreRow = {
  rank: number;
  userId: string;
  name: string;
  score: number;
  createdAt: string;
};
export function fetchLeaderboard(
  gameId: string,
  limit: number,
): Promise<ScoreRow[]>;
export function fetchMyBest(
  gameId: string,
  userId: string,
): Promise<ScoreRow | null>;
export function submitScore(input: {
  id: string;
  gameId: string;
  score: number;
}): Promise<{ ok: true } | { ok: false; detail: string }>;
```

Desaparecen `GAMES`, `seededScores`, la lista de jugadores inventados y los campos `best` y `plays`.

---

## Cómo se leen los datos

| Dato                     | Dónde se lee | Cuándo se actualiza                   |
| ------------------------ | ------------ | ------------------------------------- |
| Catálogo                 | Servidor     | Cada hora, aproximadamente            |
| Mejor marca y total      | Servidor     | Al abrir o recargar                   |
| Ranking y tu mejor marca | Navegador    | Al abrir, recargar o cambiar de juego |

- El catálogo se lee dentro de `<Suspense>`, después de `await connection()`. Así, un fallo no queda fijo en la página.
- La caché no puede usar cookies. Por eso el catálogo usa una conexión pública sin sesión.
- El error se captura fuera de la función en caché. Un fallo no se guarda.
- `generateStaticParams` de la ficha y de la partida lee los ids de Supabase al compilar. Sin Supabase, `npm run build` falla.

---

## Pantallas y mensajes

### Ventana de fin

El campo del nombre desaparece. Se usa el nombre de la cuenta.

| Situación                    | Qué se ve                                                                                                   |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Juego sin puntuaciones       | `RANKING: PRONTO`. Sin botón de guardar.                                                                    |
| 0 puntos en ASTEROIDES       | `SIN PUNTOS QUE GUARDAR`. Sin botón de guardar.                                                             |
| Aún no se sabe si hay sesión | `GUARDAR PUNTUACIÓN` desactivado.                                                                           |
| Invitado                     | `INICIA SESIÓN ANTES DE JUGAR PARA GUARDAR TUS PUNTOS`, `ESTA MARCA NO SE GUARDARÁ` y un enlace a `/login`. |
| Con sesión                   | Nombre del jugador y `GUARDAR PUNTUACIÓN`.                                                                  |
| Enviando                     | Botón desactivado con `GUARDANDO…`.                                                                         |
| Guardada                     | `▸ PUNTUACIÓN GUARDADA_`. No se puede enviar otra vez.                                                      |
| Error                        | Mensaje magenta con `role="alert"`. El botón sigue ahí para reintentar.                                     |

Las filas se comprueban en ese orden. `JUGAR DE NUEVO` y `VOLVER AL VAULT` siempre funcionan.

Errores al guardar:

| Causa                | Texto                                       |
| -------------------- | ------------------------------------------- |
| `SCORE_COOLDOWN`     | `ESPERA 10 SEGUNDOS Y REINTENTA`            |
| `SCORE_TOO_HIGH`     | `PUNTUACIÓN NO VÁLIDA`                      |
| `SCORES_CLOSED`      | `ESTE JUEGO AÚN NO GUARDA PUNTUACIONES`     |
| Sesión caducada      | `TU SESIÓN CADUCÓ. INICIA SESIÓN DE NUEVO.` |
| Cualquier otro fallo | `NO SE PUDO GUARDAR. INTÉNTALO DE NUEVO.`   |

El id de la partida se crea al abrir la ventana y no cambia al reintentar. Si ese id ya está guardado (error `23505`), se muestra `PUNTUACIÓN GUARDADA`. Así, un corte de red no duplica la marca.

### Rankings

| Situación              | Ficha (10 filas) y Salón (12 filas)           |
| ---------------------- | --------------------------------------------- |
| Cargando               | Filas grises animadas.                        |
| Con marcas             | Puesto, jugador, puntos y fecha `dd/mm/aaaa`. |
| Sin marcas             | `AÚN NO HAY MARCAS. ¡SÉ EL PRIMERO!`          |
| Juego sin puntuaciones | `PRONTO`. No se consulta el ranking.          |
| Error                  | `NO SE PUDO CARGAR` y botón `REINTENTAR`.     |

- **Podio del Salón:** si hay 1 o 2 marcas, los puestos libres muestran `---`. Sin marcas, no hay podio.
- **Tu mejor marca, en el Salón:** sale bajo la tabla con tu puesto real, aunque no estés entre los 12. Sin marca dice `AÚN NO TIENES MARCA EN {JUEGO}`. Los invitados y los juegos sin puntuaciones no muestran esta fila.
- **Cambio rápido de pestaña:** una respuesta atrasada no reemplaza el ranking de la pestaña actual.

### Catálogo y datos del juego

- **Biblioteca:** `MEJOR PUNTUACIÓN` muestra la mejor marca real, o `—` si no hay.
- **Ficha:** `Partidas` pasa a llamarse `Marcas` y cuenta las puntuaciones guardadas. Sin marcas muestra `0`; `Mejor global` muestra `—`.
- **Fallan solo estos datos:** ambos muestran `—`. La página y el botón de jugar siguen funcionando.
- **Falla el catálogo:** en su lugar sale `NO SE PUDO CARGAR` con `REINTENTAR`. En la portada solo cambia el bloque de juegos. En el Salón se conserva el título.
- **Id que no existe:** sigue saliendo la página de «no encontrado».

---

## Archivos

**Nuevos:**

- `supabase/migrations/<versión>_create_games.sql`: tabla `games`, permisos y 9 juegos.
- `supabase/migrations/<versión>_create_scores.sql`: tabla `scores`, límites y vistas.
- `lib/supabase/public.ts`: conexión sin sesión, para el catálogo y los datos públicos.
- `lib/catalog.ts`: lee el catálogo y los datos de cada juego.
- `lib/scores.ts`: lee rankings, guarda marcas y traduce los errores.
- `components/use-leaderboard.ts`: carga, error y reintento del ranking.
- `components/load-error.tsx`: `NO SE PUDO CARGAR` y `REINTENTAR`.

**Modificados:**

- `lib/games.ts`: solo tipos y categorías.
- `lib/supabase/database.types.ts`: tipos generados de nuevo.
- `app/games/page.tsx`, `app/page.tsx`, `app/hall-of-fame/page.tsx`, `app/games/[id]/page.tsx` y `app/games/[id]/play/page.tsx`: leen de Supabase.
- `components/library.tsx`, `components/home.tsx` y `components/hall-of-fame.tsx`: reciben los juegos por props.
- `components/game-card.tsx`: mejor marca real.
- `components/leaderboard.tsx`: ranking real.
- `components/game-over-modal.tsx`: guardado real y estados nuevos.
- `components/asteroids-player.tsx` y `components/game-player.tsx`: pasan el juego a la ventana y quitan el nombre editable.
- `README.md`: tablas nuevas y efecto de que falte Supabase.

---

## Plan de implementación

1. **Tabla de juegos.** Revisar las tablas existentes. Aplicar el SQL de `games` por MCP, guardarlo en el repo con la versión de `list_migrations` y generar los tipos. Comprobar: 9 filas y ningún aviso de seguridad nuevo.
2. **Catálogo.** Leer las guías de `use cache`, `cacheLife` y `connection` en `node_modules/next/dist/docs/`. Crear `lib/supabase/public.ts`, `lib/catalog.ts` y `load-error.tsx`. Pasar todas las páginas al catálogo nuevo. Conservar por ahora los rankings inventados; la mejor marca y el total muestran `—`. Comprobar: los 9 juegos salen en el mismo orden y `npm run build` pasa.
3. **Tabla de puntuaciones.** Aplicar y guardar el SQL de `scores`, límites y vistas. Generar los tipos. Comprobar permisos y límites con consultas de prueba dentro de una transacción que se deshace.
4. **Guardar.** Crear `submitScore` y cambiar la ventana de fin y los dos jugadores. Usar `/frontend-design` para los estados. Comprobar: una marca de ASTEROIDES llega a `scores`.
5. **Ranking de la ficha.** Crear las lecturas y `use-leaderboard.ts`, y conectar `Leaderboard`. Comprobar: la marca guardada aparece.
6. **Salón de la Fama.** Conectar tabla, podio y tu mejor marca. Usar `/frontend-design` para los estados vacíos. Borrar `seededScores` y los jugadores inventados.
7. **Datos del juego.** Conectar `getGameStats` a la biblioteca y la ficha.
8. **Cierre.** Actualizar `README.md`, hacer capturas a 1440 px y 375 px en `.playwright-screenshots/`, y ejecutar `npm run lint` y `npm run build`.

---

## Criterios de aceptación

**Base de datos**

- [x] Los dos SQL del repo coinciden con las migraciones aplicadas.
- [x] `games` tiene 9 filas y solo `asteroides` tiene `scores_enabled = true`.
- [x] Supabase no muestra avisos de seguridad sobre las tablas, vistas y función nuevas.
- [x] Con la clave pública y sin sesión se pueden leer `games`, `scores`, `leaderboard` y `game_stats`.
- [x] Sin sesión no se puede guardar una marca.
- [x] Con sesión no se puede enviar `user_id` ni `created_at`, ni cambiar o borrar marcas o juegos.
- [x] Se rechazan 0 puntos, 1.000.001 puntos y cualquier marca de `caida`; se acepta 1.000.000.
- [x] Un segundo envío antes de 10 segundos se rechaza, también si los dos llegan a la vez.
- [x] Con dos marcas del mismo jugador, `leaderboard` muestra solo la mayor.
- [x] Con dos jugadores empatados, queda primero quien hizo la marca antes.

**Guardar**

- [x] Con sesión, `GUARDAR PUNTUACIÓN` crea una sola fila con los puntos de la barra.
- [x] Mientras guarda, el botón está desactivado y dice `GUARDANDO…`.
- [x] Sin red aparece el error; al volver la red, el botón guarda la marca.
- [x] Si se guardó pero se perdió la respuesta, reintentar pasados 10 segundos muestra `PUNTUACIÓN GUARDADA` y no duplica la fila.
- [x] Guardar dos partidas en menos de 10 segundos muestra `ESPERA 10 SEGUNDOS Y REINTENTA`.
- [x] Un invitado ve el aviso y el enlace a `/login`, sin botón de guardar.
- [x] Terminar ASTEROIDES con 0 puntos muestra `SIN PUNTOS QUE GUARDAR`.
- [x] Terminar CAÍDA muestra `RANKING: PRONTO` y no envía nada a `scores`.
- [x] La ventana de fin no tiene campo de nombre.

**Pantallas**

- [x] Tras guardar, la marca aparece al abrir la ficha y el Salón.
- [x] Sin marcas, ambos muestran `AÚN NO HAY MARCAS. ¡SÉ EL PRIMERO!`.
- [x] CAÍDA muestra `PRONTO` en la ficha y el Salón.
- [x] El podio con una sola marca muestra `---` en los otros dos puestos.
- [x] El Salón muestra la mejor marca y el puesto real del jugador conectado.
- [x] Cambiar rápido de pestaña nunca muestra el ranking de otro juego.
- [x] La biblioteca y la ficha muestran la mejor marca real; la ficha, también el total.
- [x] La portada muestra los 6 primeros juegos y sus demás bloques no cambian.
- [x] Buscar y filtrar en la biblioteca funciona como antes.
- [x] `/games/no-existe` muestra la página de «no encontrado».
- [x] Si falla el ranking, sale `NO SE PUDO CARGAR` y `REINTENTAR` lo carga al volver Supabase.
- [x] Si falla el catálogo y no hay copia en caché, pasa lo mismo en biblioteca, ficha, partida, Salón y bloque de juegos de la portada.
- [x] Cambiar un título en Supabase se ve en la web tras renovarse la caché.

**General**

- [x] `npm run build` y `npm run lint` terminan sin errores.
- [x] Sin las variables de Supabase, `npm run build` falla con un error, porque no puede leer los juegos.
- [x] `seededScores` y `GAMES` no aparecen en `app`, `components` ni `lib`.
- [x] La consola no muestra errores ni avisos de hidratación en el uso normal.
- [x] A 375 px no hay scroll horizontal en la ficha, el Salón ni la ventana de fin.

---

## Decisiones

- **Sí:** juegos y puntuaciones en la misma spec. Cada marca necesita un juego válido.
- **Sí:** catálogo completo en Supabase. Hay una sola lista que mantener.
- **No:** lista de respaldo en el código. Serían dos listas que podrían ser distintas.
- **Sí:** puntuaciones solo en ASTEROIDES. En los demás, los puntos suben solos.
- **Sí:** guardar solo con cuenta. Evita usar el nombre de otra persona.
- **Sí:** guardar con botón. El jugador decide y puede reintentar.
- **Sí:** el invitado pierde su marca, con aviso. Guardarla en el navegador permitiría editarla.
- **Sí:** guardar todas las marcas y mostrar la mejor. Se conserva el historial y nadie ocupa todo el ranking.
- **Sí:** límites en la base de datos. No se pueden saltar desde el navegador.
- **No:** comprobar la partida en el servidor. Es más seguro, pero es grande y merece otra spec.
- **Sí:** 1.000.000 de puntos y 10 segundos. Evitan abusos fáciles sin rechazar buenas partidas.
- **No:** función con permisos de administrador para guardar. Basta con permisos limitados y un control al insertar.
- **Sí:** catálogo en caché durante una hora. Cambia poco y las páginas cargan rápido.
- **Sí:** leer los ids de Supabase al compilar. El menú necesita conocer la dirección de la página. Cambio acordado en el paso 2, a cambio de no poder compilar sin Supabase.
- **Sí:** rankings desde el navegador. El Salón ya cambia de juego ahí y la sesión también está ahí.
- **No:** Realtime por ahora.
- **Sí:** mostrar `Marcas` en vez de `Partidas`. Solo se sabe cuántas puntuaciones se guardaron.
- **Sí:** no guardar 0 puntos. No aportan nada al ranking.

---

## Riesgos

| Riesgo                                                                 | Mitigación                                                                                     |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Alguien con conocimientos envía puntos falsos de hasta 1.000.000.      | Aceptado por ahora. El ranking no debe usarse para dar premios.                                |
| Si Supabase falla y no hay copia en caché, no se puede abrir un juego. | Aceptado. Hay mensaje y botón para reintentar.                                                 |
| Si Supabase no responde al compilar, no se puede publicar la web.      | Aceptado. Repetir la compilación cuando vuelva.                                                |
| Un fallo queda guardado en la caché.                                   | El error se captura fuera de la caché y las páginas esperan a la visita.                       |
| Un juego nuevo en Supabase no tiene portada ni código.                 | Añadir juegos solo mediante una spec, con código y migración juntos.                           |
| Leer el ranking se vuelve lento con muchas marcas.                     | Hay índices. Si pesa, guardar aparte la mejor marca en otra spec.                              |
| Las pruebas dejan marcas falsas.                                       | Usar transacciones que se deshacen. Pedir permiso antes de borrar las marcas hechas en la web. |
| Los cambios por MCP van directo al proyecto remoto.                    | Revisar tablas antes y guardar el SQL en el repo.                                              |

---

## Lo que **no** entra en esta spec

- Actividad real en la portada.
- Realtime y validación de partidas en el servidor.
- Puntuaciones de invitados.
- Rankings por fecha o de todos los juegos juntos.
- Recuento de todas las partidas.
- Panel de administración.
- Nuevos juegos jugables y tests automatizados.

Cada uno, si llega, va en su propia spec.
