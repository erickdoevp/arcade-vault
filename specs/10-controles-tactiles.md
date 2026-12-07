# SPEC 10 — Controles táctiles en los juegos reales

> **Estado:** Implementado
> **Depende de:** SPEC 05, SPEC 07, SPEC 08, SPEC 09
> **Fecha:** 2026-12-07
> **Objetivo:** Poder jugar los cuatro juegos reales en un móvil con pantalla táctil, mediante un mando virtual con botones en pantalla.

---

## Por qué existe esta spec

Hoy los cuatro juegos reales solo se juegan con teclado. En una pantalla táctil sin ratón, la pantalla de inicio muestra `NECESITAS UN TECLADO PARA JUGAR` y no se puede jugar.

- Las specs 05, 07, 08 y 09 dejaron los controles táctiles fuera de alcance. Esta spec los añade.
- Los motores solo escuchan `keydown` y `keyup` en `window`. Un botón no puede llegar a ellos sin cambiar el contrato de `lib/game-engine.ts`.
- Los criterios de esas specs que piden ver `NECESITAS UN TECLADO PARA JUGAR` quedan obsoletos.

---

## Alcance

**Entra:**

- Mando virtual en pantalla para ASTEROIDES, BLOQUE BUSTER, CAÍDA y SERPENTINA: cruceta a la izquierda y botones de acción a la derecha.
- Dos métodos nuevos en el contrato del motor: `press(action)` y `release(action)`. Los cuatro motores los implementan.
- El mando solo se ve en pantallas táctiles sin ratón.
- Funciona en vertical (mando bajo el canvas) y en horizontal (mando a los lados del canvas).
- Botón `EMPEZAR` en la pantalla de inicio, solo en táctil. Sustituye a `PULSA ESPACIO PARA EMPEZAR`.
- Desaparece el aviso `NECESITAS UN TECLADO PARA JUGAR`.
- Se puede pulsar con varios dedos a la vez y deslizar el dedo de un botón a otro.
- Sin zoom, selección de texto, menú de pulsación larga ni scroll sobre el canvas y el mando.
- El campo `controls` de los cuatro juegos pasa a `TECLADO / TÁCTIL`, con una migración.
- Las guías de `/nuevo-juego` piden `press` y `release` a los juegos nuevos.

**Fuera de alcance:**

- Los cinco juegos simulados (`GamePlayer`).
- Gestos sobre el canvas (deslizar o tocar el juego).
- Vibración.
- Pantalla completa.
- Mandos físicos (Gamepad API).
- Separar el ranking por tipo de control o guardar el dispositivo.
- Elegir a qué lado va la cruceta (zurdos).
- Tests automatizados.

---

## Modelo de datos

No hay tablas ni columnas nuevas. Solo cambia el valor de `games.controls` en cuatro filas.

**Contrato del motor** (`lib/game-engine.ts`):

```ts
// Acciones del mando virtual. Cada juego usa solo algunas.
export type GameAction = 'left' | 'right' | 'up' | 'down' | 'a' | 'b';

export type GameEngine = {
  // … métodos actuales sin cambios
  press(action: GameAction): void; // igual que pulsar su tecla
  release(action: GameAction): void; // igual que soltar su tecla
};
```

**Diseño del mando** (`components/canvas-game-player.tsx`):

```ts
export type TouchLayout = {
  pad: ('left' | 'right' | 'up' | 'down')[]; // flechas visibles de la cruceta
  buttons: { action: 'a' | 'b'; label: string }[]; // botones de acción, de izquierda a derecha
};
```

`CanvasGamePlayer` recibe una prop nueva y obligatoria, `touch: TouchLayout`. Cada player define su constante `TOUCH` junto a `CONTROLS`.

---

## Mapa de botones

