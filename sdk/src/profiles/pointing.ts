// DeviceOrientation rotates local axes into world space in Z, X, Y order.
// Project the calibrated ray, not Euler deltas. At 90° pitch a yaw can
// appear as a change in either alpha or gamma, and both can wrap.
type Vec = [number, number, number];
const rad = Math.PI / 180;
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function basis(alpha: number, beta: number, gamma: number): Vec[] {
  const [a, b, g] = [alpha * rad, beta * rad, gamma * rad];
  const ca = Math.cos(a),
    sa = Math.sin(a),
    cb = Math.cos(b),
    sb = Math.sin(b),
    cg = Math.cos(g),
    sg = Math.sin(g);
  return [
    [ca * cg - sa * sb * sg, -sa * cb, ca * sg + sa * sb * cg],
    [sa * cg + ca * sb * sg, ca * cb, sa * sg - ca * sb * cg],
    [-cb * sg, sb, cb * cg],
  ];
}

// At Center the user points straight ahead at a comfortable grip angle.
// Save that horizontal ray in phone coordinates. This also works when the
// phone is angled halfway between a flat remote and an upright screen.
export function pointFrom(alpha: number, beta: number, gamma: number, rotation: number) {
  const [east, north] = basis(alpha, beta, gamma);
  const side: Vec = [Math.cos(rotation * rad), -Math.sin(rotation * rad), 0];
  const ex = dot(east, side),
    ny = dot(north, side);
  const length = Math.hypot(ex, ny);
  if (length < 0.15) return;
  const right = ex / length,
    forward = ny / length;
  const ray = east.map((v, i) => -forward * v + right * north[i]) as Vec;
  return (a: number, b: number, g: number) => {
    const [e, n, u] = basis(a, b, g);
    const x = dot(e, ray),
      y = dot(n, ray);
    return {
      x: Math.atan2(right * x + forward * y, right * y - forward * x) / rad,
      y: -Math.asin(Math.max(-1, Math.min(1, dot(u, ray)))) / rad,
    };
  };
}

// Roll is the elevation of the right edge. It stays independent of compass yaw.
export function rollAngle(beta: number, gamma: number, rotation: number) {
  const up = basis(0, beta, gamma)[2];
  const side: Vec = [Math.cos(rotation * rad), -Math.sin(rotation * rad), 0];
  return Math.asin(Math.max(-1, Math.min(1, -dot(up, side)))) / rad;
}

// Express gravity-free acceleration along the screen's horizontal heading,
// its horizontal perpendicular and world up, even with an inclined grip.
export function handMotion(
  beta: number,
  gamma: number,
  rotation: number,
  acceleration: DeviceMotionEventAcceleration | null,
  gravity: DeviceMotionEventAcceleration | null,
  sign: number,
) {
  const up = basis(0, beta, gamma)[2];
  const side: Vec = [Math.cos(rotation * rad), -Math.sin(rotation * rad), 0];
  const forward: Vec = [
    up[1] * side[2] - up[2] * side[1],
    up[2] * side[0] - up[0] * side[2],
    up[0] * side[1] - up[1] * side[0],
  ];
  const length = Math.max(0.2, Math.hypot(...forward));
  const read = (v: typeof gravity): Vec => [v?.x || 0, v?.y || 0, v?.z || 0];
  const a = read(acceleration);
  // Some browsers reverse both sensor vectors. Prefer a measured slide
  // sign when available. Never integrate gravity into a gesture.
  const polarity = sign || (dot(read(gravity), up) - dot(a, up) < -5 ? -1 : 1);
  const vertical = dot(a, up);
  return {
    up: polarity * vertical,
    forward: (polarity * dot(a, forward)) / length,
    side: (polarity * (dot(a, side) - vertical * dot(up, side))) / length,
  };
}
