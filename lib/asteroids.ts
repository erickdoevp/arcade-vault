// Motor de ASTEROIDES. Adaptado de references/started-games/02-asteroids/game.js.
// No usa React: avisa de los cambios de puntos, vidas, nivel o estado con `onHud`.

import type { GameAction, GameEngine, GameHudState, GamePhase } from "@/lib/game-engine";

const W = 800;
const H = 600;

const POWERUP_DROP_CHANCE = 0.15;
const POWERUP_DURATION = 5;
const POWERUP_TTL = 12;
const TRIPLE_SPREAD = 0.18;
const RESPAWN_DELAY = 2;

const GAME_KEYS = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"]);
// Tecla equivalente a cada acción del mando virtual.
const ACTION_KEYS: Partial<Record<GameAction, string>> = {
  left: "ArrowLeft",
  right: "ArrowRight",
  up: "ArrowUp",
  a: "Space",
};

// ── Utilidades ───────────────────────────────────────────────────────────────

type Point = { x: number; y: number };
type Ctx = CanvasRenderingContext2D;
type Keys = ReadonlySet<string>;

const wrap = (v: number, max: number) => ((v % max) + max) % max;
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const rand = (min: number, max: number) => min + Math.random() * (max - min);
const randInt = (min: number, max: number) => Math.floor(rand(min, max + 1));

// ── Aspecto ──────────────────────────────────────────────────────────────────

// Los colores y el brillo salen de las variables CSS: cada skin les da su valor.
type Theme = {
  cyan: string;
  magenta: string;
  yellow: string;
  flame: string;
  background: string;
  glow: number; // radio del brillo, en unidades del mundo
  font: string;
};

const MAX_DPR = 2;

function readTheme(el: Element): Theme {
  const css = getComputedStyle(el);
  const read = (name: string) => css.getPropertyValue(name).trim();
  const glow = Number.parseFloat(read("--glow"));
  return {
    cyan: read("--cyan"),
    magenta: read("--magenta"),
    yellow: read("--yellow"),
    flame: read("--flame"),
    background: read("--canvas-bg") || "#000",
    glow: Number.isFinite(glow) ? glow : 10,
    font: read("--pixel") || "monospace",
  };
}

// `shadowBlur` ignora la escala del canvas, así que se aplica a mano.
function setGlow(ctx: Ctx, theme: Theme, color: string) {
  ctx.shadowColor = color;
  ctx.shadowBlur = theme.glow * ctx.getTransform().a;
}

// ── Balas ────────────────────────────────────────────────────────────────────

const BULLET_SPEED = 520;

class Bullet {
  vx: number;
  vy: number;
  ttl = 1.1;
  radius = 2;
  dead = false;

  constructor(
    public x: number,
    public y: number,
    angle: number,
  ) {
    this.vx = Math.cos(angle) * BULLET_SPEED;
    this.vy = Math.sin(angle) * BULLET_SPEED;
  }

  update(dt: number) {
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw(ctx: Ctx, theme: Theme) {
    ctx.fillStyle = theme.yellow;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ── Asteroides ───────────────────────────────────────────────────────────────

type AsteroidSize = 1 | 2 | 3;

const RADII = { 1: 16, 2: 30, 3: 50 };
const SPEEDS = { 1: 85, 2: 55, 3: 32 };
const POINTS = { 1: 100, 2: 50, 3: 20 };

class Asteroid {
  radius: number;
  vx: number;
  vy: number;
  rot = rand(0, Math.PI * 2);
  rotSpeed = rand(-1.2, 1.2);
  verts: [number, number][] = [];
  dead = false;

  constructor(
    public x: number,
    public y: number,
    public size: AsteroidSize = 3,
  ) {
    this.radius = RADII[size];
    const angle = rand(0, Math.PI * 2);
    const speed = SPEEDS[size] + rand(-15, 15);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;

    // Polígono irregular
    const n = randInt(8, 13);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = this.radius * rand(0.6, 1.0);
      this.verts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
  }

  update(dt: number) {
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    this.rot += this.rotSpeed * dt;
  }

  split(): Asteroid[] {
    if (this.size === 1) return [];
    const size = this.size === 3 ? 2 : 1;
    return [new Asteroid(this.x, this.y, size), new Asteroid(this.x, this.y, size)];
  }

  draw(ctx: Ctx, theme: Theme) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rot);
    ctx.strokeStyle = theme.magenta;
    ctx.lineWidth = 2;
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (const [x, y] of this.verts) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }
}

// ── Rombo 3x ─────────────────────────────────────────────────────────────────

class PowerUp {
  vx: number;
  vy: number;
  radius = 12;
  ttl = POWERUP_TTL;
  dead = false;

