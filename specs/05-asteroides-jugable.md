# SPEC 05 — ASTEROIDES, el primer juego real

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 04
> **Fecha:** 2026-12-02
> **Objetivo:** Añadir ASTEROIDES al catálogo como el primer juego que se puede jugar de verdad, adaptando el de `references/started-games/02-asteroids/`.

---

## Por qué existe esta spec

Hoy todos los juegos son simulaciones: los puntos suben solos. El juego de asteroides ya está hecho en JavaScript y funciona. Solo hay que traerlo a Next.js y conectarlo con la barra, la pausa y el final de partida de la plataforma.

Referencias:

- `references/started-games/02-asteroids/game.js`: reglas y formas del juego. Su README no menciona el disparo triple, así que manda el código.
- `components/game-player.tsx`: barra, TV y ventana de fin que ya existen.

---

## Alcance

**Entra:**

- **Juego nuevo:** `ASTEROIDES`, con id `asteroides`, en primer lugar del catálogo. ROCAS sigue igual.
- **Ficha y partida:** `/games/asteroides` y `/games/asteroides/play`.
- **Portada nueva**, hecha con CSS como las demás.
- **Mismas reglas** que el original (ver «Reglas»).
- **Aspecto neón:** mismas formas, con colores y brillo de la plataforma.
- **Pantalla de inicio** con los controles. La partida empieza con `Espacio`.
- **Pausa** con el botón, con la tecla `P` y sola al cambiar de pestaña o ventana.
- **Barra de la plataforma** con los puntos, vidas y nivel reales.
- **Ventana de fin** de la plataforma al perder o al pulsar `FIN`.
- **Aviso** en pantallas táctiles: hace falta un teclado.
- **Etiqueta de la ficha:** `TECLADO` para este juego. Los demás conservan `TECLADO / TÁCTIL`.

**Fuera de alcance (para specs futuras):**

- Guardar puntuaciones y mostrar rankings reales.
- Controles táctiles o de mando.
- Sonido.
- Reglas nuevas, como OVNIs, hiperespacio o vidas extra.
- Adaptar Tetris, Arkanoid u otros juegos.
- Tests automatizados.

---

## Modelo de datos

No hay tablas ni datos guardados.

En `lib/games.ts`, `Game` gana un campo opcional:

```ts
controls?: string; // si falta, la ficha muestra "TECLADO / TÁCTIL"
```

Primera entrada de `GAMES`:

```ts
{
  id: "asteroides",
  title: "ASTEROIDES",
  short: "Rompe asteroides y sobrevive en el vacío.",
  long: "Gira, propulsa y dispara en un espacio sin bordes: lo que sale por un lado vuelve por el otro. Cada asteroide grande se parte en trozos más rápidos. Atrapa el rombo 3x para lanzar disparos triples.",
  cat: "SHOOTER",
  cover: "cover-asteroides",
  color: "cyan",
  best: 36800,   // inventado, como en los demás juegos
  plays: "10.3K", // inventado
  controls: "TECLADO",
}
```

El motor, en `lib/asteroids.ts`, no usa React:

```ts
export type AsteroidsPhase = 'ready' | 'running' | 'paused' | 'over';

export type AsteroidsHud = {
  score: number;
  lives: number;
  level: number;
  phase: AsteroidsPhase;
};

export type AsteroidsEngine = {
  start(): void; // partida nueva, desde "ready" u "over"
  pause(): void; // solo desde "running"
  resume(): void; // solo desde "paused"
  end(): void; // pasa a "over" desde "running" o "paused"
  destroy(): void; // para el bucle y quita los eventos
};

export function createAsteroids(
  canvas: HTMLCanvasElement,
  onHud: (hud: AsteroidsHud) => void, // se llama al crear y solo cuando algo cambia
): AsteroidsEngine;
```

Cada motor guarda su propio estado. No hay variables globales.

---

## Reglas

