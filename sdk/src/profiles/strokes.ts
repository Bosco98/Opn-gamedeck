// Work in calibrated pointer angles. Screen rotation and the player's grip
// have already been accounted for, so the same thresholds apply in portrait.
type Sample = { time: number; x: number; y: number };

export class ShortFlick {
  private samples: Sample[] = [];
  constructor(private axis: "vertical" | "horizontal") {}

  sample(time: number, x: number, y: number) {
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
    const vertical = this.axis === "vertical";
    for (const start of samples.slice(0, -2)) {
      const dt = time - start.time;
      if (dt < 24) continue;
      const along = vertical ? y - start.y : x - start.x;
      const cross = vertical ? x - start.x : y - start.y;
      const distance = Math.abs(along);
      if (distance < 5 || Math.abs(cross) > distance * 0.72) continue;
      const speed = (1000 * distance) / dt;
      if (speed < 76) continue;
      // An intermediate reading must show movement in the same direction.
      const progress = (vertical ? last!.y - start.y : last!.x - start.x) / along;
      if (progress < 0.12 || progress > 0.94) continue;
      samples.length = 0;
      return { power: Math.min(1, 0.43 + (speed - 76) / 240), direction: Math.sign(along) };
    }
  }
}
