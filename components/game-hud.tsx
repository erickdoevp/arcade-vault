import { Button, ButtonLink } from "@/components/button";

const HUD_LABEL = "font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint";
const HUD_VALUE = "font-pixel text-[16px]";
const HUD_BUTTON = "disabled:pointer-events-none disabled:opacity-40";

type GameHudProps = {
  name: string;
  score: number;
  lives?: number; // sin valor: no se muestran vidas
  level: number;
  paused: boolean;
  disabled?: boolean; // desactiva PAUSA y FIN
  exitHref: string;
  onTogglePause: () => void;
  onEnd: () => void;
};

export function GameHud({ name, score, lives, level, paused, disabled, exitHref, onTogglePause, onEnd }: GameHudProps) {
  return (
    <div className="mb-[18px] flex flex-wrap items-center justify-between gap-4 border border-line bg-bg-2 px-[18px] py-3.5">
      <div className="flex flex-wrap gap-6">
        <div className="flex flex-col gap-1">
          <div className={HUD_LABEL}>Jugador</div>
          <div className={`${HUD_VALUE} text-ink`}>{name || "\u00a0"}</div>
        </div>
        <div className="flex flex-col gap-1">
          <div className={HUD_LABEL}>Puntuación</div>
          <div className={`${HUD_VALUE} text-cyan [text-shadow:0_0_6px_rgba(0,245,255,0.5)]`}>
            {score.toLocaleString("es-ES")}
          </div>
        </div>
        {lives !== undefined && (
          <div className="flex flex-col gap-1">
            <div className={HUD_LABEL}>Vidas</div>
            <div className={`${HUD_VALUE} text-magenta [text-shadow:0_0_6px_rgba(255,0,110,0.5)]`}>
              {"♥ ".repeat(lives).trim() || "—"}
            </div>
          </div>
        )}
        <div className="flex flex-col gap-1">
          <div className={HUD_LABEL}>Nivel</div>
          <div className={`${HUD_VALUE} text-yellow [text-shadow:0_0_6px_rgba(245,255,0,0.5)]`}>
            {String(level).padStart(2, "0")}
          </div>
        </div>
      </div>
      <div className="flex flex-wrap gap-2.5 max-[420px]:[&>*]:px-3">
        <Button variant="yellow" className={HUD_BUTTON} disabled={disabled} onClick={onTogglePause}>
          {paused ? "REANUDAR" : "PAUSA"}
        </Button>
        <Button variant="magenta" className={HUD_BUTTON} disabled={disabled} onClick={onEnd}>
          FIN
        </Button>
        <ButtonLink href={exitHref} variant="ghost">
          SALIR
        </ButtonLink>
      </div>
    </div>
  );
}
