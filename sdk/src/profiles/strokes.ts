// Work in calibrated pointer angles. Screen rotation and the player's grip
// have already been accounted for, so the same thresholds apply in portrait.
export type StrokeKind = "vertical" | "horizontal" | "underarm" | "paddle";

type Sample = { time: number; x: number; y: number };

export class ShortFlick {
  private samples: Sample[] = [];
  private origin?: { y: number; roll: number };
  dipped = false;
  constructor(private axis: StrokeKind) {}

  sample(time: number, x: number, y: number, roll = 0) {
    // The low point of the backswing arms an underarm delivery. Only
    // the rising part of the arc can release the ball.
    this.origin ??= { y, roll };
    if (this.axis === "underarm" && !this.dipped) {
      if (y - this.origin.y < 4) return;
      this.dipped = true;
    }
    const samples = this.samples;
    const last = samples[samples.length - 1];
    if (
      last &&
      (time <= last.time || time - last.time > 100 || Math.hypot(x - last.x, y - last.y) > 45)
    ) {
      samples.length = 0;
    }
    samples.push({ time, x, y });
    while (samples.length && time - samples[0].time > 115) samples.shift();
    // Allow a short, deliberate wrist snap in either direction. Reject a
    // single noisy sample, diagonal repositioning and slow aim adjustments.
    if (samples.length < 3) return;
    const vertical = this.axis === "vertical" || this.axis === "underarm";
    for (const start of samples.slice(0, -2)) {
      const dt = time - start.time;
      if (dt < 24) continue;
      const along = vertical ? y - start.y : x - start.x;
      const cross = vertical ? x - start.x : y - start.y;
      const distance = Math.abs(along);
      if (this.axis === "underarm" && along >= 0) continue;
      // Twisting through an underarm release can also change yaw.
      const turn = roll - this.origin.roll;
      const tolerance =
        this.axis === "paddle" ? 1.15 : this.axis === "underarm" && Math.abs(turn) > 3 ? 2 : 0.72;
      if (distance < 5 || Math.abs(cross) > distance * tolerance) continue;
      const speed = (1000 * distance) / dt;
      const threshold = this.axis === "underarm" ? 55 : 76;
      if (speed < threshold) continue;
      // An intermediate reading must show movement in the same direction.
      const progress = (vertical ? last!.y - start.y : last!.x - start.x) / along;
      if (progress < 0.12 || progress > 0.94) continue;
      samples.length = 0;
      const hook = (Math.sign(turn) * Math.max(0, Math.abs(turn) - 2)) / 16;
      const spin = this.axis === "underarm" ? hook : this.axis === "paddle" ? -cross / distance : 0;
      return {
        power: Math.min(1, 0.43 + (speed - threshold) / 240),
        direction: Math.sign(along),
        spin: Math.max(-1, Math.min(1, spin)),
      };
    }
  }
}
