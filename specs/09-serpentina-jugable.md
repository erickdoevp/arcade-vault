# SPEC 09 — SERPENTINA jugable y con ranking

> **Estado:** Implementado
> **Depende de:** SPEC 05, SPEC 06, SPEC 07, SPEC 08
> **Fecha:** 2026-12-03
> **Objetivo:** Convertir SERPENTINA en un juego real de serpiente, con frutas de neón propias y un ranking de verdad.

---

## Por qué existe esta spec

Hoy SERPENTINA es una simulación: los puntos suben solos. Esta spec la convierte en un juego real.

- **Origen:** `references/source-assets/snake-assets/`. Solo trae `fruits.png` y `sprites.js`. No trae el juego, así que las reglas son nuevas. La carpeta no se modifica.
- **Licencia:** `sprites.js` dice que las frutas vienen del Snake de Google, sacadas de spriters-resource.com. No hay licencia. Por eso **no se usan**: las frutas se dibujan desde cero.
- **Fallos de `sprites.js`:** los nombres no coinciden con los dibujos (`banana` es una manzana y `orange`, un plátano). Los recortes empiezan en y = 136 y cortan la punta de algunas frutas, que empiezan en y = 120. No afecta, porque no se usa.

---

## Alcance

**Entra:**

- SERPENTINA pasa de simulada a real. Conserva su id, nombre, portada y puesto.
- Motor, pantalla de inicio, pausa, ventana de fin y victoria.
- Frutas normales y una fruta especial con tiempo.
- Aviso en pantallas táctiles: hace falta un teclado.
- Ranking real, activado tras probar el juego.

**Fuera de alcance:**

- Controles táctiles, ratón o mando.
- Sonido.
- Imágenes de `fruits.png`.
- Obstáculos, otros tableros u otros modos.
- Comprobar las partidas en el servidor.
- Tests automatizados.

---

## Catálogo

| Campo        | Valor                                                                                                                                                                                               |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`         | `serpentina`                                                                                                                                                                                        |
| `title`      | SERPENTINA                                                                                                                                                                                          |
| `short`      | Crece sin morder tu propia cola.                                                                                                                                                                    |
| `long`       | Una serpiente de luz recorre la grilla buscando frutas. Cada una la alarga y cada cinco la hacen más veloz. Atrapa la carambola antes de que desaparezca y no toques las paredes ni tu propia cola. |
| `cat`        | `ARCADE`                                                                                                                                                                                            |
| `cover`      | `cover-snake`                                                                                                                                                                                       |
| `color`      | `green`                                                                                                                                                                                             |
| `controls`   | `TECLADO` (hoy: `TECLADO / TÁCTIL`)                                                                                                                                                                 |
| `sort_order` | 4                                                                                                                                                                                                   |
| `max_score`  | 8920                                                                                                                                                                                                |

Solo cambian `long`, `controls`, `max_score` y `scores_enabled`.

**Cuenta del máximo:**

1. El tablero tiene 25 × 18 = 450 casillas. La serpiente empieza con 3.
2. Solo crece con frutas normales: caben `450 - 3 = 447`. Son `447 × 10 = 4470` puntos.
3. Sale una carambola tras las frutas 5, 10, … 445: son 89. Dan `89 × 50 = 4450` puntos.
4. Total: **8920**. El juego no permite más, así que no hace falta margen.

No hay tablas nuevas. Son dos migraciones:

```sql
-- add_game_serpentina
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
```

```sql
-- enable_scores_serpentina
do $$
begin
  update public.games
  set scores_enabled = true, max_score = 8920
  where id = 'serpentina';
  if not found then raise exception 'GAME_NOT_FOUND'; end if;
