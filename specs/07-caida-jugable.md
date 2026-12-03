# SPEC 07 — CAÍDA jugable y con ranking

> **Estado:** Implementada
> **Depende de:** SPEC 05, SPEC 06
> **Fecha:** 2026-12-03
> **Objetivo:** Convertir CAÍDA en un juego real, con las reglas de `references/started-games/03-tetris/` y un ranking de verdad.

---

## Por qué existe esta spec

Hoy CAÍDA es una simulación: los puntos suben solos. El juego de piezas ya existe en JavaScript. Hay que traerlo a Next.js y conectarlo con la barra, la pausa y el ranking.

- **Origen:** `references/started-games/03-tetris/game.js`. Esa carpeta no se modifica.
- **Diferencia:** su README habla de 7 piezas, pero el código tiene 8. Se quita la octava, la «tuerca».
- **Licencia:** su README dice «uso libre con fines educativos y de práctica». No trae imágenes, sonidos ni librerías.

---

## Alcance

**Entra:**

- CAÍDA pasa de simulada a real. Conserva su id, nombre, portada y puesto.
- Motor, pantalla de inicio, pausa y ventana de fin.
- Piezas comunes para los juegos reales, compartidas con ASTEROIDES.
- Aviso en pantallas táctiles: hace falta un teclado.
- Ranking real, activado tras probar el juego.

**Fuera de alcance:**

- Controles táctiles, ratón o mando.
- Sonido.
- Reglas nuevas: guardar una pieza, girar a la izquierda, combos o la tuerca.
- Tema claro.
- Comprobar las partidas en el servidor.
- Tests automatizados.

---

## Catálogo

| Campo        | Valor                                                                                                                                                   |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`         | `caida`                                                                                                                                                 |
| `title`      | CAÍDA                                                                                                                                                   |
| `short`      | Encaja las piezas antes de que el techo te aplaste.                                                                                                     |
| `long`       | Piezas geométricas descienden desde la oscuridad. Rótalas, encástralas y limpia líneas para sobrevivir. La velocidad aumenta sin piedad cada 10 líneas. |
| `cat`        | `PUZZLE`                                                                                                                                                |
| `cover`      | `cover-tetro`                                                                                                                                           |
| `color`      | `magenta`                                                                                                                                               |
| `controls`   | `TECLADO` (hoy: `TECLADO / TÁCTIL`)                                                                                                                     |
| `sort_order` | 3                                                                                                                                                       |
| `max_score`  | 3000000                                                                                                                                                 |

Solo cambian `controls`, `max_score` y `scores_enabled`. Los textos ya son correctos.

**Cuenta del máximo:**

1. Una partida excelente llega a 300 líneas, siempre de 4 en 4.
2. Cada línea da unos 200 × nivel. Con 10 líneas por nivel, los 30 primeros niveles dan `2000 × (1 + 2 + … + 30) = 930.000`.
3. Las caídas suman hasta unos 27.000: 750 piezas × 36 puntos.
4. Total: 957.000. Se multiplica por 3 y se redondea a **3.000.000**.

No hay tablas nuevas. Son dos migraciones:

```sql
-- add_game_caida
update public.games
set controls = 'TECLADO'
where id = 'caida';
```

```sql
-- enable_scores_caida
do $$
begin
  update public.games
  set scores_enabled = true, max_score = 3000000
  where id = 'caida';
  if not found then raise exception 'GAME_NOT_FOUND'; end if;
