"use client";

import { CanvasGamePlayer, type GameControl, type TouchLayout } from "@/components/canvas-game-player";
import { createAsteroids } from "@/lib/asteroids";
import type { GameHudState } from "@/lib/game-engine";
import type { Game } from "@/lib/games";

const INITIAL_HUD: GameHudState = { score: 0, lives: 3, level: 1, phase: "ready" };

const CONTROLS: GameControl[] = [
  { keys: "← →", action: "GIRAR" },
  { keys: "↑", action: "PROPULSAR" },
  { keys: "ESPACIO", action: "DISPARAR" },
  { keys: "P", action: "PAUSA" },
];

const TOUCH: TouchLayout = {
  pad: ["left", "up", "right"],
  buttons: [{ action: "a", label: "DISPARAR" }],
};

export function AsteroidsPlayer({ game }: { game: Game }) {
  return (
    <CanvasGamePlayer game={game} createEngine={createAsteroids} initialHud={INITIAL_HUD} controls={CONTROLS} touch={TOUCH} skins />
  );
}
