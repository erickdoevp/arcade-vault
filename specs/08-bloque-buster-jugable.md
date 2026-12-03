# SPEC 08 — BLOQUE BUSTER jugable y con ranking

> **Estado:** Implementada
> **Depende de:** SPEC 05, SPEC 06, SPEC 07
> **Fecha:** 2026-12-03
> **Objetivo:** Convertir BLOQUE BUSTER en un juego real, con los niveles de `references/started-games/04-arkanoid/` y un ranking de verdad.

---

## Por qué existe esta spec

Hoy BLOQUE BUSTER es una simulación: los puntos suben solos. El juego de romper bloques ya existe en JavaScript. Hay que traerlo a Next.js y conectarlo con la barra, la pausa y el ranking.

- **Origen:** `game.js` y `levels.js` de `references/started-games/04-arkanoid/`. Esa carpeta no se modifica.
- **Diferencia:** su `CLAUDE.md` habla de una paleta de 162 × 14. El código usa 81 × 14, así que son 81 × 14.
- **Licencia:** no indica ninguna. No se usan sus imágenes ni sus sonidos. El código se adapta porque el usuario lo trajo como material del proyecto.

---

## Alcance

**Entra:**

- BLOQUE BUSTER pasa de simulado a real. Conserva su id, nombre, portada y puesto.
- Motor con 5 niveles, pantalla de inicio, pausa y ventana de fin.
- Victoria: la ventana de fin puede mostrar otro título.
- Aviso en pantallas táctiles: hace falta un teclado.
- Ranking real, activado tras probar el juego.

**Fuera de alcance:**

- Ratón, controles táctiles o mando.
- Sonido.
- Reglas nuevas: premios que caen, varias pelotas, bloques duros o más niveles.
- Comprobar las partidas en el servidor.
- Tests automatizados.

---

## Catálogo

| Campo        | Valor                                                                                                                                                                                                    |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`         | `bloque-buster`                                                                                                                                                                                          |
| `title`      | BLOQUE BUSTER                                                                                                                                                                                            |
| `short`      | Rebota la pelota y destruye muros de neón.                                                                                                                                                               |
| `long`       | Mueve la paleta y rebota la pelota para romper muros de neón. El punto del golpe decide hacia dónde sale. Supera 5 niveles, cada uno más rápido, y guarda tus vidas: al ganar, cada una vale 500 puntos. |
| `cat`        | `ARCADE`                                                                                                                                                                                                 |
| `cover`      | `cover-bricks`                                                                                                                                                                                           |
| `color`      | `cyan`                                                                                                                                                                                                   |
| `controls`   | `TECLADO` (hoy: `TECLADO / TÁCTIL`)                                                                                                                                                                      |
| `sort_order` | 2                                                                                                                                                                                                        |
| `max_score`  | 3580                                                                                                                                                                                                     |

Solo cambian `long`, `controls`, `max_score` y `scores_enabled`.

**Cuenta del máximo:**

1. Los niveles tienen 60 + 40 + 30 + 39 + 39 = 208 bloques.
2. `208 × 10 = 2080` puntos.
3. Se puede ganar con 3 vidas: `3 × 500 = 1500` puntos.
4. Total: **3580**. Es el máximo exacto; no hace falta margen.

No hay tablas nuevas. Son dos migraciones:

```sql
-- add_game_bloque_buster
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
```

```sql
-- enable_scores_bloque_buster
do $$
begin
  update public.games
  set scores_enabled = true, max_score = 3580
  where id = 'bloque-buster';
  if not found then raise exception 'GAME_NOT_FOUND'; end if;
