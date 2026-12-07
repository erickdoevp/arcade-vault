"use client";

import { CanvasGamePlayer, type GameControl, type TouchLayout } from "@/components/canvas-game-player";
import type { GameHudState } from "@/lib/game-engine";
import type { Game } from "@/lib/games";
import { createSerpentina } from "@/lib/serpentina";

const INITIAL_HUD: GameHudState = { score: 0, level: 1, phase: "ready" };

const CONTROLS: GameControl[] = [
  { keys: "FLECHAS / WASD", action: "GIRAR" },
  { keys: "P", action: "PAUSA" },
];

const TOUCH: TouchLayout = {
  pad: ["up", "left", "right", "down"],
  buttons: [],
};

export function SerpentinaPlayer({ game }: { game: Game }) {
  return (
    <CanvasGamePlayer game={game} createEngine={createSerpentina} initialHud={INITIAL_HUD} controls={CONTROLS} touch={TOUCH} />
  );
}
