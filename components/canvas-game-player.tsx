"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/button";
import { GameHud } from "@/components/game-hud";
import { GameOverModal } from "@/components/game-over-modal";
import { SkinPicker, useSkin } from "@/components/skin-picker";
import { TouchPad } from "@/components/touch-pad";
import { useUser } from "@/components/user-provider";
import type { CreateEngine, GameEngine, GameHudState } from "@/lib/game-engine";
import type { Game } from "@/lib/games";
import { DEFAULT_SKIN, type SkinId } from "@/lib/skins";

export type GameControl = { keys: string; action: string };

// Mando virtual de pantallas táctiles.
export type TouchLayout = {
  pad: ("left" | "right" | "up" | "down")[]; // flechas visibles de la cruceta
  buttons: { action: "a" | "b"; label: string }[]; // botones de acción, de izquierda a derecha
};

// Pantalla táctil y sin ratón: se usa el mando virtual en vez del teclado.
const TOUCH_HIDE = "[@media(any-pointer:coarse)_and_(not_(any-pointer:fine))]:hidden";
const TOUCH_SHOW = "hidden [@media(any-pointer:coarse)_and_(not_(any-pointer:fine))]:block";

type CanvasGamePlayerProps = {
  game: Game;
  createEngine: CreateEngine; // debe ser una función fija, no creada en cada render
  initialHud: GameHudState;
  controls: GameControl[];
  touch?: TouchLayout; // sin valor: el juego no tiene mando y en táctil pide un teclado
  skins?: boolean; // true: el juego ya tiene sus skins y muestra el selector
};