Se copian del original:

| Tema           | Regla                                                                                                                               |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Pantalla       | 800 × 600. Lo que sale por un borde vuelve por el contrario, salvo las partículas.                                                  |
| Inicio         | 3 vidas, nivel 1 y 4 asteroides grandes.                                                                                            |
| Niveles        | Al romperlos todos, sube el nivel y salen `3 + nivel` asteroides grandes.                                                           |
| Puntos         | Grande 20, mediano 50, pequeño 100.                                                                                                 |
| Roturas        | Grande → 2 medianos. Mediano → 2 pequeños.                                                                                          |
| Reaparición    | A los 2 segundos, con 3 segundos sin recibir daño.                                                                                  |
| Disparo        | Uno por pulsación, con 0,2 segundos de espera. Dura 1,1 segundos.                                                                   |
| Disparo triple | Como mucho sale un rombo `3x` por nivel: 15 % por asteroide roto y seguro al quinto. Dura 5 segundos. El rombo desaparece a los 12. |

Todos los demás números se copian tal cual.

**Un solo ajuste:** el original frena la nave una vez por fotograma, así que frena más en pantallas rápidas. Se usa `Math.pow(0.987, dt * 60)`. A 60 Hz se siente igual que el original.

---

## Controles

| Tecla     | Acción             |
| --------- | ------------------ |
| `←` `→`   | Girar              |
| `↑`       | Propulsar          |
| `Espacio` | Empezar o disparar |
| `P`       | Pausar o continuar |

- Las flechas y `Espacio` no mueven la página durante el inicio, la partida o la pausa.
- Las teclas del juego se ignoran en la ventana de fin, o si el foco está en un campo, botón o enlace.
- Al empezar o continuar, el foco pasa al juego. Así, `Espacio` no vuelve a pulsar `PAUSA`.
- Al pausar o perder el foco de la ventana se sueltan todas las teclas. Ninguna queda «pegada».

---

## Estados de la pantalla

| Estado    | Qué se ve                                                                                            |
| --------- | ---------------------------------------------------------------------------------------------------- |
| `ready`   | Título `ASTEROIDES`, controles y `PULSA ESPACIO PARA EMPEZAR`. Botones `PAUSA` y `FIN` desactivados. |
| `running` | La partida. Si hay disparo triple, dentro del juego aparece `3x` y los segundos que quedan.          |
| `paused`  | Partida congelada con `EN PAUSA` y `PULSA P O REANUDAR PARA CONTINUAR`.                              |
| `over`    | Ventana `FIN DEL JUEGO`. Detrás siguen las últimas explosiones.                                      |

- **Táctil:** en `ready`, si la pantalla es táctil y sin ratón, los controles se cambian por `NECESITAS UN TECLADO PARA JUGAR`. `Espacio` sigue funcionando si hay un teclado conectado.
- **Al volver a la pestaña:** la partida sigue en pausa hasta que el jugador la reanude.
- **`JUGAR DE NUEVO`:** empieza otra partida al momento, sin pasar por la pantalla de inicio.
- **`GUARDAR PUNTUACIÓN`:** muestra el mensaje de hoy. No guarda nada.
- **`SALIR`:** vuelve a la ficha y detiene el juego.

---

## Aspecto

| Elemento             | Color                                  |
| -------------------- | -------------------------------------- |
| Fondo                | Negro                                  |
| Nave y contador `3x` | Cian                                   |
| Asteroides           | Magenta                                |
| Balas y rombo `3x`   | Amarillo                               |
| Llama                | Naranja del original                   |
| Partículas           | Magenta en asteroides, cian en la nave |

- Los colores salen de las variables CSS de la plataforma, con un brillo suave.
- El dibujo se ajusta al tamaño de la TV y se ve nítido en pantallas de alta densidad. El mundo del juego siempre mide 800 × 600.
- La portada muestra una nave cian y asteroides magenta de solo contorno. Debe distinguirse de la de ROCAS.