| Juego         | Cruceta                                | `a`      | `b`    |
| ------------- | -------------------------------------- | -------- | ------ |
| ASTEROIDES    | `left`, `right` GIRAR · `up` PROPULSAR | DISPARAR | —      |
| BLOQUE BUSTER | `left`, `right` MOVER                  | LANZAR   | —      |
| CAÍDA         | `left`, `right` MOVER · `down` BAJAR   | GIRAR    | SOLTAR |
| SERPENTINA    | `up`, `down`, `left`, `right` GIRAR    | —        | —      |

Equivalencias con el teclado:

| Juego         | `left`      | `right`      | `up`      | `down`      | `a`       | `b`     |
| ------------- | ----------- | ------------ | --------- | ----------- | --------- | ------- |
| ASTEROIDES    | `ArrowLeft` | `ArrowRight` | `ArrowUp` | —           | `Space`   | —       |
| BLOQUE BUSTER | `ArrowLeft` | `ArrowRight` | —         | —           | `Space`   | —       |
| CAÍDA         | `ArrowLeft` | `ArrowRight` | —         | `ArrowDown` | `ArrowUp` | `Space` |
| SERPENTINA    | `ArrowLeft` | `ArrowRight` | `ArrowUp` | `ArrowDown` | —         | —       |

---

## Reglas de entrada

- `press(x)` hace lo mismo que el `keydown` de su tecla y `release(x)`, lo mismo que el `keyup`. Mantener un botón equivale a mantener la tecla.
- `press` de una acción ya pulsada se ignora, como `e.repeat`.
- Las acciones que el juego no usa se ignoran.
- `press` solo actúa con la partida en marcha. En `ready`, `paused` y `over` no hace nada. En concreto, `a` no empieza la partida.
- Pausar, terminar o perder el foco de la pestaña suelta todas las acciones, igual que hoy con las teclas.
- El teclado sigue funcionando igual. Teclado y mando se pueden usar a la vez.
- Cada motor reutiliza el código de sus teclas: `onKeyDown` y `press` llaman a las mismas funciones. No se simulan eventos de teclado.

**Mando:**

- Cada dedo se sigue por su `pointerId`. Varios dedos pueden pulsar botones distintos a la vez.
- Al deslizar un dedo a otro botón, se suelta el primero y se pulsa el segundo. Al salir de todos los botones, se suelta.
- `pointerup`, `pointercancel` y perder el puntero sueltan su botón.
- Al salir de `running`, el mando olvida todos los dedos. Un dedo que sigue apoyado no vuelve a pulsar hasta levantarlo y apoyarlo de nuevo.
- Fuera de `running`, los botones se ven atenuados.

---

## Estados y aspecto en táctil

| Estado    | Qué cambia en táctil                                                                                                                           |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `ready`   | Título, selector de skins (si el juego lo tiene) y botón `EMPEZAR`. No se muestran la lista de teclas ni el aviso del teclado. Mando atenuado. |
| `running` | Mando activo.                                                                                                                                  |
| `paused`  | `EN PAUSA` y `PULSA REANUDAR PARA CONTINUAR`. Mando atenuado.                                                                                  |
| `over`    | Sin cambios: la ventana de fin ya funciona con el dedo.                                                                                        |

**Disposición:**

- **Vertical:** barra, canvas y, debajo, el mando. Cruceta a la izquierda y botones de acción a la derecha.
- **Horizontal:** barra arriba. Cruceta a la izquierda del canvas y botones a la derecha. El canvas se encoge para que barra, canvas y mando quepan en `100dvh`. La franja `crt-bottom` se oculta.
- Cada botón mide al menos 56 × 56 px. Debajo lleva su texto (`DISPARAR`, `GIRAR`…) en la fuente pixel.
- Estilo neón del proyecto. El botón pulsado brilla con el color del juego.
- El diseño visual se hace con `/frontend-design`.

**Protecciones**, solo en el canvas y el mando:

- `touch-action: none`, `user-select: none`, `-webkit-touch-callout: none` y sin resaltado al tocar.
- Se cancela `contextmenu` en el mando.
- El resto de la página conserva el scroll y el zoom.

