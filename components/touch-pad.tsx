'use client';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import type { TouchLayout } from '@/components/canvas-game-player';
import type { GameAction, GamePhase } from '@/lib/game-engine';
// Solo en pantallas táctiles sin ratón, la misma condición que el resto de la pantalla táctil.
const TOUCH_FLEX =
  'hidden [@media(any-pointer:coarse)_and_(not_(any-pointer:fine))]:flex';
type PadDirection = TouchLayout['pad'][number];
// Columna y fila de cada brazo en la cruceta de 3 × 3, y giro del triángulo, que apunta arriba.
const PAD_CELLS: Record<
  PadDirection,
  { col: number; row: number; rotate: string }
> = {
  up: { col: 2, row: 1, rotate: 'rotate-0' },
  left: { col: 1, row: 2, rotate: '-rotate-90' },
  right: { col: 3, row: 2, rotate: 'rotate-90' },
  down: { col: 2, row: 3, rotate: 'rotate-180' },
};
const ARM = 56; // px: el mínimo que pide la spec para cada botón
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
  // Sin `↑` o sin `↓`, la cruceta pierde esa fila y no deja un hueco vacío.
  const firstRow = layout.pad.includes('up') ? 1 : 2;
  const lastRow = layout.pad.includes('down') ? 3 : 2;
  const rows = lastRow - firstRow + 1;
  return (
    <div
      ref={padRef}
      data-skin={skin}
      data-active={active}
      aria-hidden={!active}
      className={`${TOUCH_FLEX} touch-pad touch-guard mt-6 items-center justify-between gap-4 px-1 transition-[opacity,filter] duration-200 ${className}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onLostPointerCapture={onPointerEnd}
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Cruceta de una pieza: los brazos se unen en un centro que no se pulsa. */}
      <div
        className="grid"
        style={{
          gridTemplateColumns: `repeat(3, ${ARM}px)`,
          gridTemplateRows: `repeat(${rows}, ${ARM}px)`,
        }}
      >
        <div
          className="pad-hub"
          style={{ gridColumn: 2, gridRow: 2 - firstRow + 1 }}
        />
        {layout.pad.map((direction) => (
          <button
            key={direction}
            type="button"
            tabIndex={-1}
            data-action={direction}
            data-dir={direction}
            data-pressed={pressed.has(direction)}
            aria-label={PAD_NAMES[direction]}
            className="pad-arm"
            style={{
              gridColumn: PAD_CELLS[direction].col,
              gridRow: PAD_CELLS[direction].row - firstRow + 1,
            }}
          >
            <svg
              viewBox="0 0 16 16"
              className={`size-4 fill-current ${PAD_CELLS[direction].rotate}`}
              aria-hidden
            >
              <path d="M8 3 14 12H2Z" />
            </svg>
          </button>
        ))}
      </div>
      {/* Botones de arcade, con su texto debajo. */}
      {layout.buttons.length > 0 && (
        <div className="flex items-start gap-5 pr-1">
          {layout.buttons.map(({ action, label }) => (
            <div key={action} className="flex flex-col items-center gap-3">
              <button
                type="button"
                tabIndex={-1}
                data-action={action}
                data-key={action}
                data-pressed={pressed.has(action)}
                aria-label={label}
                className="arcade-btn"
              />
              <span data-key={action} className="arcade-label pixel text-[8px]">
                {label}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