---

## Archivos

**Nuevos:**

- `lib/asteroids.ts`: motor del juego.
- `components/asteroids-player.tsx`: cliente. Une canvas, barra, estados y ventana de fin.
- `components/game-hud.tsx`: barra, extraída de `game-player.tsx`.
- `components/game-over-modal.tsx`: ventana de fin, extraída de `game-player.tsx`.

**Modificados:**

- `lib/games.ts`: campo `controls` y juego nuevo.
- `app/games/[id]/page.tsx`: usa `game.controls`.
- `app/games/[id]/play/page.tsx`: `asteroides` usa `AsteroidsPlayer`; los demás, `GamePlayer`.
- `components/game-player.tsx`: usa las dos piezas extraídas, sin cambiar lo que hace.
- `app/globals.css`: portada `cover-asteroides`.

---

## Plan de implementación

1. **Catálogo.** Añadir `controls`, el juego, la etiqueta y la portada. Comprobar: la ficha abre y la partida aún es simulada.
2. **Piezas comunes.** Extraer la barra y la ventana de fin. Comprobar: CAÍDA funciona igual que antes.
3. **Motor.** Portar `game.js` a `lib/asteroids.ts` con TypeScript. Quitar su marcador y su `GAME OVER`. Comprobar: `npm run build` pasa.
4. **Primera partida.** Crear `AsteroidsPlayer` y conectarlo a la ruta, con pantalla de inicio y barra. Leer antes la guía de componentes de cliente en `node_modules/next/dist/docs/`. Comprobar: se puede jugar hasta perder.
5. **Pausa y fin.** Conectar botones, tecla `P`, pausa automática, ventana de fin, foco y aviso táctil. Comprobar: funcionan todos los estados.
6. **Neón.** Aplicar colores, brillo y nitidez, con el skill `/frontend-design`. Comprobar: capturas a 1440 px y 375 px en `.playwright-screenshots/`.
7. **Cierre.** Ejecutar `npm run lint` y `npm run build`, y revisar todos los criterios.

---

## Criterios de aceptación

- [x] `npm run build` y `npm run lint` terminan sin errores.
- [x] `/games` muestra 9 juegos y ASTEROIDES es el primero.
- [x] Buscar `asteroides` o filtrar por `SHOOTER` muestra el juego.
- [x] La ficha de ASTEROIDES muestra `TECLADO`; la de ROCAS, `TECLADO / TÁCTIL`.
- [x] `/games/rocas/play` sigue mostrando la simulación, con pausa, fin y reinicio.
- [x] Al abrir la partida se ve la pantalla de inicio y nada se mueve hasta pulsar `Espacio`.
- [x] El `Espacio` que empieza la partida no dispara.
- [x] Las flechas giran y propulsan la nave; `Espacio` dispara una vez por pulsación.
- [x] La nave, las balas y los asteroides vuelven por el borde contrario.
- [x] Romper un asteroide grande suma 20 y deja 2 medianos; uno mediano suma 50 y deja 2 pequeños; uno pequeño suma 100 y no deja nada.
- [x] Al romper todos en el nivel 1, la barra muestra `02` y salen 5 asteroides grandes.
- [x] Chocar resta una vida; la nave reaparece a los 2 segundos y parpadea 3 segundos sin recibir daño.
- [x] El rombo `3x` sale como muy tarde con el quinto asteroide roto del nivel y solo una vez por nivel.
- [x] Tocar el rombo da 3 balas por disparo durante 5 segundos, con el contador a la vista.
- [x] Puntos, vidas y nivel solo aparecen en la barra.
- [x] El botón `PAUSA` y la tecla `P` congelan y reanudan; el disparo triple tampoco avanza en pausa.
- [x] Cambiar de pestaña o de ventana pausa la partida; al volver sigue en pausa.
- [x] Tras pulsar `REANUDAR` con el ratón, `Espacio` dispara y no pausa.
- [x] Pausar con una flecha pulsada no deja la nave girando al volver.
- [x] Perder la tercera vida abre la ventana de fin con los puntos de la barra.
- [x] Pulsar `FIN` durante la partida o la pausa abre la misma ventana.
- [x] En la ventana de fin se puede escribir `P` en el nombre y sus botones funcionan con `Espacio`.
- [x] `JUGAR DE NUEVO` empieza con 0 puntos, 3 vidas, nivel 1 y sin disparo triple.
- [x] `GUARDAR PUNTUACIÓN` muestra el mensaje y no hace peticiones de red.
- [x] Salir y volver a entrar cinco veces no acelera el juego ni repite los disparos.
- [x] Con una pantalla táctil emulada se ve `NECESITAS UN TECLADO PARA JUGAR`.
- [x] A 375 px no hay scroll horizontal en la ficha ni en la partida.
- [x] Las flechas y `Espacio` no mueven la página durante la partida.
- [x] La consola no muestra errores ni avisos de hidratación.