end;
$$;
```

---

## Reglas

| Tema              | Regla                                                                                                                                                                     |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pantalla          | Mundo de 800 × 600.                                                                                                                                                       |
| Inicio            | 0 puntos, 3 vidas, nivel 1. Paleta centrada, con la pelota pegada encima.                                                                                                 |
| Paleta            | 81 × 14, con su borde superior en y = 560. Se mueve a 400 por segundo y no sale de la pantalla.                                                                           |
| Pelota            | Cuadrado de choque de 16 × 16; se dibuja redonda.                                                                                                                         |
| Velocidad         | Nivel 1: 360,56 por segundo, como el original (200 de lado y 300 hacia arriba). En cada nivel se multiplica por 1, 1,1, 1,21, 1,33 y 1,46.                                |
| Saque             | La pelota sigue a la paleta, centrada, hasta pulsar `Espacio`. Sale hacia arriba y a la derecha, a 33,7° de la vertical.                                                  |
| Paredes           | Rebota a izquierda, derecha y arriba. Por abajo se pierde.                                                                                                                |
| Golpe de paleta   | Ocurre si la pelota baja, coincide en horizontal con la paleta y su borde inferior está entre y = 560 y 582. Queda encima de la paleta.                                   |
| Ángulo            | `60° × (centro pelota - centro paleta) / 40,5`, con límite de ±60° desde la vertical. Lado izquierdo, sale a la izquierda; derecho, a la derecha. La velocidad no cambia. |
| Bloques           | 64 × 24, en 10 columnas × 6 filas. La esquina superior izquierda del grupo está en (80, 80). Un golpe rompe uno.                                                          |
| Rebote en bloques | Según el lado golpeado (ver abajo).                                                                                                                                       |
| Puntos            | 10 por bloque. Al ganar, 500 por cada vida que quede.                                                                                                                     |
| Perder vida       | Cuando la parte superior de la pelota pasa de y = 600. Se resta 1 vida y vuelve el saque. La paleta y los bloques siguen como estaban.                                    |
| Nivel nuevo       | Al romper el último bloque sale el siguiente muro y vuelve el saque. Puntos, vidas y posición de la paleta se conservan.                                                  |
| Victoria          | Al romper el último bloque del nivel 5. Suma el premio y abre la ventana `¡VICTORIA!`.                                                                                    |
| Derrota           | Con 0 vidas o al pulsar `FIN`. No hay premio.                                                                                                                             |

**Choque con bloques:**

1. La pelota avanza en pasos de 4 como máximo, para no atravesar nada.
2. Si toca varios bloques, se rompe solo el que más se solapa con ella. Si empatan, el primero: por filas, de arriba abajo, y luego de izquierda a derecha.
3. Si se solapan menos en horizontal que en vertical, fue un golpe de lado: cambia izquierda por derecha.
4. Si no, fue un golpe de arriba o abajo: cambia subida por bajada. También si empatan.
5. La pelota sale del bloque antes de seguir y se aleja de él.

**Niveles** (cada fila, de arriba abajo; `#` es bloque y `.` es hueco):

| Nivel | Filas 1 a 3                            | Filas 4 a 6                            | Bloques |
| ----- | -------------------------------------- | -------------------------------------- | ------- |
| 1     | `##########` `##########` `##########` | `##########` `##########` `##########` | 60      |
| 2     | `....##....` `...####...` `..######..` | `.########.` `##########` `##########` | 40      |
| 3     | `#.#.#.#.#.` `.#.#.#.#.#` `#.#.#.#.#.` | `.#.#.#.#.#` `#.#.#.#.#.` `.#.#.#.#.#` | 30      |
| 4     | `##.##.##.#` `.###.##.#.` `#.#.##.###` | `##.##.##..` `.###.##.##` `#.#.##.##.` | 39      |
| 5     | `##########` `#...#....#` `##########` | `#...#....#` `#...#....#` `##########` | 39      |

**Colores por nivel**, por fila de arriba abajo:

| Nivel | Colores                                     |
| ----- | ------------------------------------------- |
| 1     | rojo, amarillo, cian, magenta, rosa, verde  |
| 2     | gris, cian, rosa, amarillo, magenta, verde  |
| 3     | filas 1 a 3: amarillo; filas 4 a 6: magenta |
| 4     | cian, magenta, verde, amarillo, rosa, rojo  |
| 5     | marco: cian; cruz interior: rosa            |

