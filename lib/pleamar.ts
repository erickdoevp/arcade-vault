// Motor de PLEAMAR. Idea, reglas y dibujo propios (SPEC 11).
// El jugador mueve la marea; los barcos avanzan solos y flotan a su altura.
// No usa React: avisa de los cambios de puntos, vidas, nivel o estado con `onHud`.
import type {
  GameAction,
  GameEngine,
  GameHudState,
  GamePhase,
} from '@/lib/game-engine';
const W = 800;
const H = 600;
// ── Reglas ───────────────────────────────────────────────────────────────────
const STEPS_PER_SECOND = 120; // el motor avanza en pasos fijos de 1/120 s
const STEP = 1 / STEPS_PER_SECOND;
const MAX_FRAME = 0.05; // segundos que cuenta, como mucho, cada fotograma
const START_LIVES = 3;
const LEVELS = 8;
const SHIPS_PER_LEVEL = 6;
const TIDE_START = 330;
const TIDE_MIN = 150;
const TIDE_MAX = 510;
const TIDE_SPEED = 360; // por segundo, sin inercia
const SHIP_W = 28;
const SHIP_H = 24;
const SHIP_START_X = -14;
const PORT_X = 814;
const COLUMN_XS = [130, 310, 490, 670];
const COLUMN_W = 16;
const ROCK_TOP = 60;
const GAP_MIN = 240; // centro del hueco, entero de 240 a 420
const GAP_MAX = 420;
const GAP_MIN_JUMP = 60; // distancia mínima al centro del paso anterior
const INSIDE = 22; // un barco está dentro si su centro dista menos de esto de la columna
const CRASH_MARGIN = 12; // margen = hueco / 2 - 12
const BOTTLE_OFFSET = 28; // botella a hueco / 2 - 28 del centro
const BOTTLE_REACH = 12; // se recoge a 12 o menos de la marea
const WARNING_STEPS = 1.5 * STEPS_PER_SECOND; // aviso `MAREA` de 1,5 s
const SINK_FADE = 0.4; // segundos que tarda en apagarse un barco hundido
const SHIP_SCORE = 100;
const BOTTLE_SCORE = 50;
const PERFECT_SCORE = 200;
const LIFE_SCORE = 500;
type Level = { speed: number; spacing: number; gap: number };
const LEVEL_TABLE: readonly Level[] = [
  { speed: 70, spacing: 720, gap: 150 },
  { speed: 80, spacing: 720, gap: 140 },
  { speed: 50, spacing: 450, gap: 140 },
  { speed: 55, spacing: 450, gap: 130 },
  { speed: 60, spacing: 450, gap: 120 },
  { speed: 65, spacing: 450, gap: 110 },
  { speed: 72, spacing: 450, gap: 100 },
  { speed: 80, spacing: 450, gap: 90 },
];
const UP_KEYS = ['ArrowUp', 'KeyW'];
const DOWN_KEYS = ['ArrowDown', 'KeyS'];
const TIDE_KEYS = new Set([...UP_KEYS, ...DOWN_KEYS]);
const SCROLL_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
]);
// Tecla equivalente a cada acción del mando virtual.
const ACTION_KEYS: Partial<Record<GameAction, string>> = {
  up: 'ArrowUp',
  down: 'ArrowDown',
};
type Ctx = CanvasRenderingContext2D;
type Ship = {
  steps: number; // pasos que ha avanzado desde que salió
  sunk: boolean;
  sunkY: number; // altura a la que se hundió
  fade: number; // segundos que le quedan visible, si está hundido
};
// Centros de los 4 huecos. Desde el segundo, al menos a 60 del anterior; cada valor válido es igual de probable.
function randomGaps(): number[] {
  const gaps: number[] = [];
  for (let i = 0; i < COLUMN_XS.length; i++) {
    const prev = gaps.at(-1);
    const options: number[] = [];
    for (let y = GAP_MIN; y <= GAP_MAX; y++) {
      if (prev === undefined || Math.abs(y - prev) >= GAP_MIN_JUMP)
        options.push(y);
    }
    gaps.push(options[Math.floor(Math.random() * options.length)]);
  }
  return gaps;
}
// ── Aspecto ──────────────────────────────────────────────────────────────────
// Los colores y el brillo salen de las variables CSS: cada skin les da su valor.
type Theme = {
  background: string;
  tide: string;
  rock: string;
  rockEdge: string;
  gapEdge: string;
  ship: string;
  sunk: string;
  bottle: string;
  label: string;
  warning: string;
  glow: number; // radio del brillo, en unidades del mundo
  font: string;
};
const MAX_DPR = 2;
const WATER_ALPHA = 0.12;
const BOTTLE_SIZE = 14;
const WARNING_Y = 110; // aviso `MAREA` centrado en (400, 110)
const WARNING_PLATE_ALPHA = 0.85;
function readTheme(el: Element): Theme {
  const css = getComputedStyle(el);
  const read = (name: string) => css.getPropertyValue(name).trim();
  const number = (name: string, fallback: number) => {
    const value = Number.parseFloat(read(name));
    return Number.isFinite(value) ? value : fallback;
  };
  return {
    background: read('--canvas-bg') || '#000',
    tide: read('--cyan'),
    rock: read('--bg-3'),
    rockEdge: read('--ink-dim'),
    gapEdge: read('--green'),
    ship: read('--ink'),
    sunk: read('--magenta'),
    bottle: read('--yellow'),
    label: read('--ink-dim'),
    warning: read('--cyan'),
    glow: number('--glow', 10),
    font: read('--pixel') || 'monospace',
  };
}
// `shadowBlur` ignora la escala del canvas, así que se aplica a mano.
function setGlow(ctx: Ctx, theme: Theme, color: string, factor = 1) {
  ctx.shadowColor = color;
  ctx.shadowBlur = theme.glow * factor * ctx.getTransform().a;
}
// ── Motor ────────────────────────────────────────────────────────────────────
export function createPleamar(
  canvas: HTMLCanvasElement,
  onHud: (hud: GameHudState) => void, // se llama al crear y solo cuando algo cambia
): GameEngine {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('El navegador no permite dibujar en canvas 2D');
  const ctx: Ctx = context;
  const theme = readTheme(canvas);
  let phase: GamePhase = 'ready';
  let score = 0;
  let lives = START_LIVES;
  let level = 1;
  let won = false;
  let tide = TIDE_START;
  let gaps = randomGaps(); // el inicio ya enseña unos pasos
  let bottles: (number | null)[] = COLUMN_XS.map(() => null); // altura de la botella de cada paso
  let ships: Ship[] = []; // en orden de salida
  let warning = 0; // pasos que le quedan al aviso
  let levelSteps = 0; // pasos que ha avanzado el nivel desde el aviso
  let launched = 0; // barcos que han salido en este nivel
  let resolved = 0; // barcos que han llegado o se han hundido
  let perfect = true; // ningún hundido en este nivel
  let carry = 0; // tiempo sobrante del último fotograma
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
    )
      return;
    lastHud = { score, lives, level, phase, won };
    onHud(lastHud);
  }
  // ── Partida ──
  const config = () => LEVEL_TABLE[level - 1];
  const shipX = (ship: Ship) =>
    SHIP_START_X + (ship.steps * config().speed) / STEPS_PER_SECOND;
  // Índice del paso en el que está el barco, o -1 si está fuera de todos.
  function columnAt(x: number) {
    return COLUMN_XS.findIndex((cx) => Math.abs(x - cx) < INSIDE);
  }
  function startLevel() {
    gaps = randomGaps();
    bottles = COLUMN_XS.map(() => null);
    ships = [];
    tide = TIDE_START;
    warning = WARNING_STEPS;
    levelSteps = 0;
    launched = 0;
    resolved = 0;
    perfect = true;
  }
  function initGame() {
    score = 0;
    lives = START_LIVES;
    level = 1;
    won = false;
    carry = 0;
    startLevel();
  }
  // Cada barco que sale trae una botella, en un paso sin botella elegido al azar.
  function placeBottle() {
    const free = bottles.flatMap((bottle, i) => (bottle === null ? [i] : []));
    if (free.length === 0) return;
    const i = free[Math.floor(Math.random() * free.length)];
    const offset = config().gap / 2 - BOTTLE_OFFSET;
    bottles[i] = gaps[i] + (Math.random() < 0.5 ? -offset : offset);
  }
  function launchShips() {
    const { speed, spacing } = config();
    // El barco `k` sale cuando el nivel ha avanzado `k × distancia`. En enteros, para que sea exacto.
    while (
      launched < SHIPS_PER_LEVEL &&
      levelSteps * speed >= launched * spacing * STEPS_PER_SECOND
    ) {
      ships.push({ steps: 0, sunk: false, sunkY: 0, fade: 0 });
      launched++;
      placeBottle();
    }
  }
  function sink(ship: Ship) {
    ship.sunk = true;
    ship.sunkY = tide;
    ship.fade = SINK_FADE;
    lives--;
    resolved++;
    perfect = false;
  }
  // Un paso fijo del motor, en el orden de la spec.
  function tick() {
    // 1. La marea.
    const up = UP_KEYS.some((code) => keys.has(code));
    const down = DOWN_KEYS.some((code) => keys.has(code));
    const direction = (down ? 1 : 0) - (up ? 1 : 0);
    tide = Math.min(
      TIDE_MAX,
      Math.max(TIDE_MIN, tide + direction * TIDE_SPEED * STEP),
    );
    // 2. El aviso.
    if (warning > 0) {
      warning--;
      return;
    }
    // 3. Mover los barcos que ya estaban y sacar el que toque.
    for (const ship of ships) {
      if (ship.sunk) ship.fade -= STEP;
      else ship.steps++;
    }
    ships = ships.filter((ship) => !ship.sunk || ship.fade > 0);
    levelSteps++;
    launchShips();
    // 4. Choque, botella y llegada, del más antiguo al más nuevo.
    const { gap } = config();
    const limit = gap / 2 - CRASH_MARGIN;
    for (const ship of ships) {
      if (ship.sunk) continue;
      const x = shipX(ship);
      const column = columnAt(x);
      if (column >= 0) {
        if (Math.abs(tide - gaps[column]) > limit) {
          sink(ship);
          continue;
        }
        const bottle = bottles[column];
        if (bottle !== null && Math.abs(tide - bottle) <= BOTTLE_REACH) {
          score += BOTTLE_SCORE;
          bottles[column] = null;
        }
      }
      if (x >= PORT_X) {
        score += SHIP_SCORE;
        resolved++;
        ship.steps = -1; // marca de llegada; se quita abajo
      }
    }
    ships = ships.filter((ship) => ship.steps >= 0);
    // 5. Sin vidas es derrota, aunque fuera el último barco.
    if (lives <= 0) {
      finish();
      return;
    }
    // 6. Nivel completo.
    if (resolved < SHIPS_PER_LEVEL) return;
    if (perfect) score += PERFECT_SCORE;
    if (level === LEVELS) {
      score += lives * LIFE_SCORE;
      won = true;
      finish();
      return;
    }
    level++;
    startLevel();
  }
  function update(seconds: number) {
    carry += seconds;
    while (phase === 'running' && carry >= STEP) {
      carry -= STEP;
      tick();
    }
  }
  function finish() {
    phase = 'over';
    releaseKeys();
  }
  // ── Teclado ──
  const keys = new Set<string>(); // teclas de la marea pulsadas
  function releaseKeys() {
    keys.clear();
  }
  // Las usan el teclado y el mando virtual.
  function pressKey(code: string) {
    if (phase !== 'running' || !TIDE_KEYS.has(code)) return;
    keys.add(code);
  }
  function releaseKey(code: string) {
    keys.delete(code);
  }
  function onKeyDown(e: KeyboardEvent) {
    const key = e.key.toLowerCase();
    const isScrollKey = SCROLL_KEYS.has(e.code);
    if (
      phase === 'over' ||
      (!isScrollKey && !TIDE_KEYS.has(e.code) && key !== 'p')
    )
      return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target instanceof Element ? e.target : null;
    if (target?.closest('input, textarea, select, [contenteditable]')) return;
    const onButton = target?.closest('button') != null;
    // Evita el scroll, salvo `Espacio` sobre un botón, que debe pulsarlo.
    if (isScrollKey && !(onButton && e.code === 'Space')) e.preventDefault();
    if (onButton || target?.closest('a')) return;
    if (e.repeat) return; // mantener ya mueve la marea sin parar
    if (key === 'p') {
      if (phase === 'paused') resume();
      else pause();
    } else if (e.code === 'Space') {
      if (phase === 'ready') start(); // con la partida en marcha no hace nada
    } else {
      pressKey(e.code);
    }
  }
  function onKeyUp(e: KeyboardEvent) {
    // macOS no avisa al soltar una tecla mientras Cmd está pulsada.
    if (e.key === 'Meta') releaseKeys();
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
  function drawRocks() {
    const half = config().gap / 2;
    ctx.beginPath();
    COLUMN_XS.forEach((cx, i) => {
      const x = cx - COLUMN_W / 2;
      ctx.rect(x, ROCK_TOP, COLUMN_W, gaps[i] - half - ROCK_TOP);
      ctx.rect(x, gaps[i] + half, COLUMN_W, H - gaps[i] - half);
    });
    ctx.fillStyle = theme.rock;
    ctx.fill();
    ctx.strokeStyle = theme.rockEdge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Bordes del hueco, para ver de un vistazo por dónde cabe el barco.
    ctx.beginPath();
    COLUMN_XS.forEach((cx, i) => {
      for (const y of [gaps[i] - half, gaps[i] + half]) {
        ctx.moveTo(cx - COLUMN_W / 2 - 4, y);
        ctx.lineTo(cx + COLUMN_W / 2 + 4, y);
      }
    });
    ctx.strokeStyle = theme.gapEdge;
    ctx.lineWidth = 3;
    setGlow(ctx, theme, theme.gapEdge);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
  // El agua va por encima de la roca, para que se vea qué parte está sumergida.
  function drawSea() {
    ctx.fillStyle = theme.tide;
    ctx.globalAlpha = WATER_ALPHA;
    ctx.fillRect(0, tide, W, H - tide);
    ctx.globalAlpha = 1;
    // Línea recta, sin olas.
    ctx.beginPath();
    ctx.moveTo(0, tide);
    ctx.lineTo(W, tide);
    ctx.strokeStyle = theme.tide;
    ctx.lineWidth = 2;
    setGlow(ctx, theme, theme.tide);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
  // Rombo de 14 × 14.
  function drawBottles() {
    const r = BOTTLE_SIZE / 2;
    ctx.beginPath();
    bottles.forEach((y, i) => {
      if (y === null) return;
      const x = COLUMN_XS[i];
      ctx.moveTo(x, y - r);
      ctx.lineTo(x + r, y);
      ctx.lineTo(x, y + r);
      ctx.lineTo(x - r, y);
      ctx.closePath();
    });
    ctx.fillStyle = theme.bottle;
    setGlow(ctx, theme, theme.bottle);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  // Casco y vela triangular dentro de su rectángulo de 28 × 24, con el centro en (x, y).
  function shipPath(x: number, y: number) {
    const left = x - SHIP_W / 2;
    const top = y - SHIP_H / 2;
    ctx.moveTo(left, y);
    ctx.lineTo(left + SHIP_W, y);
    ctx.lineTo(left + SHIP_W - 5, top + SHIP_H - 4);
    ctx.lineTo(left + 5, top + SHIP_H - 4);
    ctx.closePath();
    ctx.moveTo(x - 1, y - 3);
    ctx.lineTo(x - 1, top);
    ctx.lineTo(x + 10, y - 3);
    ctx.closePath();
  }
  function drawShips() {
    ctx.beginPath();
    for (const ship of ships) if (!ship.sunk) shipPath(shipX(ship), tide);
    ctx.fillStyle = theme.ship;
    setGlow(ctx, theme, theme.ship, 0.6);
    ctx.fill();
    ctx.shadowBlur = 0;
    // Los hundidos se quedan donde chocaron y se apagan.
    for (const ship of ships) {
      if (!ship.sunk) continue;
      ctx.beginPath();
      shipPath(shipX(ship), ship.sunkY);
      ctx.globalAlpha = Math.max(0, ship.fade / SINK_FADE);
      ctx.fillStyle = theme.sunk;
      setGlow(ctx, theme, theme.sunk);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    }
  }
  function drawText(
    text: string,
    x: number,
    y: number,
    size: number,
    color: string,
    glow = false,
  ) {
    ctx.font = `${size}px ${theme.font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    if (glow) setGlow(ctx, theme, color);
    ctx.fillText(text, x, y);
    ctx.shadowBlur = 0;
  }
  function draw() {
    if (window.devicePixelRatio !== dpr) fit();
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    ctx.shadowBlur = 0;
    ctx.fillStyle = theme.background;
    ctx.fillRect(0, 0, W, H);
    drawRocks();
    drawSea();
    if (phase === 'ready') return; // el inicio solo enseña el mar y los pasos
    drawBottles();
    drawShips();
    // Los rótulos crecen en pantallas pequeñas.
    const size = Math.min(20, Math.max(14, (8 * W) / canvas.clientWidth));
    drawText(
      `BARCOS ${resolved}/${SHIPS_PER_LEVEL}`,
      W / 2,
      30,
      size,
      theme.label,
    );
    if (warning > 0) drawWarning(`MAREA ${level}`, size * 1.6);
  }
  // El aviso cae sobre las rocas: una placa oscura detrás para que se lea entero.
  function drawWarning(text: string, size: number) {
    ctx.font = `${size}px ${theme.font}`;
    const width = ctx.measureText(text).width + size * 1.6;
    const height = size * 2.2;
    ctx.globalAlpha = WARNING_PLATE_ALPHA;
    ctx.fillStyle = theme.background;
    ctx.fillRect(W / 2 - width / 2, WARNING_Y - height / 2, width, height);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = theme.warning;
    ctx.lineWidth = 1.5;
    setGlow(ctx, theme, theme.warning, 0.6);
    ctx.strokeRect(W / 2 - width / 2, WARNING_Y - height / 2, width, height);
    ctx.shadowBlur = 0;
    drawText(text, W / 2, WARNING_Y, size, theme.warning, true);
  }
  // ── Bucle ──
  let frame: number | null = null;
  let lastTime: number | null = null;
  function loop(ts: number) {
    const seconds =
      lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, MAX_FRAME);
    lastTime = ts;
    update(seconds);
    draw();
    frame = phase === 'running' ? requestAnimationFrame(loop) : null;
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
    if (phase !== 'ready' && phase !== 'over') return;
    releaseKeys();
    phase = 'running';
    initGame();
    startLoop();
    emitHud();
  }
  function pause() {
    if (phase !== 'running') return;
    phase = 'paused';
    releaseKeys();
    stopLoop();
    draw();
    emitHud();
  }
  function resume() {
    if (phase !== 'paused') return;
    releaseKeys();
    phase = 'running';
    startLoop();
    emitHud();
  }
  function end() {
    if (phase !== 'running' && phase !== 'paused') return;
    finish();
    stopLoop();
    draw();
    emitHud();
  }
  function destroy() {
    stopLoop();
    resizeObserver.disconnect();
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', pause);
    document.removeEventListener('visibilitychange', onVisibilityChange);
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', pause);
  document.addEventListener('visibilitychange', onVisibilityChange);
  fit();
  draw();
  const resizeObserver = new ResizeObserver(fit);
  resizeObserver.observe(canvas);
  emitHud();
  return { start, pause, resume, end, destroy, press, release };
}