**Cuándo se ve el mando:** con la media query que ya usa `TOUCH_SHOW`: `(any-pointer: coarse) and (not (any-pointer: fine))`. En escritorio no cambia nada.

---

## Catálogo

Una migración, aplicada al final y con el código ya desplegado:

```sql
-- controles_tactiles
do $$
declare n int;
begin
  update public.games
  set controls = 'TECLADO / TÁCTIL'
  where id in ('asteroides', 'bloque-buster', 'caida', 'serpentina');
  get diagnostics n = row_count;
  if n <> 4 then raise exception 'GAMES_NOT_FOUND'; end if;
end;
$$;
```

`getGames()` está en caché: la ficha puede tardar hasta una hora en mostrar el valor nuevo.

---

## Archivos

**Nuevos:**

- `components/touch-pad.tsx`: el mando virtual. Recibe `TouchLayout`, la fase y las funciones `press` y `release`.
- `supabase/migrations/<versión>_controles_tactiles.sql`

**Modificados:**

- `lib/game-engine.ts`: `GameAction`, `press` y `release`.
- `lib/asteroids.ts`, `lib/bloque-buster.ts`, `lib/caida.ts`, `lib/serpentina.ts`: implementan `press` y `release`.
- `components/canvas-game-player.tsx`: prop `touch`, mando, botón `EMPEZAR`, texto de pausa y disposición en horizontal. Se quita el aviso del teclado.
- `components/asteroids-player.tsx`, `components/bloque-buster-player.tsx`, `components/caida-player.tsx`, `components/serpentina-player.tsx`: constante `TOUCH`.
- `app/globals.css`: estilos del mando y disposición en horizontal, si no caben en clases de Tailwind.
- `.agents/skills/nuevo-juego/SKILL.md`, `.agents/skills/nuevo-juego/references/motor.md`, `.agents/skills/nuevo-juego/references/plataforma.md` y `.agents/skills/nuevo-juego/assets/plantilla-spec.md`: los juegos nuevos implementan `press` y `release`, definen `TOUCH` y usan `TECLADO / TÁCTIL`. Se quita la regla del aviso del teclado.

**Sin cambios:**

- `components/game-player.tsx` (simulados) y `components/game-over-modal.tsx`.
- `references/implemented-games.md`: es de solo lectura. Su línea «Los cuatro se juegan con teclado» queda desfasada; la actualiza el usuario.

---

## Plan de implementación

Antes de empezar, leer `.agents/skills/nuevo-juego/references/motor.md` y las guías de Next.js que hagan falta en `node_modules/next/dist/docs/`.

1. **Contrato y motores.** Añadir `GameAction`, `press` y `release` a `lib/game-engine.ts`. En cada motor, sacar la lógica de cada tecla a funciones que usen `onKeyDown`, `onKeyUp`, `press` y `release`. Comprobar: `npm run build` pasa y el teclado funciona igual en los cuatro juegos.
2. **Mando en vertical.** Crear `components/touch-pad.tsx` con un dedo, sin deslizar. Añadir la prop `touch` a `CanvasGamePlayer` y la constante `TOUCH` a los cuatro players. Comprobar en Playwright con un iPhone emulado (390 × 844, táctil): se puede jugar a los cuatro.
3. **Inicio y pausa en táctil.** Botón `EMPEZAR`, texto de pausa nuevo y fuera el aviso del teclado. Comprobar: en táctil se empieza sin teclado; en escritorio se ve lo de antes.
4. **Varios dedos y deslizar.** Seguir cada `pointerId`, cambiar de botón al deslizar y soltar al cancelar o al salir de `running`. Comprobar con eventos de puntero simulados: girar y disparar a la vez en ASTEROIDES.
5. **Horizontal y protecciones.** Disposición a los lados, `crt-bottom` oculto y protecciones de toque. Comprobar en 844 × 390: barra, canvas y mando caben sin scroll.
6. **Aspecto.** Pulir el mando con `/frontend-design`. Comprobar: capturas en vertical, horizontal y escritorio (1440 px) en `.playwright-screenshots/`.
7. **Guías.** Actualizar los cuatro archivos de `.agents/skills/nuevo-juego/`.
8. **Catálogo.** Confirmar que el código está desplegado si hay web publicada. Pedir confirmación y aplicar `controles_tactiles`. Guardar el SQL en `supabase/migrations/`. Comprobar: las cuatro fichas dicen `TECLADO / TÁCTIL` (puede tardar una hora por la caché).
9. **Cierre.** Ejecutar `npm run lint` y `npm run build`, y revisar todos los criterios.

