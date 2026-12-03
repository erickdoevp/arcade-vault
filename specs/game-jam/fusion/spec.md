# SPEC NN — FUSIÓN jugable y con ranking

> **Estado:** Borrador
> **Tema:** FUSIÓN: deslizar fichas en un tablero 4×4 y unir las iguales.
> **Depende de:** SPEC 05, SPEC 06, SPEC 07, SPEC 08
> **Fecha:** 2026-12-03
> **Objetivo:** Añadir FUSIÓN, un juego real de deslizar y unir fichas, con victoria y un ranking de verdad.

---

## Por qué existe esta spec

El catálogo tiene un solo PUZZLE real: CAÍDA, que va contrarreloj. FUSIÓN es un juego nuevo para pensar sin prisa.

- **Tema:** todo el juego es unir. Cada tecla desliza **todas** las fichas a la vez. Dos iguales se convierten en una del número siguiente: `1 + 1 → 2`, `2 + 2 → 3`.
- **Cómo cambia el juego:** no hay enemigos ni reloj. El único peligro es quedarse sin espacio.
- **Origen:** reglas escritas para este proyecto. La idea de deslizar y unir es la de 2048 (Gabriele Cirulli, 2014), basado en 1024 y Threes.
- **Licencia:** el código de 2048 es MIT según fuentes secundarias. No se abrió el archivo de licencia, pero da igual: **no se copia código, nombre, imágenes ni colores**.
- **Adaptación:** se parece mucho a un juego real, pero el usuario lo pidió. Se separa con números de 1 a 12, victoria con premio, más dificultad por nivel y estética propia.

---

## Alcance

**Entra:**

- FUSIÓN, juego nuevo al final del catálogo.
- Motor, pantalla de inicio, pausa, ventana de fin y victoria.
- Portada, ficha y partida.
- Aviso en pantallas táctiles: hace falta un teclado.
- Ranking real, activado tras probar el juego.

**Fuera de alcance:**

- Controles táctiles, ratón o mando.
- Sonido e imágenes.
- Deshacer jugadas, guardar la partida o seguir tras ganar.
- Otros tamaños de tablero u otros modos.
- Comprobar las partidas en el servidor.
- Tests automatizados.

---

## Catálogo

| Campo        | Valor                                                                                                                                                                                                   |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`         | `fusion`                                                                                                                                                                                                |
| `title`      | FUSIÓN                                                                                                                                                                                                  |
| `short`      | Desliza y une fichas iguales hasta crear el 12.                                                                                                                                                         |
| `long`       | Desliza todas las fichas a la vez por un tablero de 4 × 4. Dos iguales se funden en la siguiente y cada jugada trae una nueva. Piensa con calma: si el tablero se bloquea, se acaba. Crea el 12 y gana. |
| `cat`        | `PUZZLE`                                                                                                                                                                                                |
| `cover`      | `cover-fusion`                                                                                                                                                                                          |
| `color`      | `yellow`                                                                                                                                                                                                |
| `controls`   | `TECLADO`                                                                                                                                                                                               |
| `sort_order` | `max(sort_order) + 1` (10, según las migraciones del repo)                                                                                                                                              |
| `max_score`  | 186128                                                                                                                                                                                                  |

**Cuenta del máximo.** Es un tope demostrado, no una estimación. Puede que nadie lo alcance.

1. Crear una ficha `n` da `2ⁿ` puntos. Si sale sola (1 o 2), no da puntos. Por tanto, una ficha `n` en el tablero ha dado como mucho `(n - 1) × 2ⁿ` puntos, contando todas las uniones que la formaron.
2. Ordenadas de mayor a menor, la ficha en el puesto `i` vale como mucho `18 - i`. Si hubiera `i` fichas de `19 - i` o más, la unión que lo logró partió de `i + 1` fichas de `18 - i` o más. Siguiendo hacia atrás, harían falta 16 fichas de 3 o más. Es imposible: el tablero solo se llena al salir una ficha nueva, que es 1 o 2.
3. Antes de ganar, ninguna ficha pasa de 11. Los puestos 1 a 7 valen como mucho 11, y los puestos 8 a 16, como mucho 10, 9, … 2.
4. Los siete 11 dan como mucho `7 × 10 × 2048 = 143.360`.
5. Las fichas de 10 a 2 dan como mucho `9 × 1024 + 8 × 512 + 7 × 256 + 6 × 128 + 5 × 64 + 4 × 32 + 3 × 16 + 2 × 8 + 1 × 4 = 16.388`.
6. En la última jugada, unir dos `n` da `2ⁿ⁺¹`, o sea `2ⁿ` por ficha usada. Como mucho, usando todas: `7 × 2048 + (1024 + 512 + … + 4) = 14.336 + 2.044 = 16.380`.
7. Premio de victoria: `10.000`, una sola vez.
8. Total: `143.360 + 16.388 + 16.380 + 10.000 = ` **186.128**.

Una derrota no puede superarlo: se queda en los pasos 4 y 5. No hace falta margen.

No hay tablas nuevas. Son dos migraciones. Las dos piden confirmación y, si hay web publicada, el despliegue antes:

```sql
-- add_game_fusion
insert into public.games
  (id, title, short, long, cat, cover, color, controls, sort_order)
