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
