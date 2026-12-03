# Juegos de Arcade Vault

> Actualizado el 2026-12-03 con los datos de la tabla `games` de Supabase y del código.

El catálogo tiene **9 juegos**:

- **4 reales:** se pueden jugar y guardan puntuaciones.
- **5 simulados:** aparecen en el catálogo, pero los puntos suben solos y no se guardan.

## Resumen

| # | Juego | Id | Categoría | Estado | Ranking |
| --- | --- | --- | --- | --- | --- |
| 1 | ASTEROIDES | `asteroides` | SHOOTER | Real | Sí |
| 2 | BLOQUE BUSTER | `bloque-buster` | ARCADE | Real | Sí |
| 3 | CAÍDA | `caida` | PUZZLE | Real | Sí |
| 4 | SERPENTINA | `serpentina` | ARCADE | Real | Sí |
| 5 | GLOTÓN | `gloton` | ARCADE | Simulado | No |
| 6 | INVASORES | `invasores` | SHOOTER | Simulado | No |
| 7 | ROCAS | `rocas` | SHOOTER | Simulado | No |
| 8 | RANARIA | `ranaria` | ARCADE | Simulado | No |
| 9 | DUELO PIXEL | `duelo-pixel` | VERSUS | Simulado | No |

Cada juego tiene su ficha en `/games/{id}` y su partida en `/games/{id}/play`.

## Juegos reales

Los cuatro se juegan con teclado. La tecla `P` pausa la partida.

La **puntuación máxima** es el límite que acepta la base de datos (`max_score`).

### ASTEROIDES

Rompe asteroides y sobrevive en un espacio sin bordes: lo que sale por un lado vuelve por el otro.

- **Controles:** `←` `→` girar, `↑` propulsar, `Espacio` disparar.
- **Vidas:** 3.
- **Puntos:** asteroide grande 20, mediano 50, pequeño 100.
- **Mejora:** el rombo `3x` da disparo triple durante 5 segundos.
- **Nivel:** sube al destruir todos los asteroides.
- **Final:** al perder todas las vidas.
- **Puntuación máxima:** 1.000.000.
- **Portada y color:** `cover-asteroides`, `cyan`.
- **Código:** `lib/asteroids.ts` y `components/asteroids-player.tsx`.
- **Spec:** `specs/05-asteroides-jugable.md`. Su ranking está en `specs/06-leaderboard-y-tabla-de-juegos.md`.
- **Origen:** `references/started-games/02-asteroids/`.

### BLOQUE BUSTER

Rebota la pelota con la paleta para romper muros de bloques.

- **Controles:** `←` `→` mover, `Espacio` lanzar.
- **Vidas:** 3.
- **Puntos:** 10 por bloque. Al ganar, 500 por cada vida restante.
- **Nivel:** hay 5. Se pasa al siguiente al romper todos los bloques.
- **Final:** se gana al superar el nivel 5 y se pierde al quedarse sin vidas.
- **Puntuación máxima:** 3.580.
- **Portada y color:** `cover-bricks`, `cyan`.
- **Código:** `lib/bloque-buster.ts` y `components/bloque-buster-player.tsx`.
- **Spec:** `specs/08-bloque-buster-jugable.md`.
- **Origen:** `references/started-games/04-arkanoid/`.

### CAÍDA

Encaja las piezas que caen y completa líneas antes de que lleguen al techo.

- **Controles:** `←` `→` mover, `↓` bajar, `↑` o `X` girar, `Espacio` soltar.
- **Vidas:** no tiene.
- **Puntos por líneas:** 1 línea 100, 2 líneas 300, 3 líneas 500, 4 líneas 800. Se multiplican por el nivel.
- **Puntos por caída:** 1 por fila al bajar y 2 por fila al soltar.
- **Nivel:** sube cada 10 líneas y aumenta la velocidad.
- **Final:** cuando no caben más piezas.
- **Puntuación máxima:** 3.000.000.
- **Portada y color:** `cover-tetro`, `magenta`.
- **Código:** `lib/caida.ts` y `components/caida-player.tsx`.
- **Spec:** `specs/07-caida-jugable.md`.
- **Origen:** `references/started-games/03-tetris/`.

### SERPENTINA

Guía a la serpiente para comer frutas sin chocar con las paredes ni con su cola.

- **Controles:** flechas o `W` `A` `S` `D` para girar.
- **Vidas:** no tiene.
- **Puntos:** fruta 10, carambola 50.
- **Carambola:** sale cada 5 frutas y dura 5 segundos.
- **Nivel:** sube cada 5 frutas y aumenta la velocidad hasta un límite.
- **Final:** se gana al llenar el tablero y se pierde al chocar.
- **Puntuación máxima:** 8.920.
- **Portada y color:** `cover-snake`, `green`.
- **Código:** `lib/serpentina.ts` y `components/serpentina-player.tsx`.
- **Spec:** `specs/09-serpentina-jugable.md`.
- **Origen:** reglas propias. La referencia para las frutas está en `references/source-assets/snake-assets/`.

## Juegos simulados

Los cinco usan `components/game-player.tsx`. No tienen reglas propias, ranking ni puntuación máxima. El catálogo indica `TECLADO / TÁCTIL` como controles.

La columna «Idea» describe el juego previsto, no lo que hace hoy.

| Juego | Idea | Portada | Color |
| --- | --- | --- | --- |
| GLOTÓN | Comer puntos en un laberinto y escapar de cuatro fantasmas. | `cover-glot` | `yellow` |
| INVASORES | Defender el planeta de filas de alienígenas. | `cover-invaders` | `green` |
| ROCAS | Disparar a asteroides que se parten y esquivar OVNIs. | `cover-rocas` | `yellow` |
| RANARIA | Cruzar la autopista y el río antes de que acabe el tiempo. | `cover-rana` | `green` |
| DUELO PIXEL | Duelo de paletas contra la CPU o entre dos jugadores. | `cover-duelo` | `cyan` |
