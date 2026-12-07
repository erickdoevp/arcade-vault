# Juegos y sus skins

> Lo mantiene el agente `skin-designer`. Última revisión: 2026-12-07.

Skins obligatorias: NEÓN (`neon`, por defecto), RETRO (`retro`) y CLÁSICO (`clasico`).

## Sistema común

- Estado: ✅ creado (2026-12-07, con ASTEROIDES)
- Archivos: `lib/skins.ts`, bloques `[data-skin]` en `app/globals.css`, selector en `components/skin-picker.tsx`, usado por `components/canvas-game-player.tsx` (y por `components/game-player.tsx` cuando un simulado tenga skins).
- `CanvasGamePlayer` solo muestra el selector si el player le pasa `skins`. Sin `skins`, el juego queda en NEÓN (`data-skin="neon"`, sin bloque CSS).
- El selector sale en la pantalla de inicio y dentro de la ventana de fin. En la ventana de fin, la skin nueva se aplica al pulsar JUGAR DE NUEVO.
- Variables nuevas en `:root` (valores NEÓN): `--flame`, `--canvas-bg` y `--glow`.

## Estado por juego

| Juego | Id | Tipo | NEÓN | RETRO | CLÁSICO | Otras | Colores a mano pendientes | Actualizado |
| ----- | -- | ---- | ---- | ----- | ------- | ----- | ------------------------- | ----------- |
| ASTEROIDES | `asteroides` | Real | ✅ | ✅ | ✅ | — | — | 2026-12-07 |
| BLOQUE BUSTER | `bloque-buster` | Real | ✅ | ✅ | ✅ | — | — | 2026-12-07 |
| CAÍDA | `caida` | Real | ✅ | ✅ | ✅ | — | — | 2026-12-07 |
| SERPENTINA | `serpentina` | Real | ✅ | ❌ | ❌ | — | frutas `#ff3b30`, `#ff7700`, `#b44dff`, `#3d7bff`, ojos `#000`, `GLOW = 10`, fondo `#000` | 2026-12-07 |
| GLOTÓN | `gloton` | Simulado | ✅ | ❌ | ❌ | — | `.game-arena`: fondo `#0a0030`/`#000`, rejilla `rgba(0,245,255,0.4)`, brillos fijos de 8px | 2026-12-07 |
| INVASORES | `invasores` | Simulado | ✅ | ❌ | ❌ | — | `.game-arena`: fondo `#0a0030`/`#000`, rejilla `rgba(0,245,255,0.4)`, brillos fijos de 8px | 2026-12-07 |
| ROCAS | `rocas` | Simulado | ✅ | ❌ | ❌ | — | `.game-arena`: fondo `#0a0030`/`#000`, rejilla `rgba(0,245,255,0.4)`, brillos fijos de 8px | 2026-12-07 |
| RANARIA | `ranaria` | Simulado | ✅ | ❌ | ❌ | — | `.game-arena`: fondo `#0a0030`/`#000`, rejilla `rgba(0,245,255,0.4)`, brillos fijos de 8px | 2026-12-07 |
| DUELO PIXEL | `duelo-pixel` | Simulado | ✅ | ❌ | ❌ | — | `.game-arena`: fondo `#0a0030`/`#000`, rejilla `rgba(0,245,255,0.4)`, brillos fijos de 8px | 2026-12-07 |

Notas:

- Los cinco simulados comparten la misma escena (`.game-arena` en `app/globals.css`, líneas 453 a 495). Al dar skins a uno, el cambio de CSS sirve para los cinco, pero cada uno necesita su selector en `GamePlayer`.
- SERPENTINA tiene `GLOW = 10` fijo y pintan el fondo con `"#000"`. No leen `--glow` ni `--canvas-bg`. ASTEROIDES, BLOQUE BUSTER y CAÍDA ya los leen.

## Paletas por juego

### ASTEROIDES

