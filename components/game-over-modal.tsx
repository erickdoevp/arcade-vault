"use client";

import { useState, type ReactNode } from "react";
import { Button, ButtonLink } from "@/components/button";
import { useUser } from "@/components/user-provider";
import type { Game } from "@/lib/games";
import { newScoreId, submitScore } from "@/lib/scores";

type GameOverModalProps = {
  game: Game;
  score: number;
  title?: string;
  onRestart: () => void;
  children?: ReactNode; // extra antes de los botones, como el selector de skin
};

// Se monta al terminar la partida, así que cada partida empieza con un id y un estado nuevos.
export function GameOverModal({ game, score, title = "FIN DEL JUEGO", onRestart, children }: GameOverModalProps) {
  return (
    <div className="fixed inset-0 z-80 flex items-center justify-center bg-black/70 p-5">
      <div className="relative w-[min(480px,96vw)] border border-magenta bg-bg-2 p-8 text-center shadow-[0_0_30px_rgba(255,0,110,0.4),inset_0_0_16px_rgba(255,0,110,0.18)] before:pointer-events-none before:absolute before:inset-1 before:border before:border-dashed before:border-[rgba(255,0,110,0.4)] before:content-['']">
        <h2 className="m-0 mb-[18px] font-pixel text-[22px] tracking-[0.12em] text-magenta [text-shadow:0_0_12px_rgba(255,0,110,0.7)]">
          {title}
        </h2>
        <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-faint">PUNTUACIÓN FINAL</div>
        <div className="mb-1.5 mt-4 font-pixel text-[36px] text-yellow [text-shadow:0_0_16px_rgba(245,255,0,0.6)]">
          {score.toLocaleString("es-ES")}
        </div>
        <SaveScore game={game} score={score} />
        {children && <div className="mt-[22px]">{children}</div>}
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

const NOTE = "mb-0 mt-[22px] font-pixel text-[11px] leading-[1.8] tracking-[0.06em]";

function SaveScore({ game, score }: { game: Game; score: number }) {
  const { user, loading } = useUser();
  // El id no cambia al reintentar: así un corte de red no duplica la marca.
  const [id] = useState(newScoreId);
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setStatus("saving");
    setError(null);
    const result = await submitScore({ id, gameId: game.id, score });
    setStatus(result.ok ? "saved" : "idle");
    if (!result.ok) setError(result.detail);
  };

  if (!game.scoresEnabled) return <p className={`${NOTE} text-ink-dim`}>RANKING: PRONTO</p>;
  if (score === 0) return <p className={`${NOTE} text-ink-dim`}>SIN PUNTOS QUE GUARDAR</p>;

  if (status === "saved") {
    return (
      <div
        role="status"
        className="mt-3.5 inline-block w-0 overflow-hidden whitespace-nowrap border-r-2 border-green font-pixel text-[11px] text-green [text-shadow:0_0_8px_var(--green)] animate-[typewriter_1.6s_steps(22)_forwards,caret_0.8s_steps(1)_infinite]"
      >
        ▸ PUNTUACIÓN GUARDADA_
      </div>
    );
  }

  if (!loading && !user) {
    return (
      <div className="mt-[22px] flex flex-col items-center gap-4">
        <div>
          <p className={`${NOTE} mt-0! text-yellow`}>INICIA SESIÓN ANTES DE JUGAR PARA GUARDAR TUS PUNTOS</p>
          <p className="mb-0 mt-2 font-mono text-[11px] tracking-[0.06em] text-ink-dim">ESTA MARCA NO SE GUARDARÁ</p>
        </div>
        <ButtonLink href="/login" variant="yellow">
          INICIAR SESIÓN
        </ButtonLink>
      </div>
    );
  }

  return (
    <div className="mt-[22px] flex flex-col items-center gap-3">
      {user && <div className="font-pixel text-[13px] tracking-[0.06em] text-cyan">{user.name}</div>}
      {error && (
        <p role="alert" className="m-0 font-pixel text-[10px] leading-[1.8] text-magenta">
          {error}
        </p>
      )}
      <Button
        variant="yellow"
        onClick={save}
        disabled={loading || status === "saving"}
        className="disabled:cursor-wait disabled:opacity-50"
      >
        {status === "saving" ? "GUARDANDO…" : "GUARDAR PUNTUACIÓN"}
      </Button>
    </div>
  );
}
