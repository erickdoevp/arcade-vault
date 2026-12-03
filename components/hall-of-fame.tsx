"use client";

import { useState } from "react";
import { chipClasses } from "@/components/library";
import { LoadError } from "@/components/load-error";
import { useLeaderboard, useMyBest } from "@/components/use-leaderboard";
import { useUser } from "@/components/user-provider";
import type { Game } from "@/lib/games";
import { formatScoreDate, type ScoreRow } from "@/lib/scores";

const LIMIT = 12;

const fmt = (n: number) => n.toLocaleString("es-ES");

// ----- podium -----
const SLOT = "relative border bg-bg-2 px-3.5 pb-4 pt-[18px] text-center";
const RANK_NUM = "font-pixel text-[28px] [text-shadow:0_0_12px_currentColor]";
const NAME = "mt-2 font-pixel text-[12px] tracking-[0.06em]";
const SCORE = "mt-2 font-pixel text-[16px] text-cyan [text-shadow:0_0_8px_rgba(0,245,255,0.5)]";
const DATE = "mt-1.5 font-mono text-[11px] tracking-[0.12em] text-ink-faint";

const SLOT_TONE = {
  gold: { border: "border-gold shadow-[0_0_22px_rgba(255,207,58,0.35)]", rank: "mt-1 text-[36px] text-gold", score: "text-[20px]" },
  silver: { border: "border-silver", rank: "text-silver", score: "" },
  bronze: { border: "border-bronze", rank: "text-bronze", score: "" },
};

/** Un puesto del podio. Sin `row`, el puesto está libre y se ve apagado. */
function PodiumSlot({ rank, row, tone }: { rank: number; row?: ScoreRow; tone: keyof typeof SLOT_TONE }) {
  const { border, rank: rankClass, score } = SLOT_TONE[tone];
  return (
    <div className={`${SLOT} ${row ? border : "border-dashed border-line"}`}>
      {tone === "gold" && <div className="pixel text-[9px] tracking-[0.18em] text-gold">CAMPEÓN</div>}
      <div className={`${RANK_NUM} ${rankClass} ${row ? "" : "opacity-40"}`}>{String(rank).padStart(2, "0")}</div>
      {row ? (
        <>
          <div className={NAME}>{row.name}</div>
          <div className={`${SCORE} ${score}`}>{fmt(row.score)}</div>
          <div className={DATE}>{formatScoreDate(row.createdAt)}</div>
        </>
      ) : (
        <div className={`${NAME} text-ink-faint`}>---</div>
      )}
    </div>
  );
}

// ----- table -----
const GRID =
  "grid grid-cols-[70px_1fr_1fr_140px] items-center gap-2.5 max-[720px]:grid-cols-[42px_minmax(0,1fr)_92px_74px] max-[720px]:gap-2";
const ROW = `${GRID} border-b border-line-2 font-mono text-[13px] max-[720px]:text-[12px] opacity-0 animate-[rise_360ms_ease-out_forwards]`;
const ROW_PAD = "px-[18px] py-3 max-[720px]:px-3 max-[720px]:py-2.5";

const TOP_RK = [
  "text-gold [text-shadow:0_0_6px_rgba(255,207,58,0.6)]",
  "text-silver",
  "text-bronze",
];
const TOP_SC = [
  "text-gold [text-shadow:0_0_6px_rgba(255,207,58,0.6)]",
  "text-silver [text-shadow:0_0_6px_rgba(0,245,255,0.4)]",
  "text-bronze [text-shadow:0_0_6px_rgba(0,245,255,0.4)]",
];

const MESSAGE = "m-0 px-4 py-16 text-center font-pixel text-[12px] leading-[1.8]";

export function HallOfFame({ games }: { games: Game[] }) {
  const [tab, setTab] = useState(games[0].id);
  const game = games.find((g) => g.id === tab) ?? games[0];

  return (
    <>
      <div className="mb-[22px] flex flex-wrap justify-center gap-1.5">
        {games.map((g) => (
          <button key={g.id} type="button" className={chipClasses(game.id === g.id)} onClick={() => setTab(g.id)}>
            {g.title}
          </button>
        ))}
      </div>
      <Ranking game={game} />
    </>
  );
}

