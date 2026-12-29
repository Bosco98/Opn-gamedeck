import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import type { CastState } from "../broadcast/cast-host";
import { RUNGS, type RungSetting } from "../broadcast/protocol";
import type { RosterPlayer } from "../deck-session";

interface Props {
  onBrowse: () => void;
  joinUrl: string;
  roster: RosterPlayer[];
  maxPlayers: number;
  cast: CastState | null;
  watchUrl: string;
  castSupported: boolean;
  onStartCast: () => void;
  onStopCast: () => void;
  onRung: (setting: RungSetting) => void;
}

/** Join screen: QR + room code on the left, live player roster on the right. */
export function Lobby({
  onBrowse,
  joinUrl,
  roster,
  maxPlayers,
  cast,
  watchUrl,
  castSupported,
  onStartCast,
  onStopCast,
  onRung,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (canvasRef.current) {
      void QRCode.toCanvas(canvasRef.current, joinUrl, { width: 480, margin: 4 });
    }
  }, [joinUrl]);

  return (
    <div className="lobby">
      <div className="join-card">
        <h2>Join the game</h2>
        <p>Scan this code with your phone.</p>
        <canvas ref={canvasRef} aria-label="Scan to join" />
        <a className="url" href={joinUrl} target="_blank" rel="noreferrer">Open controller</a>
      </div>

      <div className="players">
        <h2>
          Players {roster.length}/{maxPlayers}
        </h2>
        {roster.map((player) => (
          <div
            key={player.id}
            className={`player-chip${player.status === "reconnecting" ? " reconnecting" : ""}`}
          >
            <span className="dot" style={{ background: player.color }} />
            <span className="who">
              {player.crown ? "Lead · " : ""}
              {player.name}
            </span>
            <span className="tag">
              {player.status === "reconnecting" ? "RECONNECTING" : `P${player.index + 1}`}
            </span>
          </div>
        ))}
        {roster.length === 0 && <div className="empty-slots">Waiting for players…</div>}
        <button className="primary" onClick={onBrowse}>Browse games</button>
        <p>{roster.some(p => p.crown) ? "The lead player can press A to browse." : "You can also press Enter to browse."}</p>
      </div>
      <CastCard
        cast={cast}
        watchUrl={watchUrl}
        supported={castSupported}
        onStart={onStartCast}
        onStop={onStopCast}
        onRung={onRung}
      />

    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Cast card                                                           */
/* ------------------------------------------------------------------ */

interface CastCardProps {
  cast: CastState | null;
  watchUrl: string;
  supported: boolean;
  onStart: () => void;
  onStop: () => void;
  onRung: (setting: RungSetting) => void;
}

function CastCard({ cast, watchUrl, supported, onStart, onStop, onRung }: CastCardProps) {
  const qrRef = useRef<HTMLCanvasElement>(null);
  const [copied, setCopied] = useState(false);
  const live = cast?.status === "live";

  useEffect(() => {
    if (live && qrRef.current) {
      void QRCode.toCanvas(qrRef.current, watchUrl, { width: 132, margin: 0 });
    }
  }, [live, watchUrl]);

  const copy = () => {
    void navigator.clipboard?.writeText(watchUrl).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      },
      () => {},
    );
  };

  if (!supported) {
    return (
      <div className="cast-card">
        <div className="cast-head">Share the screen</div>
        <div className="cast-note">Casting needs a desktop browser — Chrome works best.</div>
      </div>
    );
  }

  if (!live) {
    return (
      <div className="cast-card">
        <div className="cast-head">Share the screen</div>
        <div className="cast-note">
          Share a link with spectators.
        </div>
        <button className="cast-btn" onClick={onStart} disabled={cast?.status === "starting"}>
          {cast?.status === "starting" ? "Waiting for you…" : "Start casting"}
        </button>
        {cast?.error && <div className="cast-error">{cast.error}</div>}
      </div>
    );
  }

  return (
    <div className="cast-card is-live">
      <div className="cast-head">
        <span className="live-dot" />
        Casting · {cast.viewers === 1 ? "1 watching" : `${cast.viewers} watching`}
      </div>

      {/* Whole-screen sharing leaks everything else on their desktop. Chrome
          gets pinned to this tab automatically, so this is the fallback
          browsers that can't share a single tab land on. */}
      {cast.wholeScreen && (
        <div className="cast-warn">
          Your browser can't share a single tab, so everything on your screen is
          going out. Chrome keeps it to just the deck.
        </div>
      )}

      <canvas ref={qrRef} />
      <div className="cast-url">{watchUrl}</div>

      <div className="cast-actions">
        <button className="cast-btn ghost" onClick={copy}>
          {copied ? "✓ Copied" : "Copy link"}
        </button>
        <button className="cast-btn ghost" onClick={onStop}>
          Stop
        </button>
      </div>

      <div className="cast-rungs">
        <RungButton
          label="Auto"
          active={cast.setting === "auto"}
          hint={cast.setting === "auto" ? labelFor(cast.rung) : undefined}
          onClick={() => onRung("auto")}
        />
        {RUNGS.map((rung) => (
          <RungButton
            key={rung.id}
            label={rung.label}
            active={cast.setting === rung.id}
            onClick={() => onRung(rung.id)}
          />
        ))}
      </div>
    </div>
  );
}

function RungButton({
  label,
  hint,
  active,
  onClick,
}: {
  label: string;
  hint?: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button className={`rung${active ? " active" : ""}`} onClick={onClick}>
      {label}
      {hint && <span className="rung-hint">{hint}</span>}
    </button>
  );
}

function labelFor(rung: string): string {
  return RUNGS.find((entry) => entry.id === rung)?.label ?? "";
}
