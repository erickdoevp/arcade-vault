// Tipos comunes de los juegos reales. Cada motor vive en su archivo y no usa React.

export type GamePhase = "ready" | "running" | "paused" | "over";

export type GameHudState = {
  score: number;
  lives?: number; // sin valor: el juego no tiene vidas
  level: number;
  phase: GamePhase;
  won?: boolean; // true: la partida terminó en victoria
};

export type GameEngine = {
  start(): void; // partida nueva, desde "ready" u "over"
  pause(): void; // solo desde "running"
  resume(): void; // solo desde "paused"
  end(): void; // pasa a "over" desde "running" o "paused"
  destroy(): void; // para el bucle y quita los eventos
};

export type CreateEngine = (
  canvas: HTMLCanvasElement,
  onHud: (hud: GameHudState) => void, // se llama al crear y solo cuando algo cambia
) => GameEngine;
