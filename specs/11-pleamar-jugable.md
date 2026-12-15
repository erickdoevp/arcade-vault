# SPEC NN — PLEAMAR jugable y con ranking

> **Estado:** Implementado
> **Tema:** El océano.
> **Depende de:** SPEC 05, SPEC 06, SPEC 07, SPEC 08
> **Fecha:** 2026-12-03
> **Objetivo:** Añadir PLEAMAR, un juego real en el que controlas la marea para que los barcos crucen entre las rocas, con victoria y un ranking de verdad.

---

## Por qué existe esta spec

El catálogo no tiene ningún juego sobre el mar ni ninguno en el que muevas el escenario en vez de un personaje.

- **Tema:** el océano es el mando. Subes y bajas el nivel del mar.
- **Cómo cambia el juego:** no manejas los barcos. Avanzan solos y flotan todos a la misma altura. Si la marea ayuda a uno, puede hundir a otro.
- **Origen:** idea y reglas propias. No se copia código ni material de otro juego.
- **Licencia:** no hace falta ninguna. Todo se dibuja con código propio.
- **Parecidos:** una búsqueda rápida en internet no confirmó ningún juego con esta misma idea. Hay otros que usan la marea para resolver puzles.

---

## Alcance

**Entra:**

- PLEAMAR, juego nuevo al final del catálogo.
- Motor con 8 niveles, pantalla de inicio, pausa, ventana de fin y victoria.
- Portada, ficha y partida.
- Aviso en pantallas táctiles: hace falta un teclado.
- Ranking real, activado tras probar el juego.

**Fuera de alcance:**

- Controles táctiles, ratón o mando.
- Sonido e imágenes.
- Rocas que se mueven, enemigos u otros tipos de barco.
- Otros modos o más niveles.
- Comprobar las partidas en el servidor.
- Tests automatizados.

---

## Catálogo

| Campo        | Valor                                                                                                                                                                                       |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`         | `pleamar`                                                                                                                                                                                   |
| `title`      | PLEAMAR                                                                                                                                                                                     |
| `short`      | Tú eres la marea: guía los barcos entre las rocas.                                                                                                                                          |
| `long`       | Sube y baja el mar para que los barcos crucen los pasos de roca. Todos flotan a la misma altura, así que salvar a uno puede hundir a otro. Recoge botellas brillantes y completa 8 niveles. |
| `cat`        | `ARCADE`                                                                                                                                                                                    |
| `cover`      | `cover-pleamar`                                                                                                                                                                             |
| `color`      | `cyan`                                                                                                                                                                                      |
| `controls`   | `TECLADO`                                                                                                                                                                                   |
| `sort_order` | `max(sort_order) + 1` (10, según las migraciones del repo)                                                                                                                                  |
| `max_score`  | 10300                                                                                                                                                                                       |

`scores_enabled` empieza en `false`, su valor por defecto.

**Cuenta del máximo:**

1. Hay 8 niveles con 6 barcos: `8 × 6 = 48` barcos. A 100 puntos, son `4800`.
2. Cada barco trae como mucho una botella: `48 × 50 = 2400`.
3. Un nivel sin hundidos da 200: `8 × 200 = 1600`.
4. Ganar con 3 vidas da `3 × 500 = 1500`.
5. Total: `4800 + 2400 + 1600 + 1500 = ` **10.300**. Es el máximo exacto; no hace falta margen.

No hay tablas nuevas. Son dos migraciones. Antes de cada una hay que pedir confirmación y, si hay web publicada, desplegar el código.

```sql
-- add_game_pleamar
insert into public.games
  (id, title, short, long, cat, cover, color, controls, sort_order)
select
  'pleamar',
  'PLEAMAR',
  'Tú eres la marea: guía los barcos entre las rocas.',
  'Sube y baja el mar para que los barcos crucen los pasos de roca. Todos flotan a la misma altura, así que salvar a uno puede hundir a otro. Recoge botellas brillantes y completa 8 niveles.',
  'ARCADE', 'cover-pleamar', 'cyan', 'TECLADO', max(sort_order) + 1
