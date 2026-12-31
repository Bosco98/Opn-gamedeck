import { clamp, sign } from "./street.js";

// Critically damped motion keeps velocity continuous through a change of
// possession. Limit the tracking error so a long pass cannot whip the camera.
function trackingAxis(rate, limit) {
  let value, velocity = 0;
  return (target, dt) => {
    if (value === undefined) value = target;
    const offset = clamp(value - target, -limit, limit);
    const decay = Math.exp(-rate * dt);
    const travel = (velocity + rate * offset) * dt;
    value += (offset + travel) * decay - offset;
    velocity = (velocity - rate * travel) * decay;
    return value;
  };
}

// A moving sideline camera leads the dribbler and widens to show the receiver.
export function director(camera, players) {
  const pan = trackingAxis(8.5, 2.6),
    track = trackingAxis(7, 1.2),
    widenView = trackingAxis(6, 1.5),
    rise = trackingAxis(9, 0.8);
  return (s, dt) => {
    const f = s.flight,
      p = s.owner,
      k = sign(p.team);
    const shot = f?.kind === "shot",
      pass = f?.kind === "pass";
    const far = shot || pass;
    const target = far ? f.target : p;
    let center = far
      ? s.ball.x * 0.65 + target.x * 0.35
      : p.x + k * 2.48 + p.vx * 0.08;
    let depth = far ? s.ball.z : p.z;
    if (f?.kind === "loose" || f?.kind === "net") {
      center = s.ball.x;
      depth = s.ball.z;
    }
    if (s.tip) center = 0;
    let spread = 0;
    // Keep both human-controlled players in the shot during a fast break.
    for (let t = 0; t < players; t++) {
      const q = s.control[t];
      const dx = q.x - center;
      if (Math.abs(dx) > 4.7) {
        center += Math.sign(dx) * (Math.abs(dx) - 4.7) * 0.47;
        spread = Math.max(spread, (Math.abs(dx) - 4.7) * 0.8);
      }
    }
    const x = pan(clamp(center, -6.5, 6.5), dt);
    const z = track(depth * 0.46, dt);
    const lift = s.tip ? 0.23 : shot ? Math.max(0, (s.ball.y - 2.9) * 0.68) : 0;
    const up = rise(lift, dt);
    const widen = Math.max(
      spread,
      far ? Math.min(3, Math.abs(s.ball.x - target.x) * 0.37) : 0,
    );
    const reach = widenView(widen, dt);
    const zoom = Math.max(1, 1.58 / camera.aspect);
    camera.fov = 32;
    camera.position.set(
      x * 0.58,
      (6.37 + reach * 0.4) * zoom + up,
      (14.3 + reach) * zoom + z,
    );
    camera.lookAt(x, 1.13 + up, z);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  };
}