  constructor(
    public x: number,
    public y: number,
  ) {
    const angle = rand(0, Math.PI * 2);
    const speed = rand(20, 40);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
  }

  update(dt: number) {
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw(ctx: Ctx, theme: Theme) {
    if (this.ttl < 2 && Math.floor(this.ttl * 8) % 2 === 0) return;
    // El latido usa el tiempo del juego: en pausa también se congela.
    const pulse = 0.85 + Math.sin(this.ttl / 0.15) * 0.15;
    const r = this.radius * pulse;
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(Math.PI / 4);
    ctx.strokeStyle = theme.yellow;
    ctx.lineWidth = 2;
    ctx.strokeRect(-r, -r, r * 2, r * 2);
    ctx.restore();
    ctx.fillStyle = theme.yellow;
    ctx.font = `8px ${theme.font}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("3x", this.x, this.y);
  }
}

// ── Nave ─────────────────────────────────────────────────────────────────────

const SHIP_ROTATION = 3.5; // rad/s
const SHIP_THRUST = 260; // px/s²
const SHIP_DRAG = 0.987; // por fotograma a 60 Hz
const SHIP_NOSE = 21;
const SHOOT_COOLDOWN = 0.2;

class Ship {
  x = W / 2;
  y = H / 2;
  angle = -Math.PI / 2;
  vx = 0;
  vy = 0;
  radius = 12;
  thrusting = false;
  invincible = 3;
  shootCooldown = 0;
  tripleShot = 0;
  dead = false;

  // El disparo triple se conserva al reaparecer y al cambiar de nivel.
  reset() {
    this.x = W / 2;
    this.y = H / 2;
    this.angle = -Math.PI / 2;
    this.vx = 0;
    this.vy = 0;
    this.thrusting = false;
    this.invincible = 3;
    this.shootCooldown = 0;
    this.dead = false;
  }

  update(dt: number, keys: Keys) {
    if (this.invincible > 0) this.invincible -= dt;
    if (this.shootCooldown > 0) this.shootCooldown -= dt;
    if (this.tripleShot > 0) this.tripleShot -= dt;

    if (keys.has("ArrowLeft")) this.angle -= SHIP_ROTATION * dt;
    if (keys.has("ArrowRight")) this.angle += SHIP_ROTATION * dt;

    this.thrusting = keys.has("ArrowUp");
    if (this.thrusting) {
      this.vx += Math.cos(this.angle) * SHIP_THRUST * dt;
      this.vy += Math.sin(this.angle) * SHIP_THRUST * dt;
    }

    // Único ajuste sobre el original: el frenado no depende de los Hz de la pantalla.
    const drag = Math.pow(SHIP_DRAG, dt * 60);
    this.vx *= drag;
    this.vy *= drag;
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
  }

  tryShoot(): Bullet[] {
    if (this.shootCooldown > 0 || this.dead) return [];
    this.shootCooldown = SHOOT_COOLDOWN;
    const ox = this.x + Math.cos(this.angle) * SHIP_NOSE;
    const oy = this.y + Math.sin(this.angle) * SHIP_NOSE;
    const spread = this.tripleShot > 0 ? [-TRIPLE_SPREAD, 0, TRIPLE_SPREAD] : [0];
    return spread.map((s) => new Bullet(ox, oy, this.angle + s));
  }

  draw(ctx: Ctx, theme: Theme) {
    if (this.dead) return;
    // Parpadeo mientras no recibe daño
    if (this.invincible > 0 && Math.floor(this.invincible * 8) % 2 === 0) return;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    ctx.strokeStyle = theme.cyan;
    ctx.lineWidth = 2;
    ctx.lineJoin = "round";

    // Silueta clásica: triángulo con muesca trasera
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-12, -9);
    ctx.lineTo(-7, 0);
    ctx.lineTo(-12, 9);
    ctx.closePath();
    ctx.stroke();

    // Llama del propulsor
    if (this.thrusting && Math.random() > 0.35) {
      ctx.beginPath();
      ctx.moveTo(-8, -4);
      ctx.lineTo(-8 - rand(6, 14), 0);
      ctx.lineTo(-8, 4);
      ctx.strokeStyle = theme.flame;
      setGlow(ctx, theme, theme.flame);
      ctx.stroke();
    }

    ctx.restore();
  }
}

// ── Partículas ───────────────────────────────────────────────────────────────

class Particle {
  vx: number;
  vy: number;
  life = rand(0.4, 1.1);
  ttl = this.life;
  dead = false;

  constructor(
    public x: number,
    public y: number,
    private color: "cyan" | "magenta",
  ) {
    const angle = rand(0, Math.PI * 2);
    const speed = rand(30, 130);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
  }

  update(dt: number) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw(ctx: Ctx, theme: Theme) {
    ctx.strokeStyle = theme[this.color];
    ctx.beginPath();
    ctx.moveTo(this.x, this.y);
    ctx.lineTo(this.x - this.vx * 0.05, this.y - this.vy * 0.05);
    // El brillo es un trazo ancho y tenue: más barato que una sombra por partícula.
    const alpha = Math.max(0, this.ttl / this.life);
    if (theme.glow > 0) {
      ctx.globalAlpha = alpha * 0.25;
      ctx.lineWidth = 5;
      ctx.stroke();
    }
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

// ── Motor ────────────────────────────────────────────────────────────────────

export function createAsteroids(
  canvas: HTMLCanvasElement,
  onHud: (hud: GameHudState) => void, // se llama al crear y solo cuando algo cambia
): GameEngine {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("El navegador no permite dibujar en canvas 2D");
  const ctx: Ctx = context;
  const theme = readTheme(canvas);

  let phase: GamePhase = "ready";
  let ship = new Ship();
  let bullets: Bullet[] = [];
  let asteroids: Asteroid[] = [];
  let particles: Particle[] = [];
  let powerUps: PowerUp[] = [];
  let score = 0;
  let lives = 3;
  let level = 1;
  let respawnTimer = 0;
  let powerUpSpawned = false;
  let killsSinceSpawn = 0;

  // ── Aviso a React ──
  let lastHud: GameHudState | null = null;

  function emitHud() {
    if (
      lastHud &&
      lastHud.score === score &&
      lastHud.lives === lives &&
      lastHud.level === level &&
      lastHud.phase === phase
    ) {
      return;
    }
    lastHud = { score, lives, level, phase };
    onHud(lastHud);
  }

  // ── Teclado ──
  const keys = new Set<string>();
  let shootPressed = false;

  function releaseKeys() {
    keys.clear();
    shootPressed = false;
  }

  // Las usan el teclado y el mando virtual.
  function pressKey(code: string) {
    if (phase !== "running" || keys.has(code)) return;
    keys.add(code);
    if (code === "Space") shootPressed = true;
  }

  function releaseKey(code: string) {
    keys.delete(code);
  }

  function onKeyDown(e: KeyboardEvent) {
    const isPauseKey = e.key.toLowerCase() === "p";
    if (phase === "over" || (!isPauseKey && !GAME_KEYS.has(e.code))) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    const target = e.target instanceof Element ? e.target : null;
    if (target?.closest("input, textarea, select, [contenteditable]")) return;
    const onButton = target?.closest("button") != null;
    // Evita el scroll, salvo `Espacio` sobre un botón, que debe pulsarlo.
    if (!isPauseKey && !(onButton && e.code === "Space")) e.preventDefault();
    if (onButton || target?.closest("a")) return;

    // Una tecla mantenida solo cuenta una vez.
    if (e.repeat || keys.has(e.code)) return;

    if (isPauseKey) {
      if (phase === "paused") resume();
      else pause();
      return;
    }
    if (phase === "ready" && e.code === "Space") {
      start();
      return; // este `Espacio` empieza la partida, no dispara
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

  // ── Partida ──
  function spawnAsteroids(count: number) {
    const SAFE_DIST = 130;
    for (let i = 0; i < count; i++) {
      let x: number;
      let y: number;
      do {
        x = rand(0, W);
        y = rand(0, H);
      } while (Math.hypot(x - W / 2, y - H / 2) < SAFE_DIST);
      asteroids.push(new Asteroid(x, y, 3));
    }
  }

  function resetLevel() {
    bullets = [];
    particles = [];
    powerUps = [];
    powerUpSpawned = false;
    killsSinceSpawn = 0;
  }

  function initGame() {
    ship = new Ship();
    asteroids = [];
    resetLevel();
    score = 0;
    lives = 3;
    level = 1;
    respawnTimer = 0;
    spawnAsteroids(4);
  }

  function nextLevel() {
    level++;
    resetLevel();
    ship.reset();
    spawnAsteroids(3 + level);
  }

  function explode(x: number, y: number, count: number, color: "cyan" | "magenta") {
    for (let i = 0; i < count; i++) particles.push(new Particle(x, y, color));
  }

  function killShip() {
    explode(ship.x, ship.y, 14, "cyan");
    ship.dead = true;
    lives--;
    if (lives <= 0) {
      phase = "over";
      releaseKeys();
    } else {
      respawnTimer = RESPAWN_DELAY;
    }
  }

  // ── Actualizar ──
  function updateParticles(dt: number) {
    particles.forEach((p) => p.update(dt));
    particles = particles.filter((p) => !p.dead);
  }

  function update(dt: number) {
    if (phase === "over") {
      updateParticles(dt);
      return;
    }

    // Como en el original, mientras no hay nave las balas y los rombos se quedan quietos.
    if (ship.dead) {
      respawnTimer -= dt;
      updateParticles(dt);
      asteroids.forEach((a) => a.update(dt));
      if (respawnTimer <= 0) ship.reset();
      return;
    }

    if (shootPressed) {
      shootPressed = false;
      bullets.push(...ship.tryShoot());
    }

    ship.update(dt, keys);
    bullets.forEach((b) => b.update(dt));
    asteroids.forEach((a) => a.update(dt));
    updateParticles(dt);
    powerUps.forEach((p) => p.update(dt));

    bullets = bullets.filter((b) => !b.dead);
    powerUps = powerUps.filter((p) => !p.dead);

    for (const p of powerUps) {
      if (dist(ship, p) < ship.radius + p.radius) {
        p.dead = true;
        ship.tripleShot = POWERUP_DURATION;
      }
    }

    hitAsteroids();

    if (ship.invincible <= 0) {
      for (const a of asteroids) {
        if (dist(ship, a) < ship.radius + a.radius * 0.82) {
          killShip();
          break;
        }
      }
    }

    if (asteroids.length === 0) nextLevel();
  }

  function hitAsteroids() {
    const pieces: Asteroid[] = [];
    for (const b of bullets) {
      for (const a of asteroids) {
        if (a.dead || b.dead || dist(b, a) >= a.radius) continue;
        b.dead = true;
        a.dead = true;
        score += POINTS[a.size];
        explode(a.x, a.y, a.size * 5, "magenta");
        pieces.push(...a.split());
        if (!powerUpSpawned) {
          killsSinceSpawn++;
          if (killsSinceSpawn >= 5 || Math.random() < POWERUP_DROP_CHANCE) {
            powerUps.push(new PowerUp(a.x, a.y));
            powerUpSpawned = true;
          }
        }
      }
    }
    asteroids = asteroids.filter((a) => !a.dead).concat(pieces);
    bullets = bullets.filter((b) => !b.dead);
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

  function draw() {
    if (window.devicePixelRatio !== dpr) fit();
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    ctx.shadowBlur = 0;
    ctx.fillStyle = theme.background;
    ctx.fillRect(0, 0, W, H);

    particles.forEach((p) => p.draw(ctx, theme));
    setGlow(ctx, theme, theme.magenta);
    asteroids.forEach((a) => a.draw(ctx, theme));
    setGlow(ctx, theme, theme.yellow);
    powerUps.forEach((p) => p.draw(ctx, theme));
    bullets.forEach((b) => b.draw(ctx, theme));
    setGlow(ctx, theme, theme.cyan);
    ship.draw(ctx, theme);

    if (ship.tripleShot > 0 && phase !== "over") {
      ctx.font = `12px ${theme.font}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = theme.cyan;
      ctx.fillText(`3x ${ship.tripleShot.toFixed(1)}s`, 20, 34);
    }
  }

  // ── Bucle ──
  let frame: number | null = null;
  let lastTime: number | null = null;

  function loop(ts: number) {
    const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, 0.05);
    lastTime = ts;
    update(dt);
    draw();
    // Al terminar, el bucle sigue solo hasta que se apaga la última explosión.
    const active = phase === "running" || (phase === "over" && particles.length > 0);
    frame = active ? requestAnimationFrame(loop) : null;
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
    initGame();
    phase = "running";
    startLoop();
    emitHud();
  }

  function pause() {
    if (phase !== "running") return;
    phase = "paused";
    releaseKeys();
    stopLoop();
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
    phase = "over";
    releaseKeys();
    ship.thrusting = false;
    startLoop();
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
  initGame();
  fit();
  draw();
  const resizeObserver = new ResizeObserver(fit);
  resizeObserver.observe(canvas);
  emitHud();

  return { start, pause, resume, end, destroy, press, release };
}
