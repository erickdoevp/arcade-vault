// Skins de los juegos: solo cambian el aspecto (colores, brillo, trazo y fondo).
// La elegida se guarda en `localStorage`, una por juego. Sin React.

export type SkinId = "neon" | "retro" | "clasico";

export const SKINS: readonly { id: SkinId; name: string }[] = [
  { id: "neon", name: "NEÓN" },
  { id: "retro", name: "RETRO" },
  { id: "clasico", name: "CLÁSICO" },
];

export const DEFAULT_SKIN: SkinId = "neon";

const CHANGE_EVENT = "arcade-vault:skin";
const storageKey = (gameId: string) => `arcade-vault:skin:${gameId}`;
// Copia en memoria por si el navegador no deja usar `localStorage`.
const memory = new Map<string, SkinId>();

export function isSkinId(value: unknown): value is SkinId {
  return SKINS.some((skin) => skin.id === value);
}

// Un valor desconocido, o un navegador sin `localStorage`, vuelve a NEÓN.
export function readSkin(gameId: string): SkinId {
  try {
    const value = window.localStorage.getItem(storageKey(gameId));
    return isSkinId(value) ? value : DEFAULT_SKIN;
  } catch {
    return memory.get(gameId) ?? DEFAULT_SKIN;
  }
}

export function saveSkin(gameId: string, skin: SkinId) {
  memory.set(gameId, skin);
  try {
    window.localStorage.setItem(storageKey(gameId), skin);
  } catch {
    // Sin `localStorage` la skin dura lo que dure la página.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

// Avisa cuando cambia la skin, en esta pestaña o en otra.
export function subscribeSkin(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}