select
  'fusion',
  'FUSIÓN',
  'Desliza y une fichas iguales hasta crear el 12.',
  'Desliza todas las fichas a la vez por un tablero de 4 × 4. Dos iguales se funden en la siguiente y cada jugada trae una nueva. Piensa con calma: si el tablero se bloquea, se acaba. Crea el 12 y gana.',
  'PUZZLE', 'cover-fusion', 'yellow', 'TECLADO', max(sort_order) + 1
from public.games;
```

```sql
-- enable_scores_fusion
do $$
begin
  update public.games
  set scores_enabled = true, max_score = 186128
  where id = 'fusion';
  if not found then raise exception 'GAME_NOT_FOUND'; end if;
end;
$$;
```

---

## Reglas

Columnas y filas de 0 a 3, desde arriba a la izquierda.

| Tema        | Regla                                                                                                                                |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Pantalla    | Mundo de 800 × 600. Tablero de 564 × 564, con la esquina superior izquierda en (118, 18).                                            |
| Casillas    | 126 × 126, con hueco de 12. La casilla (c, f) empieza en (130 + c × 138, 30 + f × 138).                                              |
| Inicio      | 0 puntos, 0 jugadas y dos fichas de 1 en dos casillas distintas al azar. Nivel 1.                                                    |
| Mover       | Todas las fichas van hacia el lado pulsado hasta topar con el borde o con otra ficha.                                                |
| Unir        | Dos fichas iguales que chocan se convierten en una del número siguiente. Cada ficha se une como mucho una vez por jugada.            |
| Orden       | Cada fila o columna se resuelve desde el borde hacia el que se mueve. Los huecos no impiden unir.                                    |
| Jugada nula | Si nada se mueve ni se une, no es jugada: no suma, no cuenta y no sale ficha.                                                        |
| Puntos      | Crear una ficha `n` suma `2ⁿ`: crear 2 suma 4, crear 3 suma 8, crear 11 suma 2048 y crear 12 suma 4096. Varias uniones se suman.     |
| Ficha nueva | Tras cada jugada válida sale una, en una casilla libre al azar (todas igual de probables). Es 1 o 2, según el nivel.                 |
| Nivel       | El número de la ficha más alta del tablero. Nunca baja durante la partida. Va de 1 a 12.                                             |
| Dificultad  | Probabilidad de que la ficha nueva sea 2: niveles 1 a 6, 10 %; 7 y 8, 15 %; 9 y 10, 20 %; 11, 25 %. Si no, es 1.                     |
| Victoria    | Al crear un 12. Suma 10.000 de premio y abre `¡VICTORIA!`. La partida termina.                                                       |
| Derrota     | Cuando no queda ninguna casilla libre ni dos fichas iguales juntas en horizontal o vertical. También al pulsar `FIN`. No hay premio. |
| Vidas       | No hay. La barra no las muestra.                                                                                                     |
| Tiempo      | No hay límite. Esperar no da puntos.                                                                                                 |

**Ejemplos hacia la izquierda** (`.` es un hueco):

| Antes     | Después   | Puntos | Por qué                                             |
| --------- | --------- | ------ | --------------------------------------------------- |
| `1 1 1 .` | `2 1 . .` | 4      | Se une primero la pareja más cercana al borde.      |
| `1 1 1 1` | `2 2 . .` | 8      | Dos uniones; los 2 nuevos no se unen en esa jugada. |
| `1 1 2 .` | `2 2 . .` | 4      | El 2 nuevo no se une otra vez.                      |
| `2 . . 2` | `3 . . .` | 8      | Los huecos no cuentan.                              |
| `1 2 1 2` | `1 2 1 2` | 0      | Jugada nula, si las demás filas tampoco cambian.    |

**Orden de cada jugada válida**, en el mismo instante:

1. Mover y unir todas las filas o columnas. Contar 1 jugada y sumar los puntos.
2. Calcular el nivel.
3. Si hay algún 12, sumar 10.000 una sola vez y terminar en victoria. No sale ficha nueva. Vale lo mismo si se crean varios 12 a la vez.
4. Sacar la ficha nueva, con la probabilidad del nivel del paso 2, y volver a calcular el nivel.
5. Si no queda jugada posible, es derrota.

Una jugada válida siempre deja una casilla libre, así que la ficha nueva siempre cabe.

**Animación.** Solo es visual: las reglas ya están resueltas.

- 80 ms: las fichas viejas se deslizan a velocidad constante.
- 60 ms: las unidas pasan de tamaño 1,15 a 1; la nueva, de 0 a 1.
- Las teclas pulsadas durante esos 140 ms van a una cola de 2 como máximo. Si está llena, se ignoran. Al acabar, se usa la primera. Si resulta nula, se usa la siguiente en ese mismo instante.
- El resto del tiempo de cada fotograma se conserva. Cada fotograma cuenta como mucho 0,05 segundos. Así va igual a 60 y 120 Hz.
- Si la jugada termina la partida, la ventana se abre al momento y la animación acaba detrás.
- Las dos fichas iniciales también crecen, en 60 ms. Durante ese tiempo, las teclas van a la cola.

**¿Se puede ganar?** Sí, el 12 cabe: por la cuenta del máximo, el límite del tablero sería el 17. En una prueba de 20 partidas con un programa sencillo y estas probabilidades, todas llegaron al menos al 10 y una ganó. La mejor hizo 55.500 puntos. Es poca muestra, pero muestra que el 12 es difícil y posible. El azar hace que no todas las partidas se puedan ganar.

---

## Controles

| Entrada          | Acción                    | Al mantenerla |
| ---------------- | ------------------------- | ------------- |
| Flechas o `WASD` | Deslizar todas las fichas | No se repite  |
| `Espacio`        | Empezar                   | No se repite  |
| `P`              | Pausar o continuar        | No se repite  |

- `WASD` son posiciones del teclado (`KeyW`, `KeyA`, `KeyS`, `KeyD`), para que funcionen igual en cualquier idioma.
- Pausar, reanudar, terminar o empezar vacía la cola.
- Con la partida en marcha, `Espacio` no hace nada.
- Las flechas y `Espacio` no mueven la página, salvo en la ventana de fin.
- Las teclas se ignoran en campos, botones y enlaces, y con Ctrl, Cmd o Alt.
- En la pantalla de inicio se muestran `FLECHAS / WASD` → `DESLIZAR` y `P` → `PAUSA`.

---

## Estados y aspecto

| Estado    | Qué se ve                                                                                                                                                          |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ready`   | Título, controles y `PULSA ESPACIO PARA EMPEZAR`. Detrás, el tablero sin fichas. En táctil sin ratón: `NECESITAS UN TECLADO PARA JUGAR` en lugar de los controles. |
| `running` | Tablero y fichas. A la izquierda, `META` y un `12`. A la derecha, `JUGADAS` y su número.                                                                           |
| `paused`  | Partida congelada con `EN PAUSA` y `PULSA P O REANUDAR PARA CONTINUAR`. Las fichas siguen a la vista.                                                              |
| `over`    | Ventana `FIN DEL JUEGO` o `¡VICTORIA!`. Detrás queda el tablero final.                                                                                             |

