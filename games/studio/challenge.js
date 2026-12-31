// Aim once at the start of the lunge. A cut during the wind-up can beat it.
export function commit(p, ball, duration, input) {
  const yaw = Math.atan2(ball.x - p.x, ball.z - p.z);
  // Only lateral intent changes the sweep. Running straight in keeps a neutral poke.
  const lateral = input ? input.x * Math.cos(yaw) - input.y * Math.sin(yaw) : 0;
  p.challenge = {
    yaw,
    sweep: Math.abs(lateral) > 0.45 ? Math.sign(lateral) : 0,
    age: 0,
    duration,
    hit: false,
    height: ball.y,
    distance: Math.hypot(ball.x - p.x, ball.z - p.z),
  };
}

export function contact(p, ball, carrier, dt, reach, exposed = true) {
  const c = p.challenge;
  if (!c) return false;
  c.age += dt;
  if (c.age >= c.duration) p.challenge = null;
  if (c.hit) return false;
  const dx = ball.x - p.x,
    dz = ball.z - p.z,
    d = Math.hypot(dx, dz);
  c.distance = d;
  c.height = ball.y;
  // Check throughout extension, including frames that cross its end.
  if (c.age < c.duration * 0.4 || c.age - dt >= c.duration * 0.59 || !exposed)
    return false;
  const forward = dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw);
  const lateral = dx * Math.cos(c.yaw) - dz * Math.sin(c.yaw);
  if (d > reach || forward < 0.56 * d || Math.abs(lateral) > 0.46) return false;
  // A torso between the challenger and the ball shields the dribble.
  const x = carrier.x - p.x,
    z = carrier.z - p.z;
  const along = (x * dx + z * dz) / Math.max(0.001, d * d);
  if (
    along > 0 &&
    along < 0.94 &&
    Math.hypot(x - dx * along, z - dz * along) < 0.36
  )
    return false;
  c.hit = true;
  return true;
}

// Brake only the inward component of a defensive approach. The player can
// still strafe at full speed or sprint through the cushion to chase a break.
export function jockey(p, owner, input, gap) {
  const dx = owner.x - p.x,
    dz = owner.z - p.z,
    d = Math.hypot(dx, dz);
  const { x, y } = input;
  if (input.xBtn || !d || d >= gap + 0.7) return [x, y];
  const toward = Math.max(0, (dx * x + dz * y) / d);
  const brake = toward * Math.min(1, (gap + 0.7 - d) / 0.7);
  return [x - (dx / d) * brake, y - (dz / d) * brake];
}
