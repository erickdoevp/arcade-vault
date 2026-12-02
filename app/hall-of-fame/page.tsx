import { Suspense } from "react";
import { ButtonLink } from "@/components/button";
import { HallOfFame } from "@/components/hall-of-fame";
import { LoadError } from "@/components/load-error";
import { attempt, getGames } from "@/lib/catalog";

export default function HallOfFamePage() {
  return (
    <div className="fade-in mx-auto mb-20 mt-8 max-w-[1200px] px-8 max-[720px]:px-4">
      <div className="mb-7 text-center">
        <h1 className="m-0 bg-[linear-gradient(180deg,var(--yellow),var(--magenta))] bg-clip-text font-pixel text-[clamp(24px,4.5vw,44px)] tracking-[0.08em] text-transparent drop-shadow-[0_0_14px_rgba(245,255,0,0.4)]">
          SALÓN DE LA FAMA
        </h1>
        <p className="pixel mx-0 mb-0 mt-3 text-[10px] tracking-[0.1em] text-ink-dim">
          LOS NOMBRES QUE NUNCA SE BORRAN DE LA PANTALLA
        </p>
      </div>

      <Suspense fallback={<div className="min-h-[640px] animate-pulse border border-line bg-bg-2" />}>
        <HallOfFameLoader />
      </Suspense>

      <div className="mt-8 text-center">
        <ButtonLink href="/games" size="lg">
          VOLVER A LA BIBLIOTECA
        </ButtonLink>
      </div>
    </div>
  );
}

async function HallOfFameLoader() {
  const games = await attempt(getGames);
  if (!games.ok) return <LoadError />;
  return <HallOfFame games={games.data} />;
}