---

## Decisiones

- **Sí:** juego nuevo `asteroides`. No reemplaza a ROCAS.
- **Sí:** id en minúsculas, como los demás. La URL distingue mayúsculas.
- **Sí:** primero en el catálogo, porque es el único juego real. Por eso ROCAS deja de salir entre los 6 de la portada, y el Salón de la Fama se abre en ASTEROIDES.
- **Sí:** mismas reglas y un disparo por pulsación.
- **No:** disparo continuo al mantener `Espacio`.
- **Sí:** el frenado no depende de la pantalla. Es el único ajuste y evita ventajas.
- **Sí:** motor separado de React. React solo se entera de cambios de puntos, vidas, nivel o estado, no de cada fotograma.
- **No:** meter el juego original en un `iframe`. Complicaría la barra, la pausa y el foco.
- **No:** un sistema general para cargar juegos. Con uno solo no se sabe aún qué necesita.
- **Sí:** aspecto neón. Encaja con la plataforma.
- **Sí:** pantalla de inicio. El jugador ve los controles y empieza cuando quiere.
- **Sí:** pausa automática. Nadie pierde una vida por cambiar de ventana.
- **Sí:** marcador solo en la barra, para no repetir datos.
- **Sí:** aviso en móviles, sin bloquear. Puede haber un teclado conectado.
- **No:** controles táctiles ni sonido por ahora.
- **No:** guardar puntuaciones. Antes hay que decidir cómo evitar trampas.

---

## Riesgos

| Riesgo                                                                                                     | Mitigación                                                                           |
| ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| React arranca los efectos dos veces en desarrollo y el juego corre doble.                                  | `destroy()` para el bucle y quita los eventos. Hay un criterio para comprobarlo.     |
| `Espacio` pulsa un botón en vez de disparar.                                                               | Mover el foco al juego al empezar y al continuar.                                    |
| El brillo va lento en equipos modestos.                                                                    | Si baja de 50 FPS en un portátil común, reducir el brillo de las partículas primero. |
| Extraer piezas rompe los juegos simulados.                                                                 | Paso propio, comprobado con CAÍDA antes de seguir.                                   |
| El jugador cree que su puntuación quedó guardada.                                                          | Aceptado: pasa hoy en todos los juegos. Se resuelve en la spec de puntuaciones.      |
| El ranking inventado de ASTEROIDES sale igual que el de SERPENTINA, porque se calcula con el largo del id. | Aceptado: ya pasa entre CAÍDA y ROCAS. Desaparece con los rankings reales.           |

---

## Lo que **no** entra en esta spec

- Puntuaciones guardadas y rankings reales.
- Controles táctiles o de mando.
- Sonido.
- Reglas nuevas.
- Otros juegos.
- Tests automatizados.

Cada uno, si llega, va en su propia spec.