---

## Criterios de aceptación

**Mando**

- [x] Con un móvil emulado (táctil, sin ratón) se ve el mando en los cuatro juegos reales.
- [x] En escritorio con ratón no se ve el mando y la pantalla de inicio es igual que antes.
- [x] Ningún juego muestra `NECESITAS UN TECLADO PARA JUGAR`.
- [x] Cada juego muestra exactamente los botones de la tabla «Mapa de botones», con su texto.
- [x] Cada botón mide al menos 56 × 56 px a 390 px de ancho.
- [x] En táctil, `EMPEZAR` inicia la partida. Tocar el selector de skins no la inicia.
- [x] Antes de `EMPEZAR` y durante la pausa, los botones se ven atenuados y no hacen nada.
- [x] En pausa se lee `PULSA REANUDAR PARA CONTINUAR`, y `REANUDAR` de la barra continúa la partida.

**Por juego**

- [x] ASTEROIDES: mantener `←` o `→` gira mientras se mantiene; `↑` propulsa; `DISPARAR` dispara igual que `Espacio`.
- [x] ASTEROIDES: se puede girar, propulsar y disparar a la vez con tres dedos.
- [x] BLOQUE BUSTER: mantener `←` o `→` mueve la pala; `LANZAR` lanza la pelota.
- [x] CAÍDA: mantener `←` o `→` repite el movimiento con el mismo ritmo que la tecla; mantener `↓` baja; `GIRAR` gira una vez por toque; `SOLTAR` suelta la pieza.
- [x] SERPENTINA: cada flecha gira una vez por toque, con la misma cola de 2 giros que el teclado.

**Toque**

- [x] Deslizar el dedo de `←` a `→` sin levantarlo cambia de dirección.
- [x] Sacar el dedo de todos los botones suelta la acción.
- [x] Pausar con un botón mantenido lo suelta; al reanudar no sigue pulsado.
- [x] Una pulsación larga en el mando no abre ningún menú ni selecciona texto.
- [x] Tocar dos veces seguidas el mando o el canvas no hace zoom.
- [x] Fuera del canvas y del mando, la página sigue haciendo scroll.

**Pantalla**

- [x] A 390 × 844 (vertical), el mando está bajo el canvas y no hay scroll horizontal.
- [x] A 844 × 390 (horizontal), la cruceta está a la izquierda del canvas, los botones a la derecha, y barra, canvas y mando caben sin scroll.
- [x] Al girar el móvil durante la partida, el juego sigue y el mando cambia de sitio.

**General**

- [x] Con teclado, los cuatro juegos funcionan igual que antes, incluidos `P`, `Espacio` y las teclas mantenidas.
- [x] Los cinco juegos simulados no cambian.
- [x] Guardar una marca jugando en táctil funciona igual que con teclado.
- [x] Tras la migración, las fichas de los cuatro juegos dicen `TECLADO / TÁCTIL`.
- [x] El SQL del repo coincide con el aplicado y no hay avisos nuevos de seguridad.
- [x] Las guías de `/nuevo-juego` piden `press`, `release` y `TOUCH`, y no mencionan el aviso del teclado.
- [x] La consola no muestra errores ni avisos de hidratación.
- [x] `npm run lint` y `npm run build` terminan sin errores.

