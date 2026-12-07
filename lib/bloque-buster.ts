// Motor de BLOQUE BUSTER. Adaptado de references/started-games/04-arkanoid/ (game.js y levels.js).
// No usa React: avisa de los cambios de puntos, vidas, nivel o estado con `onHud`.

import type { GameAction, GameEngine, GameHudState, GamePhase } from "@/lib/game-engine";

const W = 800;
const H = 600;

const PADDLE_W = 81;
const PADDLE_H = 14;
const PADDLE_Y = 560;
const PADDLE_SPEED = 400; // por segundo
const PADDLE_REACH = 22; // la pelota aún se salva hasta y = 582

const BALL = 16;
const SERVE_VX = 200; // saque a 33,7° de la vertical
const SERVE_VY = -300;
const BASE_SPEED = Math.hypot(SERVE_VX, SERVE_VY);
const MAX_ANGLE = Math.PI / 3;

const COLS = 10;
const BLOCK_W = 64;
const BLOCK_H = 24;
const BLOCKS_X = 80;
const BLOCKS_Y = 80;

const START_LIVES = 3;
const BLOCK_POINTS = 10;
const LIFE_BONUS = 500;

// Tecla equivalente a cada acción del mando virtual.
const ACTION_KEYS: Partial<Record<GameAction, string>> = {
  left: "ArrowLeft",
  right: "ArrowRight",
  a: "Space",
};

const MAX_FRAME = 0.05;
// Paso fijo: el resultado no depende de los Hz. A la velocidad máxima son 1,1 unidades por paso (límite: 4).
const STEP = 1 / 480;
const BREAK_TIME = 0.15;
const BREAK_SCALE = 1.3;

const SCROLL_KEYS = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"]);

type Ctx = CanvasRenderingContext2D;
type BlockColor = "red" | "yellow" | "cyan" | "magenta" | "pink" | "green" | "gray";
type Block = { x: number; y: number; color: BlockColor };
type Break = Block & { time: number };
type Level = { speed: number; rows: readonly string[]; colors: readonly BlockColor[] };

// ── Niveles ──────────────────────────────────────────────────────────────────

// `#` es bloque y `.` es hueco. Cada fila tiene su color.
const LEVELS: readonly Level[] = [
  {
    speed: 1,
    rows: ["##########", "##########", "##########", "##########", "##########", "##########"],
    colors: ["red", "yellow", "cyan", "magenta", "pink", "green"],
  },
  {
    speed: 1.1,
    rows: ["....##....", "...####...", "..######..", ".########.", "##########", "##########"],
    colors: ["gray", "cyan", "pink", "yellow", "magenta", "green"],
  },
  {
    speed: 1.21,
    rows: ["#.#.#.#.#.", ".#.#.#.#.#", "#.#.#.#.#.", ".#.#.#.#.#", "#.#.#.#.#.", ".#.#.#.#.#"],
    colors: ["yellow", "yellow", "yellow", "magenta", "magenta", "magenta"],
  },
  {
    speed: 1.33,
    rows: ["##.##.##.#", ".###.##.#.", "#.#.##.###", "##.##.##..", ".###.##.##", "#.#.##.##."],
    colors: ["cyan", "magenta", "green", "yellow", "pink", "red"],
  },
  {
    speed: 1.46,
    rows: ["##########", "#...#....#", "##########", "#...#....#", "#...#....#", "##########"],
    colors: ["pink", "pink", "pink", "pink", "pink", "pink"], // la cruz; el marco es cian
  },
];
const FRAMED_LEVEL = 5;

// Por filas, de arriba abajo, y luego de izquierda a derecha.
function buildBlocks(level: number): Block[] {
  const { rows, colors } = LEVELS[level - 1];
  return rows.flatMap((cells, row) =>
    [...cells].flatMap((cell, col) => {
      if (cell !== "#") return [];
      const onFrame = row === 0 || row === rows.length - 1 || col === 0 || col === COLS - 1;
      const color = level === FRAMED_LEVEL && onFrame ? "cyan" : colors[row];
      return [{ x: BLOCKS_X + col * BLOCK_W, y: BLOCKS_Y + row * BLOCK_H, color }];
    }),
  );
}

// ── Aspecto ──────────────────────────────────────────────────────────────────