end;
$$;
```

---

## Reglas

Columnas de 0 a 24 y filas de 0 a 17.

| Tema           | Regla                                                                                                                       |
| -------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Pantalla       | Mundo de 800 × 600. Casillas de 32. Tablero de 800 × 576, con la esquina superior izquierda en (0, 12).                     |
| Inicio         | 0 puntos, nivel 1 y 0 frutas. Serpiente de 3: cabeza en (8, 9) y cuerpo en (7, 9) y (6, 9). Va a la derecha.                |
| Movimiento     | Avanza de casilla en casilla. Nunca se detiene sola.                                                                        |
| Velocidad      | `min(15, 6 + (nivel - 1) × 0,5)` casillas por segundo. Llega a 15 en el nivel 19.                                           |
| Nivel          | `floor(frutas normales / 5) + 1`. Sin límite. Las carambolas no cuentan.                                                    |
| Fruta normal   | Siempre hay una, en una casilla libre al azar. Da 10 puntos y alarga la serpiente 1 casilla.                                |
| Tipos          | Cereza, naranja, uva y arándano, con la misma probabilidad. Solo cambia el dibujo.                                          |
| Crecer         | En el paso en que come una fruta normal, la cola no se mueve.                                                               |
| Carambola      | Sale al comer cada quinta fruta normal, en una casilla libre al azar. Da 50 puntos. No alarga ni cuenta para el nivel.      |
| Tiempo         | La carambola dura 5 segundos de juego. Si acaba justo en un paso, primero se mueve la serpiente.                            |
| Dos carambolas | No pueden coincidir. Si toca una nueva, sustituye a la anterior y vuelve a 5 segundos.                                      |
| Choque         | Muere al salir del tablero o entrar en su cuerpo. Puede entrar en la casilla de la cola si la cola se va en ese mismo paso. |
| Victoria       | Al ocupar las 450 casillas. Abre `¡VICTORIA!`. No hay premio.                                                               |
| Derrota        | Al chocar o al pulsar `FIN`.                                                                                                |
| Vidas          | No hay. La barra no las muestra.                                                                                            |

**Orden al comer una fruta normal:**

1. Sumar los puntos, alargar la serpiente y calcular el nivel.
2. Si ocupa 450 casillas, es victoria.
3. Colocar otra fruta normal en una casilla libre. Si solo queda la de la carambola, la carambola desaparece y la fruta ocupa su sitio.
4. Si era la quinta, colocar la carambola en otra casilla libre.

**Para que vaya igual en todas las pantallas:** el motor avanza de suceso en suceso (pasos y fin de la carambola), como CAÍDA. El tiempo sobrante de cada fotograma se conserva. Cada fotograma cuenta como mucho 0,05 segundos.

---

## Controles

| Entrada          | Acción               | Al mantenerla |
| ---------------- | -------------------- | ------------- |
| Flechas o `WASD` | Cambiar de dirección | No se repite  |
| `Espacio`        | Empezar              | No se repite  |
| `P`              | Pausar o continuar   | No se repite  |

- `WASD` son posiciones del teclado (`KeyW`, `KeyA`, `KeyS`, `KeyD`), para que funcionen igual en cualquier idioma.
- Los giros se guardan en una cola de 2 como máximo. Cada paso usa uno. Si está llena, el giro nuevo se ignora.
- Se ignora un giro igual o contrario a la última dirección guardada. Si la cola está vacía, se compara con la dirección actual.
- Pausar, reanudar, terminar o empezar vacía la cola. La serpiente conserva su dirección al reanudar.
- Con la partida en marcha, `Espacio` no hace nada.
- Las flechas y `Espacio` no mueven la página, salvo en la ventana de fin.
- Las teclas se ignoran en campos, botones y enlaces, y con Ctrl, Cmd o Alt.

---

## Estados y aspecto

| Estado    | Qué se ve                                                                                                                                                                         |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ready`   | Título, controles y `PULSA ESPACIO PARA EMPEZAR`. Detrás, el tablero y la serpiente, sin fruta. En táctil sin ratón: `NECESITAS UN TECLADO PARA JUGAR` en lugar de los controles. |
| `running` | Tablero, serpiente, fruta y, si toca, carambola.                                                                                                                                  |
| `paused`  | Partida congelada con `EN PAUSA` y `PULSA P O REANUDAR PARA CONTINUAR`.                                                                                                           |
| `over`    | Ventana `FIN DEL JUEGO` o `¡VICTORIA!`. Detrás queda la última posición.                                                                                                          |

| Elemento              | Color                                                          |
| --------------------- | -------------------------------------------------------------- |
| Fondo                 | Negro                                                          |
| Líneas de la grilla   | `--line-2`                                                     |
| Borde del tablero     | `--cyan`                                                       |
| Cuerpo                | `--green`                                                      |
| Cabeza                | `--green`, más intensa, con dos ojos negros hacia donde avanza |
| Cabeza tras chocar    | `--magenta`                                                    |
| Cereza                | `#ff3b30`                                                      |
| Naranja               | `#ff7700`                                                      |
| Uva                   | `#b44dff`                                                      |
| Arándano              | `#3d7bff`                                                      |
| Tallos y hojas        | `--green`                                                      |
| Carambola y su anillo | `--yellow`                                                     |

- Todo se dibuja en canvas, con un brillo suave. El borde va por dentro del canvas para que no se corte a los lados.
- Cada fruta normal es un dibujo propio de 8 × 8 píxeles de 3 unidades. Las cuatro tienen formas distintas. No se copian ni se calcan las de `fruits.png`.
- La carambola es una estrella de 5 puntas. Un anillo a su alrededor se acorta con el tiempo. En los 2 últimos segundos parpadea 2 veces por segundo, según el tiempo del juego.
- La cabeza se pinta de magenta al chocar, no al pulsar `FIN`.
- No hay imágenes ni sonido. La portada no cambia.

