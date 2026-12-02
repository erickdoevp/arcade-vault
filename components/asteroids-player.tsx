"use client";

import { useEffect, useRef, useState } from "react";
import { GameHud } from "@/components/game-hud";
import { GameOverModal } from "@/components/game-over-modal";
import { useUser } from "@/components/user-provider";
import { createAsteroids, type AsteroidsEngine, type AsteroidsHud } from "@/lib/asteroids";
import type { Game } from "@/lib/games";

const INITIAL_HUD: AsteroidsHud = { score: 0, lives: 3, level: 1, phase: "ready" };

const CONTROLS = [
  { keys: "← →", action: "GIRAR" },
  { keys: "↑", action: "PROPULSAR" },
  { keys: "ESPACIO", action: "DISPARAR" },
  { keys: "P", action: "PAUSA" },
];

// Pantalla táctil y sin ratón: los controles se cambian por el aviso del teclado.
const TOUCH_HIDE = "[@media(any-pointer:coarse)_and_(not_(any-pointer:fine))]:hidden";
const TOUCH_SHOW = "hidden [@media(any-pointer:coarse)_and_(not_(any-pointer:fine))]:block";

export function AsteroidsPlayer({ game }: { game: Game }) {
  const { user, loading } = useUser();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<AsteroidsEngine>(null);
  const [hud, setHud] = useState<AsteroidsHud>(INITIAL_HUD);
  // null hasta que el jugador escribe otro nombre: así vale el de la sesión aunque tarde en cargar.
  const [customName, setCustomName] = useState<string | null>(null);
  const name = customName ?? user?.name ?? (loading ? "" : "INVITADO");

  useEffect(() => {
    if (!canvasRef.current) return;
    const engine = createAsteroids(canvasRef.current, setHud);
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  // El foco pasa al juego al empezar y al continuar, para que `Espacio` no pulse un botón.
  // También al pausar: con el foco en el botón, `P` no podría reanudar.
  useEffect(() => {
    if (hud.phase === "running" || hud.phase === "paused") canvasRef.current?.focus({ preventScroll: true });
  }, [hud.phase]);

  const togglePause = () => {
    if (hud.phase === "paused") engineRef.current?.resume();
    else engineRef.current?.pause();
  };

  return (
    <div className="fade-in mx-auto my-8 max-w-[1100px] px-6 pb-16 max-[720px]:px-4 max-[720px]:pb-8">
      <GameHud
        name={name}
        score={hud.score}
        lives={hud.lives}
        level={hud.level}
        paused={hud.phase === "paused"}
        disabled={hud.phase === "ready"}
        exitHref={`/games/${game.id}`}
        onTogglePause={togglePause}
        onEnd={() => engineRef.current?.end()}
      />

      <div className="crt">
        <div className="crt-screen">
          <canvas
            ref={canvasRef}
            tabIndex={-1}
            aria-label={`Juego ${game.title}`}
            className="absolute inset-0 block h-full w-full outline-none"
          />
          {hud.phase === "ready" && (
            <div className="crt-content z-[5] bg-black/60 p-3">
              <div>
                <div className="pixel neon-cyan text-[clamp(16px,4vw,36px)]">{game.title}</div>
                <dl className={`${TOUCH_HIDE} mx-auto my-[clamp(12px,3vw,32px)] grid w-fit grid-cols-[auto_auto] gap-x-6 gap-y-[clamp(6px,1.2vw,14px)] text-left font-mono text-[clamp(10px,1.5vw,14px)]`}>
                  {CONTROLS.map(({ keys, action }) => (
                    <div key={action} className="contents">
                      <dt className="text-right text-yellow">{keys}</dt>
                      <dd className="m-0 text-ink">{action}</dd>
                    </div>
                  ))}
                </dl>
                <p className={`${TOUCH_SHOW} pixel mx-auto my-[clamp(12px,3vw,32px)] text-[clamp(8px,1.4vw,13px)] leading-[1.8] text-yellow`}>
                  NECESITAS UN TECLADO PARA JUGAR
                </p>
                <div className="pixel blink text-[clamp(8px,1.4vw,13px)] text-ink">PULSA ESPACIO PARA EMPEZAR</div>
              </div>
            </div>
          )}
          {hud.phase === "paused" && (
            <div className="crt-content z-[5] bg-black/60">
              <div>
                <div className="pixel neon-yellow text-[22px]">EN PAUSA</div>
                <div className="mono mt-2.5 text-[11px] tracking-[0.16em] text-ink-dim">
                  PULSA P O REANUDAR PARA CONTINUAR
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="crt-bottom">
          <span className="led">SEÑAL OK</span>
          <span>{game.title} · CRT-83 · 60 HZ</span>
          <span>CARGA · 1MB</span>
        </div>
      </div>

      {hud.phase === "over" && (
        <GameOverModal
          score={hud.score}
          name={name}
          onNameChange={setCustomName}
          onRestart={() => engineRef.current?.start()}
        />
      )}
    </div>
  );
}
