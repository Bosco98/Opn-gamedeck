// Local crash response for the new single-body skier. The race still handles
// impact detection, the two-second penalty, checkpoint recovery and ice.
export function beginTumble(r) {
  return { spin: Math.min(840, r.impact * 25) };
}
export function stepTumble(r, state, terrain) {
  r.spin += state.spin / 60;
  state.spin *= 0.98;
  if (r.s >= terrain.length) return;
  r.v *= 0.965;
  r.vx *= 0.94;
  r.s += r.v / 60;
  r.x += r.vx / 60;
  const ground = terrain.height(r.x, r.s);
  r.vy -= 9.81 / 60;
  r.y = Math.max(ground, r.y + r.vy / 60);
  r.air = r.y - ground;
  if (!r.air) r.vy = Math.max(0, -r.vy * 0.18);
}
