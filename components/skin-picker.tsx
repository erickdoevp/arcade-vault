"use client";

import { useSyncExternalStore } from "react";
import { DEFAULT_SKIN, readSkin, saveSkin, SKINS, subscribeSkin, type SkinId } from "@/lib/skins";

// Skin guardada de un juego. En el servidor y al hidratar vale NEÓN.
export function useSkin(gameId: string): SkinId {
  return useSyncExternalStore(
    subscribeSkin,
    () => readSkin(gameId),
    () => DEFAULT_SKIN,
  );
}

type SkinPickerProps = {
  gameId: string;
  value: SkinId;
  onSpace?: () => void; // `Espacio` sobre el selector hace lo mismo que fuera de él
};

// Cada opción se ve con su propia skin, así sirve de vista previa (`.skin-chip` en globals.css).
export function SkinPicker({ gameId, value, onSpace }: SkinPickerProps) {
  return (
    <div role="radiogroup" aria-label="Aspecto del juego" className="flex flex-wrap justify-center gap-2.5">
      {SKINS.map(({ id, name }) => (
        <label key={id} className="skin-chip" data-option={id}>
          <input
            type="radio"
            name={`skin-${gameId}`}
            value={id}
            checked={value === id}
            onChange={() => saveSkin(gameId, id)}
            onKeyDown={(e) => {
              // Con flechas ya se elige; `Espacio` queda libre para empezar.
              if (onSpace && e.key === " ") {
                e.preventDefault();
                onSpace();
              }
            }}
            className="sr-only"
          />
          <span>{name}</span>
        </label>
      ))}
    </div>
  );
}
