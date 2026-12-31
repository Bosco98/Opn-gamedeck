import { cartridgeButtons } from "../cartridge-buttons";
import { useMemo, useState, useRef } from "react";
import { withConsoleParam } from "@bosco98/opencontrol-sdk";
import type { GameEntry } from "../registry";

interface Props {
  game: GameEntry;
  curtain: boolean;
  hasPhones: boolean;
  onEject: () => void;
  onIframe: (iframe: HTMLIFrameElement | null) => void;
}

/** Fullscreen cartridge iframe + loading curtain + fading exit hint. */
export function GameStage({ game, curtain, hasPhones, onEject, onIframe }: Props) {
  const src = useMemo(() => withConsoleParam(new URL(game.url)).toString(), [game]);

  const [mouse, setMouse] = useState(false);
  const frame = useRef<HTMLIFrameElement | null>(null);
  const attach = useMemo(
    () => (element: HTMLIFrameElement | null) => {
      frame.current = element;
      onIframe(element);
    },
    [onIframe],
  );
  function send(type: string, detail: unknown) {
    frame.current?.focus();
    frame.current?.contentWindow?.dispatchEvent(new CustomEvent(type, { detail }));
  }
  const race = game.id === "racing",
    fight = game.id === "fighter";
  const sports=game.id==="breakwater";
  const layout = cartridgeButtons[game.id];
  const partner = !!layout || game.id === "aurelia" || game.id === "rolling" || game.id === "gforce";
  const help = layout ? "Left "+layout.a+(layout.b?" · Right "+layout.b:"") : game.id === "aurelia" ? "Move to walk · Left jump · Right sprint"
    : game.id === "rolling" ? "Move to steer · Left gas · Right brake"
    : game.id === "gforce" ? "Move to steer · Left gas · Right boost"
    : sports?"Move to aim · Left A · Right B":race
    ? "Left gas · Right brake · Both drift · Middle auto/manual · Scroll shifts"
    : fight
      ? "Move to walk, jump or duck · Left punch · Right kick · Middle guard · Wheel skill"
      : "Move to walk · Left jump · Right dash · Middle shield · Wheel strike";
  const buttons = layout ? (game.id==="fjordrush"?{}:{x:layout.x,y:layout.y}) : game.id === "aurelia" ? { x: "Turn left", y: "Turn right" }
    : game.id === "gforce" ? { x: "Brake", y: "Spin" }
    : partner ? { x: "Shift down", y: "Shift up" }
    : sports?{y:"Events"}:race
    ? { a: "Start / Gears", b: "Drift" }
    : fight
      ? { x: "Guard", y: "Skill" }
      : { x: "Shield", y: "Strike" };
  return (
    <>
      <iframe
        key={game.id}
        ref={attach}
        className="stage-frame"
        src={src}
        title={game.title}
        allow="autoplay; fullscreen; gamepad"
      />
      {curtain && (
        <div className="curtain">
          <div className="wordmark">
            Open<span>Deck</span>
          </div>
          <div className="loading">Inserting {game.title}…</div>
        </div>
      )}
      <nav className="stage-tools" data-phone={hasPhones} aria-label="Console controls">
        <button onClick={onEject}>‹ Library</button>
        {!curtain && game.origin === location.origin && (
          <>
            <button
              aria-pressed={mouse}
              onClick={() => {
                send("deck-mouse", !mouse);
                setMouse(!mouse);
              }}
            >
              Mouse
            </button>
            {mouse && (
              <>
                <button onClick={() => send("deck-action", "pause")}>{fight ? "Moves" : "Pause"}</button>
                {Object.entries(buttons).map(([button, label]) => (
                  <button
                    key={button}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.currentTarget.setPointerCapture(e.pointerId);
                      send("deck-action", { button, down: true });
                    }}
                    onLostPointerCapture={() => send("deck-action", { button, down: false })}
                  >
                    {label}
                  </button>
                ))}
              </>
            )}
          </>
        )}
      </nav>
      {mouse && <div className="mouse-help">{help}</div>}
      {!curtain && !partner && (
        <div className="stage-hint">{hasPhones ? "Phone · Menu to pause · Library to exit" : "Esc or Select · Library"}</div>
      )}
    </>
  );
}
