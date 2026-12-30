// Wheel speed at the limiter in each ratio, in metres per second.
const limits = [17, 28, 40, 53, 66, 83];
export function shift(c, dir) {
  const next = c.gear + Math.sign(dir);
  if (!dir || next < 1 || next > limits.length || c.shiftTime > 0) return false;
  if (c.speed > limits[next - 1] * 1.03) {
    c.rejected = 0.45;
    return false;
  }
  c.perfect = dir > 0 && c.rpm >= 0.84 && c.rpm <= 0.97;
  c.shiftTime = c.perfect ? 0.064 : 0.158;
  c.gear = next;
  c.rejected = 0;
  return true;
}
export function gearbox(c, input, dt) {
  c.shiftTime = Math.max(0, c.shiftTime - dt);
  c.rejected = Math.max(0, c.rejected - dt);
  if (input.shift) shift(c, input.shift);
  else if (!input.manual) {
    if (c.speed >= limits[c.gear - 1] * 0.94) shift(c, 1);
    else if (c.gear > 1 && c.speed < limits[c.gear - 2] * 0.77) shift(c, -1);
  }
  c.rpm = Math.min(1, Math.max(0.16, c.speed / limits[c.gear - 1]));
  if (c.shiftTime > 0 || c.rpm >= 1) return 0;
  return (
    [1, 0.98, 0.94, 0.9, 0.88, 0.82][c.gear - 1] *
    (c.gear === 1 ? 1 : 0.4 + 0.6 * Math.min(1, c.rpm / 0.64))
  );
}

// A blue pad and a drift exit are free bursts. The button spends only
// while held, with a short lockout on the kick to prevent tap-spamming.
export function nitro(c, input, dt) {
  c.kick = Math.max(0, c.kick - dt);
  c.lock = Math.max(0, c.lock - dt);
  const held =
    input.boost &&
    !c.recover &&
    c.speed > 4 &&
    !input.brake &&
    c.charge > 0 &&
    (c.burning || c.charge >= 10);
  if (held) {
    if (!c.burning && !c.lock) {
      c.kick = 0.3;
      c.lock = 1.25;
      c.charge -= 7;
    }
    c.charge = Math.max(0, c.charge - dt * 34);
  }
  c.burning = !!held;
  c.boost = Math.max(c.burst, held ? dt : 0);
}
