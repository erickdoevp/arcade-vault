import { Suspense } from "react";
import { notFound } from "next/navigation";
import { AsteroidsPlayer } from "@/components/asteroids-player";
import { BloqueBusterPlayer } from "@/components/bloque-buster-player";
import { CaidaPlayer } from "@/components/caida-player";
import { GamePlayer } from "@/components/game-player";
import { LoadError } from "@/components/load-error";
import { PleamarPlayer } from "@/components/pleamar-player";
import { SerpentinaPlayer } from "@/components/serpentina-player";
import { attempt, getGame, getGames } from "@/lib/catalog";

// Se lee de Supabase al compilar: sin conexión, `next build` falla.
export async function generateStaticParams() {
  return (await getGames()).map(({ id }) => ({ id }));
}

export default function GamePlayPage({ params }: PageProps<"/games/[id]/play">) {
  return (
    <Suspense fallback={<div className="mx-auto my-12 aspect-[4/3] max-w-[960px] animate-pulse border border-line bg-bg-2" />}>
      <GamePlay params={params} />
    </Suspense>
  );
}

async function GamePlay({ params }: { params: PageProps<"/games/[id]/play">["params"] }) {
  const { id } = await params;
  const result = await attempt(() => getGame(id));
  if (!result.ok) return <LoadError />;
  const game = result.data;
  if (!game) notFound();

  if (game.id === "asteroides") return <AsteroidsPlayer game={game} />;
  if (game.id === "caida") return <CaidaPlayer game={game} />;
  if (game.id === "bloque-buster") return <BloqueBusterPlayer game={game} />;
  if (game.id === "serpentina") return <SerpentinaPlayer game={game} />;
  if (game.id === "pleamar") return <PleamarPlayer game={game} />;
  return <GamePlayer game={game} />;
}