---

## Decisiones

**Del usuario:**

- **Sí:** solo los cuatro juegos reales. Los simulados no se juegan de verdad.
- **Sí:** botones en pantalla. Son precisos y sirven igual para los cuatro juegos.
- **No:** gestos sobre el canvas. Van bien en SERPENTINA, pero no en ASTEROIDES.
- **No:** un mando distinto para cada juego (mixto). Más trabajo y decisiones juego a juego.
- **Sí:** mando solo en táctil sin ratón. En escritorio no cambia nada.
- **Sí:** vertical y horizontal.
- **No:** obligar a jugar en horizontal.
- **Sí:** ampliar el contrato con `press` y `release`.
- **No:** simular eventos de teclado. Choca con los filtros de foco y de botones de los motores.
- **Sí:** botón `EMPEZAR` en táctil. Evita empezar sin querer al tocar el selector de skins.
- **Sí:** cambiar `controls` a `TECLADO / TÁCTIL` con una migración.
- **Sí:** un solo ranking para teclado y táctil. No se guarda el dispositivo.
- **Sí:** el mapa de botones de esta spec. La pausa sigue en la barra.
- **Sí:** deslizar el dedo cambia de botón, como en un mando real.
- **No:** vibración. iOS Safari no la permite.
- **Sí:** bloquear zoom, selección y menú solo en el canvas y el mando.
- **No:** pantalla completa. No funciona en iPhone Safari.

**De la spec, para revisar:**

- **Sí:** `press` y `release` obligatorios en el contrato. Así los juegos nuevos no pueden olvidarlos.
- **Sí:** acciones genéricas (`a`, `b`) con texto por juego. El mismo mando sirve para todos.
- **Sí:** `a` no empieza la partida. Solo `EMPEZAR` lo hace, para que el inicio sea uno solo.
- **Sí:** ocultar `crt-bottom` en horizontal táctil. Es decorativa y quita altura al canvas.
- **Sí:** botones de 56 px como mínimo. Superan los 44 px que recomiendan iOS y Android.
- **No:** mostrar la lista de controles en táctil. El texto bajo cada botón ya lo explica.
- **No:** cambiar `references/implemented-games.md`. Es de solo lectura para Claude.

---

## Riesgos

| Riesgo                                                                                       | Mitigación                                                                                                    |
| -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| En táctil, el navegador captura el puntero en el primer botón y no detecta el deslizamiento. | Liberar la captura al pulsar y buscar el botón bajo el dedo con `document.elementFromPoint` en `pointermove`. |
| iOS Safari hace zoom con doble toque o abre el menú de pulsación larga.                      | `touch-action: none`, `-webkit-touch-callout: none` y cancelar `contextmenu` en el mando.                     |
| En horizontal, la pantalla es muy baja y el canvas queda pequeño.                            | Limitar el canvas a la altura libre y ocultar `crt-bottom`. Comprobar a 844 × 390.                            |
| Teclado y mando mantienen la misma acción y soltar uno la suelta.                            | Aceptado. Es un caso raro y no da ventaja.                                                                    |
| Con el dedo se juega peor o mejor que con teclado y el ranking es común.                     | Aceptado por el usuario. Si molesta, separar rankings va en otra spec.                                        |
| La base de datos cambia antes que la web publicada.                                          | Desplegar primero y aplicar la migración al final.                                                            |
| Refactorizar las teclas de los motores cambia su comportamiento.                             | Repetir con teclado los criterios de juego de las specs 05, 07, 08 y 09 tras el paso 1.                       |

---

## Lo que **no** entra en esta spec

- Los juegos simulados.
- Gestos sobre el canvas.
- Vibración.
- Pantalla completa.
- Mandos físicos.
- Rankings separados por dispositivo.
- Elegir el lado de la cruceta.
- Tests automatizados.

Cada punto, si llega, va en su propia spec.