---

## Archivos

**Nuevos:**

- `lib/serpentina.ts`: motor, sin React.
- `components/serpentina-player.tsx`: une el motor, los controles y la pantalla común.
- `supabase/migrations/<versión>_add_game_serpentina.sql`
- `supabase/migrations/<versión>_enable_scores_serpentina.sql`

**Modificados:**

- `app/games/[id]/play/page.tsx`: `serpentina` usa `SerpentinaPlayer`.

Las piezas comunes no cambian: `won`, la barra sin vidas y el título `¡VICTORIA!` ya existen.

---

## Plan de implementación

Antes de empezar, leer `.agents/skills/nuevo-juego/references/motor.md` y `.agents/skills/nuevo-juego/references/plataforma.md`, además de las guías de Next.js que hagan falta en `node_modules/next/dist/docs/`.

1. **Motor.** Crear `lib/serpentina.ts` con el contrato de `lib/game-engine.ts`. Comprobar: `npm run build` pasa.
2. **Partida.** Crear `SerpentinaPlayer` y conectarlo a la ruta. Comprobar: se puede jugar hasta chocar y el final dice `RANKING: PRONTO`.
3. **Estados y aspecto.** Inicio, pausa, foco, fin, frutas y neón, con `/frontend-design`. Comprobar: capturas a 1440 y 375 px en `.playwright-screenshots/`.
4. **Catálogo.** Desplegar antes si hay web publicada. Pedir confirmación y aplicar `add_game_serpentina`. Comprobar: la ficha dice `TECLADO` y el ranking, `PRONTO`.
5. **Ranking.** Confirmar que el código está desplegado si hay web publicada. Pedir confirmación y aplicar `enable_scores_serpentina`. Comprobar: límites y guardado.
6. **Cierre.** Ejecutar `npm run lint` y `npm run build`, y revisar todos los criterios.

Para probar la victoria y los casos raros se puede ejecutar el motor con un estado preparado, pero sin dejar atajos en el código final.

---

## Criterios de aceptación

**Juego**

- [x] El tablero tiene 25 × 18 casillas de 32 y sus cuatro bordes se ven.
- [x] Empieza con 0 puntos, nivel 1 y una serpiente de 3 con la cabeza en (8, 9), hacia la derecha.
- [x] Va a 6 casillas por segundo en el nivel 1, 6,5 en el 2 y 15 desde el 19.
- [x] El nivel sube cada 5 frutas normales y las carambolas no lo cambian.
- [x] Siempre hay una fruta normal durante la partida, y nunca sale sobre la serpiente ni sobre la carambola.
- [x] Una fruta normal suma 10 puntos y alarga la serpiente 1 casilla, una sola vez.
- [x] Salen los cuatro tipos de fruta y todos valen lo mismo.
- [x] La carambola sale tras cada quinta fruta normal, en una casilla libre.
- [x] La carambola suma 50 puntos y no alarga la serpiente.
- [x] La carambola desaparece a los 5 segundos de juego.
- [x] Si la carambola caduca justo en un paso, la serpiente aún puede comerla.
- [x] Si sale otra carambola, sustituye a la anterior y vuelve a 5 segundos.
- [x] Tocar cualquiera de las cuatro paredes abre `FIN DEL JUEGO`.
- [x] Entrar en el cuerpo abre `FIN DEL JUEGO`.
- [x] Entrar en la casilla que la cola deja libre en ese paso no mata.
- [x] Si la única casilla libre tiene una carambola, la fruta normal ocupa su lugar.
- [x] Al ocupar las 450 casillas se abre `¡VICTORIA!`, sin puntos extra.
- [x] Tras ganar y jugar de nuevo, una derrota muestra `FIN DEL JUEGO`.
- [x] `FIN` abre `FIN DEL JUEGO` durante la partida y la pausa.
- [x] Las flechas y `WASD` hacen lo mismo y no se repiten al mantenerlas.
- [x] Yendo a la derecha, pulsar izquierda no hace nada.
- [x] Yendo a la derecha, pulsar rápido arriba e izquierda gira en dos pasos seguidos y no mata por sí solo.
- [x] Un tercer giro con la cola llena se ignora.
- [x] Con la partida en marcha, `Espacio` no hace nada.
- [x] La barra no muestra vidas.
- [x] Las cuatro frutas se distinguen a 375 px y cada elemento usa su color de la tabla.
- [x] La carambola es una estrella, su anillo se acorta y parpadea en los 2 últimos segundos.
- [x] La cabeza se vuelve magenta al chocar, pero no al pulsar `FIN`.
- [x] Nada se mueve hasta pulsar `Espacio`, y ese toque no hace otra acción.
- [x] `P` y el botón pausan y reanudan; en pausa no avanza ningún tiempo, tampoco el de la carambola.
- [x] Cambiar de pestaña o ventana pausa y no reanuda solo.
- [x] Pausar con una tecla pulsada no la deja activada y vacía los giros guardados.
- [x] Tras `REANUDAR`, las teclas controlan el juego y `Espacio` no pulsa el botón.
- [x] `JUGAR DE NUEVO` reinicia todos los valores.
- [x] Entrar y salir cinco veces no acelera el juego ni repite acciones.
- [x] El juego va igual de rápido a 60 y 120 Hz.
- [x] No hay atajos que permitan conseguir puntos sin jugar.
- [x] En una pantalla táctil sin ratón se ve `NECESITAS UN TECLADO PARA JUGAR`.

