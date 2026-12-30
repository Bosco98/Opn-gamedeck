import { Controls } from "./Controls";
import { useEffect, useRef } from "react";
import type { GameEntry } from "../registry";

interface Props {
  games: GameEntry[];
  cursor: number;
  onSelect: (index: number) => void;
  onConfirm: () => void;
  starting: boolean;
  paired: boolean;
  onPair: () => void;
}

export function Library({ games, cursor, onSelect, onConfirm, starting, onPair, paired }: Props) {
  const selected = useRef<HTMLButtonElement>(null);
  const game = games[cursor];
  useEffect(() => {
    const center = () => selected.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
    center();
    window.addEventListener("resize", center);
    return () => window.removeEventListener("resize", center);
  }, [cursor]);

  return (
    <main className="library">
      <section className="feature">
        <h1 aria-live="polite">{game?.title ?? "OpenDeck"}</h1>
        <p>{game?.tagline ?? "Loading games…"}</p>
        <div className="actions">
          <button className="primary" disabled={!game} onClick={onConfirm}>
            <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
              <path
                d="M4 2L18 10 4 18Z"
                fill="currentColor"
                stroke="currentColor"
                strokeLinejoin="round"
              />
            </svg>
            Play
          </button>
          <button className="back" disabled={starting || !game} onClick={onPair}>
            {starting ? "Connecting…" : paired ? "Phone room" : "Connect phone"}
          </button>
        </div>
      </section>
      <div className="shelf">
        <div className="covers" role="group" aria-label="Choose a game">
          {games.map((entry, i) => (
            <button
              key={entry.id}
              ref={cursor === i ? selected : null}
              aria-label={entry.title}
              aria-pressed={cursor === i}
              onClick={() => {
                onSelect(i);
                document.querySelector<HTMLButtonElement>(".primary")?.focus({ preventScroll: true });
              }}
            >
              <img src={entry.cover} alt="" draggable={false} />
            </button>
          ))}
        </div>
        {game && (
          <>
            <button
              className="hint devices"
              onClick={() => document.querySelector<HTMLDialogElement>("#devices")?.showModal()}
            >
              Controls · Keyboard, mouse &amp; gamepad
            </button>
            <Controls game={game} />
          </>
        )}
      </div>
    </main>
  );
}
