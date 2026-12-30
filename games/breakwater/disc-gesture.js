// Use angles relative to the locked aim so left and right hands can mirror the same throw.
const unit = (x) => Math.max(0, Math.min(1, x));
const ready = { power: 0, lock: false, fire: false, hint: "Aim · Hold A and turn across your body" };

export function gesture() {
  let start, last, direction, end, held, released, time;
  const samples = [];
  return (dt, input, target) => {
    const p = input.pose;
    if (!input.a || input.release || input.cancel || input.alt) {
      start = undefined;
      released = input.a;
      return ready;
    }
    if (released) return { ...ready, hint: "Release A to reset" };
    if (!start) {
      start = p;
      time = direction = end = 0;
      last = undefined;
      samples.length = 0;
      held = { ...ready, lock: true, hint: "Turn across your body · Release A to cancel" };
    }
    time += dt;
    const yaw = ((p.yaw - start.yaw + 540) % 360) - 180;
    if (last && (time - last.time > 0.16 || Math.abs(yaw - last.yaw) > 40)) {
      released = true;
      return { ...ready, hint: "Release A to reset" };
    }
    if (last?.seq === p.seq) return held;
    const sample = { time, yaw, pitch: p.pitch, seq: p.seq };
    samples.push(sample);
    while (samples[0].time < time - 0.085) samples.shift();

    let drill;
    if (!direction && Math.abs(yaw) >= 8 && Math.sign(last?.yaw) === Math.sign(yaw)) {
      direction = Math.sign(yaw);
      drill = "wind";
    }
    const distance = yaw * direction;
    end = Math.max(end, distance);
    const turn = p.roll - start.roll;
    const curve = Math.sign(turn) * unit((Math.abs(turn) - 2) / 22) * 0.58;
    held = {
      lock: true,
      fire: false,
      curve,
      power: unit(Math.abs(yaw) / 24),
      hint: direction ? "Sweep back through center · Snap sideways" : held.hint,
    };
    // Require a quick horizontal finish through the initial heading. A slow
    // return to center, isolated spike, or vertical reposition must not fire.
    if (direction && distance <= 1 && last.yaw * direction > 1) {
      for (const from of samples.slice(0, -2)) {
        const span = time - from.time;
        const arc = (from.yaw - yaw) * direction;
        if (span < 0.024 || arc < 5 || Math.abs(from.pitch - p.pitch) > arc * 0.7) continue;
        const speed = arc / span;
        const progress = ((from.yaw - last.yaw) * direction) / arc;
        if (speed < 85 || progress < 0.1 || progress > 0.96) continue;
        released = true;
        return {
          ...held,
          fire: true,
          drill: "throw",
          hint: "Disc away",
          power: unit(target + (speed - 175) / 670 + (Math.min(30, end) - 15) / 110),
          spin: unit(speed / 260),
        };
      }
      direction = end = 0;
      held.hint = "Turn across your body again";
    }
    last = sample;
    return { ...held, drill };
  };
}
