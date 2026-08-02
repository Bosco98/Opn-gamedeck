/**
 * Console ↔ spectator cast protocol. Single source of truth for the deck's
 * cast host and the watch page (both live in this repo).
 *
 * The cast runs on its own PeerJS peer, separate from the deck's game session:
 * spectators never touch player slots, and a cast that dies can't take the
 * room down with it.
 */

/**
 * Cast peer id for a room. Shares the SDK's `opencontrol-v1-` namespace on the
 * public broker (see sdk/src/networking/peerjs-adapter.ts) with a `-cast`
 * suffix, so it can never collide with the room's own session peer.
 */
export function castPeerId(room: string): string {
  return `opencontrol-v1-${room.trim().toLowerCase()}-cast`;
}

/** How many spectators one deck fans out to. No SFU — this is home upstream. */
export const MAX_VIEWERS = 5;

export type RungId = "low" | "medium" | "high";

export interface Rung {
  id: RungId;
  label: string;
  width: number;
  height: number;
  /**
   * Backstop only — never a user-facing knob. Resolution caps *detail*, not
   * *bytes*: the encoder targets its own bandwidth estimate, so high-motion
   * game content at 540p can still climb past 2 Mbps. This stops that tail.
   */
  maxBitrate: number;
}

/** Ordered cheapest → richest; the auto loop steps through by index. */
export const RUNGS: Rung[] = [
  { id: "low", label: "360p", width: 640, height: 360, maxBitrate: 600_000 },
  { id: "medium", label: "540p", width: 960, height: 540, maxBitrate: 1_200_000 },
  { id: "high", label: "720p", width: 1280, height: 720, maxBitrate: 2_500_000 },
];

/** Capture always runs at the top rung; lower rungs downscale from it. */
export const CAPTURE_RUNG = RUNGS[RUNGS.length - 1];
export const CAPTURE_FPS = 30;

export function rungIndex(id: RungId): number {
  const index = RUNGS.findIndex((rung) => rung.id === id);
  return index === -1 ? RUNGS.length - 1 : index;
}

export function rungById(id: RungId): Rung {
  return RUNGS[rungIndex(id)];
}

/** What the host picked: a pinned rung, or let the auto loop drive. */
export type RungSetting = RungId | "auto";

/* ------------------------------------------------------------------ */
/* Wire messages (over the cast peer's data connection)                */
/* ------------------------------------------------------------------ */

/** Spectator → deck. */
export type WatchMessage =
  | { t: "watch" }
  /** "Send me less than everyone else" — this viewer's sender only. */
  | { t: "downscale"; on: boolean };

/** Deck → spectator. */
export type CastMessage =
  /** Connected, but nobody has started casting yet. */
  | { t: "idle" }
  /** Live. `rung` is what the deck is actually sending right now. */
  | { t: "state"; viewers: number; rung: RungId; phase: string; game: string | null }
  | { t: "full" }
  | { t: "ended" };

export function parseCastMessage<T>(raw: unknown): T | null {
  try {
    const value = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (typeof value !== "object" || value === null) return null;
    if (typeof (value as { t?: unknown }).t !== "string") return null;
    return value as T;
  } catch {
    return null;
  }
}