| Elemento | Variable | NEÓN | RETRO | CLÁSICO |
| -------- | -------- | ---- | ----- | ------- |
| Nave, texto 3x, partículas de la nave, título | `--cyan` | `#00f5ff` | `#b6ffc4` | `#ffffff` |
| Asteroides y sus partículas | `--magenta` | `#ff006e` | `#33e86a` | `#ff2b2b` |
| Balas y rombo 3x | `--yellow` | `#f5ff00` | `#eaffe4` | `#ffe600` |
| Llama del propulsor | `--flame` | `rgba(255, 130, 0, 0.85)` | `rgba(140, 255, 160, 0.7)` | `#ff8a00` |
| Fondo del canvas | `--canvas-bg` | `#000` | `#020c05` | `#000` |
| Brillo (radio) | `--glow` | `10` | `4` | `0` (sin halo en partículas) |
| Texto de la pantalla de inicio | `--ink` | `#e6e9ff` | `#b6ffc4` | `#ffffff` |
| Texto secundario | `--ink-dim` | `#8a8fb5` | `#4c9a5e` | `#a0a0a0` |
| Texto del pie del CRT | `--ink-faint` | `#4a4f70` | `#2c5c38` | `#6a6a6a` |
| Luz «SEÑAL OK» | `--green` | `#00ff88` | `#33ff66` | `#00d000` |

Extras de pantalla: RETRO marca más las líneas de barrido (`.crt-screen::after`) y tiñe de verde el brillo del marco. CLÁSICO quita líneas de barrido, sombras y brillos del marco y del texto.

### BLOQUE BUSTER

| Elemento | Variable | NEÓN | RETRO | CLÁSICO |
| -------- | -------- | ---- | ----- | ------- |
| Bloques rojos (nivel 1, fila 1; nivel 4) | `--red` | `#ff3b30` | `#1f9e45` | `#ff8a00` |
| Bloques amarillos | `--yellow` | `#f5ff00` | `#eaffe4` | `#ffe600` |
| Bloques cian, marco del nivel 5 y paleta | `--cyan` | `#00f5ff` | `#b6ffc4` | `#ffffff` |
| Bloques magenta | `--magenta` | `#ff006e` | `#33e86a` | `#ff2b2b` |
| Bloques rosa (cruz del nivel 5) | `--pink` | `#ff7ad9` | `#8dffa6` | `#2050ff` |
| Bloques verdes | `--green` | `#00ff88` | `#33ff66` | `#00d000` |
| Bloques grises (nivel 2) | `--ink-dim` | `#8a8fb5` | `#4c9a5e` | `#a0a0a0` |
| Pelota y «ESPACIO PARA LANZAR» | `--ink` | `#e6e9ff` | `#b6ffc4` | `#ffffff` |
| Relleno de los bloques (opacidad) | `--fill-alpha` | `0.4` | `0.15` | `1` (bloques planos) |
| Fondo del canvas | `--canvas-bg` | `#000` | `#020c05` | `#000` |
| Brillo (radio) | `--glow` | `10` | `4` | `0` |

`--red` y `--pink` son nuevas (bloque propio en `app/globals.css`). `--fill-alpha` es la misma variable que usa CAÍDA.

### CAÍDA

| Elemento | Variable | NEÓN | RETRO | CLÁSICO |
| -------- | -------- | ---- | ----- | ------- |
| Pieza I y marco del tablero | `--cyan` | `#00f5ff` | `#b6ffc4` | `#ffffff` |
| Pieza O | `--yellow` | `#f5ff00` | `#eaffe4` | `#ffe600` |
| Pieza T | `--purple` | `#b44dff` | `#7dff9a` | `#b030ff` |
| Pieza S | `--green` | `#00ff88` | `#33ff66` | `#00d000` |
| Pieza Z | `--magenta` | `#ff006e` | `#33e86a` | `#ff2b2b` |
| Pieza J | `--blue` | `#3d7bff` | `#1fb84a` | `#2050ff` |
| Pieza L | `--orange` | `#ff7700` | `#a8f060` | `#ff8a00` |
| Relleno de las piezas (opacidad) | `--fill-alpha` | `0.4` | `0.15` | `1` (bloques planos) |
| Rejilla del tablero | `--line-2` | `rgba(255, 255, 255, 0.06)` | igual | igual |
| Rótulos «LÍNEAS» y «SIGUIENTE» | `--ink-dim` | `#8a8fb5` | `#4c9a5e` | `#a0a0a0` |
| Número de líneas | `--ink` | `#e6e9ff` | `#b6ffc4` | `#ffffff` |
| Fondo del canvas | `--canvas-bg` | `#000` | `#020c05` | `#000` |
| Brillo (radio) | `--glow` | `10` | `4` | `0` |

`--purple`, `--blue`, `--orange` y `--fill-alpha` son nuevas (en `:root` y en los bloques `[data-skin]` de `app/globals.css`). SERPENTINA puede usar `--purple`, `--blue` y `--orange` para sus frutas.
