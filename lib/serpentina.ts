// Motor de SERPENTINA. Reglas y dibujo propios.
// No usa React: avisa de los cambios de puntos, nivel o estado con `onHud`.

import type { GameAction, GameEngine, GameHudState, GamePhase } from "@/lib/game-engine";

const W = 800;
const H = 600;

const COLS = 25;
const ROWS = 18;
const CELLS = COLS * ROWS;
const CELL = 32;
const BOARD_Y = 12;
const BOARD_H = ROWS * CELL;

const FRUIT_SCORE = 10;
const STAR_SCORE = 50;
const FRUITS_PER_LEVEL = 5; // también marca cada cuánto sale una carambola
const MAX_TURNS = 2;

// Tiempos en milisegundos de juego
const STAR_TIME = 5000;
const MAX_FRAME = 50;
const EPSILON = 1e-6; // absorbe el redondeo de los decimales al comparar tiempos

type Ctx = CanvasRenderingContext2D;
type Cell = { x: number; y: number };
type Fruit = Cell & { kind: number };

const UP: Cell = { x: 0, y: -1 };
const DOWN: Cell = { x: 0, y: 1 };
const LEFT: Cell = { x: -1, y: 0 };
const RIGHT: Cell = { x: 1, y: 0 };

const DIRECTIONS = new Map<string, Cell>([
  ["ArrowUp", UP],
  ["ArrowDown", DOWN],
  ["ArrowLeft", LEFT],
  ["ArrowRight", RIGHT],
  ["KeyW", UP],
  ["KeyS", DOWN],
  ["KeyA", LEFT],
  ["KeyD", RIGHT],
]);
const SCROLL_KEYS = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"]);
// Tecla equivalente a cada acción del mando virtual.
const ACTION_KEYS: Partial<Record<GameAction, string>> = {
  left: "ArrowLeft",
  right: "ArrowRight",
  up: "ArrowUp",
  down: "ArrowDown",
};

const newSnake = (): Cell[] => [
  { x: 8, y: 9 },
  { x: 7, y: 9 },
  { x: 6, y: 9 },
];
const sameCell = (a: Cell, b: Cell) => a.x === b.x && a.y === b.y;
const stepInterval = (level: number) => 1000 / Math.min(15, 6 + (level - 1) * 0.5);

// ── Aspecto ──────────────────────────────────────────────────────────────────

type Theme = {
  border: string;
  grid: string;
  snake: string;
  crash: string;
  star: string;
  leaf: string;
  fruits: string[]; // por tipo de fruta
};

const GLOW = 10; // radio del brillo, en unidades del mundo
const MAX_DPR = 2;
const BODY_WIDTH = 22;
const BODY_ALPHA = 0.55;
const HEAD_SIZE = 28;
const PIXEL = 3; // lado de cada píxel de una fruta
const STAR_RADIUS = 11;
const RING_RADIUS = 14.5;
const BLINK_FROM = 2000; // ms finales en los que parpadea la carambola
const BLINK_HALF = 250; // ms encendida y ms apagada

// Dibujos propios de 8 × 8: `#` es la fruta y `g`, su tallo u hojas.
const FRUIT_PIXELS: readonly (readonly string[])[] = [
  // Cereza
  [
    "......gg",
    "....gg.g",
    "...g..g.",
    "..g...g.",
    ".##..##.",
    "####.###",
    "####.###",
    ".##..##.",
  ],
  // Naranja
  [
    "...gg...",
    "..####..",
    ".######.",
    "##.#####",
    "########",
    "########",
    ".######.",
    "..####..",
  ],
  // Uva
  [
    "...gg...",
    "##.##.##",
    "##.##.##",
    "........",
    ".##..##.",
    ".##..##.",
    "...##...",
    "...##...",
  ],
  // Arándano
  [
    ".#.##.#.",
    ".######.",
    "##.##.##",
    "##....##",
    "###..###",
    "########",
    ".######.",
    "..####..",
  ],
];

function readTheme(el: Element): Theme {
  const css = getComputedStyle(el);
  const read = (name: string) => css.getPropertyValue(name).trim();
  return {
    border: read("--cyan"),
    grid: read("--line-2"),
    snake: read("--green"),
    crash: read("--magenta"),
    star: read("--yellow"),
    leaf: read("--green"),
    fruits: ["#ff3b30", "#ff7700", "#b44dff", "#3d7bff"],
  };
}