end;
$$;
```

---

## Reglas

| Tema              | Regla                                                                                                   |
| ----------------- | ------------------------------------------------------------------------------------------------------- |
| Tablero           | 10 columnas × 20 filas.                                                                                 |
| Pantalla          | Mundo de 800 × 600. Celdas de 28. Tablero de 280 × 560, con la esquina superior izquierda en (260, 20). |
| Inicio            | Tablero vacío, 0 puntos, 0 líneas, nivel 1.                                                             |
| Piezas            | 7: I, O, T, S, Z, J y L. Todas con la misma probabilidad (1 de 7); pueden repetirse.                    |
| Salida            | Fila 0 y columna `5 - floor(ancho / 2)`, contando desde 0. El ancho es el de su matriz.                 |
| Giro              | 90° a la derecha. Si choca, prueba a moverse -1, +1, -2 y +2 columnas. Si nada cabe, no gira.           |
| Caída             | Baja 1 fila cada `max(100, 1000 - (nivel - 1) × 90)` ms. Llega a 100 ms en el nivel 11.                 |
| Fijar             | Si toca debajo y le toca bajar otra fila, se fija. Mover o girar no reinicia el tiempo.                 |
| Bajar rápido      | 1 fila por paso y +1 punto. Si no puede bajar, se fija sin sumar.                                       |
| Soltar            | Cae hasta el fondo y se fija al momento. +2 puntos por fila bajada.                                     |
| Líneas            | Una fila llena desaparece al fijar la pieza y lo de arriba baja.                                        |
| Puntos por líneas | 1: 100. 2: 300. 3: 500. 4: 800. Se multiplican por el nivel **antes** de subir.                         |
| Nivel             | `floor(líneas / 10) + 1`. Sin límite.                                                                   |
| Ayudas            | Se ve la pieza siguiente y una sombra donde caerá la actual.                                            |
| Final             | La pieza nueva no cabe al salir, o se pulsa `FIN`. No hay victoria.                                     |
| Vidas             | No hay. La barra no las muestra.                                                                        |

Las matrices de las 7 piezas se copian de `game.js`.

**Cambios sobre el original:**

| Cambio                                             | Motivo                                            |
| -------------------------------------------------- | ------------------------------------------------- |
| Se quita la tuerca                                 | Decisión del usuario.                             |
| La pausa oculta el tablero y la pieza siguiente    | Evita pensar con el tiempo parado.                |
| El tiempo sobrante de cada bajada se conserva      | El original lo pierde y va distinto según los Hz. |
| Mantener una tecla repite con tiempos fijos        | El original usa los del teclado de cada persona.  |
| Girar y soltar no se repiten                       | Evita soltar varias piezas sin querer.            |
| Sin marcador, menú, tema ni `localStorage` propios | Ya los cubre la plataforma o no hacen falta.      |

Soltar una pieza no reinicia el contador de caída. Es igual en el original.

---

## Controles

| Entrada   | Acción             | Al mantenerla                                     |
| --------- | ------------------ | ------------------------------------------------- |
| `←` `→`   | Mover 1 columna    | Espera 170 ms y repite cada 50 ms                 |
| `↓`       | Bajar rápido       | Repite cada 50 ms, también con la pieza siguiente |
| `↑` o `X` | Girar              | No se repite                                      |
| `Espacio` | Empezar o soltar   | No se repite                                      |
| `P`       | Pausar o continuar | No se repite                                      |

- Si `←` y `→` están pulsadas, manda la última. Al soltarla, la otra espera 170 ms antes de repetir.
- Las repeticiones usan el tiempo del juego: en pausa no avanzan.
- Las flechas y `Espacio` no mueven la página, salvo en la ventana de fin.

---

## Estados y aspecto

| Estado    | Qué se ve                                                                                                                                          |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ready`   | Título, controles y `PULSA ESPACIO PARA EMPEZAR`. Tablero vacío. En táctil sin ratón: `NECESITAS UN TECLADO PARA JUGAR` en lugar de los controles. |
| `running` | Tablero, sombra, `LÍNEAS` a la izquierda y `SIGUIENTE` a la derecha.                                                                               |
| `paused`  | `EN PAUSA` y `PULSA P O REANUDAR PARA CONTINUAR`. Sin piezas, ni siquiera la siguiente.                                                            |
| `over`    | Ventana `FIN DEL JUEGO`. El tablero final queda detrás.                                                                                            |

| Elemento          | Color                                    |
| ----------------- | ---------------------------------------- |
| Fondo             | Negro                                    |
| I                 | `--cyan`                                 |
| O                 | `--yellow`                               |
| T                 | `#b44dff`                                |
| S                 | `--green`                                |
| Z                 | `--magenta`                              |
| J                 | `#3d7bff`                                |
| L                 | `#ff7700`                                |
| Sombra            | El color de la pieza al 20 %, sin brillo |
| Borde del tablero | `--cyan`                                 |
| Rejilla           | `--line-2`                               |
| Textos del canvas | `--ink-dim` y `--ink`                    |

