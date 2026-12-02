import { Suspense } from "react";
import { Library } from "@/components/library";
import { LoadError } from "@/components/load-error";
import { attempt, getGameStats, getGames } from "@/lib/catalog";

export default function GamesPage() {
  return (
    <div className="fade-in">
      <section className="mx-auto max-w-[1320px] px-8 pb-8 pt-16 text-center max-[720px]:px-4 max-[720px]:pb-4 max-[720px]:pt-9">
        <h1 className="flicker m-0 bg-[linear-gradient(180deg,#fff_0%,var(--cyan)_60%,var(--magenta)_110%)] bg-clip-text font-pixel text-[clamp(28px,6vw,64px)] tracking-[0.06em] text-transparent drop-shadow-[0_0_12px_rgba(0,245,255,0.4)]">
          ARCADE VAULT
        </h1>
        <div className="mt-[18px] font-pixel text-[clamp(10px,1.6vw,14px)] tracking-[0.2em] text-yellow">
          INSERTA UNA MONEDA PARA JUGAR <span className="blink">_</span>
        </div>
      </section>

      <Suspense fallback={<LibrarySkeleton />}>
        <LibraryLoader />
      </Suspense>
    </div>
  );
}

async function LibraryLoader() {
  const games = await attempt(getGames);
  if (!games.ok) return <LoadError />;
  // Sin await: las tarjetas se ven ya y la mejor marca llega después. Nunca falla.
  const stats = attempt(getGameStats).then((r) => (r.ok ? r.data : null));
  return <Library games={games.data} stats={stats} />;
}

function LibrarySkeleton() {
  return (
    <div className="mx-auto mb-20 mt-8 grid max-w-[1320px] grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-[22px] px-8 max-[720px]:px-4">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="h-[340px] animate-pulse border border-line bg-bg-2" />
      ))}
    </div>
  );
}
