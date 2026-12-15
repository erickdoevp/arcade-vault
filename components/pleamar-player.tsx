'use client';
import {
  CanvasGamePlayer,
  type GameControl,
} from '@/components/canvas-game-player';
import type { GameHudState } from '@/lib/game-engine';
import type { Game } from '@/lib/games';
import { createPleamar } from '@/lib/pleamar';
const INITIAL_HUD: GameHudState = {
  score: 0,
  lives: 3,
  level: 1,
  phase: 'ready',
};
const CONTROLS: GameControl[] = [
  { keys: '↑ / W', action: 'SUBIR LA MAREA' },
  { keys: '↓ / S', action: 'BAJAR LA MAREA' },
  { keys: 'P', action: 'PAUSA' },
];
// Sin `touch`: PLEAMAR no tiene mando y en táctil pide un teclado (SPEC 11).
export function PleamarPlayer({ game }: { game: Game }) {
  return (
    <CanvasGamePlayer
      game={game}
      createEngine={createPleamar}
      initialHud={INITIAL_HUD}
      controls={CONTROLS}
    />
  );
}
