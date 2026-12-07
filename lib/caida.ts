// Motor de CAÍDA. Adaptado de references/started-games/03-tetris/game.js.
// No usa React: avisa de los cambios de puntos, nivel o estado con `onHud`.

import type { GameAction, GameEngine, GameHudState, GamePhase } from "@/lib/game-engine";

const W = 800;
const H = 600;

const COLS = 10;
const ROWS = 20;
const CELL = 28;
const BOARD_X = 260;
const BOARD_Y = 20;
const BOARD_W = COLS * CELL;
const BOARD_H = ROWS * CELL;
const LEFT_X = BOARD_X / 2; // centro de cada lateral
const RIGHT_X = W - LEFT_X;

// Tiempos en milisegundos de juego
const SIDE_DELAY = 170;
const SIDE_REPEAT = 50;
const DOWN_REPEAT = 50;
const MAX_FRAME = 50;

const LINE_SCORES = [0, 100, 300, 500, 800];
const KICKS = [0, -1, 1, -2, 2];
const SCROLL_KEYS = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"]);
// Tecla equivalente a cada acción del mando virtual.
const ACTION_KEYS: Partial<Record<GameAction, string>> = {
  left: "ArrowLeft",
  right: "ArrowRight",
  down: "ArrowDown",
  a: "ArrowUp",
  b: "Space",
};

type Ctx = CanvasRenderingContext2D;
type Shape = readonly (readonly number[])[];
type Piece = { shape: Shape; x: number; y: number };
type Side = -1 | 1;

// Cada número es el tipo de pieza y su color. El 0 es una celda vacía.
const SHAPES: readonly Shape[] = [
  [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]], // I
  [[2, 2], [2, 2]], // O
  [[0, 3, 0], [3, 3, 3], [0, 0, 0]], // T
  [[0, 4, 4], [4, 4, 0], [0, 0, 0]], // S
  [[5, 5, 0], [0, 5, 5], [0, 0, 0]], // Z
  [[6, 0, 0], [6, 6, 6], [0, 0, 0]], // J
  [[0, 0, 7], [7, 7, 7], [0, 0, 0]], // L
];

const emptyRow = () => new Array<number>(COLS).fill(0);
const emptyBoard = () => Array.from({ length: ROWS }, emptyRow);
const dropInterval = (level: number) => Math.max(100, 1000 - (level - 1) * 90);

function randomPiece(): Piece {
  const shape = SHAPES[Math.floor(Math.random() * SHAPES.length)];
  return { shape, x: COLS / 2 - Math.floor(shape[0].length / 2), y: 0 };
}

// 90° a la derecha. Todas las matrices son cuadradas.
function rotate(shape: Shape): Shape {
  return shape.map((row, r) => row.map((_, c) => shape[shape.length - 1 - c][r]));
}

// ── Aspecto ──────────────────────────────────────────────────────────────────

// Los colores, el brillo y el relleno salen de las variables CSS: cada skin les da su valor.
type Theme = {
  pieces: string[]; // por número de pieza; el 0 no se usa
  border: string;
  grid: string;
  label: string;
  value: string;
  background: string;
  glow: number; // radio del brillo, en unidades del mundo
  fill: number; // opacidad del interior de las piezas
  font: string;
};

const MAX_DPR = 2;
const GHOST_ALPHA = 0.2;

function readTheme(el: Element): Theme {
  const css = getComputedStyle(el);
  const read = (name: string) => css.getPropertyValue(name).trim();
  const number = (name: string, fallback: number) => {
    const value = Number.parseFloat(read(name));
    return Number.isFinite(value) ? value : fallback;
  };
  return {
    pieces: [
      "",
      read("--cyan"),
      read("--yellow"),
      read("--purple"),
      read("--green"),
      read("--magenta"),
      read("--blue"),
      read("--orange"),
    ],
    border: read("--cyan"),
    grid: read("--line-2"),
    label: read("--ink-dim"),
    value: read("--ink"),
    background: read("--canvas-bg") || "#000",
    glow: number("--glow", 10),
    fill: number("--fill-alpha", 0.4),
    font: read("--pixel") || "monospace",
  };
}