from public.games;
```

```sql
-- enable_scores_pleamar
do $$
begin
  update public.games
  set scores_enabled = true, max_score = 10300
  where id = 'pleamar';
  if not found then raise exception 'GAME_NOT_FOUND'; end if;
end;
$$;
```

---

## Reglas

Las posiciones son (x, y). La `y` crece hacia abajo: si el mar sube, su `y` baja.

| Tema            | Regla                                                                                                                                                                                  |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pantalla        | Mundo de 800 × 600.                                                                                                                                                                    |
| Inicio          | 0 puntos, 3 vidas, nivel 1 y marea en y = 330.                                                                                                                                         |
| Marea           | Una línea horizontal. Se mueve a 360 por segundo, sin inercia, entre y = 150 y y = 510.                                                                                                |
| Barco           | Rectángulo de choque de 28 × 24. Su centro está siempre a la altura exacta de la marea. Avanza a la derecha.                                                                           |
| Salida          | 6 barcos por nivel. Cada uno aparece con el centro en x = -14.                                                                                                                         |
| Pasos           | 4 columnas de roca de 16 de ancho, con centro en x = 130, 310, 490 y 670. Cada una tiene un hueco.                                                                                     |
| Altura del paso | El centro de cada hueco es un entero al azar de 240 a 420, incluidos. Desde el segundo, dista al menos 60 del centro anterior. Todos los valores válidos tienen la misma probabilidad. |
| Roca            | Ocupa la columna desde y = 60 hasta el hueco y desde el hueco hasta y = 600. No bloquea el agua.                                                                                       |
| Dentro del paso | Un barco está dentro si su centro dista menos de 22 del centro de la columna, en horizontal.                                                                                           |
| Choque          | Dentro del paso, se hunde si la marea dista **más de** `hueco / 2 - 12` del centro del hueco. Se comprueba todo el tiempo, no solo al entrar.                                          |
| Hundirse        | El barco desaparece, se resta 1 vida y no da los 100 puntos. Los demás siguen. Las botellas ya recogidas se conservan.                                                                 |
| Puerto          | Un barco llega cuando su centro está en x = 814 o más. Da 100 puntos.                                                                                                                  |
| Botella         | Al salir cada barco aparece una, en un paso sin botella elegido al azar. Si los 4 tienen, no aparece.                                                                                  |
| Sitio           | Está en el centro de la columna, a `hueco / 2 - 28` del centro del hueco. Arriba o abajo, al 50 %.                                                                                     |
| Recoger         | Un barco que está dentro del paso y no choca la recoge si la marea dista 12 o menos de la botella. Da 50 puntos. Vale cualquier barco.                                                 |
| Nivel nuevo     | Cuando los 6 barcos han llegado o se han hundido y queda alguna vida. Si no se hundió ninguno, da 200 puntos.                                                                          |
| Cambio de nivel | Se crean pasos nuevos, se borran las botellas y la marea vuelve a 330. Puntos y vidas se conservan.                                                                                    |
| Aviso           | Cada nivel, también el 1, empieza con 1,5 segundos de `MAREA` y su número. No hay barcos, pero la marea ya se mueve.                                                                   |
| Victoria        | Al completar el nivel 8. Da los 200 puntos si toca, y 500 por cada vida. Abre `¡VICTORIA!`.                                                                                            |
| Derrota         | Con 0 vidas o al pulsar `FIN`. No hay premio.                                                                                                                                          |
| Esperar         | Los barcos nunca se paran. Esperar no da puntos.                                                                                                                                       |

**Niveles:**

| Nivel | Velocidad (por segundo) | Distancia entre salidas | Hueco | Margen de paso | Botella, desde el centro |
| ----- | ----------------------- | ----------------------- | ----- | -------------- | ------------------------ |
| 1     | 70                      | 720                     | 150   | ±63            | ±47                      |
| 2     | 80                      | 720                     | 140   | ±58            | ±42                      |
| 3     | 50                      | 450                     | 140   | ±58            | ±42                      |
| 4     | 55                      | 450                     | 130   | ±53            | ±37                      |
| 5     | 60                      | 450                     | 120   | ±48            | ±32                      |
| 6     | 65                      | 450                     | 110   | ±43            | ±27                      |
| 7     | 72                      | 450                     | 100   | ±38            | ±22                      |
| 8     | 80                      | 450                     | 90    | ±33            | ±17                      |

En los niveles 1 y 2 solo hay un barco entre los pasos. Desde el 3 hay dos a la vez: por eso la velocidad baja al principio.

El barco número `k`, contando desde 0, sale cuando el nivel ha avanzado `k × distancia`. El nivel avanza a la velocidad de la tabla, desde que acaba el aviso. Así, el primero sale en el primer paso tras el aviso.

**Orden de cada paso del motor:**

1. Mover la marea.
2. Si hay aviso, restarle tiempo y acabar aquí.
3. Mover los barcos que ya estaban. Después, avanzar el nivel y sacar el barco que toque, con su botella. El nuevo no se mueve hasta el paso siguiente.
4. Para cada barco, del más antiguo al más nuevo: comprobar el choque, luego la botella y luego la llegada. Si se hunde, no puede hacer lo demás.
5. Si no quedan vidas, es derrota, aunque fuera el último barco.
6. Si ya no queda ningún barco por resolver, dar el premio del nivel. Después, pasar de nivel o ganar.

**Para que vaya igual en todas las pantallas:** el motor avanza en pasos fijos de 1/120 de segundo. El tiempo sobrante de cada fotograma se conserva. Cada fotograma cuenta como mucho 0,05 segundos.

**¿Siempre se puede superar?** Sí. Dos barcos nunca están dentro de pasos a la vez:

1. Entre una entrada y la siguiente hay al menos 180 de distancia en los niveles 1 y 2, y 90 en los demás. Cada cruce ocupa 44. Quedan libres 136 o 46.
2. Lo más que debe moverse la marea para recoger dos botellas seguidas es `180 + 2 × botella - 24`.
3. En el nivel 8 son `180 + 34 - 24 = 190`: hacen falta 0,528 segundos y hay `46 / 80 = 0,575`.
4. Los demás niveles tienen más margen: en el 7 hacen falta 0,556 y hay 0,639; en el 1, 0,694 y hay 1,943.
5. El primer paso también da tiempo. El primer barco tarda 1,525 segundos en llegar a él en el nivel 8 y la marea ya está en 330.

Una simulación de estas reglas lo confirma. Se jugaron 20 partidas al azar por cada caso:

| Jugador automático   | Partidas ganadas | Puntuación máxima (10.300) |
| -------------------- | ---------------- | -------------------------- |
| Sin retraso          | 20 de 20         | 20 de 20                   |
| Con 0,2 s de retraso | 20 de 20         | 20 de 20                   |
| Con 0,3 s de retraso | 14 de 20         | 14 de 20                   |

Una partida completa dura unos 7 minutos.

---

## Controles

| Entrada   | Acción             | Al mantenerla  |
| --------- | ------------------ | -------------- |
| `↑` o `W` | Subir la marea     | Sube sin parar |
| `↓` o `S` | Bajar la marea     | Baja sin parar |
| `Espacio` | Empezar            | No se repite   |
| `P`       | Pausar o continuar | No se repite   |

- `W` y `S` son posiciones del teclado (`KeyW`, `KeyS`), para que funcionen igual en cualquier idioma.
- Si se pulsan subir y bajar a la vez, la marea se queda quieta.
- Pulsar `↑` y `W` juntas no sube más rápido. Con `↓` y `S` pasa lo mismo.
- Con la partida en marcha, `Espacio` no hace nada.
- Pausar, perder el foco o terminar suelta todas las teclas.
- Las flechas y `Espacio` no mueven la página, salvo en la ventana de fin.
- Las teclas se ignoran en campos, botones y enlaces, y con Ctrl, Cmd o Alt.

---

## Estados y aspecto

| Estado    | Qué se ve                                                                                                                                                                                 |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ready`   | Título, controles y `PULSA ESPACIO PARA EMPEZAR`. Detrás, el mar y los 4 pasos, sin barcos ni botellas. En táctil sin ratón: `NECESITAS UN TECLADO PARA JUGAR` en lugar de los controles. |
| `running` | Mar, pasos, barcos y botellas. Arriba, `BARCOS` y los resueltos de 6, por ejemplo `BARCOS 2/6`. En el aviso, `MAREA` y el nivel, centrado en (400, 110).                                  |
| `paused`  | Partida congelada con `EN PAUSA` y `PULSA P O REANUDAR PARA CONTINUAR`.                                                                                                                   |
| `over`    | Ventana `FIN DEL JUEGO` o `¡VICTORIA!`. Detrás queda la última imagen, quieta.                                                                                                            |