| Elemento           | Color                                                        |
| ------------------ | ------------------------------------------------------------ |
| Fondo              | Negro                                                        |
| Borde del tablero  | `--cyan`, de 2                                               |
| Casilla vacía      | `--line-2`                                                   |
| Ficha 1            | `--ink-dim`                                                  |
| Ficha 2            | `--cyan`                                                     |
| Ficha 3            | `#3d7bff`                                                    |
| Ficha 4            | `#b44dff`                                                    |
| Ficha 5            | `--magenta`                                                  |
| Ficha 6            | `#ff3b30`                                                    |
| Ficha 7            | `#ff7700`                                                    |
| Ficha 8            | `--gold`                                                     |
| Ficha 9            | `--yellow`                                                   |
| Ficha 10           | `--green`                                                    |
| Ficha 11           | `#ff7ad9`                                                    |
| Ficha 12           | `--ink`                                                      |
| `META` y `JUGADAS` | `--ink-dim`, letra de 11, centrados en x = 59 y 741, y = 270 |
| Sus números        | `--ink`, letra de 22, centrados en x = 59 y 741, y = 310     |

- Cada ficha tiene esquinas de radio 10, relleno de su color al 18 %, borde de 3 y número centrado, todo del mismo color. El número mide 44 con una cifra y 36 con dos.
- El borde y el número llevan un brillo suave de radio 10. El número permite distinguir las fichas sin ver los colores.
- La letra es `--pixel`. Todo se dibuja en canvas. Las fichas se recortan al tablero.
- No hay imágenes ni sonido.
- **Portada** `cover-fusion`: fondo radial de `#2a2500` en el centro a `#0a0a18`. Un SVG en línea de 320 × 200, sin texto. A cada lado, un cuadrado de 64 × 64 de borde `--cyan`, en (38, 68) y (218, 68). En el centro, uno de 88 × 88 de borde `--yellow`, en (116, 56), con una estrella de 4 puntas amarilla. Esquinas de radio 10, borde de 4 y brillo. Los colores del SVG se escriben como hexadecimales.