**Cambios sobre el original:**

| Cambio                                           | Motivo                                                                     |
| ------------------------------------------------ | -------------------------------------------------------------------------- |
| Se quita el selector de nivel de la pausa        | Trampa: permitía saltar niveles y repetirlos para sumar puntos sin límite. |
| El ángulo depende del punto del golpe            | Antes no se podía apuntar y la partida podía quedar atascada.              |
| Se rebota según el lado del bloque               | Antes los golpes de lado se veían raros.                                   |
| La pelota sale con `Espacio`                     | Da tiempo a colocarse.                                                     |
| 500 puntos por vida al ganar                     | Separa a los jugadores que completan el juego.                             |
| La pelota avanza en pasos pequeños               | Evita que atraviese bloques en pantallas lentas.                           |
| Solo teclado; se pausa con `P`, no con `Escape`  | Decisión del usuario y misma tecla que los demás juegos.                   |
| Sin imágenes, sonidos, marcador ni menús propios | Licencia sin aclarar, o ya los cubre la plataforma.                        |

---

## Controles

| Entrada   | Acción                     | Al mantenerla                                    |
| --------- | -------------------------- | ------------------------------------------------ |
| `←` `→`   | Mover la paleta            | Se mueve sin parar. Con las dos, se queda quieta |
| `Espacio` | Empezar o lanzar la pelota | No se repite                                     |
| `P`       | Pausar o continuar         | No se repite                                     |

- El `Espacio` que empieza la partida no lanza la pelota: hace falta otro toque.
- Con la pelota en juego, `Espacio` no hace nada.
- Las flechas y `Espacio` no mueven la página, salvo en la ventana de fin.

---

## Estados y aspecto

| Estado    | Qué se ve                                                                                                                                               |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ready`   | Título, controles y `PULSA ESPACIO PARA EMPEZAR`. Detrás, el nivel 1. En táctil sin ratón: `NECESITAS UN TECLADO PARA JUGAR` en lugar de los controles. |
| `running` | Bloques, paleta y pelota. Durante el saque: `ESPACIO PARA LANZAR` en el centro, bajo los bloques.                                                       |
| `paused`  | Partida congelada con `EN PAUSA` y `PULSA P O REANUDAR PARA CONTINUAR`.                                                                                 |
| `over`    | Ventana `FIN DEL JUEGO`, o `¡VICTORIA!` si se ganó. Detrás terminan las roturas.                                                                        |

| Elemento                | Color       |
| ----------------------- | ----------- |
| Fondo                   | Negro       |
| Paleta                  | `--cyan`    |
| Pelota y texto de saque | `--ink`     |
| Bloque cian             | `--cyan`    |
| Bloque magenta          | `--magenta` |
| Bloque amarillo         | `--yellow`  |
| Bloque verde            | `--green`   |
| Bloque gris             | `--ink-dim` |
| Bloque rojo             | `#ff3b30`   |
| Bloque rosa             | `#ff7ad9`   |

- Todo se dibuja en canvas, con un brillo suave. Cada bloque deja un margen de 2 por lado para que se distingan.
- Al romperse, el bloque crece hasta 1,3 veces y se apaga en 150 ms de juego.
- No hay imágenes ni sonido. La portada no cambia.

---

## Archivos

**Nuevos:**

- `lib/bloque-buster.ts`: motor, sin React.
- `components/bloque-buster-player.tsx`: une el motor, los controles y la pantalla común.
- `supabase/migrations/<versión>_add_game_bloque_buster.sql`
- `supabase/migrations/<versión>_enable_scores_bloque_buster.sql`

**Modificados:**

- `lib/game-engine.ts`: `GameHudState` gana `won?: boolean`.
- `components/canvas-game-player.tsx`: si `won` es verdadero, pide el título `¡VICTORIA!`.
- `components/game-over-modal.tsx`: título opcional. Si falta, `FIN DEL JUEGO`.
- `app/games/[id]/play/page.tsx`: `bloque-buster` usa `BloqueBusterPlayer`.
- `lib/home.ts`: la marca inventada de `Bloque Buster` baja de 28450 a 2940, porque ya no sería posible.

