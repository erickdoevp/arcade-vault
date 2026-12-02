"use client";

import { LoadError } from "@/components/load-error";
import { useLeaderboard } from "@/components/use-leaderboard";
import type { Game } from "@/lib/games";
import { formatScoreDate, type ScoreRow } from "@/lib/scores";

const LIMIT = 10;

const TOP_STYLES = [
  "text-gold [text-shadow:0_0_6px_rgba(255,207,58,0.6)]",
  "text-silver [text-shadow:0_0_6px_rgba(199,208,224,0.5)]",
  "text-bronze [text-shadow:0_0_6px_rgba(217,122,58,0.5)]",
];

const ROW =
  "grid grid-cols-[36px_1fr_110px] items-center gap-2.5 border-b border-line-2 px-4 py-2.5 font-mono text-[13px]";
const MESSAGE = "m-0 px-4 py-12 text-center font-pixel text-[11px] leading-[1.8]";

export function Leaderboard({ game }: { game: Game }) {
  return (
    <div className="border border-line bg-bg-2">
      <h3 className="m-0 border-b border-line px-4 py-3.5 font-pixel text-[11px] tracking-[0.14em] text-magenta [text-shadow:0_0_8px_rgba(255,0,110,0.5)]">
        MEJORES PUNTUACIONES
      </h3>
      <LeaderboardBody game={game} />
    </div>
  );
}

function LeaderboardBody({ game }: { game: Game }) {
  const { state, retry } = useLeaderboard(game.id, LIMIT, game.scoresEnabled);

  if (!game.scoresEnabled) return <p className={`${MESSAGE} text-ink-dim`}>PRONTO</p>;
  if (state.status === "error") return <LoadError onRetry={retry} />;
  if (state.status === "loading") return <LeaderboardSkeleton />;
  if (state.data.length === 0) {
    return <p className={`${MESSAGE} text-yellow`}>AÚN NO HAY MARCAS. ¡SÉ EL PRIMERO!</p>;
  }
  return state.data.map((row) => <LeaderboardRow key={row.userId} row={row} />);
}

function LeaderboardRow({ row }: { row: ScoreRow }) {
  const top = TOP_STYLES[row.rank - 1];
  return (
    <div className={ROW}>
      <div className={`font-pixel text-[11px] ${top ?? "text-ink-faint"}`}>#{String(row.rank).padStart(2, "0")}</div>
      <div className="text-ink">
        {row.name}
        <div className="text-[10px] tracking-[0.1em] text-ink-faint">{formatScoreDate(row.createdAt)}</div>
      </div>
      <div className={`text-right font-pixel text-[12px] ${top ?? "text-cyan"}`}>
        {row.score.toLocaleString("es-ES")}
      </div>
    </div>
  );
}

function LeaderboardSkeleton() {
  return (
    <div aria-busy="true" className="animate-pulse motion-reduce:animate-none">
      {Array.from({ length: LIMIT }, (_, i) => (
        <div key={i} className={`${ROW} h-[58px]`}>
          <div className="h-3 bg-line" />
          <div className="h-3 w-2/3 bg-line" />
          <div className="ml-auto h-3 w-16 bg-line" />
        </div>
      ))}
    </div>
  );
}