---

## Archivos

**Nuevos:**

- `lib/fusion.ts`: motor, sin React. Exporta `createFusion`.
- `components/fusion-player.tsx`: une el motor, los controles y la pantalla común. Barra inicial: 0 puntos, nivel 1, `ready`.
- `supabase/migrations/<versión>_add_game_fusion.sql`
- `supabase/migrations/<versión>_enable_scores_fusion.sql`

**Modificados:**

- `app/globals.css`: portada `cover-fusion`.
- `app/games/[id]/play/page.tsx`: `fusion` usa `FusionPlayer`.
- `CLAUDE.md`: diez juegos y fila de FUSIÓN en la tabla de juegos reales.

Las piezas comunes no cambian: `won`, la barra sin vidas y el título `¡VICTORIA!` ya existen.

---

## Plan de implementación

Antes de empezar, leer `.agents/skills/nuevo-juego/references/motor.md` y `.agents/skills/nuevo-juego/references/plataforma.md`, además de las guías de Next.js que hagan falta en `node_modules/next/dist/docs/`.

1. **Motor.** Crear `lib/fusion.ts` con el contrato de `lib/game-engine.ts`. Comprobar: `npm run build` pasa.
2. **Partida.** Crear `FusionPlayer` y conectarlo a la ruta. Comprobar: `npm run build` pasa. Aún no se puede abrir: falta su fila.
3. **Portada.** Crear `cover-fusion` con `/frontend-design`. Comprobar: `npm run build` pasa.
4. **Catálogo.** Desplegar antes si hay web publicada. Pedir confirmación y aplicar `add_game_fusion`. Volver a compilar. Comprobar: la ficha abre con su portada, se puede jugar hasta el final y el ranking dice `PRONTO`.
5. **Estados y aspecto.** Inicio, pausa, foco, fin, animación y neón, con `/frontend-design`. Comprobar: capturas a 1440 y 375 px en `.playwright-screenshots/`.
6. **Ranking.** Desplegar antes si hay web publicada. Pedir confirmación y aplicar `enable_scores_fusion`. Comprobar: límites y guardado.
7. **Cierre.** Actualizar `CLAUDE.md`. Ejecutar `npm run lint` y `npm run build`, y revisar todos los criterios.