// Los colores, el relleno de los bloques y el brillo salen de las variables CSS: cada skin les da su valor.
type Theme = {
  blocks: Record<BlockColor, string>;
  paddle: string;
  ink: string;
  background: string;
  blockFill: number; // opacidad del interior de los bloques
  glow: number; // radio del brillo, en unidades del mundo
  font: string;
};

const MAX_DPR = 2;
const BLOCK_MARGIN = 2;
const TUBE_LINE = 3;
const READY_ALPHA = 0.5; // bloques detrás de la pantalla de inicio

function readTheme(el: Element): Theme {
  const css = getComputedStyle(el);
  const read = (name: string) => css.getPropertyValue(name).trim();
  const number = (name: string, fallback: number) => {
    const value = Number.parseFloat(read(name));
    return Number.isFinite(value) ? value : fallback;
  };
  return {
    blocks: {
      red: read("--red"),
      yellow: read("--yellow"),
      cyan: read("--cyan"),
      magenta: read("--magenta"),
      pink: read("--pink"),
      green: read("--green"),
      gray: read("--ink-dim"),
    },
    paddle: read("--cyan"),
    ink: read("--ink"),
    background: read("--canvas-bg") || "#000",
    blockFill: number("--fill-alpha", 0.4),
    glow: number("--glow", 10),
    font: read("--pixel") || "monospace",
  };
}

// `shadowBlur` ignora la escala del canvas, así que se aplica a mano.
function setGlow(ctx: Ctx, theme: Theme, color: string) {
  ctx.shadowColor = color;
  ctx.shadowBlur = theme.glow * ctx.getTransform().a;
}

// ── Motor ────────────────────────────────────────────────────────────────────

