"use client";

import { CanvasGamePlayer, type GameControl, type TouchLayout } from "@/components/canvas-game-player";
import { createBloqueBuster } from "@/lib/bloque-buster";
import type { GameHudState } from "@/lib/game-engine";
import type { Game } from "@/lib/games";

const INITIAL_HUD: GameHudState = { score: 0, lives: 3, level: 1, phase: "ready" };

const CONTROLS: GameControl[] = [
  { keys: "← →", action: "MOVER" },
  { keys: "ESPACIO", action: "LANZAR" },
  { keys: "P", action: "PAUSA" },
];

const TOUCH: TouchLayout = {
  pad: ["left", "right"],
  buttons: [{ action: "a", label: "LANZAR" }],
};

export function BloqueBusterPlayer({ game }: { game: Game }) {
  return (
    <CanvasGamePlayer game={game} createEngine={createBloqueBuster} initialHud={INITIAL_HUD} controls={CONTROLS} touch={TOUCH} skins />
  );
}