Todo se dibuja en canvas, con un brillo suave. No hay imágenes ni sonido. La portada no cambia.

---

## Archivos

**Nuevos:**

- `lib/game-engine.ts`: tipos comunes del motor. `lives` es opcional.
- `components/canvas-game-player.tsx`: pantalla común de los juegos reales.
- `lib/caida.ts`: motor de CAÍDA, sin React.
- `components/caida-player.tsx`: une el motor, los controles y la pantalla común.
- `supabase/migrations/<versión>_add_game_caida.sql`
- `supabase/migrations/<versión>_enable_scores_caida.sql`

**Modificados:**

- `lib/asteroids.ts`: usa los tipos comunes. Sus reglas no cambian.
- `components/asteroids-player.tsx`: queda como pieza pequeña sobre la pantalla común.
- `components/game-hud.tsx`: oculta `Vidas` si no hay.
- `app/games/[id]/play/page.tsx`: `caida` usa `CaidaPlayer`.

---

## Plan de implementación

Antes de empezar, leer `.agents/skills/nuevo-juego/references/motor.md` y `.agents/skills/nuevo-juego/references/plataforma.md`, además de las guías de Next.js que hagan falta en `node_modules/next/dist/docs/`.

1. **Piezas comunes.** Extraer tipos y pantalla, y hacer opcionales las vidas. Comprobar: ASTEROIDES y SERPENTINA funcionan igual.
2. **Motor.** Crear `lib/caida.ts`. Comprobar: `npm run build` pasa.
3. **Partida.** Crear `CaidaPlayer` y conectarlo a la ruta. Comprobar: se puede jugar hasta perder y el final dice `RANKING: PRONTO`.
4. **Estados y aspecto.** Inicio, pausa, foco, fin y neón, con `/frontend-design`. Comprobar: capturas a 1440 y 375 px en `.playwright-screenshots/`.
5. **Catálogo.** Desplegar antes si hay web publicada. Pedir confirmación y aplicar `add_game_caida`. Comprobar: la ficha dice `TECLADO` y el ranking, `PRONTO`.
6. **Ranking.** Confirmar que el código está desplegado si hay web publicada. Pedir confirmación y aplicar `enable_scores_caida`. Comprobar: límites y guardado.
7. **Cierre.** Ejecutar `npm run lint` y `npm run build`, y revisar todos los criterios.

---

## Criterios de aceptación

**Juego**

- [x] El tablero tiene 10 × 20 celdas y empieza vacío, con 0 puntos, 0 líneas y nivel 1.
- [x] Solo salen las 7 piezas, con el azar repartido por igual; la tuerca no existe.
- [x] La pieza sale en la fila y columna de las reglas, y es la que mostraba `SIGUIENTE`.
- [x] `↑` y `X` giran a la derecha y prueban -1, +1, -2 y +2 columnas.
- [x] En el nivel 1 baja 1 fila por segundo; en el 2, cada 910 ms; desde el 11, cada 100 ms.
- [x] Una pieza apoyada se fija en la siguiente bajada, aunque se mueva o gire.
- [x] `↓` suma 1 por fila; si no puede bajar, fija la pieza y suma 0.
- [x] `Espacio` suma 2 por fila bajada y fija la pieza al momento.
- [x] En el nivel 1, limpiar 1, 2, 3 y 4 líneas suma 100, 300, 500 y 800.
- [x] En el nivel 2, limpiar 4 líneas suma 1600.
- [x] Al llegar a 10 líneas sube al nivel 2; esa jugada puntúa con nivel 1.
- [x] La sombra marca dónde cae la pieza.
- [x] Mantener `←` o `→` espera 170 ms y repite cada 50 ms; `↓` repite cada 50 ms.
- [x] Con `←` y `→` pulsadas manda la última; al soltarla, la otra espera 170 ms.
- [x] Mantener `↑`, `X` o `Espacio` actúa una sola vez.
- [x] Si la pieza nueva no cabe, se abre la ventana de fin con los puntos de la barra.
- [x] `FIN` abre la misma ventana durante la partida y la pausa.
- [x] La barra muestra puntos y nivel, pero no vidas.
- [x] Cada pieza y elemento del canvas usa su color de la tabla.
- [x] Nada se mueve hasta pulsar `Espacio`, y ese toque no suelta ninguna pieza.
- [x] `P` y el botón pausan y reanudan; en pausa no avanza ningún tiempo.
- [x] En pausa no se ve ninguna pieza; al continuar, todo sigue en su sitio.
- [x] Cambiar de pestaña o ventana pausa y no reanuda solo.
- [x] Pausar con una tecla pulsada no la deja activada.
- [x] Tras `REANUDAR`, `Espacio` controla el juego y no el botón.
- [x] `JUGAR DE NUEVO` reinicia todos los valores.
- [x] Entrar y salir cinco veces no acelera el juego ni repite acciones.
- [x] El juego va igual de rápido a 60 y 120 Hz.
- [x] No hay atajos que permitan conseguir puntos sin jugar.
- [x] En una pantalla táctil sin ratón se ve `NECESITAS UN TECLADO PARA JUGAR`.

