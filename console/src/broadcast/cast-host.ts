import { Peer } from "peerjs";
import type { DataConnection, MediaConnection } from "peerjs";
import type { Unsubscribe } from "@bosco98/opencontrol-sdk";
import { AutoResolution } from "./auto-resolution";
import {
  CAPTURE_FPS,
  CAPTURE_RUNG,
  MAX_VIEWERS,
  castPeerId,
  parseCastMessage,
  rungById,
  rungIndex,
  RUNGS,
  type CastMessage,
  type RungId,
  type RungSetting,
  type WatchMessage,
} from "./protocol";

/**
 * The deck's spectator cast: one screen capture fanned out to a handful of
 * watch pages over a second PeerJS peer.
 *
 * Deliberately separate from `DeckSession` — spectators never occupy player
 * slots, and the cast can start, stop or fail without the room noticing.
 *
 * Spectators announce themselves on a data connection and the deck calls
 * *back* with the stream: PeerJS's `peer.call()` needs a local stream, which a
 * receive-only viewer doesn't have, so host-initiated avoids faking one and
 * leaves us a control channel for viewer count and per-viewer quality.
 */

export type CastStatus = "idle" | "starting" | "live";

export interface CastState {
  status: CastStatus;
  viewers: number;
  /** What the host picked. */
  setting: RungSetting;
  /** What's actually going out right now (differs from `setting` under Auto). */
  rung: RungId;
  /** The host shared a whole screen/window rather than just this tab. */
  wholeScreen: boolean;
  error: string | null;
}

/** Deck state the watch page shows alongside the video. */
export interface CastContext {
  phase: string;
  game: string | null;
}

interface Viewer {
  conn: DataConnection;
  call: MediaConnection | null;
  /** This viewer asked for one rung below what everyone else is getting. */
  downscale: boolean;
}

export class CastHost {
  private peer: Peer | null = null;
  private stream: MediaStream | null = null;
  private videoTrack: MediaStreamTrack | null = null;
  private readonly viewers = new Map<string, Viewer>();
  private readonly listeners = new Set<() => void>();
  private readonly auto: AutoResolution;

  private status: CastStatus = "idle";
  private setting: RungSetting = "auto";
  private activeRung: RungId = "high";
  private wholeScreen = false;
  private error: string | null = null;

  /** Screen capture is desktop-only — no mobile browser implements it. */
  static supported(): boolean {
    return typeof navigator !== "undefined" && !!navigator.mediaDevices?.getDisplayMedia;
  }

  constructor(
    private readonly room: string,
    private readonly context: () => CastContext,
  ) {
    this.auto = new AutoResolution({
      connections: () =>
        [...this.viewers.values()]
          .map((viewer) => viewer.call?.peerConnection)
          .filter((pc): pc is RTCPeerConnection => !!pc),
      viewerCount: () => this.viewers.size,
      onRung: (rung) => {
        this.activeRung = rung;
        void this.applyCaptureRung();
        this.emit();
      },
    });
  }

  get state(): CastState {
    return {
      status: this.status,
      viewers: this.viewers.size,
      setting: this.setting,
      rung: this.activeRung,
      wholeScreen: this.wholeScreen,
      error: this.error,
    };
  }