**Catálogo y ranking**

- [x] SERPENTINA sigue en el puesto 4, en la portada y en el filtro `ARCADE`; su ficha dice `TECLADO` y muestra el texto nuevo.
- [x] Antes de la segunda migración, la ficha y el final muestran que el ranking no está disponible.
- [x] Con sesión, guardar crea una sola marca con los puntos de la barra.
- [x] Un invitado no puede guardar y ve el enlace para entrar.
- [x] Con 0 puntos no se puede guardar.
- [x] Se aceptan 8920 puntos y se rechazan 8921.
- [x] La marca aparece en la ficha, el Salón y la biblioteca.
- [x] Los SQL del repo coinciden con los aplicados y no hay avisos nuevos de seguridad.

**General**

- [x] ASTEROIDES, BLOQUE BUSTER, CAÍDA y GLOTÓN (simulado) funcionan igual que antes.
- [x] El proyecto no contiene copias de `fruits.png` fuera de `references/`, y la partida no pide imágenes a la red.
- [x] A 375 px no hay scroll horizontal.
- [x] Las teclas del juego no mueven la página.
- [x] La consola no muestra errores ni avisos de hidratación.
- [x] `npm run lint` y `npm run build` terminan sin errores.

---

## Decisiones

**Del usuario:**

- **Sí:** frutas propias de neón. Las de `fruits.png` no tienen licencia clara.
- **Sí:** las paredes matan, como en el Snake clásico.
- **Sí:** 10 puntos por fruta y una especial de 50 durante 5 segundos, cada 5 frutas.
- **Sí:** flechas y `WASD`. Todos compiten igual.
- **Sí:** tablero de 25 × 18.
- **Sí:** subir de velocidad por niveles, cada 5 frutas, de 6 a 15.
- **Sí:** victoria al llenar el tablero, sin premio.

**De la spec, para revisar:**

- **Sí:** convertir la SERPENTINA del catálogo. Ya es este juego y no usa una marca.
- **Sí:** +0,5 casillas por segundo en cada nivel. Con +1 se llegaría al máximo muy pronto.
- **Sí:** la carambola no alarga. Así siempre conviene ir a por ella.
- **Sí:** cola de 2 giros. Permite giros rápidos sin volverse contra uno mismo.
- **Sí:** movimiento de casilla en casilla. Es fiel al género y lo que se ve es lo que choca.
- **No:** portada nueva. La actual ya representa el juego.
- **No:** cambiar la marca inventada de 7820 de la portada. Está por debajo del máximo.

---

## Riesgos

| Riesgo                                                        | Mitigación                                                                                                      |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Se envían puntos falsos por debajo del máximo.                | Aceptado. El ranking no debe dar premios.                                                                       |
| La base de datos cambia antes que la web publicada.           | Desplegar primero y activar el ranking al final.                                                                |
| `fruits.png` acaba publicado al subir `references/` a GitHub. | Hoy no está en Git. Decidir si se sube o se ignora antes de hacer commit.                                       |
| La serpiente larga va lenta por el brillo.                    | Dibujar todo el cuerpo en un solo trazo, con una sola sombra.                                                   |
| En 5 segundos no se llega a algunas carambolas lejanas.       | Aceptado: a 6,5 casillas por segundo (nivel 2, la primera carambola) se recorren 32; la distancia máxima es 41. |

---

## Lo que **no** entra en esta spec

- Controles táctiles, ratón o mando.
- Sonido.
- Imágenes de `fruits.png`.
- Obstáculos, otros tableros u otros modos.
- Comprobar las partidas en el servidor.
- Tests automatizados.

Cada punto, si llega, va en su propia spec.