// `shadowBlur` ignora la escala del canvas, así que se aplica a mano.
function setGlow(ctx: Ctx, theme: Theme, color: string) {
  ctx.shadowColor = color;
  ctx.shadowBlur = theme.glow * ctx.getTransform().a;
}

// ── Motor ────────────────────────────────────────────────────────────────────

export function createCaida(
  canvas: HTMLCanvasElement,
  onHud: (hud: GameHudState) => void, // se llama al crear y solo cuando algo cambia
): GameEngine {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("El navegador no permite dibujar en canvas 2D");
  const ctx: Ctx = context;
  const theme = readTheme(canvas);

  let phase: GamePhase = "ready";
  let board = emptyBoard();
  let current: Piece | null = null; // `null`: aún no hay partida o la pieza no cabe
  let next: Piece | null = null;
  let score = 0;
  let lines = 0;
  let level = 1;
  let dropTime = 0; // tiempo desde la última bajada automática

  // ── Aviso a React ──
  let lastHud: GameHudState | null = null;

  function emitHud() {
    if (lastHud && lastHud.score === score && lastHud.level === level && lastHud.phase === phase) return;
    lastHud = { score, level, phase };
    onHud(lastHud);
  }

  // ── Piezas ──
  function collides(shape: Shape, x: number, y: number) {
    return shape.some((row, r) =>
      row.some((cell, c) => {
        if (!cell) return false;
        const col = x + c;
        const line = y + r;
        return col < 0 || col >= COLS || line >= ROWS || board[line][col] !== 0;
      }),
    );
  }

  function move(side: Side) {
    if (current && !collides(current.shape, current.x + side, current.y)) current.x += side;
  }

  function turn() {
    if (!current) return;
    const shape = rotate(current.shape);
    for (const kick of KICKS) {
      if (collides(shape, current.x + kick, current.y)) continue;
      current.shape = shape;
      current.x += kick;
      return;
    }
  }

  // Baja una fila. Si no puede, fija la pieza y devuelve `false`.
  function stepDown() {
    if (!current) return false;
    if (collides(current.shape, current.x, current.y + 1)) {
      lock(current);
      return false;
    }
    current.y++;
    return true;
  }

  function softDrop() {
    if (stepDown()) score += 1;
  }

  function landingRow(piece: Piece) {
    let y = piece.y;
    while (!collides(piece.shape, piece.x, y + 1)) y++;
    return y;
  }

  function hardDrop() {
    if (!current) return;
    const y = landingRow(current);
    score += (y - current.y) * 2;
    current.y = y;
    lock(current);
  }

  function lock(piece: Piece) {
    piece.shape.forEach((row, r) =>
      row.forEach((cell, c) => {
        if (cell) board[piece.y + r][piece.x + c] = cell;
      }),
    );
    clearLines();
    spawn();
  }

  function clearLines() {
    const kept = board.filter((row) => row.includes(0));
    const cleared = ROWS - kept.length;
    if (cleared === 0) return;
    board = [...Array.from({ length: cleared }, emptyRow), ...kept];
    score += LINE_SCORES[cleared] * level; // con el nivel de antes de subir
    lines += cleared;
    level = Math.floor(lines / 10) + 1;
  }

  function spawn() {
    current = next ?? randomPiece();
    next = randomPiece();
    if (collides(current.shape, current.x, current.y)) {
      current = null;
      finish();
    }
  }

  function initGame() {
    board = emptyBoard();
    score = 0;
    lines = 0;
    level = 1;
    dropTime = 0;
    next = null;
    spawn();
  }

  function finish() {
    phase = "over";
    releaseKeys();
  }

  // ── Teclado ──
  const keys = new Set<string>();
  let sides: Side[] = []; // direcciones pulsadas; manda la última
  let sideWait = 0; // tiempo hasta la próxima repetición lateral
  let downWait = 0;

  function releaseKeys() {
    keys.clear();
    sides = [];
  }

  function pressSide(side: Side) {
    sides.push(side);
    sideWait = SIDE_DELAY;
    move(side);
  }

  function releaseSide(side: Side) {
    const wasActive = sides.at(-1) === side;
    sides = sides.filter((s) => s !== side);
    if (wasActive) sideWait = SIDE_DELAY;
  }

  // Las usan el teclado y el mando virtual.
  function pressKey(code: string) {
    if (phase !== "running" || keys.has(code)) return;
    keys.add(code);
    if (code === "ArrowLeft") pressSide(-1);
    else if (code === "ArrowRight") pressSide(1);
    else if (code === "ArrowDown") {
      downWait = DOWN_REPEAT;
      softDrop();
    } else if (code === "Space") hardDrop();
    else turn(); // `↑` o `X`
    emitHud();
  }

  function releaseKey(code: string) {
    if (!keys.delete(code)) return;
    if (code === "ArrowLeft") releaseSide(-1);
    if (code === "ArrowRight") releaseSide(1);
  }

  function onKeyDown(e: KeyboardEvent) {
    const key = e.key.toLowerCase();
    const isScrollKey = SCROLL_KEYS.has(e.code);
    if (phase === "over" || (!isScrollKey && key !== "p" && key !== "x")) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    const target = e.target instanceof Element ? e.target : null;
    if (target?.closest("input, textarea, select, [contenteditable]")) return;
    const onButton = target?.closest("button") != null;
    // Evita el scroll, salvo `Espacio` sobre un botón, que debe pulsarlo.
    if (isScrollKey && !(onButton && e.code === "Space")) e.preventDefault();
    if (onButton || target?.closest("a")) return;

    // La repetición del teclado se ignora: el juego usa la suya.
    if (e.repeat || keys.has(e.code)) return;

    if (key === "p") {
      if (phase === "paused") resume();
      else pause();
      return;
    }
    if (phase === "ready" && e.code === "Space") {
      start();
      return; // este `Espacio` empieza la partida, no suelta la pieza
    }
    pressKey(e.code);
  }

  function onKeyUp(e: KeyboardEvent) {
    // macOS no avisa al soltar una tecla mientras Cmd está pulsada.
    if (e.key === "Meta") releaseKeys();
    releaseKey(e.code);
  }

  // ── Mando virtual ──
  function press(action: GameAction) {
    const code = ACTION_KEYS[action];
    if (code) pressKey(code);
  }

  function release(action: GameAction) {
    const code = ACTION_KEYS[action];
    if (code) releaseKey(code);
  }

  function onVisibilityChange() {
    if (document.hidden) pause();
  }

  // ── Actualizar ──
  // Avanza de suceso en suceso, en orden. Así el resultado no depende de los Hz.
  function update(ms: number) {
    let left = ms;
    while (phase === "running") {
      const side = sides.at(-1);
      const down = keys.has("ArrowDown");
      const step = Math.max(
        0,
        Math.min(
          left,
          dropInterval(level) - dropTime,
          side === undefined ? Infinity : sideWait,
          down ? downWait : Infinity,
        ),
      );
      left -= step;
      dropTime += step;
      sideWait -= step;
      downWait -= step;

      if (side !== undefined && sideWait <= 0) {
        sideWait += SIDE_REPEAT;
        move(side);
      } else if (down && downWait <= 0) {
        downWait += DOWN_REPEAT;
        softDrop();
      } else if (dropTime >= dropInterval(level)) {
        dropTime -= dropInterval(level);
        stepDown();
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

  // Dibuja juntas las celdas de cada color: una sola sombra por color.
  // Las piezas son tubos de neón: borde intenso e interior suave. La sombra es plana.
  function drawCells(cells: Shape, x: number, y: number, ghost = false) {
    for (let type = 1; type < theme.pieces.length; type++) {
      if (!cells.some((row) => row.includes(type))) continue;
      const color = theme.pieces[type];
      ctx.beginPath();
      cells.forEach((row, r) =>
        row.forEach((cell, c) => {
          if (cell === type) ctx.rect(x + c * CELL + 2.5, y + r * CELL + 2.5, CELL - 5, CELL - 5);
        }),
      );
      ctx.fillStyle = color;
      ctx.globalAlpha = ghost ? GHOST_ALPHA : theme.fill;
      ctx.fill();
      ctx.globalAlpha = 1;
      if (ghost) continue;
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      setGlow(ctx, theme, color);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
  }

  function drawBoard() {
    ctx.strokeStyle = theme.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = 1; c < COLS; c++) {
      ctx.moveTo(BOARD_X + c * CELL, BOARD_Y);
      ctx.lineTo(BOARD_X + c * CELL, BOARD_Y + BOARD_H);
    }
    for (let r = 1; r < ROWS; r++) {
      ctx.moveTo(BOARD_X, BOARD_Y + r * CELL);
      ctx.lineTo(BOARD_X + BOARD_W, BOARD_Y + r * CELL);
    }
    ctx.stroke();

    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 2;
    setGlow(ctx, theme, theme.border);
    ctx.strokeRect(BOARD_X - 1, BOARD_Y - 1, BOARD_W + 2, BOARD_H + 2);
    ctx.shadowBlur = 0;
  }

  function drawText(text: string, x: number, y: number, size: number, color: string) {
    ctx.font = `${size}px ${theme.font}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  function drawNext(piece: Piece) {
    // Solo las filas con celdas, para centrar la pieza bajo su título.
    const rows = piece.shape.filter((row) => row.some(Boolean));
    const width = rows[0].length * CELL;
    drawCells(rows, RIGHT_X - width / 2, 96);
  }

  function draw() {
    if (window.devicePixelRatio !== dpr) fit();
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    ctx.shadowBlur = 0;
    ctx.fillStyle = theme.background;
    ctx.fillRect(0, 0, W, H);

    drawBoard();
    if (phase === "ready") return;

    // Los rótulos crecen en pantallas pequeñas, sin salirse de su lateral.
    const size = Math.min(24, Math.max(14, (9 * W) / canvas.clientWidth));
    drawText("LÍNEAS", LEFT_X, 64, size, theme.label);
    drawText(String(lines), LEFT_X, 120, size * 1.7, theme.value);
    drawText("SIGUIENTE", RIGHT_X, 64, size, theme.label);
    if (phase === "paused") return; // en pausa no se ve ninguna pieza

    if (next) drawNext(next);
    drawCells(board, BOARD_X, BOARD_Y);
    if (!current) return;
    const x = BOARD_X + current.x * CELL;
    drawCells(current.shape, x, BOARD_Y + landingRow(current) * CELL, true);
    drawCells(current.shape, x, BOARD_Y + current.y * CELL);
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
    releaseKeys();
    phase = "running";
    initGame();
    startLoop();
    emitHud();
  }

  function pause() {
    if (phase !== "running") return;
    phase = "paused";
    releaseKeys();
    stopLoop();
    draw();
    emitHud();
  }

  function resume() {
    if (phase !== "paused") return;
    releaseKeys();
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
    window.removeEventListener("keyup", onKeyUp);
    window.removeEventListener("blur", pause);
    document.removeEventListener("visibilitychange", onVisibilityChange);
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", pause);
  document.addEventListener("visibilitychange", onVisibilityChange);
  fit();
  draw();
  const resizeObserver = new ResizeObserver(fit);
  resizeObserver.observe(canvas);
  emitHud();

  return { start, pause, resume, end, destroy, press, release };
}