export function createBloqueBuster(
  canvas: HTMLCanvasElement,
  onHud: (hud: GameHudState) => void, // se llama al crear y solo cuando algo cambia
): GameEngine {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("El navegador no permite dibujar en canvas 2D");
  const ctx: Ctx = context;
  const theme = readTheme(canvas);

  let phase: GamePhase = "ready";
  let won = false;
  let score = 0;
  let lives = START_LIVES;
  let level = 1;
  let paddleX = (W - PADDLE_W) / 2;
  let serving = true; // la pelota va pegada a la paleta
  let blocks: Block[] = [];
  let breaks: Break[] = [];
  const ball = { x: 0, y: 0, vx: 0, vy: 0 }; // esquina superior izquierda

  // ── Aviso a React ──
  let lastHud: GameHudState | null = null;

  function emitHud() {
    if (
      lastHud &&
      lastHud.score === score &&
      lastHud.lives === lives &&
      lastHud.level === level &&
      lastHud.phase === phase &&
      lastHud.won === won
    ) {
      return;
    }
    lastHud = { score, lives, level, phase, won };
    onHud(lastHud);
  }

  // ── Partida ──
  function initGame() {
    won = false;
    score = 0;
    lives = START_LIVES;
    level = 1;
    paddleX = (W - PADDLE_W) / 2;
    blocks = buildBlocks(level);
    breaks = [];
    pendingTime = 0;
    prepareServe();
  }

  function prepareServe() {
    serving = true;
    ball.x = paddleX + (PADDLE_W - BALL) / 2;
    ball.y = PADDLE_Y - BALL;
  }

  function launch() {
    if (!serving) return;
    serving = false;
    ball.vx = SERVE_VX * LEVELS[level - 1].speed;
    ball.vy = SERVE_VY * LEVELS[level - 1].speed;
  }

  function finish(victory: boolean) {
    phase = "over";
    won = victory;
    if (victory) score += lives * LIFE_BONUS;
    releaseKeys();
  }

  // ── Teclado ──
  const keys = new Set<string>();

  function releaseKeys() {
    keys.clear();
  }

  // Las usan el teclado y el mando virtual.
  function pressKey(code: string) {
    if (phase !== "running" || keys.has(code)) return;
    keys.add(code);
    if (code === "Space") launch();
  }

  function releaseKey(code: string) {
    keys.delete(code);
  }

  function onKeyDown(e: KeyboardEvent) {
    const isPauseKey = e.key.toLowerCase() === "p";
    const isScrollKey = SCROLL_KEYS.has(e.code);
    if (phase === "over" || (!isScrollKey && !isPauseKey)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    const target = e.target instanceof Element ? e.target : null;
    if (target?.closest("input, textarea, select, [contenteditable]")) return;
    const onButton = target?.closest("button") != null;
    // Evita el scroll, salvo `Espacio` sobre un botón, que debe pulsarlo.
    if (isScrollKey && !(onButton && e.code === "Space")) e.preventDefault();
    if (onButton || target?.closest("a")) return;
    if (e.repeat || keys.has(e.code)) return;

    if (isPauseKey) {
      if (phase === "paused") resume();
      else pause();
      return;
    }
    if (phase === "ready" && e.code === "Space") {
      start();
      return; // este `Espacio` empieza la partida, no lanza la pelota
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
  let pendingTime = 0; // tiempo que aún no completa un paso

  function update(dt: number) {
    pendingTime += dt;
    while (pendingTime >= STEP) {
      pendingTime -= STEP;
      if (phase === "running") {
        movePaddle();
        if (serving) prepareServe();
        else moveBall();
      }
      updateBreaks();
    }
  }

  function updateBreaks() {
    for (const b of breaks) b.time += STEP;
    breaks = breaks.filter((b) => b.time < BREAK_TIME);
  }

  function movePaddle() {
    const side = Number(keys.has("ArrowRight")) - Number(keys.has("ArrowLeft"));
    paddleX = Math.min(W - PADDLE_W, Math.max(0, paddleX + side * PADDLE_SPEED * STEP));
  }

  function moveBall() {
    ball.x += ball.vx * STEP;
    ball.y += ball.vy * STEP;
    bounceOnWalls();
    bounceOnPaddle();
    hitBlock();
    if (phase === "running" && !serving && ball.y > H) loseLife();
  }

  function bounceOnWalls() {
    if (ball.x < 0) {
      ball.x = 0;
      ball.vx = Math.abs(ball.vx);
    } else if (ball.x > W - BALL) {
      ball.x = W - BALL;
      ball.vx = -Math.abs(ball.vx);
    }
    if (ball.y < 0) {
      ball.y = 0;
      ball.vy = Math.abs(ball.vy);
    }
  }

  // El punto del golpe decide el ángulo. La velocidad no cambia.
  function bounceOnPaddle() {
    const bottom = ball.y + BALL;
    if (ball.vy <= 0 || bottom < PADDLE_Y || bottom > PADDLE_Y + PADDLE_REACH) return;
    if (ball.x + BALL <= paddleX || ball.x >= paddleX + PADDLE_W) return;
    const offset = (ball.x + BALL / 2 - (paddleX + PADDLE_W / 2)) / (PADDLE_W / 2);
    const angle = MAX_ANGLE * Math.min(1, Math.max(-1, offset));
    const speed = BASE_SPEED * LEVELS[level - 1].speed;
    ball.y = PADDLE_Y - BALL;
    ball.vx = Math.sin(angle) * speed;
    ball.vy = -Math.cos(angle) * speed;
  }

  // Rompe solo el bloque que más se solapa. Si empatan, el primero de la lista.
  function hitBlock() {
    let hit: Block | null = null;
    let hitX = 0;
    let hitY = 0;
    for (const block of blocks) {
      const overX = Math.min(ball.x + BALL, block.x + BLOCK_W) - Math.max(ball.x, block.x);
      const overY = Math.min(ball.y + BALL, block.y + BLOCK_H) - Math.max(ball.y, block.y);
      if (overX <= 0 || overY <= 0 || overX * overY <= hitX * hitY) continue;
      hit = block;
      hitX = overX;
      hitY = overY;
    }
    if (hit) breakBlock(hit, hitX < hitY);
  }

  function breakBlock(block: Block, fromSide: boolean) {
    if (fromSide) {
      const toLeft = ball.x + BALL / 2 < block.x + BLOCK_W / 2;
      ball.x = toLeft ? block.x - BALL : block.x + BLOCK_W;
      ball.vx = toLeft ? -Math.abs(ball.vx) : Math.abs(ball.vx);
    } else {
      const toTop = ball.y + BALL / 2 < block.y + BLOCK_H / 2;
      ball.y = toTop ? block.y - BALL : block.y + BLOCK_H;
      ball.vy = toTop ? -Math.abs(ball.vy) : Math.abs(ball.vy);
    }
    blocks = blocks.filter((b) => b !== block);
    breaks.push({ ...block, time: 0 });
    score += BLOCK_POINTS;
    if (blocks.length === 0) completeLevel();
  }

  function completeLevel() {
    if (level === LEVELS.length) {
      finish(true);
      return;
    }
    level++;
    blocks = buildBlocks(level);
    prepareServe();
  }

  function loseLife() {
    lives--;
    if (lives === 0) finish(false);
    else prepareServe();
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

  // Los bloques son tubos de neón: borde intenso e interior suave.
  function drawTubes(color: string) {
    ctx.fillStyle = color;
    const alpha = ctx.globalAlpha;
    ctx.shadowBlur = 0;
    ctx.globalAlpha = alpha * theme.blockFill;
    ctx.fill();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = TUBE_LINE;
    setGlow(ctx, theme, color);
    ctx.stroke();
  }

  function addBlock({ x, y }: Block, scale = 1) {
    const w = (BLOCK_W - BLOCK_MARGIN * 2) * scale - TUBE_LINE;
    const h = (BLOCK_H - BLOCK_MARGIN * 2) * scale - TUBE_LINE;
    ctx.roundRect(x + (BLOCK_W - w) / 2, y + (BLOCK_H - h) / 2, w, h, 2);
  }

  // Dibuja juntos los bloques de cada color: una sola sombra por color.
  function drawBlocks() {
    for (const name of Object.keys(theme.blocks) as BlockColor[]) {
      const same = blocks.filter((b) => b.color === name);
      if (same.length === 0) continue;
      ctx.beginPath();
      for (const block of same) addBlock(block);
      drawTubes(theme.blocks[name]);
    }
  }

  function drawBreaks() {
    for (const block of breaks) {
      const progress = Math.min(1, block.time / BREAK_TIME);
      ctx.globalAlpha = 1 - progress;
      ctx.beginPath();
      addBlock(block, 1 + (BREAK_SCALE - 1) * progress);
      drawTubes(theme.blocks[block.color]);
    }
    ctx.globalAlpha = 1;
  }

  function draw() {
    if (window.devicePixelRatio !== dpr) fit();
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    ctx.shadowBlur = 0;
    ctx.fillStyle = theme.background;
    ctx.fillRect(0, 0, W, H);

    ctx.globalAlpha = phase === "ready" ? READY_ALPHA : 1; // así se lee el título
    drawBlocks();
    ctx.globalAlpha = 1;
    drawBreaks();

    ctx.fillStyle = theme.paddle;
    setGlow(ctx, theme, theme.paddle);
    ctx.beginPath();
    ctx.roundRect(paddleX, PADDLE_Y, PADDLE_W, PADDLE_H, PADDLE_H / 2);
    ctx.fill();

    ctx.fillStyle = theme.ink;
    setGlow(ctx, theme, theme.ink);
    ctx.beginPath();
    ctx.arc(ball.x + BALL / 2, ball.y + BALL / 2, BALL / 2, 0, Math.PI * 2);
    ctx.fill();

    if (phase === "running" && serving) {
      // El texto crece en pantallas pequeñas.
      const size = Math.min(24, Math.max(16, (9 * W) / canvas.clientWidth));
      ctx.font = `${size}px ${theme.font}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("ESPACIO PARA LANZAR", W / 2, 390);
    }
    ctx.shadowBlur = 0;
  }

  // ── Bucle ──
  let frame: number | null = null;
  let lastTime: number | null = null;

  function loop(ts: number) {
    const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, MAX_FRAME);
    lastTime = ts;
    update(dt);
    draw();
    // Al terminar, sigue solo hasta que acaban las roturas.
    frame = phase === "running" || breaks.length > 0 ? requestAnimationFrame(loop) : null;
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
    finish(false);
    startLoop(); // dibuja el final y termina las roturas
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
  initGame(); // el nivel 1 se ve detrás de la pantalla de inicio
  fit();
  draw();
  const resizeObserver = new ResizeObserver(fit);
  resizeObserver.observe(canvas);
  emitHud();

  return { start, pause, resume, end, destroy, press, release };
}
