import { RUNGS, rungIndex, type RungId } from "./protocol";

/**
 * Picks the cast resolution on the deck's behalf.
 *
 * Two inputs, in priority order:
 *
 * 1. **Viewer count** — a hard ceiling applied immediately. Upstream is split
 *    N ways with no media server in between, so this pre-empts congestion
 *    instead of waiting for the network to complain.
 * 2. **Encoder feedback** — `qualityLimitationReason` on each outbound video
 *    stream, sampled on a timer. Chrome reports "bandwidth" / "cpu" when the
 *    encoder is already giving up quality to keep up.
 *
 * Asymmetric hysteresis: down fast (a struggling viewer is already having a
 * bad time), up slow (so a brief clear patch can't start it oscillating).
 */

const TICK_MS = 3_000;
const DOWN_TICKS = 2; // ~6s of strain before dropping a rung
const UP_TICKS = 5; // ~15s of calm before reclaiming one

/** More viewers, less upstream each — cap the rung before anything degrades. */
function ceilingForViewers(viewers: number): number {
  if (viewers >= 4) return rungIndex("low");
  if (viewers >= 2) return rungIndex("medium");
  return rungIndex("high");
}

interface OutboundVideoStat {
  type: string;
  kind?: string;
  mediaType?: string;
  qualityLimitationReason?: string;
}

export interface AutoResolutionOptions {
  /** Live peer connections to sample. Re-read every tick — viewers come and go. */
  connections: () => RTCPeerConnection[];
  viewerCount: () => number;
  /** Fired only when the resolved rung actually changes. */
  onRung: (rung: RungId) => void;
}

export class AutoResolution {
  private timer: ReturnType<typeof setInterval> | null = null;
  private index = rungIndex("high");
  private strainedTicks = 0;
  private healthyTicks = 0;

  constructor(private readonly options: AutoResolutionOptions) {}

  get rung(): RungId {
    return RUNGS[this.index].id;
  }

  start(): void {
    if (this.timer) return;
    this.index = ceilingForViewers(this.options.viewerCount());
    this.strainedTicks = 0;
    this.healthyTicks = 0;
    this.options.onRung(this.rung);
    this.timer = setInterval(() => void this.tick(), TICK_MS);
  }

  stop(): void {
    if (!this.timer) return;
    clearInterval(this.timer);
    this.timer = null;
  }

  /**
   * A viewer joined or left. The ceiling can only ever *lower* us here —
   * reclaiming a rung after someone leaves still has to earn it through the
   * normal calm-sample path, so a viewer churning on and off can't flap us.
   */
  syncViewerCount(): void {
    if (!this.timer) return;
    const ceiling = ceilingForViewers(this.options.viewerCount());
    if (this.index > ceiling) this.settle(ceiling);
  }

  private async tick(): Promise<void> {
    const ceiling = ceilingForViewers(this.options.viewerCount());
    if (this.index > ceiling) {
      this.settle(ceiling);
      return;
    }

    const strained = await this.anyEncoderStrained();
    if (strained) {
      this.healthyTicks = 0;
      if (++this.strainedTicks >= DOWN_TICKS && this.index > 0) {
        this.settle(this.index - 1);
      }
      return;
    }

    this.strainedTicks = 0;
    if (++this.healthyTicks >= UP_TICKS && this.index < ceiling) {
      this.settle(this.index + 1);
    }
  }

  private async anyEncoderStrained(): Promise<boolean> {
    const connections = this.options.connections();
    if (connections.length === 0) return false;

    const reports = await Promise.all(
      connections.map((pc) => pc.getStats().catch(() => null)),
    );

    for (const report of reports) {
      if (!report) continue;
      let strained = false;
      report.forEach((raw) => {
        const stat = raw as OutboundVideoStat;
        if (stat.type !== "outbound-rtp") return;
        if ((stat.kind ?? stat.mediaType) !== "video") return;
        const reason = stat.qualityLimitationReason;
        if (reason === "bandwidth" || reason === "cpu") strained = true;
      });
      if (strained) return true;
    }
    return false;
  }

  /** Move to an index and reset the counters, so each rung is judged fresh. */
  private settle(index: number): void {
    if (index === this.index) return;
    this.index = index;
    this.strainedTicks = 0;
    this.healthyTicks = 0;
    this.options.onRung(this.rung);
  }
}
