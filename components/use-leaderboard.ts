"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchLeaderboard, fetchMyBest } from "@/lib/scores";

type LoadState<T> = { status: "loading" } | { status: "error" } | { status: "ready"; data: T };

/** Ejecuta `load` al montar, cuando cambia y al reintentar. Con null no consulta nada. */
function useLoad<T>(load: (() => Promise<T>) | null) {
  const [tries, setTries] = useState(0);
  const [result, setResult] = useState<{ load: unknown; tries: number; state: LoadState<T> } | null>(null);

  useEffect(() => {
    if (!load) return;

    // Al cambiar de juego, una respuesta atrasada se descarta.
    let cancelled = false;
    load().then(
      (data) => {
        if (!cancelled) setResult({ load, tries, state: { status: "ready", data } });
      },
      (error) => {
        console.error("No se pudo leer el ranking:", error);
        if (!cancelled) setResult({ load, tries, state: { status: "error" } });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [load, tries]);

  const current = result?.load === load && result.tries === tries;
  const state: LoadState<T> = current ? result.state : { status: "loading" };
  return { state, retry: () => setTries((n) => n + 1) };
}

/** Ranking de un juego. Con `enabled` en false no consulta nada. */
export function useLeaderboard(gameId: string, limit: number, enabled: boolean) {
  const load = useCallback(() => fetchLeaderboard(gameId, limit), [gameId, limit]);
  return useLoad(enabled ? load : null);
}

/** Mejor marca de un jugador en un juego, o null si no tiene. */
export function useMyBest(gameId: string, userId: string) {
  const load = useCallback(() => fetchMyBest(gameId, userId), [gameId, userId]);
  return useLoad(load);
}
