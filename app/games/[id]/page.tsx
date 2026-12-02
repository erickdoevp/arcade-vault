import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ButtonLink } from "@/components/button";
import { Leaderboard } from "@/components/leaderboard";
import { LoadError } from "@/components/load-error";
import { attempt, getGame, getGameStats, getGames } from "@/lib/catalog";

// Se lee de Supabase al compilar: sin conexión, `next build` falla.
export async function generateStaticParams() {
  return (await getGames()).map(({ id }) => ({ id }));
}

const TAG = "border border-line px-2.5 py-1.5 font-pixel text-[9px] tracking-[0.12em] text-ink-dim";
const STAT_LABEL = "font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint";
const STAT_VALUE = "mt-1.5 font-pixel text-[16px]";

export default function GameDetailPage({ params }: PageProps<"/games/[id]">) {
  return (
    <Suspense fallback={<GameDetailSkeleton />}>
      <GameDetail params={params} />
    </Suspense>
  );
}

function GameDetailSkeleton() {
  return (
    <div className="mx-auto my-12 grid max-w-[1320px] grid-cols-[1.4fr_1fr] gap-8 px-8 max-[900px]:grid-cols-1 max-[720px]:my-6 max-[720px]:px-4">
      <div className="aspect-[16/10] animate-pulse border border-line bg-bg-2" />
      <div className="min-h-[320px] animate-pulse border border-line bg-bg-2" />
    </div>
  );
}

async function GameDetail({ params }: { params: PageProps<"/games/[id]">["params"] }) {
  const { id } = await params;
  const result = await attempt(() => getGame(id));
  if (!result.ok) return <LoadError />;
  const game = result.data;
  if (!game) notFound();

  // Sin await: la ficha se ve ya y estos datos llegan después. Nunca falla.
  const stats = attempt(getGameStats);

  return (
    <div className="fade-in mx-auto my-12 grid max-w-[1320px] grid-cols-[1.4fr_1fr] gap-8 px-8 max-[900px]:grid-cols-1 max-[720px]:my-6 max-[720px]:px-4">
      <div>
        <div className="relative aspect-[16/10] overflow-hidden border border-line">
          <div className={`cover-bg ${game.cover}`} />
        </div>
        <div className="mt-5 flex flex-col gap-4">
          <div className="flex flex-wrap gap-2">
            <span className={TAG}>{game.cat}</span>
            <span className={TAG}>1 JUGADOR</span>
            <span className={TAG}>{game.controls}</span>
            <span className={TAG}>RETRO 1985</span>
          </div>
          <h2 className="neon-cyan m-0 font-pixel text-[clamp(20px,3vw,32px)] tracking-[0.06em]">{game.title}</h2>
          <p className="m-0 text-[14px] leading-[1.7] text-ink-dim">{game.long}</p>
          <div className="mt-2 grid grid-cols-3 gap-px border border-line bg-line">
            <div className="bg-bg-2 p-3.5">
              <div className={STAT_LABEL}>Marcas</div>
              <div className={`${STAT_VALUE} text-cyan [text-shadow:0_0_6px_rgba(0,245,255,0.5)]`}>
                <Suspense fallback="—">
                  <GameStat stats={stats} id={game.id} stat="total" />
                </Suspense>
              </div>
            </div>
            <div className="bg-bg-2 p-3.5">
              <div className={STAT_LABEL}>Mejor global</div>
              <div className={`${STAT_VALUE} text-magenta [text-shadow:0_0_6px_rgba(255,0,110,0.5)]`}>
                <Suspense fallback="—">
                  <GameStat stats={stats} id={game.id} stat="best" />
                </Suspense>
              </div>
            </div>
            <div className="bg-bg-2 p-3.5">
              <div className={STAT_LABEL}>Dificultad</div>
              <div className={`${STAT_VALUE} text-yellow [text-shadow:0_0_6px_rgba(245,255,0,0.5)]`}>★ ★ ★ ☆ ☆</div>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            <ButtonLink href={`/games/${game.id}/play`} size="xl" pulse>
              ▶  JUGAR AHORA
            </ButtonLink>
            <ButtonLink href="/games" variant="ghost" size="lg">
              VOLVER AL VAULT
            </ButtonLink>
          </div>
        </div>
      </div>

      <aside>
        <Leaderboard game={game} />
      </aside>
    </div>
  );
}

type StatsResult = ReturnType<typeof attempt<Awaited<ReturnType<typeof getGameStats>>>>;

async function GameStat({ stats, id, stat }: { stats: StatsResult; id: string; stat: "best" | "total" }) {
  const result = await stats;
  if (!result.ok) return "—";
  const value = result.data[id]?.[stat];
  if (value === undefined) return stat === "total" ? "0" : "—";
  return value.toLocaleString("es-ES");
}
