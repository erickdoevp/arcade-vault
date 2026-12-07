'use client';
import { useState, type PointerEvent } from 'react';
import type { TouchLayout } from '@/components/canvas-game-player';
import type { GameAction, GamePhase } from '@/lib/game-engine';
// Solo en pantallas táctiles sin ratón, la misma condición que el resto de la pantalla táctil.
const TOUCH_FLEX =
  'hidden [@media(any-pointer:coarse)_and_(not_(any-pointer:fine))]:flex';
type PadDirection = TouchLayout['pad'][number];
// Posición de cada flecha en la cruceta de 3 × 3 y giro del triángulo, que apunta arriba.
const PAD_CELLS: Record<PadDirection, { cell: string; rotate: string }> = {
  up: { cell: 'col-start-2 row-start-1', rotate: 'rotate-0' },
  left: { cell: 'col-start-1 row-start-2', rotate: '-rotate-90' },
  right: { cell: 'col-start-3 row-start-2', rotate: 'rotate-90' },
  down: { cell: 'col-start-2 row-start-3', rotate: 'rotate-180' },
};
const PAD_NAMES: Record<PadDirection, string> = {
  up: 'Arriba',
  down: 'Abajo',
  left: 'Izquierda',
  right: 'Derecha',
};
type TouchPadProps = {
  layout: TouchLayout;
  phase: GamePhase;
  skin: string;
  press: (action: GameAction) => void;
  release: (action: GameAction) => void;
};
// Mando virtual: cruceta a la izquierda y botones de acción a la derecha.
export function TouchPad({
  layout,
  phase,
  skin,
  press,
  release,
}: TouchPadProps) {
  const active = phase === 'running';
  const [pressed, setPressed] = useState<ReadonlySet<GameAction>>(new Set());
  const down = (action: GameAction) => (e: PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (!active || pressed.has(action)) return;
    press(action);
    setPressed((current) => new Set(current).add(action));
  };
  const up = (action: GameAction) => () => {
    if (!pressed.has(action)) return;
    release(action);
    setPressed((current) => {
      const next = new Set(current);
      next.delete(action);
      return next;
    });
  };
  const handlers = (action: GameAction) => ({
    onPointerDown: down(action),
    onPointerUp: up(action),
    onPointerCancel: up(action),
    onPointerLeave: up(action),
  });
  const keyClass = (action: GameAction) =>
    `flex size-14 items-center justify-center rounded-md border-2 bg-bg-2 transition-[box-shadow,background-color] duration-75 ${
      pressed.has(action)
        ? 'border-cyan bg-cyan/20 text-cyan shadow-[0_0_14px_var(--cyan)]'
        : 'border-line text-ink-dim'
    }`;
  return (
    <div
      data-skin={skin}
      aria-hidden={!active}
      className={`${TOUCH_FLEX} mt-4 items-end justify-between gap-4 select-none ${active ? '' : 'opacity-40'}`}
    >
      <div className="grid grid-cols-[repeat(3,3.5rem)] grid-rows-[repeat(3,3.5rem)] gap-1">
        {layout.pad.map((direction) => (
          <button
            key={direction}
            type="button"
            tabIndex={-1}
            aria-label={PAD_NAMES[direction]}
            className={`${PAD_CELLS[direction].cell} ${keyClass(direction)}`}
            {...handlers(direction)}
          >
            <svg
              viewBox="0 0 16 16"
              className={`size-5 fill-current ${PAD_CELLS[direction].rotate}`}
              aria-hidden
            >
              <path d="M8 3 14 12H2Z" />
            </svg>
          </button>
        ))}
      </div>
      {layout.buttons.length > 0 && (
        <div className="flex items-end gap-4">
          {layout.buttons.map(({ action, label }) => (
            <div key={action} className="flex flex-col items-center gap-2">
              <button
                type="button"
                tabIndex={-1}
                aria-label={label}
                className={`${keyClass(action)} rounded-full`}
                {...handlers(action)}
              >
                <span className="pixel text-[10px] uppercase">{action}</span>
              </button>
              <span className="pixel text-[8px] text-ink-dim">{label}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
