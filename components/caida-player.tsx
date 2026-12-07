"use client";

import { CanvasGamePlayer, type GameControl } from "@/components/canvas-game-player";
import { createCaida } from "@/lib/caida";
import type { GameHudState } from "@/lib/game-engine";
import type { Game } from "@/lib/games";

const INITIAL_HUD: GameHudState = { score: 0, level: 1, phase: "ready" };

const CONTROLS: GameControl[] = [
  { keys: "← →", action: "MOVER" },
  { keys: "↓", action: "BAJAR" },
  { keys: "↑ / X", action: "GIRAR" },
  { keys: "ESPACIO", action: "SOLTAR" },
  { keys: "P", action: "PAUSA" },
];

export function CaidaPlayer({ game }: { game: Game }) {
  return (
    <CanvasGamePlayer game={game} createEngine={createCaida} initialHud={INITIAL_HUD} controls={CONTROLS} skins />
  );
}
