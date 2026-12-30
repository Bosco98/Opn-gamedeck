// Measure a swing relative to the address angle, independent of the loft
// selected by the player. A held pose must never count as a second sample.
const unit = (x) => Math.min(1, Math.max(0, x));

export function gesture() {
  let address, peak, samples, armed, age, duration, sampleAge, seq, blocked;
  const ready = { lock: false, power: 0, fire: false, hint: "Aim · Hold A and tip back" };
  const retry = { ...ready, hint: "Release A to reset" };
  return (dt, input, target) => {
    const p = input.pose;
    if (!input.a || input.cancel || input.alt || input.release) {
      address = undefined;
      blocked = input.a;
      return blocked ? retry : ready;
    }
    if (blocked) return retry;
    if (!address) {
      address = p;
      peak = age = duration = samples = sampleAge = 0;
      armed = false;
      seq = p.seq;
    }

    age += dt;
    duration += dt;
    sampleAge += dt;
    const fresh = seq !== p.seq;
    if (sampleAge > 0.22 || duration > 6) {
      blocked = true;
      return retry;
    }
    if (fresh) {
      seq = p.seq;
      sampleAge = 0;
    }
    const back = address.pitch - p.pitch;
    const club = unit(back / 32);
    // Require consecutive readings before accepting an upswing.
    if (fresh && !armed) {
      samples = back >= 4 ? samples + 1 : 0;
      if (!samples) peak = 0;
    }
    peak = Math.max(back, peak);
    const drill = !armed && samples >= 2 && peak >= 7 ? "back" : undefined;
    if (drill) armed = true;
    // A typical 20° backswing at practice pace carries to the guide.
    const power = unit(target + (peak - 20) * 0.031);
    const result = { lock: true, power, club, drill, fire: false };
    if (!armed) return { ...result, hint: "Tip back a little farther" };
    if (back >= peak - 1) age = 0;

    if (fresh && back <= -2) {
      blocked = true;
      const speed = (peak - back) / Math.max(dt, age);
      if (speed < 52) return retry;
      const twist = p.roll - address.roll;
      const curve = Math.sign(twist) * unit((Math.abs(twist) - 4) / 22) * 0.52;
      return {
        ...result,
        fire: true,
        power: unit(power + 0.18 * (unit((speed - 60) / 180) - 0.5)),
        drill: "strike",
        curve,
        hint: "Follow through",
      };
    }
    return { ...result, hint: "Swing forward through level · Roll to curve" };
  };
}