Al pulsar `Espacio` se crean pasos nuevos; pueden ser distintos de los que se veían en el inicio.

| Elemento           | Color                           |
| ------------------ | ------------------------------- |
| Fondo              | Negro                           |
| Línea de la marea  | `--cyan`                        |
| Agua bajo la línea | `--cyan` al 12 %                |
| Roca               | `--bg-3`, con borde `--ink-dim` |
| Bordes del hueco   | `--green`                       |
| Barco              | `--ink`                         |
| Barco hundido      | `--magenta`                     |
| Botella            | `--yellow`                      |
| Texto `BARCOS`     | `--ink-dim`                     |
| Texto `MAREA`      | `--cyan`                        |

- Todo se dibuja en canvas, con un brillo suave.
- El agua se dibuja por encima de la roca, para que se note qué parte está sumergida.
- La línea del mar es recta. No hay olas, para que se vea bien si un barco cabe.
- El barco es un casco y una vela triangular, dentro de su rectángulo de 28 × 24.
- La botella es un rombo de 14 × 14.
- El barco hundido se queda donde chocó y se apaga en 0,4 segundos de juego. Ya no choca.
- `BARCOS` va centrado en (400, 30). Los puntos, las vidas y el nivel van solo en la barra.
- **Portada nueva, `cover-pleamar`:** SVG en línea de 320 × 200. Cielo negro, mar cian en la mitad de abajo, dos columnas de roca con hueco verde, un barco blanco entre ellas y un rombo amarillo. Solo usa colores de la plataforma.

