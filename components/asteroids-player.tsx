"use client";

import { useEffect, useRef, useState } from "react";
import { GameHud } from "@/components/game-hud";
import { useUser } from "@/components/user-provider";
import { createAsteroids, type AsteroidsHud } from "@/lib/asteroids";
import type { Game } from "@/lib/games";

const INITIAL_HUD: AsteroidsHud = { score: 0, lives: 3, level: 1, phase: "ready" };

const CONTROLS = [
  { keys: "← →", action: "GIRAR" },
  { keys: "↑", action: "PROPULSAR" },
  { keys: "ESPACIO", action: "DISPARAR" },
  { keys: "P", action: "PAUSA" },
];

const noop = () => {};

export function AsteroidsPlayer({ game }: { game: Game }) {
  const { user, loading } = useUser();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hud, setHud] = useState<AsteroidsHud>(INITIAL_HUD);
  const name = user?.name ?? (loading ? "" : "INVITADO");

  useEffect(() => {
    if (!canvasRef.current) return;
    const engine = createAsteroids(canvasRef.current, setHud);
    return () => engine.destroy();
  }, []);

  return (
    <div className="fade-in mx-auto my-8 max-w-[1100px] px-6 pb-16 max-[720px]:px-4 max-[720px]:pb-8">
      <GameHud
        name={name}
        score={hud.score}
        lives={hud.lives}
        level={hud.level}
        paused={false}
        disabled
        exitHref={`/games/${game.id}`}
        onTogglePause={noop}
        onEnd={noop}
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
                <dl className="mx-auto my-[clamp(12px,3vw,32px)] grid w-fit grid-cols-[auto_auto] gap-x-6 gap-y-[clamp(6px,1.2vw,14px)] text-left font-mono text-[clamp(10px,1.5vw,14px)]">
                  {CONTROLS.map(({ keys, action }) => (
                    <div key={action} className="contents">
                      <dt className="text-right text-yellow">{keys}</dt>
                      <dd className="m-0 text-ink">{action}</dd>
                    </div>
                  ))}
                </dl>
                <div className="pixel blink text-[clamp(8px,1.4vw,13px)] text-ink">PULSA ESPACIO PARA EMPEZAR</div>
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
    </div>
  );
}
