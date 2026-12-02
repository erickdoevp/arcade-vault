"use client";

import { useState } from "react";
import { Button, ButtonLink } from "@/components/button";

type GameOverModalProps = {
  score: number;
  name: string;
  onNameChange: (name: string) => void;
  onRestart: () => void;
};

// Se monta al terminar la partida, así que `saved` empieza en false cada vez.
export function GameOverModal({ score, name, onNameChange, onRestart }: GameOverModalProps) {
  const [saved, setSaved] = useState(false);

  return (
    <div className="fixed inset-0 z-80 flex items-center justify-center bg-black/70 p-5">
      <div className="relative w-[min(480px,96vw)] border border-magenta bg-bg-2 p-8 text-center shadow-[0_0_30px_rgba(255,0,110,0.4),inset_0_0_16px_rgba(255,0,110,0.18)] before:pointer-events-none before:absolute before:inset-1 before:border before:border-dashed before:border-[rgba(255,0,110,0.4)] before:content-['']">
        <h2 className="m-0 mb-[18px] font-pixel text-[22px] tracking-[0.12em] text-magenta [text-shadow:0_0_12px_rgba(255,0,110,0.7)]">
          FIN DEL JUEGO
        </h2>
        <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-faint">PUNTUACIÓN FINAL</div>
        <div className="mb-1.5 mt-4 font-pixel text-[36px] text-yellow [text-shadow:0_0_16px_rgba(245,255,0,0.6)]">
          {score.toLocaleString("es-ES")}
        </div>
        {!saved ? (
          <div className="mb-3 mt-[22px] flex gap-2">
            <input
              value={name}
              onChange={(e) => onNameChange(e.target.value.toUpperCase().slice(0, 10))}
              placeholder="TUS INICIALES"
              className="h-11 min-w-0 flex-1 border border-line bg-bg px-3 font-mono outline-0 focus:border-cyan focus:shadow-[0_0_10px_rgba(0,245,255,0.35)]"
            />
            <Button variant="yellow" onClick={() => setSaved(true)}>
              GUARDAR PUNTUACIÓN
            </Button>
          </div>
        ) : (
          <div className="mt-3.5 inline-block w-0 overflow-hidden whitespace-nowrap border-r-2 border-green font-pixel text-[11px] text-green [text-shadow:0_0_8px_var(--green)] animate-[typewriter_1.6s_steps(22)_forwards,caret_0.8s_steps(1)_infinite]">
            ▸ PUNTUACIÓN GUARDADA_
          </div>
        )}
        <div className="mt-[18px] flex flex-wrap justify-center gap-2.5">
          <Button onClick={onRestart}>JUGAR DE NUEVO</Button>
          <ButtonLink href="/games" variant="magenta">
            VOLVER AL VAULT
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}
