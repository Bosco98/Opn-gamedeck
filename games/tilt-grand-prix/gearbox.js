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

// Pads and drift exits store a burst. Spend it only with clear road ahead.
// The normalized boost also drives the camera, so neither snaps on release.
export function nitro(c, input, dt, clear) {
  c.lock = Math.max(0, c.lock - dt);
  const ready =
    clear &&
    !c.rail &&
    !c.contact &&
    !input.drift &&
    !input.brake &&
    input.gas > 0.55 &&
    c.speed > 14 &&
    Math.abs(c.travel) < 0.12 &&
    Math.abs(c.steer) < 0.55;
  if (ready && !c.lock && !c.burst && c.charge >= 75) {
    c.burst = 1.2;
    c.charge -= 50;
  }
  const burning = ready && !c.lock && c.burst > 0;
  if (burning) c.burst = Math.max(0, c.burst - dt);
  if (c.burning && !burning) c.lock = c.burst ? 0.55 : 1.4;
  c.burning = burning;
  c.boost = burning ? Math.min(1, c.boost + dt * 2.5) : Math.max(0, c.boost - dt * 7);
  if (input.brake || !input.gas) c.boost = 0;
}