---

## Plan de implementación

Antes de empezar, leer `.agents/skills/nuevo-juego/references/motor.md` y `.agents/skills/nuevo-juego/references/plataforma.md`, además de las guías de Next.js que hagan falta en `node_modules/next/dist/docs/`.

1. **Piezas comunes.** Añadir `won` y el título opcional. Comprobar: ASTEROIDES, CAÍDA y SERPENTINA funcionan igual.
2. **Motor.** Crear `lib/bloque-buster.ts`. Comprobar: `npm run build` pasa.
3. **Partida.** Crear `BloqueBusterPlayer`, conectarlo a la ruta y ajustar `lib/home.ts`. Comprobar: se puede ganar y perder, y el final dice `RANKING: PRONTO`.
4. **Estados y aspecto.** Inicio, saque, pausa, foco, fin y neón, con `/frontend-design`. Comprobar: capturas a 1440 y 375 px en `.playwright-screenshots/`.
5. **Catálogo.** Desplegar antes si hay web publicada. Pedir confirmación y aplicar `add_game_bloque_buster`. Comprobar: la ficha dice `TECLADO` y el ranking, `PRONTO`.
6. **Ranking.** Confirmar que el código está desplegado si hay web publicada. Pedir confirmación y aplicar `enable_scores_bloque_buster`. Comprobar: límites y guardado.
7. **Cierre.** Ejecutar `npm run lint` y `npm run build`, y revisar todos los criterios.

---

## Criterios de aceptación

**Juego**

- [x] Empieza con 0 puntos, 3 vidas, nivel 1, 60 bloques y la paleta centrada.
- [x] La paleta mide 81 × 14, se mueve a 400 por segundo y no sale de la pantalla.
- [x] Con `←` y `→` pulsadas, la paleta no se mueve.
- [x] Antes del saque, la pelota sigue a la paleta; `Espacio` la lanza arriba y a la derecha, a 33,7°.
- [x] Con la pelota en juego, `Espacio` no hace nada.
- [x] La velocidad es 360,56 por segundo en el nivel 1 y se multiplica por 1,1, 1,21, 1,33 y 1,46 en los siguientes.
- [x] La pelota rebota en las paredes izquierda, derecha y superior.
- [x] En la paleta, el centro la manda recta, el borde izquierdo 60° a la izquierda y el derecho 60° a la derecha.
- [x] El golpe de paleta solo ocurre bajando y con el borde inferior entre y = 560 y 582.
- [x] Ningún rebote cambia la velocidad.
- [x] Un golpe de lado cambia izquierda por derecha; uno de arriba o abajo cambia subida por bajada.
- [x] Al tocar dos bloques a la vez se rompe solo el que más se solapa.
- [x] La pelota no atraviesa bloques ni la paleta con fotogramas de 50 ms en el nivel 5.
- [x] Cada bloque suma 10 puntos una sola vez.
- [ ] Los 5 niveles tienen 60, 40, 30, 39 y 39 bloques, con los dibujos y colores de las tablas.
- [x] Al romper el último bloque sale el siguiente nivel, con saque y sin perder puntos, vidas ni posición.
- [x] Al caer la pelota se resta 1 vida y vuelve el saque; los bloques rotos siguen rotos.
- [x] Con 0 vidas se abre `FIN DEL JUEGO` sin premio.
- [x] Al completar el nivel 5 se abre `¡VICTORIA!` y se suman 500 puntos por vida: 3580 con 3 vidas y 2580 con 1.
- [x] `FIN` abre `FIN DEL JUEGO` durante la partida y la pausa, sin premio.
- [x] Tras ganar y jugar de nuevo, una derrota muestra `FIN DEL JUEGO`.
- [x] Cada bloque roto crece y desaparece en 150 ms.
- [ ] Cada elemento del canvas usa su color de la tabla.
- [x] `ESPACIO PARA LANZAR` solo se ve durante el saque.
- [x] Nada se mueve hasta pulsar `Espacio`, y ese toque no lanza la pelota.
- [x] `P` y el botón pausan y reanudan; en pausa no avanza ningún tiempo.
- [x] Cambiar de pestaña o ventana pausa y no reanuda solo.
- [x] Pausar con una tecla pulsada no la deja activada.
- [x] Tras `REANUDAR`, `Espacio` controla el juego y no el botón.
- [x] `JUGAR DE NUEVO` reinicia todos los valores.
- [x] Entrar y salir cinco veces no acelera el juego ni repite acciones.
- [ ] El juego va igual de rápido a 60 y 120 Hz.
- [x] No hay selector de nivel ni otros atajos que permitan conseguir puntos sin jugar.
- [x] En una pantalla táctil sin ratón se ve `NECESITAS UN TECLADO PARA JUGAR`.