---

## Archivos

**Nuevos:**

- `lib/pleamar.ts`: motor, sin React.
- `components/pleamar-player.tsx`: une el motor, los controles y la pantalla común.
- `supabase/migrations/<versión>_add_game_pleamar.sql`
- `supabase/migrations/<versión>_enable_scores_pleamar.sql`

**Modificados:**

- `app/globals.css`: portada `cover-pleamar`.
- `app/games/[id]/play/page.tsx`: `pleamar` usa `PleamarPlayer`.

Las piezas comunes no cambian: las vidas, `won` y el título `¡VICTORIA!` ya existen.

---

## Plan de implementación

Antes de empezar, leer `.agents/skills/nuevo-juego/references/motor.md` y `.agents/skills/nuevo-juego/references/plataforma.md`, además de las guías de Next.js que hagan falta en `node_modules/next/dist/docs/`.

1. **Motor.** Crear `lib/pleamar.ts` con el contrato de `lib/game-engine.ts`. Comprobar: `npm run build` pasa.
2. **Partida.** Crear `PleamarPlayer` y conectarlo a la ruta. Comprobar: `npm run build` pasa.
3. **Portada.** Crear `cover-pleamar` con `/frontend-design`. Comprobar: `npm run build` pasa y la portada se distingue en miniatura.
4. **Catálogo.** Desplegar antes si hay web publicada. Pedir confirmación y aplicar `add_game_pleamar`. Compilar de nuevo. Comprobar: la ficha abre, dice `TECLADO` y el ranking, `PRONTO`.
5. **Prueba del juego.** Jugar en el navegador. Comprobar: se puede ganar y perder, y el final dice `RANKING: PRONTO`.
6. **Estados y aspecto.** Inicio, pausa, foco, fin y neón, con `/frontend-design`. Comprobar: capturas a 1440 y 375 px en `.playwright-screenshots/`.
7. **Ranking.** Confirmar que el código está desplegado si hay web publicada. Pedir confirmación y aplicar `enable_scores_pleamar`. Comprobar: límites y guardado.
8. **Cierre.** Ejecutar `npm run lint` y `npm run build`, y revisar todos los criterios.

