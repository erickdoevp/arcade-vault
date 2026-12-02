"use client";

import { useEffect, useState } from "react";
import { GameHud } from "@/components/game-hud";
import { GameOverModal } from "@/components/game-over-modal";
import { useUser } from "@/components/user-provider";
import type { Game } from "@/lib/games";

type Run = { score: number; level: number };
const INITIAL_RUN: Run = { score: 0, level: 1 };

export function GamePlayer({ game }: { game: Game }) {
  const { user, loading } = useUser();
  const [run, setRun] = useState<Run>(INITIAL_RUN);
  const [lives, setLives] = useState(3);
  const [paused, setPaused] = useState(false);
  const [over, setOver] = useState(false);
  // null hasta que el jugador escribe otro nombre: así vale el de la sesión aunque tarde en cargar.
  const [customName, setCustomName] = useState<string | null>(null);
  const name = customName ?? user?.name ?? (loading ? "" : "INVITADO");

  useEffect(() => {
    if (over || paused) return;
    const t = setInterval(() => {
      const gain = Math.floor(10 + Math.random() * 90);
      setRun(({ score, level }) => {
        const next = score + gain;
        // same rule as the template: level up each time the score crosses a 2500 boundary
        return { score: next, level: next % 2500 < 100 ? level + 1 : level };
      });
    }, 220);
    return () => clearInterval(t);
  }, [over, paused]);

  const restart = () => {
    setRun(INITIAL_RUN);
    setLives(3);
    setPaused(false);
    setOver(false);
  };

  return (
    <div className="fade-in mx-auto my-8 max-w-[1100px] px-6 pb-16 max-[720px]:px-4 max-[720px]:pb-8">
      <GameHud
        name={name}
        score={run.score}
        lives={lives}
        level={run.level}
        paused={paused}
        exitHref={`/games/${game.id}`}
        onTogglePause={() => setPaused((p) => !p)}
        onEnd={() => setOver(true)}
      />

      <div className="crt">
        <div className="crt-screen">
          <div className="game-arena">
            <div className="grid-floor" />
            <div className="enemy e1" />
            <div className="enemy e2" />
            <div className="enemy e3" />
            <div className="player-ship" />
          </div>
          {paused && (
            <div className="crt-content z-[5] bg-black/60">
              <div>
                <div className="pixel neon-yellow text-[22px]">EN PAUSA</div>
                <div className="mono mt-2.5 text-[11px] tracking-[0.16em] text-ink-dim">
                  PULSA REANUDAR PARA CONTINUAR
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

      {over && (
        <GameOverModal score={run.score} name={name} onNameChange={setCustomName} onRestart={restart} />
      )}
    </div>
  );
}