**Catálogo y ranking**

- [x] BLOQUE BUSTER sigue en el puesto 2, en la portada y en el filtro `ARCADE`; su ficha dice `TECLADO` y muestra el texto nuevo.
- [x] La marca inventada de la portada es 2940.
- [x] Antes de la segunda migración, la ficha y el final muestran que el ranking no está disponible.
- [x] Con sesión, guardar crea una sola marca con los puntos de la barra, tanto al ganar como al perder.
- [x] Un invitado no puede guardar y ve el enlace para entrar.
- [x] Con 0 puntos no se puede guardar.
- [x] Se aceptan 3580 puntos y se rechazan 3581.
- [x] La marca aparece en la ficha, el Salón y la biblioteca.
- [x] Los SQL del repo coinciden con los aplicados y no hay avisos nuevos de seguridad.

**General**

- [x] ASTEROIDES, CAÍDA y SERPENTINA funcionan igual que antes.
- [x] A 375 px no hay scroll horizontal.
- [x] Las teclas del juego no mueven la página.
- [x] La consola no muestra errores ni avisos de hidratación.
- [x] `npm run lint` y `npm run build` terminan sin errores.

---

## Decisiones

- **Sí:** convertir BLOQUE BUSTER. Ya es este juego y evita la marca «Arkanoid».
- **Sí:** apuntar con la paleta. Lo decidió el usuario.
- **Sí:** premio de 500 por vida al ganar. Lo decidió el usuario.
- **Sí:** saque con `Espacio` y rebote según el lado. Lo decidió el usuario.
- **Sí:** solo teclado. Lo decidió el usuario, y todos compiten igual.
- **Sí:** un dato `won` común. Sirve para otros juegos que se puedan ganar.
- **No:** niveles sin final. El usuario prefiere poder ganar.
- **No:** imágenes y sonidos del original. Su licencia no está clara.
- **No:** portada nueva. La actual ya representa el juego.

---

## Riesgos

| Riesgo                                                  | Mitigación                                                        |
| ------------------------------------------------------- | ----------------------------------------------------------------- |
| Se envían puntos falsos por debajo del máximo.          | Aceptado. El ranking no debe dar premios.                         |
| La base de datos cambia antes que la web publicada.     | Desplegar primero y activar el ranking al final.                  |
| Varios jugadores empatan con 3580.                      | Aceptado. Va primero quien lo logró antes.                        |
| El título de victoria rompe la ventana de otros juegos. | Es opcional, va en el primer paso y se comprueba antes de seguir. |
| La licencia del código original no está escrita.        | Confirmar el permiso antes de un uso comercial.                   |
| El nombre recuerda a «Blockbuster», una marca.          | Ya estaba en el catálogo. Revisarlo antes de un uso comercial.    |

---

## Lo que **no** entra en esta spec

- Ratón, controles táctiles o mando.
- Sonido.
- Reglas o niveles nuevos.
- Comprobar las partidas en el servidor.
- Tests automatizados.

Cada punto, si llega, va en su propia spec.