function Ranking({ game }: { game: Game }) {
  const { user } = useUser();
  const { state, retry } = useLeaderboard(game.id, LIMIT, game.scoresEnabled);

  if (!game.scoresEnabled) {
    return (
      <div className="border border-line bg-bg-2">
        <p className={`${MESSAGE} text-ink-dim`}>PRONTO</p>
      </div>
    );
  }
  if (state.status === "error") {
    return (
      <div className="border border-line bg-bg-2">
        <LoadError onRetry={retry} />
      </div>
    );
  }
  if (state.status === "loading") return <RankingSkeleton />;

  const rows = state.data;
  return (
    <>
      {rows.length > 0 && (
        <div className="mb-6 grid grid-cols-[1fr_1.2fr_1fr] items-end gap-3.5 max-[720px]:grid-cols-1">
          <PodiumSlot rank={2} row={rows[1]} tone="silver" />
          <PodiumSlot rank={1} row={rows[0]} tone="gold" />
          <PodiumSlot rank={3} row={rows[2]} tone="bronze" />
        </div>
      )}

      <div className="border border-line bg-bg-2">
        {rows.length === 0 ? (
          <p className={`${MESSAGE} text-yellow`}>AÚN NO HAY MARCAS. ¡SÉ EL PRIMERO!</p>
        ) : (
          <>
            <TableHead />
            {rows.map((r, i) => (
              <div key={r.userId} className={`${ROW} ${ROW_PAD}`} style={{ animationDelay: `${i * 50}ms` }}>
                <div className={`font-pixel text-[11px] ${TOP_RK[i] ?? "text-ink-dim"}`}>
                  #{String(r.rank).padStart(2, "0")}
                </div>
                <div className="text-ink">{r.name}</div>
                <div
                  className={`font-pixel text-[12px] max-[720px]:text-[10px] ${TOP_SC[i] ?? "text-cyan [text-shadow:0_0_6px_rgba(0,245,255,0.4)]"}`}
                >
                  {fmt(r.score)}
                </div>
                <div className="text-ink-faint">{formatScoreDate(r.createdAt)}</div>
              </div>
            ))}
          </>
        )}
        {user && <MyBest game={game} userId={user.id} delay={rows.length * 50 + 50} />}
      </div>
    </>
  );
}

const MY_NOTE = "border-t border-line-2 bg-[rgba(245,255,0,0.04)] px-[18px] font-pixel text-yellow";

function MyBest({ game, userId, delay }: { game: Game; userId: string; delay: number }) {
  const { state, retry } = useMyBest(game.id, userId);

  if (state.status === "error") return <LoadError onRetry={retry} />;
  if (state.status === "loading") {
    return <div aria-busy="true" className="h-20 animate-pulse bg-[rgba(245,255,0,0.04)] motion-reduce:animate-none" />;
  }

  const mine = state.data;
  if (!mine) {
    return <p className={`${MY_NOTE} m-0 py-5 text-center text-[10px] leading-[1.8]`}>AÚN NO TIENES MARCA EN {game.title}</p>;
  }

  return (
    <>
      <div className={`${MY_NOTE} py-2 text-[9px] tracking-[0.16em]`}>▸ TU MEJOR MARCA EN {game.title}</div>
      <div
        className={`${ROW} border-l-[3px] border-l-yellow bg-[rgba(245,255,0,0.05)] py-3 pl-[15px] pr-[18px] max-[720px]:py-2.5 max-[720px]:pr-3`}
        style={{ animationDelay: `${delay}ms` }}
      >
        <div className="font-pixel text-[11px] text-yellow">#{String(mine.rank).padStart(2, "0")}</div>
        <div className="text-yellow">{mine.name}</div>
        <div className="font-pixel text-[12px] text-yellow max-[720px]:text-[10px] [text-shadow:0_0_6px_rgba(245,255,0,0.5)]">
          {fmt(mine.score)}
        </div>
        <div className="text-ink-faint">{formatScoreDate(mine.createdAt)}</div>
      </div>
    </>
  );
}

function TableHead() {
  return (
    <div
      className={`${GRID} ${ROW_PAD} border-b border-line font-pixel text-[10px] tracking-[0.16em] text-ink-faint max-[720px]:text-[8px] max-[720px]:tracking-normal`}
    >
      <div>RANGO</div>
      <div>JUGADOR</div>
      <div>PUNTUACIÓN</div>
      <div>FECHA</div>
    </div>
  );
}

function RankingSkeleton() {
  return (
    <div aria-busy="true" className="animate-pulse border border-line bg-bg-2 motion-reduce:animate-none">
      <TableHead />
      {Array.from({ length: LIMIT }, (_, i) => (
        <div key={i} className={`${GRID} ${ROW_PAD} border-b border-line-2`}>
          <div className="h-4 bg-line" />
          <div className="h-4 w-1/2 bg-line" />
          <div className="h-4 w-1/3 bg-line" />
          <div className="h-4 bg-line" />
        </div>
      ))}
    </div>
  );
}
