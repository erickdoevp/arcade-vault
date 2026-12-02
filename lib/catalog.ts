import "server-only";
import { cacheLife } from "next/cache";
import { connection } from "next/server";
import type { Category, Game, NeonColor } from "@/lib/games";
import { createPublicClient } from "@/lib/supabase/public";

/** Si Supabase no contesta en este tiempo, se trata como un fallo. */
const TIMEOUT_MS = 8000;

/** Catálogo completo, en orden. Lanza un error si Supabase falla: los errores no se guardan en caché. */
export async function getGames(): Promise<Game[]> {
  "use cache";
  cacheLife("hours");

  const supabase = createPublicClient();
  if (!supabase) throw new Error("Faltan las variables de Supabase.");

  const { data, error } = await supabase
    .from("games")
    .select("id, title, short, long, cat, cover, color, controls, scores_enabled")
    .order("sort_order")
    .abortSignal(AbortSignal.timeout(TIMEOUT_MS));
  if (error) throw new Error(`No se pudo leer el catálogo: ${error.message}`);
  if (data.length === 0) throw new Error("El catálogo está vacío.");

  // La base de datos ya comprueba los valores de `cat` y `color`.
  return data.map(({ scores_enabled, cat, color, ...game }) => ({
    ...game,
    cat: cat as Category,
    color: color as NeonColor,
    scoresEnabled: scores_enabled,
  }));
}

export async function getGame(id: string): Promise<Game | undefined> {
  return (await getGames()).find((g) => g.id === id);
}

export type GameStats = { best: number; total: number };

/** Mejor marca y total de marcas de cada juego que tiene alguna. Sin caché. Lanza un error si Supabase falla. */
export async function getGameStats(): Promise<Record<string, GameStats>> {
  const supabase = createPublicClient();
  if (!supabase) throw new Error("Faltan las variables de Supabase.");

  const { data, error } = await supabase
    .from("game_stats")
    .select("game_id, best, total")
    .abortSignal(AbortSignal.timeout(TIMEOUT_MS));
  if (error) throw new Error(`No se pudieron leer los datos de los juegos: ${error.message}`);

  // En una vista, los tipos generados admiten null en todo. `game_stats` nunca lo devuelve.
  return Object.fromEntries(data.map((r) => [r.game_id!, { best: r.best!, total: r.total! }]));
}

/**
 * Ejecuta una lectura en cada visita y convierte el fallo en un resultado.
 * Espera a la visita para que un fallo al compilar no quede fijo en la página.
 */
export async function attempt<T>(read: () => Promise<T>): Promise<{ ok: true; data: T } | { ok: false }> {
  await connection();
  try {
    return { ok: true, data: await read() };
  } catch (error) {
    console.error(error);
    return { ok: false };
  }
}
