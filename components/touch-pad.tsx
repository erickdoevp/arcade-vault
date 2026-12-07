'use client';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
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
  className?: string; // posición en la pantalla del juego
};
// Mando virtual: cruceta a la izquierda y botones de acción a la derecha.
// Cada dedo se sigue por su `pointerId`: varios dedos pulsan a la vez y un dedo
// que se desliza suelta un botón y pulsa el que encuentra debajo.
export function TouchPad({
  layout,
  phase,
  skin,
  press,
  release,
  className = '',
}: TouchPadProps) {
  const active = phase === 'running';
  const padRef = useRef<HTMLDivElement>(null);
  // Botón bajo cada dedo (`null`: fuera de todos los botones).
  const fingers = useRef(new Map<number, GameAction | null>());
  const [pressed, setPressed] = useState<ReadonlySet<GameAction>>(new Set());
  const sync = () => {
    const next = new Set<GameAction>();
    fingers.current.forEach((action) => action && next.add(action));
    setPressed(next);
  };
  const fingersOn = (action: GameAction) => {
    let count = 0;
    fingers.current.forEach((a) => a === action && count++);
    return count;
  };
  // Mueve un dedo a otro botón. Una acción se pulsa con su primer dedo y se suelta con el último.
  const moveFinger = (id: number, action: GameAction | null) => {
    const before = fingers.current.get(id) ?? null;
    if (before === action) return;
    fingers.current.set(id, action);
    if (before && fingersOn(before) === 0) release(before);
    if (action && fingersOn(action) === 1) press(action);
    sync();
  };
  const liftFinger = (id: number) => {
    if (!fingers.current.has(id)) return;
    moveFinger(id, null);
    fingers.current.delete(id);
  };
  // Botón del mando bajo un punto de la pantalla.
  const actionAt = (x: number, y: number): GameAction | null => {
    const key = document
      .elementFromPoint(x, y)
      ?.closest<HTMLElement>('[data-action]');
    if (!key || !padRef.current?.contains(key)) return null;
    return key.dataset.action as GameAction;
  };
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!active) return;
    // El navegador captura el dedo en el botón tocado y no avisaría al deslizar a otro.
    // La captura pasa al mando entero, que busca el botón bajo el dedo en cada movimiento.
    e.currentTarget.setPointerCapture(e.pointerId);
    moveFinger(e.pointerId, actionAt(e.clientX, e.clientY));
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!fingers.current.has(e.pointerId)) return;
    moveFinger(e.pointerId, actionAt(e.clientX, e.clientY));
  };
  const onPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    liftFinger(e.pointerId);
  };
  // Al salir de "running" el motor ya soltó todo: el mando olvida los dedos.
  // Un dedo que sigue apoyado no vuelve a pulsar hasta levantarlo.
  const [wasActive, setWasActive] = useState(active);
  if (wasActive !== active) {
    setWasActive(active);
    if (!active) setPressed(new Set());
  }
  useEffect(() => {
    if (!active) fingers.current.clear();
  }, [active]);
  const keyClass = (action: GameAction) =>
    `flex size-14 items-center justify-center rounded-md border-2 bg-bg-2 transition-[box-shadow,background-color] duration-75 ${
      pressed.has(action)
        ? 'border-cyan bg-cyan/20 text-cyan shadow-[0_0_14px_var(--cyan)]'
        : 'border-line text-ink-dim'
    }`;
  return (
    <div
      ref={padRef}
      data-skin={skin}
      aria-hidden={!active}
      className={`${TOUCH_FLEX} mt-4 touch-guard items-end justify-between gap-4 ${active ? '' : 'opacity-40'} ${className}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onLostPointerCapture={onPointerEnd}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="grid grid-cols-[repeat(3,3.5rem)] grid-rows-[repeat(3,3.5rem)] gap-1">
        {layout.pad.map((direction) => (
          <button
            key={direction}
            type="button"
            tabIndex={-1}
            data-action={direction}
            aria-label={PAD_NAMES[direction]}
            className={`${PAD_CELLS[direction].cell} ${keyClass(direction)}`}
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
                data-action={action}
                aria-label={label}
                className={`${keyClass(action)} rounded-full`}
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
