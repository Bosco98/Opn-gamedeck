import { useEffect, useRef } from "react";
import type { GameEntry } from "../registry";

interface Props {
  games: GameEntry[];
  cursor: number;
  onSelect: (index: number) => void;
  onConfirm: () => void;
  starting: boolean;
  onBack?: () => void;
}

export function Library({ games, cursor, onSelect, onConfirm, starting, onBack }: Props) {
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
        <h1 aria-live="polite">{onBack ? game?.title : "OpenDeck"}</h1>
        <p>{onBack ? game?.tagline : "Play together. Use your phones as controllers."}</p>
        <div className="actions">
          <button className="primary" disabled={starting} onClick={onConfirm}>
            <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
              <path d="M4 2L18 10 4 18Z" fill="currentColor" stroke="currentColor" strokeLinejoin="round" />
            </svg>
            {onBack ? "Play" : starting ? "Starting…" : "Start session"}
          </button>
          {onBack && <button className="back" onClick={onBack}>Back to lobby</button>}
        </div>
      </section>
      <div className="shelf">
        <div className="covers" role="group" aria-label="Choose a game">
          {games.map((entry, i) => (
            <button key={entry.id} ref={cursor === i ? selected : null}
              aria-label={entry.title} aria-pressed={cursor === i} onClick={() => onSelect(i)}>
              <img src={entry.cover} alt="" draggable={false} />
            </button>
          ))}
        </div>
        {onBack ? <p className="hint"><b>A</b> Play <b>B</b> Back</p> :
          <p className="caption" aria-live="polite">{game?.title}</p>}
      </div>
    </main>
  );
}