**Catálogo y ranking**

- [x] CAÍDA sigue en el puesto 3, en la portada y en el filtro `PUZZLE`; su ficha dice `TECLADO`.
- [x] Antes de la segunda migración, la ficha y el final muestran que el ranking no está disponible.
- [x] Con sesión, guardar crea una sola marca con los puntos de la barra.
- [x] Un invitado no puede guardar y ve el enlace para entrar.
- [x] Con 0 puntos no se puede guardar.
- [x] Se aceptan 3.000.000 puntos y se rechazan 3.000.001.
- [x] La marca aparece en la ficha, el Salón y la biblioteca.
- [x] Los SQL del repo coinciden con los aplicados y no hay avisos nuevos de seguridad.

**General**

- [x] ASTEROIDES y SERPENTINA funcionan igual que antes.
- [x] A 375 px no hay scroll horizontal.
- [x] Las teclas del juego no mueven la página.
- [x] La consola no muestra errores ni avisos de hidratación.
- [x] `npm run lint` y `npm run build` terminan sin errores.

---

## Decisiones

- **Sí:** convertir CAÍDA. Ya es este juego y evita la marca «Tetris».
- **Sí:** 7 piezas, sin la tuerca. Lo decidió el usuario.
- **Sí:** ocultar el tablero en pausa. El ranking es más justo.
- **Sí:** solo teclado, como el original.
- **Sí:** piezas comunes ahora. Con dos juegos reales ya se sabe qué comparten.
- **Sí:** máximo de 3.000.000. Con 1.000.000 se podría rechazar una partida muy buena.
- **No:** portada nueva. La actual ya representa el juego.
- **No:** sonido. El original no lo tiene y nadie lo pidió.

---

## Riesgos

| Riesgo                                                            | Mitigación                                                                             |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Se envían puntos falsos por debajo del máximo.                    | Aceptado. El ranking no debe dar premios.                                              |
| La base de datos cambia antes que la web publicada.               | Desplegar primero y activar el ranking al final.                                       |
| Una partida real supera 3.000.000 y no se puede guardar.          | Muy difícil: unas 540 líneas, casi siempre de 4 en 4. Si pasa, subir el máximo.        |
| Extraer piezas comunes rompe ASTEROIDES.                          | Es el primer paso y se comprueba antes de seguir.                                      |
| El aspecto y las reglas se parecen a Tetris, una marca protegida. | Nombre propio y estética propia. Si la web llega a ser comercial, pedir consejo legal. |
| La licencia del original habla de uso educativo.                  | Confirmar el permiso antes de un uso comercial.                                        |

---

## Lo que **no** entra en esta spec

- Controles táctiles, ratón o mando.
- Sonido.
- Reglas nuevas y la tuerca.
- Tema claro.
- Comprobar las partidas en el servidor.
- Tests automatizados.

Cada punto, si llega, va en su propia spec.