Para probar la victoria y los casos raros se puede ejecutar el motor con un tablero preparado, pero sin dejar atajos en el código final.

---

## Criterios de aceptación

**Juego**

- [ ] El tablero tiene 4 × 4 casillas de 126 y mide 564 × 564.
- [ ] Empieza con 0 puntos, nivel 1, 0 jugadas y dos fichas de 1 en casillas distintas.
- [ ] Cada tecla desliza todas las fichas hasta topar.
- [ ] Los cinco ejemplos de la tabla dan el resultado y los puntos escritos.
- [ ] Los mismos ejemplos funcionan hacia los cuatro lados.
- [ ] Crear una ficha `n` suma `2ⁿ`, y varias uniones en una jugada se suman.
- [ ] Una jugada nula no suma, no cuenta y no saca ficha.
- [ ] Tras cada jugada válida que no gana sale una sola ficha, en una casilla libre.
- [ ] La ficha nueva es un 2 el 10 % de las veces en los niveles 1 a 6, el 15 % en 7 y 8, el 20 % en 9 y 10, y el 25 % en 11. Si no, es un 1.
- [ ] La probabilidad usa el nivel de después de unir.
- [ ] El nivel es siempre la ficha más alta.
- [ ] Crear un 12 suma 4096 y 10.000 de premio, y abre `¡VICTORIA!` sin sacar ficha.
- [ ] Crear dos 12 en la misma jugada suma 8192 y un solo premio.
- [ ] Con el tablero lleno pero dos fichas iguales juntas, la partida sigue.
- [ ] Con el tablero lleno y sin parejas, se abre `FIN DEL JUEGO` sin premio.
- [ ] `FIN` abre `FIN DEL JUEGO` durante la partida y la pausa, sin premio.
- [ ] Tras ganar y jugar de nuevo, una derrota muestra `FIN DEL JUEGO`.
- [ ] Las flechas y `WASD` hacen lo mismo y no se repiten al mantenerlas.
- [ ] Durante la animación se guardan 2 teclas como máximo y la tercera se ignora.
- [ ] Si la primera tecla guardada es nula, se usa la siguiente al momento.
- [ ] La animación dura 140 ms: 80 de deslizar y 60 de crecer.
- [ ] Al empezar, las dos fichas crecen en 60 ms.
- [ ] Al ganar o perder, la ventana se abre al momento y la animación acaba detrás.
- [ ] Con la partida en marcha, `Espacio` no hace nada.
- [ ] La barra muestra puntos y nivel, pero no vidas. `META` y `JUGADAS` se ven a los lados.
- [ ] Cada elemento usa su color de la tabla y los números se leen a 375 px.
- [ ] Nada se mueve hasta pulsar `Espacio`, y ese toque no hace otra acción.
- [ ] `P` y el botón pausan y reanudan; en pausa no avanza la animación y las fichas se ven.
- [ ] Cambiar de pestaña o ventana pausa y no reanuda solo.
- [ ] Pausar con una tecla pulsada no la deja activada y vacía la cola.
- [ ] Tras `REANUDAR`, las teclas controlan el juego y `Espacio` no pulsa el botón.
- [ ] `JUGAR DE NUEVO` reinicia todos los valores.
- [ ] Entrar y salir cinco veces no acelera el juego ni repite acciones.
- [ ] El juego va igual de rápido a 60 y 120 Hz.
- [ ] Esperar no da puntos y no hay atajos que permitan conseguirlos sin jugar.
- [ ] En una pantalla táctil sin ratón se ve `NECESITAS UN TECLADO PARA JUGAR`.

**Catálogo y ranking**

