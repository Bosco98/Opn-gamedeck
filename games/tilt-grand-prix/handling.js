import { laneLimit } from "./road.js";
import { gearbox } from "./gearbox.js";
// Arcade bicycle model in the road's tangent frame. Heading is where the
// nose points, travel is the velocity direction. Both are in radians.
const limit = (x, m) => Math.max(-m, Math.min(m, x));
export function steerLock(speed) {
  return 0.055 + 0.44 / (1 + (speed / 17) ** 2);
}

export function integrateCar(c, control, geometry, dt) {
  const { curve, grade, wet } = geometry;
  const { gas, brake, turn, drift } = control;
  const speed = c.speed;
  const slip = c.heading - c.travel;
  const handbrake = drift && speed > 16;
  c.wet = wet;
  c.steer += limit(turn - c.steer, dt * (turn * c.steer < 0 ? 10 : 7));
  // Self-centering stabilizes a released stick. Countersteering is faster
  // than waiting for the rear tires to catch up after a slide.
  const lock = steerLock(speed);
  const correction = limit(c.travel * 0.52, lock * 0.88) * (1 - 0.6 * Math.abs(c.steer));
  const wheel = limit(c.steer * lock - correction, lock);
  c.wheel = wheel;
  const grip = (wet ? 0.76 : 1) * (geometry.surface ?? 1);
  const weight = brake * 0.16 - gas * 0.045;
  const frontLimit = 19.6 * grip * (1 + weight) * (1 - 0.22 * brake * brake);
  const rearLimit = 21.5 * grip * (1 - weight) * (handbrake ? 0.47 : 1);
  // Slip at each axle includes the yaw speed times its distance from the CG.
  const rate = (c.yaw * 1.43) / Math.max(speed, 7);
  const front = limit((wheel + slip - rate) * 158, frontLimit);
  const rear = limit((slip + rate) * 194, rearLimit);
  const lateral = front + rear;
  const roadRate = (curve * speed * Math.cos(c.travel)) / Math.max(0.68, 1 - curve * c.lane);
  if (speed < 7) {
    c.yaw = (speed * Math.tan(wheel)) / 2.86;
    c.heading += (c.yaw - roadRate) * dt;
    c.travel += (c.heading - c.travel) * Math.min(1, dt * 18);
  } else {
    const recovery = handbrake ? 6 : 25;
    c.yaw += ((front - rear) * 0.72 - c.yaw * 1.2 - slip * recovery) * dt;
    c.yaw = limit(c.yaw, 1.75);
    c.heading += (c.yaw - roadRate) * dt;
    c.travel += (lateral / speed - roadRate) * dt;
  }
  c.travel = limit(c.travel, 1.08);
  c.heading = c.travel + limit(c.heading - c.travel, 0.68);
  c.lateral = Math.sin(c.travel) * speed;
  c.lane += c.lateral * dt;
  c.skid = Math.abs(slip);
  c.understeer = Math.abs(front) >= frontLimit - 0.01 && Math.abs(c.travel) > 0.09;
  const torque = gearbox(c, control, dt);
  c.rail = Math.max(0, c.rail - dt);
  const boost = c.rpm < 1 ? 10 * c.boost : 0;
  const pull = (torque * gas * 14.1 * (1 - 0.27 * Math.min(1, speed / 60)) + boost) * (1 - brake);
  const drag = 1.65 + 0.00235 * speed ** 2 + grade * 9.81 + (wet ? 1.5 : 0);
  const scrub = Math.abs(lateral) * 0.041 + Math.abs(slip) * 14 + (handbrake ? 5 : 0);
  c.speed = Math.max(0, Math.min(83, speed + dt * (pull - drag - scrub - brake * 26 * grip)));
  // Slide along the rail. Resolve the normal velocity once and keep the
  // steering live. Sustained wall riding costs time through friction.
  const edge = Math.sign(c.lane);
  const boundary = laneLimit - 1.35 * Math.abs(Math.sin(c.heading));
  if (Math.abs(c.lane) > boundary) {
    c.lane = edge * boundary;
    if (c.travel * edge > 0) {
      const impact = Math.abs(c.lateral);
      if (!c.rail && impact > 4) {
        c.speed -= Math.min(c.speed * 0.13, (impact - 4) * 0.38);
        if (impact > 10) c.flash = 0.14;
      }
      c.rail = 0.24;
      c.travel = c.lateral = 0;
      c.heading = -edge * 0.012;
      c.yaw = 0;
    }
  }
  if (c.rail && Math.abs(c.lane) > laneLimit - 0.3)
    c.speed = Math.max(0, c.speed - dt * (4 + c.speed * 0.34));
  c.forward = (c.speed * Math.cos(c.travel)) / Math.max(0.68, 1 - curve * c.lane);
}
