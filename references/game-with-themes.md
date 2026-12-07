# Juegos y sus skins

> Lo mantiene el agente `skin-designer`. Última revisión: 2026-12-07.

Skins obligatorias: NEÓN (`neon`, por defecto), RETRO (`retro`) y CLÁSICO (`clasico`).

## Sistema común

- Estado: ❌ sin crear
- Archivos: `lib/skins.ts`, bloques `[data-skin]` en `app/globals.css`, selector en `components/canvas-game-player.tsx` y `components/game-player.tsx`.

## Estado por juego

| Juego | Id | Tipo | NEÓN | RETRO | CLÁSICO | Otras | Colores a mano pendientes | Actualizado |
| ----- | -- | ---- | ---- | ----- | ------- | ----- | ------------------------- | ----------- |
| ASTEROIDES | `asteroides` | Real | ✅ | ❌ | ❌ | — | `FLAME`, `GLOW = 10`, fondo `#000` | 2026-12-07 |
| BLOQUE BUSTER | `bloque-buster` | Real | ✅ | ❌ | ❌ | — | `red: "#ff3b30"`, `pink: "#ff7ad9"`, `GLOW = 10`, fondo `#000` | 2026-12-07 |
| CAÍDA | `caida` | Real | ✅ | ❌ | ❌ | — | piezas `#b44dff`, `#3d7bff`, `#ff7700`, `GLOW = 10`, fondo `#000` | 2026-12-07 |
| SERPENTINA | `serpentina` | Real | ✅ | ❌ | ❌ | — | frutas `#ff3b30`, `#ff7700`, `#b44dff`, `#3d7bff`, ojos `#000`, `GLOW = 10`, fondo `#000` | 2026-12-07 |
| GLOTÓN | `gloton` | Simulado | ✅ | ❌ | ❌ | — | `.game-arena`: fondo `#0a0030`/`#000`, rejilla `rgba(0,245,255,0.4)`, brillos fijos de 8px | 2026-12-07 |
| INVASORES | `invasores` | Simulado | ✅ | ❌ | ❌ | — | `.game-arena`: fondo `#0a0030`/`#000`, rejilla `rgba(0,245,255,0.4)`, brillos fijos de 8px | 2026-12-07 |
| ROCAS | `rocas` | Simulado | ✅ | ❌ | ❌ | — | `.game-arena`: fondo `#0a0030`/`#000`, rejilla `rgba(0,245,255,0.4)`, brillos fijos de 8px | 2026-12-07 |
| RANARIA | `ranaria` | Simulado | ✅ | ❌ | ❌ | — | `.game-arena`: fondo `#0a0030`/`#000`, rejilla `rgba(0,245,255,0.4)`, brillos fijos de 8px | 2026-12-07 |
| DUELO PIXEL | `duelo-pixel` | Simulado | ✅ | ❌ | ❌ | — | `.game-arena`: fondo `#0a0030`/`#000`, rejilla `rgba(0,245,255,0.4)`, brillos fijos de 8px | 2026-12-07 |

Notas:

- Los cinco simulados comparten la misma escena (`.game-arena` en `app/globals.css`, líneas 365 a 403). Al dar skins a uno, el cambio de CSS sirve para los cinco, pero cada uno necesita su selector en `GamePlayer`.
- Los cuatro motores reales tienen `GLOW = 10` fijo y pintan el fondo con `"#000"`. Ninguno lee `--glow` ni una variable de fondo.

## Paletas por juego

Aún no hay juegos implementados.