Para probar la victoria y los casos raros se puede ejecutar el motor con un estado preparado, pero sin dejar atajos en el código final.

---

## Criterios de aceptación

**Juego**

- [x] Empieza con 0 puntos, 3 vidas, nivel 1 y la marea en y = 330.
- [x] La marea se mueve a 360 por segundo, sin inercia, y no sale de y = 150 a 510.
- [x] `↑` y `W` suben; `↓` y `S` bajan; al mantenerlas, la marea sigue moviéndose.
- [x] Con subir y bajar a la vez la marea no se mueve, y pulsar las dos teclas de un mismo sentido no la acelera.
- [x] Todos los barcos están siempre a la altura exacta de la marea.
- [x] Hay 4 pasos con centro en x = 130, 310, 490 y 670.
- [x] El centro de cada hueco está entre 240 y 420 y dista al menos 60 del paso anterior.
- [x] Los 8 niveles usan la velocidad, la distancia y el hueco de la tabla.
- [x] Salen 6 barcos por nivel, cada uno desde x = -14.
- [x] Un barco dentro del paso se hunde si la marea sale del margen, también a mitad del cruce.
- [x] Justo en el borde del margen no se hunde.
- [x] Fuera de los pasos, ningún barco se hunde.
- [x] Hundirse resta 1 vida, no da 100 puntos y deja seguir a los demás barcos.
- [x] Cada barco que llega a x = 814 da 100 puntos una sola vez.
- [x] Al salir cada barco aparece una botella en un paso libre; si los 4 están llenos, no aparece.
- [x] La botella sale arriba o abajo, a la distancia de la tabla.
- [x] Recoger una botella a 12 o menos de la marea da 50 puntos una sola vez.
- [x] Un barco que choca no recoge la botella en ese paso del motor.
- [x] Completar un nivel sin hundidos da 200 puntos; con algún hundido, 0.
- [x] Al cambiar de nivel, los pasos son nuevos, no hay botellas, la marea vuelve a 330 y se conservan puntos y vidas.
- [x] El aviso dura 1,5 segundos en cada nivel, sin barcos y con la marea ya controlable.
- [x] Con 0 vidas se abre `FIN DEL JUEGO`, aunque fuera el último barco del nivel 8, sin premio.
- [x] Al completar el nivel 8 se abre `¡VICTORIA!` y se suman 500 puntos por vida.
- [x] Una partida perfecta termina con 10.300 puntos.
- [x] `FIN` abre `FIN DEL JUEGO` durante la partida y la pausa, sin premio.
- [x] Tras ganar y jugar de nuevo, una derrota muestra `FIN DEL JUEGO`.
- [x] Dos barcos nunca están dentro de pasos a la vez.
- [x] Esperar sin pulsar nada no da puntos por sí solo, salvo los de barcos que pasen.
- [x] Cada elemento usa su color de la tabla y el agua se dibuja sobre la roca.
- [x] El barco hundido se ve magenta y se apaga en 0,4 segundos.
- [x] `BARCOS` muestra cuántos barcos del nivel se han resuelto.
- [x] El inicio muestra el mar y los pasos, sin barcos ni botellas.
- [x] Con la partida en marcha, `Espacio` no hace nada.
- [x] Las teclas se ignoran en campos, botones y enlaces, y con Ctrl, Cmd o Alt.
- [x] Nada se mueve hasta pulsar `Espacio`, y ese toque no hace otra acción.
- [x] `P` y el botón pausan y reanudan; en pausa no avanza ningún tiempo, tampoco el del aviso.
- [x] Cambiar de pestaña o ventana pausa y no reanuda solo.
- [x] Pausar con una tecla pulsada no la deja activada.
- [x] Tras `REANUDAR`, las teclas controlan el juego y `Espacio` no pulsa el botón.
- [x] `JUGAR DE NUEVO` reinicia todos los valores.
- [x] Entrar y salir cinco veces no acelera el juego ni repite acciones.
- [x] El juego va igual de rápido a 60 y 120 Hz.
- [x] No hay atajos que permitan conseguir puntos sin jugar.
- [x] En una pantalla táctil sin ratón se ve `NECESITAS UN TECLADO PARA JUGAR`.

