import { createClient } from "@/lib/supabase/client";

/** Si Supabase no contesta en este tiempo, se trata como un fallo. */
const TIMEOUT_MS = 8000;

export type ScoreInput = { id: string; gameId: string; score: number };
export type SubmitResult = { ok: true } | { ok: false; detail: string };

const GENERIC_ERROR = "NO SE PUDO GUARDAR. INTÉNTALO DE NUEVO.";
const SESSION_ERROR = "TU SESIÓN CADUCÓ. INICIA SESIÓN DE NUEVO.";

/** Errores propios de la base de datos (función `check_score`). */
const LIMIT_ERRORS: Record<string, string> = {
  SCORE_COOLDOWN: "ESPERA 10 SEGUNDOS Y REINTENTA",
  SCORE_TOO_HIGH: "PUNTUACIÓN NO VÁLIDA",
  SCORES_CLOSED: "ESTE JUEGO AÚN NO GUARDA PUNTUACIONES",
};

/**
 * Id de una partida terminada. No usa `crypto.randomUUID` porque solo existe en
 * HTTPS y localhost; Postgres acepta un uuid sin guiones.
 */
export function newScoreId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function submitScore({ id, gameId, score }: ScoreInput): Promise<SubmitResult> {
  try {
    const supabase = createClient();
    if (!supabase) return { ok: false, detail: GENERIC_ERROR };

    const { error } = await supabase
      .from("scores")
      .insert({ id, game_id: gameId, score })
      .abortSignal(AbortSignal.timeout(TIMEOUT_MS));

    // 23505: este id ya está guardado. Un envío anterior llegó, pero se perdió la respuesta.
    if (!error || error.code === "23505") return { ok: true };

    const limitError = LIMIT_ERRORS[error.message];
    if (limitError) return { ok: false, detail: limitError };
    // 42501: la petición llegó sin sesión. PGRST3xx: la sesión no es válida o caducó.
    if (error.code === "42501" || error.code?.startsWith("PGRST3")) return { ok: false, detail: SESSION_ERROR };

    console.error("No se pudo guardar la puntuación:", error);
  } catch (error) {
    console.error("No se pudo guardar la puntuación:", error);
  }
  return { ok: false, detail: GENERIC_ERROR };
}
