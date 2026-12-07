# Guía del motor y de la partida

Se usa al implementar una spec creada con `nuevo-juego`. Ejemplo completo: `lib/asteroids.ts` y `components/asteroids-player.tsx`.

## Piezas

| Pieza | Trabajo |
| --- | --- |
| `lib/{motor}.ts` | Reglas, teclado, mando táctil (`press` y `release`), bucle y dibujo. No usa React. |
| `components/{motor}-player.tsx` | Componente de cliente: pasa a `CanvasGamePlayer` su motor, `CONTROLS` y `TOUCH`. |
| `app/games/[id]/play/page.tsx` | Elige el jugador según el id. |
| `GameHud` y `GameOverModal` | Ya existen. Reutilizarlos. |

No crees una ventana propia ni guardes puntos desde el motor: `GameOverModal` ya guarda, reintenta y evita duplicados.

### El segundo juego real

Con ASTEROIDES solo, no hacía falta compartir código. Con el segundo, sí:

1. Extrae los tipos comunes a `lib/game-engine.ts`.
2. Extrae la pantalla común a `components/canvas-game-player.tsx`.
3. Deja `asteroids-player.tsx` como una pieza pequeña con su motor y sus controles.
4. Comprueba ASTEROIDES antes de seguir.

Si esas piezas ya existen, úsalas. No pases la función del motor desde una página de servidor a un componente de cliente: React no lo permite. Cada jugador de cliente importa su motor.

Los juegos sin motor siguen usando `GamePlayer`.

## Contrato

```ts
export type GamePhase = "ready" | "running" | "paused" | "over";
export type GameHudState = { score: number; lives: number; level: number; phase: GamePhase };
export type GameAction = "left" | "right" | "up" | "down" | "a" | "b"; // botones del mando táctil
export type GameEngine = {
  start(): void; // desde "ready" u "over"
  pause(): void; // solo desde "running"
  resume(): void; // solo desde "paused"
  end(): void; // desde "running" o "paused"
  destroy(): void;
  press(action: GameAction): void; // igual que pulsar su tecla
  release(action: GameAction): void; // igual que soltar su tecla
};
export type CreateEngine = (canvas: HTMLCanvasElement, onHud: (hud: GameHudState) => void) => GameEngine;
```

- `onHud` avisa al crear el motor y solo cuando algo cambia, no en cada fotograma.
- `score` es un número entero, nunca negativo. La base de datos no acepta decimales.
- Todo el estado vive dentro de la función que crea el motor. No hay variables globales que cambien.
- `destroy()` para el bucle, quita todos los eventos y detiene temporizadores, sonidos y observadores. React arranca los efectos dos veces en desarrollo.
- `start()` deja la partida como nueva.
- Si no hay vidas o niveles, hazlos opcionales en `GameHud` y ocúltalos. No inventes «3 vidas».
- Ganar también lleva a `over`. Si la spec pide otro título, añádelo a la ventana como dato opcional.

## Bucle y dibujo

- Multiplica el movimiento por `dt` (segundos desde el último fotograma). Limítalo a 0,05 segundos.
- Para un frenado por fotograma usa `Math.pow(valor, dt * 60)`.
- Si algo muy rápido puede atravesar objetos, divide su movimiento en pasos pequeños.
- En pausa no avanza nada: usa el tiempo del juego, no `Date.now()` ni `setTimeout`.
- La TV es 4:3. El mundo mide 800 × 600; un tablero vertical se centra dentro y deja los lados para datos como la siguiente pieza.
- Ajusta los píxeles al tamaño real y limita la densidad a 2, como `fit()` en ASTEROIDES.
- Lee los colores de las variables CSS. Escala `shadowBlur` a mano.
- Puntos, vidas y nivel van solo en la barra. Otros datos, como líneas o un poder activo, pueden ir en el canvas.

## Entrada

- `Espacio` empieza la partida y ese toque no hace nada más.
- `P` pausa y reanuda. También pausa perder el foco de la ventana o cambiar de pestaña. Nunca se reanuda sola.
- Las teclas del juego no mueven la página, salvo en la ventana de fin.
- Ignora teclas dentro de campos, botones y enlaces, y combinaciones con Ctrl, Cmd o Alt.
- Suelta todas las teclas al pausar, perder el foco o terminar.
- Da el foco al canvas al empezar, pausar y reanudar.
- Decide qué ocurre al mantener una tecla. Mover puede repetirse; disparar, rotar o soltar una pieza normalmente no.
- Con ratón o gestos, convierte la posición a 800 × 600 y pon los eventos en el canvas.

## Mando táctil

En pantallas táctiles sin ratón, `CanvasGamePlayer` muestra un mando con cruceta y botones, y el botón `EMPEZAR`. El motor solo implementa `press` y `release`:

- `press(x)` hace lo mismo que el `keydown` de su tecla, y `release(x)`, lo mismo que el `keyup`. Mantener un botón equivale a mantener la tecla.
- No simules eventos de teclado. Saca el trabajo de cada tecla a funciones (`pressKey`, `releaseKey`) y llámalas desde `onKeyDown`, `onKeyUp`, `press` y `release`. Una tabla `ACTION_KEYS` da la tecla de cada acción.
- `press` de una acción ya pulsada se ignora, como `e.repeat`. Las acciones que el juego no usa, también.
- `press` solo actúa en `running`. `a` nunca empieza la partida: eso lo hace `EMPEZAR`.
- Pausar, terminar o perder el foco suelta también las acciones del mando.
- Si el juego no guarda teclas mantenidas (por ejemplo, un giro por toque), lleva un `Set` de acciones pulsadas y vacíalo al empezar, pausar, reanudar y terminar.

El player define `TOUCH` junto a `CONTROLS`:

```ts
const TOUCH: TouchLayout = {
  pad: ["left", "up", "right"], // flechas visibles de la cruceta
  buttons: [{ action: "a", label: "DISPARAR" }], // de izquierda a derecha, con su texto
};
```

La cruceta solo lleva flechas; el texto va bajo `a` y `b`. Ejemplos: `components/asteroids-player.tsx` y `components/caida-player.tsx`.

## Adaptar código existente

Quita del original: su marcador, pausa, menú, `GAME OVER`, `localStorage`, red, `eval`, selectores de página y trampas. No uses `iframe` ni añadas librerías sin que la spec lo diga.

Las imágenes y sonidos aprobados van en `public/games/{id}/`. Carga las imágenes antes de permitir empezar y muestra un error si fallan. El sonido espera a que el jugador pulse una tecla.

## Cuidado con el hook

Tras `Edit` o `Write`, el hook reformatea el archivo entero y quita líneas vacías. Muchos archivos actuales usan otro formato. Al cambiar uno existente, mira `git diff --stat`. Si cambia más de lo tuyo, recupera solo tus cambios con un parche pequeño, sin borrar trabajo del usuario.
