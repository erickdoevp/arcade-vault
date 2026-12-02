"use client";

import { useEffect, useState } from "react";
import { fetchLeaderboard, type ScoreRow } from "@/lib/scores";

type LeaderboardState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; rows: ScoreRow[] };

/** Ranking de un juego. Con `enabled` en false no consulta nada. */
export function useLeaderboard(gameId: string, limit: number, enabled: boolean) {
  const [tries, setTries] = useState(0);
  const [result, setResult] = useState<{ key: string; state: LeaderboardState } | null>(null);
  const key = `${gameId}:${limit}:${tries}`;

  useEffect(() => {
    if (!enabled) return;

    // Al cambiar de juego, una respuesta atrasada se descarta.
    let cancelled = false;
    fetchLeaderboard(gameId, limit).then(
      (rows) => {
        if (!cancelled) setResult({ key, state: { status: "ready", rows } });
      },
      (error) => {
        console.error("No se pudo leer el ranking:", error);
        if (!cancelled) setResult({ key, state: { status: "error" } });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [key, gameId, limit, enabled]);

  const state: LeaderboardState = result?.key === key ? result.state : { status: "loading" };
  return { state, retry: () => setTries((n) => n + 1) };
}