- [ ] FUSIÓN aparece la última y en el filtro `PUZZLE`; su ficha dice `TECLADO` y muestra los textos de la tabla.
- [ ] La portada se distingue en miniatura, en la ficha y a 375 px.
- [ ] Antes de la segunda migración, la ficha y el final muestran que el ranking no está disponible.
- [ ] Con sesión, guardar crea una sola marca con los puntos de la barra, tanto al ganar como al perder.
- [ ] Un invitado no puede guardar y ve el enlace para entrar.
- [ ] Con 0 puntos no se puede guardar.
- [ ] Se aceptan 186.128 puntos y se rechazan 186.129.
- [ ] La marca aparece en la ficha, el Salón y la biblioteca.
- [ ] Los SQL del repo coinciden con los aplicados y no hay avisos nuevos de seguridad.

**General**

- [ ] ASTEROIDES, BLOQUE BUSTER, CAÍDA, SERPENTINA y GLOTÓN (simulado) funcionan igual que antes.
- [ ] La partida no pide imágenes ni sonidos a la red.
- [ ] A 375 px no hay scroll horizontal.
- [ ] Las teclas del juego no mueven la página.
- [ ] La consola no muestra errores ni avisos de hidratación.
- [ ] `npm run lint` y `npm run build` terminan sin errores.

---

## Decisiones

**Del usuario:**

- **Sí:** hacer FUSIÓN con el agente `game-jam`.

**De la spec, para revisar:**

- **Sí:** tablero de 4 × 4 y unir iguales, como dice la entrada de FUSIÓN en `references/game-suggestions-todo.md`.
- **Sí:** aceptar una mecánica conocida, con nombre, números, meta y estética propios.
- **Sí:** números de 1 a 12. Se leen mejor que 2, 4, 8… y lo separan de 2048.
- **Sí:** ganar al crear el 12. Da un final claro y baja el máximo. Sin meta, el tope con estas reglas sería de unos 3,9 millones.
- **Sí:** premio de 10.000. Ganar debe valer más que seguir acumulando sin riesgo.
- **Sí:** `max_score` de 186.128, por ser un tope demostrado.
- **Sí:** más fichas de 2 en niveles altos. Dan menos puntos y hacen menos previsible el tablero.
- **Sí:** el nivel es la ficha más alta. Es fácil de entender y llena la barra.
- **Sí:** flechas y `WASD`, sin repetir al mantener. Evita jugadas sin querer.
- **Sí:** tablero visible en pausa. Como no hay reloj, pensar en pausa no da ventaja.
- **Sí:** categoría `PUZZLE` y color `yellow`. CAÍDA, el otro PUZZLE, usa `magenta`.
- **No:** deshacer jugadas. Permitiría corregir la mala suerte.
- **No:** seguir jugando tras el 12. Alargaría la partida y subiría el máximo.

---

## Riesgos

| Riesgo                                              | Mitigación                                                                                           |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Se envían puntos falsos por debajo del máximo.      | Aceptado. El ranking no debe dar premios.                                                            |
| Un programa juega solo y gana.                      | Aceptado. El servidor no comprueba partidas.                                                         |
| La base de datos cambia antes que la web publicada. | Desplegar primero y activar el ranking al final.                                                     |
| El 12 resulta demasiado difícil.                    | Probar con personas. Las derrotas también suman y se guardan. Si se baja la meta, rehacer el máximo. |
| Algunos retrasan el 12 para sumar más.              | Aceptado: es una decisión con riesgo, porque el tablero se llena, y el máximo ya lo cuenta.          |
| Se parece a 2048.                                   | Sin copiar nada. Revisar nombre y parecido antes de un uso comercial.                                |
| El nombre FUSIÓN ya lo usa otro juego.              | Sin comprobar. Es una palabra común. Revisarlo antes de un uso comercial.                            |
| La suerte decide partidas sueltas.                  | Aceptado. El ranking guarda la mejor marca de cada jugador.                                          |

---

## Lo que **no** entra en esta spec

- Controles táctiles, ratón o mando.
- Sonido e imágenes.
- Deshacer jugadas, guardar la partida o seguir tras ganar.
- Otros tamaños de tablero u otros modos.
- Comprobar las partidas en el servidor.
- Tests automatizados.

Cada punto, si llega, va en su propia spec.