// `shadowBlur` ignora la escala del canvas, así que se aplica a mano.
function setGlow(ctx: Ctx, color: string, radius = GLOW) {
  ctx.shadowColor = color;
  ctx.shadowBlur = radius * ctx.getTransform().a;
}

// ── Motor ────────────────────────────────────────────────────────────────────

export function createSerpentina(
  canvas: HTMLCanvasElement,
  onHud: (hud: GameHudState) => void, // se llama al crear y solo cuando algo cambia
): GameEngine {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("El navegador no permite dibujar en canvas 2D");
  const ctx: Ctx = context;
  const theme = readTheme(canvas);

  let phase: GamePhase = "ready";
  let snake = newSnake(); // la primera casilla es la cabeza
  let direction = RIGHT;
  let turns: Cell[] = []; // giros guardados; cada paso usa uno
  let fruit: Fruit | null = null; // `null`: aún no hay partida o el tablero está lleno
  let star: Cell | null = null; // carambola
  let starLeft = 0; // tiempo que le queda a la carambola
  let stepWait = 0; // tiempo hasta el próximo paso
  let eaten = 0; // frutas normales comidas
  let score = 0;
  let level = 1;
  let won = false;
  let crashed = false;

  // ── Aviso a React ──
  let lastHud: GameHudState | null = null;

  function emitHud() {
    if (
      lastHud &&
      lastHud.score === score &&
      lastHud.level === level &&
      lastHud.phase === phase &&
      lastHud.won === won
    ) return;
    lastHud = { score, level, phase, won };
    onHud(lastHud);
  }

  // ── Frutas ──
  // Casilla al azar sin serpiente, fruta ni carambola. `null` si no queda ninguna.
  function randomFreeCell(): Cell | null {
    const used = new Set(snake.map((c) => c.y * COLS + c.x));
    if (fruit) used.add(fruit.y * COLS + fruit.x);
    if (star) used.add(star.y * COLS + star.x);
    const free: number[] = [];
    for (let i = 0; i < CELLS; i++) if (!used.has(i)) free.push(i);
    if (free.length === 0) return null;
    const index = free[Math.floor(Math.random() * free.length)];
    return { x: index % COLS, y: Math.floor(index / COLS) };
  }

  function placeFruit() {
    fruit = null;
    let cell = randomFreeCell();
    if (!cell) {
      // Solo queda la casilla de la carambola: la fruta ocupa su sitio.
      cell = star;
      star = null;
    }
    if (cell) fruit = { ...cell, kind: Math.floor(Math.random() * FRUIT_PIXELS.length) };
  }

  function placeStar() {
    star = null; // sustituye a la anterior
    star = randomFreeCell();
    starLeft = STAR_TIME;
  }

  function eatFruit() {
    score += FRUIT_SCORE;
    eaten++;
    level = Math.floor(eaten / FRUITS_PER_LEVEL) + 1;
    if (snake.length === CELLS) {
      fruit = null;
      won = true;
      finish();
      return;
    }
    placeFruit();
    if (eaten % FRUITS_PER_LEVEL === 0) placeStar();
  }

  // ── Serpiente ──
  function turn(next: Cell) {
    if (turns.length >= MAX_TURNS) return;
    const last = turns.at(-1) ?? direction;
    // Dos direcciones del mismo eje son iguales o contrarias.
    if ((next.x === 0) === (last.x === 0)) return;
    turns.push(next);
  }

  // Avanza una casilla.
  function step() {
    direction = turns.shift() ?? direction;
    const head: Cell = { x: snake[0].x + direction.x, y: snake[0].y + direction.y };
    const eats = fruit !== null && sameCell(head, fruit);
    // Si no crece, la cola deja libre su casilla en este mismo paso.
    const body = eats ? snake : snake.slice(0, -1);
    const outside = head.x < 0 || head.x >= COLS || head.y < 0 || head.y >= ROWS;
    if (outside || body.some((c) => sameCell(c, head))) {
      crashed = true;
      finish();
      return;
    }

    snake = [head, ...body];
    if (eats) {
      eatFruit();
    } else if (star && sameCell(head, star)) {
      score += STAR_SCORE;
      star = null;
    }
  }

  function initGame() {
    snake = newSnake();
    direction = RIGHT;
    turns = [];
    star = null;
    starLeft = 0;
    eaten = 0;
    score = 0;
    level = 1;
    won = false;
    crashed = false;
    stepWait = stepInterval(level);
    placeFruit();
  }

  function finish() {
    phase = "over";
    turns = [];
    held.clear();
  }

  // ── Teclado ──
  // Acciones del mando mantenidas: cada toque gira una sola vez, como `e.repeat`.
  const held = new Set<GameAction>();

  // La usan el teclado y el mando virtual.
  function pressKey(code: string) {
    const next = DIRECTIONS.get(code);
    if (next && phase === "running") turn(next);
  }

  function onKeyDown(e: KeyboardEvent) {
    const key = e.key.toLowerCase();
    const isScrollKey = SCROLL_KEYS.has(e.code);
    const next = DIRECTIONS.get(e.code);
    if (phase === "over" || (!isScrollKey && !next && key !== "p")) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    const target = e.target instanceof Element ? e.target : null;
    if (target?.closest("input, textarea, select, [contenteditable]")) return;
    const onButton = target?.closest("button") != null;
    // Evita el scroll, salvo `Espacio` sobre un botón, que debe pulsarlo.
    if (isScrollKey && !(onButton && e.code === "Space")) e.preventDefault();
    if (onButton || target?.closest("a")) return;
    if (e.repeat) return;

    if (key === "p") {
      if (phase === "paused") resume();
      else pause();
    } else if (e.code === "Space") {
      if (phase === "ready") start();
    } else {
      pressKey(e.code);
    }
  }

  // ── Mando virtual ──
  function press(action: GameAction) {
    const code = ACTION_KEYS[action];
    if (!code || phase !== "running" || held.has(action)) return;
    held.add(action);
    pressKey(code);
  }

  function release(action: GameAction) {
    held.delete(action);
  }

  function onVisibilityChange() {
    if (document.hidden) pause();
  }

  // ── Actualizar ──
  // Avanza de suceso en suceso, en orden. Así el resultado no depende de los Hz.
  function update(ms: number) {
    let left = ms;
    while (phase === "running") {
      const time = Math.max(0, Math.min(left, stepWait, star ? starLeft : Infinity));
      left -= time;
      stepWait -= time;
      starLeft -= time;

      // Si coinciden, la serpiente se mueve antes de que acabe la carambola.
      if (stepWait <= EPSILON) {
        step();
        stepWait += stepInterval(level); // con el nivel de después de comer
      } else if (star && starLeft <= EPSILON) {
        star = null;
      } else if (left <= 0) {
        return;
      }
    }
  }

  // ── Dibujar ──
  let dpr = 0;

  // Ajusta los píxeles del canvas a su tamaño real. El mundo sigue midiendo 800 × 600.
  function fit() {
    dpr = window.devicePixelRatio;
    const scale = (canvas.clientWidth * Math.min(dpr, MAX_DPR)) / W;
    if (scale === 0) return; // oculto
    const width = Math.round(W * scale);
    const height = Math.round(H * scale);
    if (canvas.width === width && canvas.height === height) return;
    canvas.width = width;
    canvas.height = height;
    draw(); // cambiar el tamaño borra el canvas
  }

  function drawBoard() {
    ctx.strokeStyle = theme.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = 1; c < COLS; c++) {
      ctx.moveTo(c * CELL, BOARD_Y);
      ctx.lineTo(c * CELL, BOARD_Y + BOARD_H);
    }
    for (let r = 1; r < ROWS; r++) {
      ctx.moveTo(0, BOARD_Y + r * CELL);
      ctx.lineTo(W, BOARD_Y + r * CELL);
    }
    ctx.stroke();

    // Por dentro del canvas, para que no se corte a los lados.
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 2;
    setGlow(ctx, theme.border);
    ctx.strokeRect(1, BOARD_Y + 1, W - 2, BOARD_H - 2);
    ctx.shadowBlur = 0;
  }

  const centerX = (cell: Cell) => (cell.x + 0.5) * CELL;
  const centerY = (cell: Cell) => BOARD_Y + (cell.y + 0.5) * CELL;

  // Todo el cuerpo es un solo trazo con una sola sombra.
  function drawBody() {
    ctx.beginPath();
    for (const cell of snake) ctx.lineTo(centerX(cell), centerY(cell));
    ctx.strokeStyle = theme.snake;
    ctx.lineWidth = BODY_WIDTH;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.globalAlpha = BODY_ALPHA;
    setGlow(ctx, theme.snake);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    ctx.lineCap = "butt";
    ctx.lineJoin = "miter";
  }

  function drawHead() {
    const x = centerX(snake[0]);
    const y = centerY(snake[0]);
    const color = crashed ? theme.crash : theme.snake;
    ctx.beginPath();
    ctx.roundRect(x - HEAD_SIZE / 2, y - HEAD_SIZE / 2, HEAD_SIZE, HEAD_SIZE, 8);
    ctx.fillStyle = color;
    setGlow(ctx, color, GLOW * 1.6);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Dos ojos hacia donde avanza.
    ctx.fillStyle = "#000";
    for (const side of [-1, 1]) {
      const eyeX = x + direction.x * 6 + direction.y * side * 6;
      const eyeY = y + direction.y * 6 + direction.x * side * 6;
      ctx.fillRect(eyeX - 3, eyeY - 3, 6, 6);
    }
  }

  function drawFruit(item: Fruit) {
    const rows = FRUIT_PIXELS[item.kind];
    const x = centerX(item) - (rows[0].length * PIXEL) / 2;
    const y = centerY(item) - (rows.length * PIXEL) / 2;
    for (const [mark, color] of [["g", theme.leaf], ["#", theme.fruits[item.kind]]]) {
      ctx.beginPath();
      rows.forEach((row, r) => {
        for (let c = 0; c < row.length; c++) {
          if (row[c] === mark) ctx.rect(x + c * PIXEL, y + r * PIXEL, PIXEL, PIXEL);
        }
      });
      ctx.fillStyle = color;
      setGlow(ctx, color);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }

  // El anillo sigue encendido mientras la estrella parpadea, para no perderla de vista.
  function drawStar(cell: Cell) {
    const x = centerX(cell);
    const y = centerY(cell);
    const left = Math.max(0, starLeft);
    setGlow(ctx, theme.star);

    ctx.beginPath();
    ctx.arc(x, y, RING_RADIUS, -Math.PI / 2, -Math.PI / 2 + (left / STAR_TIME) * Math.PI * 2);
    ctx.strokeStyle = theme.star;
    ctx.lineWidth = 2;
    ctx.stroke();

    const lit = left > BLINK_FROM || Math.floor((BLINK_FROM - left) / BLINK_HALF) % 2 === 0;
    if (lit) {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const radius = i % 2 === 0 ? STAR_RADIUS : STAR_RADIUS * 0.45;
        const angle = (i * Math.PI) / 5 - Math.PI / 2;
        ctx.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
      }
      ctx.closePath();
      ctx.fillStyle = theme.star;
      ctx.fill();
    }
    ctx.shadowBlur = 0;
  }

  function draw() {
    if (window.devicePixelRatio !== dpr) fit();
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);

    drawBoard();
    if (fruit) drawFruit(fruit);
    if (star) drawStar(star);
    drawBody();
    drawHead();
  }

  // ── Bucle ──
  let frame: number | null = null;
  let lastTime: number | null = null;

  function loop(ts: number) {
    const ms = lastTime === null ? 0 : Math.min(ts - lastTime, MAX_FRAME);
    lastTime = ts;
    update(ms);
    draw();
    frame = phase === "running" ? requestAnimationFrame(loop) : null;
    emitHud();
  }

  function startLoop() {
    stopLoop();
    lastTime = null;
    frame = requestAnimationFrame(loop);
  }

  function stopLoop() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
  }

  // ── Controles públicos ──
  function start() {
    if (phase !== "ready" && phase !== "over") return;
    phase = "running";
    held.clear();
    initGame();
    startLoop();
    emitHud();
  }

  function pause() {
    if (phase !== "running") return;
    phase = "paused";
    turns = [];
    held.clear();
    stopLoop();
    draw();
    emitHud();
  }

  function resume() {
    if (phase !== "paused") return;
    turns = [];
    held.clear();
    phase = "running";
    startLoop();
    emitHud();
  }

  function end() {
    if (phase !== "running" && phase !== "paused") return;
    finish();
    stopLoop();
    draw();
    emitHud();
  }

  function destroy() {
    stopLoop();
    resizeObserver.disconnect();
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("blur", pause);
    document.removeEventListener("visibilitychange", onVisibilityChange);
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("blur", pause);
  document.addEventListener("visibilitychange", onVisibilityChange);
  fit();
  draw();
  const resizeObserver = new ResizeObserver(fit);
  resizeObserver.observe(canvas);
  emitHud();

  return { start, pause, resume, end, destroy, press, release };
}