// Pantalla común de los juegos reales: barra, canvas, estados y ventana de fin.
export function CanvasGamePlayer({
  game,
  createEngine,
  initialHud,
  controls,
  touch,
  skins = false,
}: CanvasGamePlayerProps) {
  const { user, loading } = useUser();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<GameEngine>(null);
  const [hud, setHud] = useState<GameHudState>(initialHud);
  const name = user?.name ?? (loading ? "" : "INVITADO");

  // Skins: el motor lee los colores al crearse, así que se rehace al cambiar de skin.
  // En la ventana de fin no se rehace (cerraría la ventana): la nueva se usa al jugar de nuevo.
  const storedSkin = useSkin(game.id);
  const skin = skins ? storedSkin : DEFAULT_SKIN;
  const [overSkin, setOverSkin] = useState<SkinId>(DEFAULT_SKIN);
  const engineSkin = hud.phase === "over" ? overSkin : skin;
  const startOnCreate = useRef(false);

  useEffect(() => {
    if (!canvasRef.current) return;
    const engine = createEngine(canvasRef.current, (next) => {
      if (next.phase === "over") setOverSkin(engineSkin);
      setHud(next);
    });
    engineRef.current = engine;
    if (startOnCreate.current) {
      startOnCreate.current = false;
      engine.start();
    }
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [createEngine, engineSkin]);

  const restart = () => {
    if (skin === overSkin) {
      engineRef.current?.start();
      return;
    }
    startOnCreate.current = true;
    setHud((current) => ({ ...current, phase: "ready" }));
  };

  // El foco pasa al juego al empezar y al continuar, para que `Espacio` no pulse un botón.
  // También al pausar: con el foco en el botón, `P` no podría reanudar.
  useEffect(() => {
    if (hud.phase === "running" || hud.phase === "paused") canvasRef.current?.focus({ preventScroll: true });
  }, [hud.phase]);

  const togglePause = () => {
    if (hud.phase === "paused") engineRef.current?.resume();
    else engineRef.current?.pause();
  };

  return (
    <div className="fade-in mx-auto my-8 max-w-[1100px] px-6 pb-16 max-[720px]:px-4 max-[720px]:pb-8 touch-landscape:my-0 touch-landscape:flex touch-landscape:h-[calc(100dvh-var(--nav-h,0px))] touch-landscape:scroll-mt-(--nav-h) touch-landscape:flex-col touch-landscape:py-2">
      <GameHud
        name={name}
        score={hud.score}
        lives={hud.lives}
        level={hud.level}
        paused={hud.phase === "paused"}
        disabled={hud.phase === "ready"}
        exitHref={`/games/${game.id}`}
        onTogglePause={togglePause}
        onEnd={() => engineRef.current?.end()}
      />

      {/* En horizontal táctil: rejilla de 3 columnas, con el CRT en medio y el mando a los lados.
          El canvas toma el alto libre, sin quitar el sitio del mando. */}
      <div className="touch-landscape:grid touch-landscape:min-h-0 touch-landscape:flex-1 touch-landscape:grid-cols-[1fr_auto_1fr] touch-landscape:items-center touch-landscape:[container-type:size]">
        <div className="crt touch-landscape:z-[1] touch-landscape:col-start-2 touch-landscape:row-start-1 touch-landscape:p-2.5" data-skin={engineSkin}>
          <div className="crt-screen touch-guard touch-landscape:h-(--screen-h) touch-landscape:w-[calc(var(--screen-h)*4/3)] touch-landscape:[--screen-h:min(calc(100cqh-20px),calc((100cqw-420px)*0.75))]">
            <canvas
              ref={canvasRef}
              tabIndex={-1}
              aria-label={`Juego ${game.title}`}
              className="absolute inset-0 block h-full w-full outline-none"
            />
            {hud.phase === "ready" && (
              <div className="crt-content z-[5] bg-black/60 p-3">
                <div>
                  <div className="pixel neon-cyan text-[clamp(16px,4vw,36px)]">{game.title}</div>
                  <dl className={`${TOUCH_HIDE} mx-auto my-[clamp(12px,3vw,32px)] grid w-fit grid-cols-[auto_auto] gap-x-6 gap-y-[clamp(6px,1.2vw,14px)] text-left font-mono text-[clamp(10px,1.5vw,14px)]`}>
                    {controls.map(({ keys, action }) => (
                      <div key={action} className="contents">
                        <dt className="text-right text-yellow">{keys}</dt>
                        <dd className="m-0 text-ink">{action}</dd>
                      </div>
                    ))}
                  </dl>
                  {skins && (
                    <div className="mb-[clamp(12px,2.5vw,28px)] [@media(any-pointer:coarse)_and_(not_(any-pointer:fine))]:mt-[clamp(12px,3vw,32px)]">
                      <SkinPicker gameId={game.id} value={skin} onSpace={() => engineRef.current?.start()} />
                    </div>
                  )}
                  <div className={`${TOUCH_HIDE} pixel blink text-[clamp(8px,1.4vw,13px)] text-ink`}>
                    PULSA ESPACIO PARA EMPEZAR
                  </div>
                  <div className={`${TOUCH_SHOW} ${skins ? "" : "mt-[clamp(12px,3vw,32px)]"}`}>
                    {touch ? (
                      <Button pulse onClick={() => engineRef.current?.start()}>
                        EMPEZAR
                      </Button>
                    ) : (
                      <div className="pixel text-[clamp(8px,1.4vw,13px)] leading-relaxed text-magenta">
                        NECESITAS UN TECLADO PARA JUGAR
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
            {hud.phase === "paused" && (
              <div className="crt-content z-[5] bg-black/60">
                <div>
                  <div className="pixel neon-yellow text-[22px]">EN PAUSA</div>
                  <div className={`${TOUCH_HIDE} mono mt-2.5 text-[11px] tracking-[0.16em] text-ink-dim`}>
                    PULSA P O REANUDAR PARA CONTINUAR
                  </div>
                  <div className={`${TOUCH_SHOW} mono mt-2.5 text-[11px] tracking-[0.16em] text-ink-dim`}>
                    PULSA REANUDAR PARA CONTINUAR
                  </div>
                </div>
              </div>
            )}
          </div>
          <div className="crt-bottom touch-landscape:hidden">
            <span className="led">SEÑAL OK</span>
            <span>{game.title} · CRT-83 · 60 HZ</span>
            <span>CARGA · 1MB</span>
          </div>
        </div>

        {touch && (
          <TouchPad
            layout={touch}
            phase={hud.phase}
            skin={engineSkin}
            press={(action) => engineRef.current?.press(action)}
            release={(action) => engineRef.current?.release(action)}
            className="touch-landscape:col-span-full touch-landscape:row-start-1 touch-landscape:mt-0 touch-landscape:items-center"
          />
        )}
      </div>

      {hud.phase === "over" && (
        <GameOverModal
          game={game}
          score={hud.score}
          title={hud.won ? "¡VICTORIA!" : undefined}
          onRestart={restart}
        >
          {skins && <SkinPicker gameId={game.id} value={skin} />}
        </GameOverModal>
      )}
    </div>
  );
}