**Catálogo y ranking**

- [x] PLEAMAR aparece al final del catálogo y en el filtro `ARCADE`; su ficha dice `TECLADO`.
- [x] La portada se distingue en miniatura, a 375 px y en la ficha.
- [x] Antes de la segunda migración, la ficha y el final muestran que el ranking no está disponible.
- [x] Con sesión, guardar crea una sola marca con los puntos de la barra, tanto al ganar como al perder.
- [x] Un invitado no puede guardar y ve el enlace para entrar.
- [x] Con 0 puntos no se puede guardar.
- [x] Se aceptan 10300 puntos y se rechazan 10301.
- [x] La marca aparece en la ficha, el Salón y la biblioteca.
- [x] Los SQL del repo coinciden con los aplicados y no hay avisos nuevos de seguridad.

**General**

- [x] ASTEROIDES, BLOQUE BUSTER, CAÍDA, SERPENTINA y GLOTÓN (simulado) funcionan igual que antes.
- [x] La partida no pide imágenes ni sonidos a la red.
- [x] A 375 px no hay scroll horizontal.
- [x] Las teclas del juego no mueven la página.
- [x] La consola no muestra errores ni avisos de hidratación.
- [x] `npm run lint` y `npm run build` terminan sin errores.

---

## Decisiones

**Del usuario:**

- **Sí:** el tema es el océano.

**De la spec, para revisar:**

- **Sí:** juego nuevo. Ningún simulado trata de esto: RANARIA cruza un río, pero no controla el agua.
- **Sí:** controlar el mar y no los barcos. Es lo que hace distinto al juego.
- **Sí:** 8 niveles, 6 barcos y victoria. Da una partida de unos 7 minutos y un máximo exacto.
- **Sí:** alturas al azar. Así no se puede aprender de memoria.
- **Sí:** 100 por barco, 50 por botella, 200 por nivel perfecto y 500 por vida. Llegar vale más que arriesgar.
- **Sí:** 3 vidas en toda la partida, sin vidas extra.
- **Sí:** marea sin inercia. Es más fácil de entender y responde al momento.
- **Sí:** el nivel 3 va más lento que el 2, porque estrena los dos barcos a la vez.
- **Sí:** categoría `ARCADE` y color `cyan`, el del mar.
- **No:** olas en la línea del mar. Harían injustos los choques.
- **No:** tres barcos entre los pasos a la vez. No habría tiempo para mover la marea.

---

## Riesgos

| Riesgo                                                                                     | Mitigación                                                                                         |
| ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| Se envían puntos falsos por debajo del máximo.                                             | Aceptado. El ranking no debe dar premios.                                                          |
| La base de datos cambia antes que la web publicada.                                        | Desplegar primero y activar el ranking al final.                                                   |
| Varios jugadores empatan con 10.300.                                                       | Aceptado. Va primero quien lo logró antes.                                                         |
| La simulación no es una persona: el nivel 8 puede ser muy difícil o muy fácil.             | Probarlo en el paso 5. Si hay que cambiar números, corregir antes esta spec y rehacer las cuentas. |
| Recoger todas las botellas del nivel 8 deja solo 0,047 segundos de margen en el peor caso. | Aceptado. Son opcionales; para solo cruzar, el peor caso pide 0,317 segundos y hay 0,575.          |
| Existe un juego parecido que la búsqueda no encontró.                                      | Nombre, reglas y estética propios.                                                                 |
| El puesto 10 no se comprobó en la base de datos.                                           | La migración usa `max(sort_order) + 1`.                                                            |

---

## Lo que **no** entra en esta spec

- Controles táctiles, ratón o mando.
- Sonido e imágenes.
- Rocas que se mueven, enemigos u otros tipos de barco.
- Otros modos o más niveles.
- Comprobar las partidas en el servidor.
- Tests automatizados.

Cada punto, si llega, va en su propia spec.