  onChange(listener: () => void): Unsubscribe {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** The URL a spectator opens. Mirrors `DeckSession.joinUrl`. */
  get watchUrl(): string {
    const url = new URL("watch.html", location.href);
    url.searchParams.set("room", this.room);
    return url.toString();
  }

  /**
   * Must be called straight from a user gesture — `getDisplayMedia` refuses
   * otherwise, and the gesture doesn't survive an intervening `await`.
   */
  async start(): Promise<void> {
    if (this.status !== "idle") return;
    this.error = null;
    this.status = "starting";
    this.emit();

    try {
      const stream = await startCapture();
      this.adoptStream(stream);
      await this.openPeer();

      this.status = "live";
      this.activeRung = this.setting === "auto" ? this.activeRung : this.setting;
      if (this.setting === "auto") this.auto.start();
      await this.applyCaptureRung();
      this.emit();
    } catch (err) {
      this.teardown();
      this.status = "idle";
      this.error = startErrorText(err);
      this.emit();
    }
  }

  stop(): void {
    if (this.status === "idle") return;
    this.send({ t: "ended" });
    this.teardown();
    this.status = "idle";
    this.emit();
  }

  /** Pin a rung, or hand control back to the auto loop. */
  setRung(setting: RungSetting): void {
    this.setting = setting;
    if (setting === "auto") {
      if (this.status === "live") this.auto.start();
    } else {
      this.auto.stop();
      this.activeRung = setting;
      void this.applyCaptureRung();
    }
    this.emit();
  }

  /** ConsoleApp calls this when the deck changes phase or swaps cartridge. */
  notifyContext(): void {
    if (this.status === "live") this.broadcastState();
  }

  /* ---------------- capture ---------------- */

  private adoptStream(stream: MediaStream): void {
    this.stream = stream;
    const [track] = stream.getVideoTracks();
    this.videoTrack = track ?? null;
    if (!track) throw new Error("no-video-track");

    // Tells the encoder to protect motion over detail — right call for games,
    // and it pairs with degradationPreference: "maintain-framerate" below.
    track.contentHint = "motion";

    // If they picked a whole screen or another window, everything on it is
    // going out. Surface that loudly rather than letting them find out later.
    const surface = (track.getSettings() as { displaySurface?: string }).displaySurface;
    this.wholeScreen = surface !== undefined && surface !== "browser";

    // The host hitting Chrome's own "Stop sharing" bar ends the track.
    track.addEventListener("ended", () => this.stop());
  }

  /**
   * Push the active rung into the capture track. Downscaling at the source is
   * the cheap lever — it cuts the deck's own encode cost, and the deck is also
   * busy running the game. Firefox is inconsistent about honouring this on
   * display tracks, so failure just falls through to per-sender scaling, which
   * viewers can't tell apart.
   */
  private async applyCaptureRung(): Promise<void> {
    const track = this.videoTrack;
    if (track) {
      const rung = rungById(this.activeRung);
      try {
        await track.applyConstraints({
          width: { max: rung.width },
          height: { max: rung.height },
          frameRate: { max: CAPTURE_FPS },
        });
      } catch {
        /* per-sender scaling below still gets viewers the right resolution */
      }
    }
    for (const viewer of this.viewers.values()) void this.applyEncoding(viewer);
  }

  /**
   * `scaleResolutionDownBy` is relative to whatever the track currently
   * carries, so read the real width back rather than assuming the constraint
   * landed. Covers both branches above with one calculation.
   */
  private async applyEncoding(viewer: Viewer): Promise<void> {
    const pc = viewer.call?.peerConnection;
    if (!pc) return;
    const sender = pc.getSenders().find((s) => s.track?.kind === "video");
    if (!sender) return;

    const target = this.targetRung(viewer);
    const trackWidth = this.videoTrack?.getSettings().width ?? CAPTURE_RUNG.width;

    const params = sender.getParameters();
    if (!params.encodings?.length) params.encodings = [{}];
    params.degradationPreference = "maintain-framerate";
    params.encodings[0].maxBitrate = target.maxBitrate;
    params.encodings[0].scaleResolutionDownBy = Math.max(1, trackWidth / target.width);

    try {
      await sender.setParameters(params);
    } catch (err) {
      console.warn("cast: could not apply encoding", err);
    }
  }

  /** Data-saver viewers sit one rung below the room, floored at the cheapest. */
  private targetRung(viewer: Viewer) {
    const index = rungIndex(this.activeRung);
    return RUNGS[viewer.downscale ? Math.max(0, index - 1) : index];
  }

  /* ---------------- signalling ---------------- */

  private openPeer(): Promise<void> {
    return new Promise((resolve, reject) => {
      const peer = new Peer(castPeerId(this.room));
      this.peer = peer;
      let settled = false;

      peer.on("open", () => {
        if (settled) return;
        settled = true;
        peer.on("connection", (conn) => this.handleConnection(conn));
        resolve();
      });

      peer.on("error", (err: Error & { type?: string }) => {
        if (settled) return; // later errors are per-connection, not fatal
        settled = true;
        peer.destroy();
        this.peer = null;
        reject(err);
      });
    });
  }

  private handleConnection(conn: DataConnection): void {
    conn.on("data", (raw) => {
      const message = parseCastMessage<WatchMessage>(raw);
      if (!message) return;
      if (message.t === "watch") this.admit(conn);
      else if (message.t === "downscale") this.setDownscale(conn.peer, message.on);
    });

    conn.on("close", () => this.drop(conn.peer));
    conn.on("error", () => this.drop(conn.peer));
  }

  private admit(conn: DataConnection): void {
    if (this.viewers.has(conn.peer)) return;

    if (!this.stream || this.status !== "live") {
      sendTo(conn, { t: "idle" });
      return;
    }
    if (this.viewers.size >= MAX_VIEWERS) {
      sendTo(conn, { t: "full" });
      setTimeout(() => conn.close(), 250); // let the frame flush first
      return;
    }

    const viewer: Viewer = { conn, call: null, downscale: false };
    this.viewers.set(conn.peer, viewer);

    const call = this.peer?.call(conn.peer, this.stream);
    if (call) {
      viewer.call = call;
      call.on("close", () => this.drop(conn.peer));
      // Encoding parameters only exist once the sender does; a tick after the
      // call is created is enough, and applyCaptureRung re-applies later anyway.
      setTimeout(() => void this.applyEncoding(viewer), 500);
    }

    this.auto.syncViewerCount();
    this.broadcastState();
    this.emit();
  }

  private setDownscale(peerId: string, on: boolean): void {
    const viewer = this.viewers.get(peerId);
    if (!viewer || viewer.downscale === on) return;
    viewer.downscale = on;
    void this.applyEncoding(viewer);
  }

  private drop(peerId: string): void {
    const viewer = this.viewers.get(peerId);
    if (!viewer) return;
    this.viewers.delete(peerId);
    viewer.call?.close();
    viewer.conn.close();
    this.auto.syncViewerCount();
    this.broadcastState();
    this.emit();
  }

  private broadcastState(): void {
    const { phase, game } = this.context();
    this.send({ t: "state", viewers: this.viewers.size, rung: this.activeRung, phase, game });
  }

  private send(message: CastMessage): void {
    for (const viewer of this.viewers.values()) sendTo(viewer.conn, message);
  }

  /* ---------------- teardown ---------------- */

  private teardown(): void {
    this.auto.stop();
    for (const viewer of this.viewers.values()) {
      viewer.call?.close();
      viewer.conn.close();
    }
    this.viewers.clear();
    this.peer?.destroy();
    this.peer = null;
    for (const track of this.stream?.getTracks() ?? []) track.stop();
    this.stream = null;
    this.videoTrack = null;
    this.wholeScreen = false;
  }

  private emit(): void {
    for (const listener of [...this.listeners]) listener();
  }
}

function sendTo(conn: DataConnection, message: CastMessage): void {
  try {
    if (conn.open) conn.send(JSON.stringify(message));
  } catch {
    /* connection died mid-send; the close handler will clean it up */
  }
}

function baseCaptureOptions(): DisplayMediaStreamOptions {
  return {
    video: {
      width: { ideal: CAPTURE_RUNG.width },
      height: { ideal: CAPTURE_RUNG.height },
      frameRate: { ideal: CAPTURE_FPS, max: CAPTURE_FPS },
    },
    audio: true,
  };
}

/**
 * Chrome defaults `selfBrowserSurface` to "exclude", which hides the deck's own
 * tab from the picker — the one tab anyone actually wants to cast. So ask for
 * the current tab explicitly: `preferCurrentTab` collapses the picker into a
 * single "Share this tab?" confirm. (The confirm itself can't be skipped —
 * every browser requires a user grant before handing over pixels.)
 *
 * Both hints are Chromium-only and neither is in the Screen Capture spec, so
 * `startCapture` falls back to the plain options if a browser rejects them.
 * Firefox and Safari just ignore the unknown members and show their normal
 * picker, which is why the lobby keeps its whole-screen notice.
 */
function preferredCaptureOptions(): DisplayMediaStreamOptions {
  return {
    ...baseCaptureOptions(),
    preferCurrentTab: true,
    selfBrowserSurface: "include",
  } as DisplayMediaStreamOptions;
}

/**
 * A TypeError here means the browser rejected the option dictionary itself
 * (unknown or contradictory members) rather than the user declining, so it's
 * safe — and worth it — to retry once without the hints. Any other rejection is
 * the user's answer and must not trigger a second prompt.
 */
async function startCapture(): Promise<MediaStream> {
  try {
    return await navigator.mediaDevices.getDisplayMedia(preferredCaptureOptions());
  } catch (err) {
    if (!(err instanceof TypeError)) throw err;
    return await navigator.mediaDevices.getDisplayMedia(baseCaptureOptions());
  }
}

function startErrorText(err: unknown): string {
  const name = err instanceof Error ? err.name : "";
  const type = (err as { type?: string })?.type;
  if (name === "NotAllowedError") return "Screen sharing was dismissed";
  if (name === "NotFoundError") return "No screen available to share";
  if (type === "unavailable-id") return "A cast for this room is still closing — try again";
  return "Couldn't start casting — check your connection and try again";
}
