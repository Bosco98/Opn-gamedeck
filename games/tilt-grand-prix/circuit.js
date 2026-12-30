import { CatmullRomCurve3, Vector3 } from "three";

const path = new CatmullRomCurve3(
  [
    [168, 4, 0],
    [135, 9, -114],
    [37, 6, -148],
    [-46, 3, -124],
    [-139, 6, -154],
    [-192, 14, -85],
    [-171, 10, -18],
    [-107, 5, 55],
    [-104, 4, 133],
    [-44, 6, 172],
    [57, 16, 144],
    [164, 5, 102],
  ].map((p) => new Vector3(...p)),
  true,
);
path.arcLengthDivisions = 2000;
export const length = path.getLength();
export const mod = (x) => ((x % length) + length) % length;
export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const samples = path.getSpacedPoints(1600);
function position(s) {
  const t = (mod(s) * 1600) / length,
    i = Math.floor(t);
  return samples[i].clone().lerp(samples[i + 1], t - i);
}
export function track(s, lane = 0, y = 0) {
  const dir = position(s + 1)
    .sub(position(s - 1))
    .normalize();
  const right = new Vector3(-dir.z, 0, dir.x).normalize();
  const p = position(s).addScaledVector(right, lane);
  p.y += y;
  return { p, dir, right };
}
export function bend(s) {
  return (
    track(s + 4)
      .dir.sub(track(s - 4).dir)
      .dot(track(s).right) / 8
  );
}
export const pads = [
  [75, -2],
  [242, 2.4],
  [365, -3.2],
  [570, 2],
  [695, -2],
  [849, -3.1],
  [997, 2.6],
];
export const laps = 2;
export function grid() {
  return [-1.9, 1.9, -2, 2, -2, 2].map((lane, id) => ({
    id,
    lane,
    distance: Math.floor(id / 2) * 8,
    speed: 0,
    steer: 0,
    charge: 60,
    boost: 0,
    flash: 0,
    contact: 0,
    pass: 0,
    passed: new Set(),
    slip: false,
    pad: -1,
    finish: 0,
  }));
}

export function step(cars, inputs, time, dt) {
  const previous = cars.map((c) => c.distance);
  for (const c of cars) {
    c.contact = Math.max(0, c.contact - dt);
    c.pass = Math.max(0, c.pass - dt);
    const curve = bend(c.distance),
      input = inputs[c.id];
    const manual = input && !c.finish;
    if (manual) {
      c.steer += (input.turn - c.steer) * Math.min(1, dt * 9);
      if (input.boost && c.charge >= 15 && c.boost <= 0 && c.speed > 5) {
        c.boost = Math.min(1.8, c.charge / 30);
        c.charge -= c.boost * 30;
      }
      c.slip = cars.some(
        (o) =>
          o.distance - c.distance > 4 && o.distance - c.distance < 27 && Math.abs(o.lane - c.lane) < 1.9,
      );
      c.charge = Math.min(100, c.charge + dt * (c.slip ? 22 : 2));
      const top = c.boost > 0 ? 72 : 54;
      c.speed = clamp(
        c.speed +
          dt * (input.gas * (c.boost > 0 ? 39 : 18) - input.brake * 37 - 4 - 10 * (c.speed / top) ** 3),
        0,
        74,
      );
      if (c.speed > top) c.speed = Math.max(top, c.speed - 12 * dt);
      c.lane +=
        dt * (c.steer * Math.min(c.speed * 0.65, 11) - clamp(curve * c.speed ** 2 * 0.123, -7.6, 7.6));
      if (Math.abs(c.lane) > 5.25) {
        c.speed = Math.max(0, c.speed - dt * (c.speed > 24 ? 33 : 8));
        c.boost = 0;
        c.flash = 0.12;
      }
      c.lane = clamp(c.lane, -6, 6);
      for (const [i, [s, x]] of pads.entries()) {
        if (Math.abs(s - mod(c.distance)) < 4 && Math.abs(x - c.lane) < 2 && c.pad !== i) {
          c.pad = i;
          c.charge = Math.min(100, c.charge + 35);
          c.boost = Math.max(c.boost, 1.25);
        }
      }
      if (c.pad >= 0 && Math.abs(pads[c.pad][0] - mod(c.distance)) > 6) c.pad = -1;
    } else {
      const target = clamp(41 + c.id * 3.1 - 380 * Math.abs(bend(c.distance + 20)), 30, 56);
      c.speed += clamp(target - c.speed, -16 * dt, (10 + c.id * 0.68) * dt);
      const lane =
        (c.id % 2 ? 1 : -1) * (3 - clamp((c.distance - 90) / 90, 0, 1)) +
        0.72 * Math.sin(c.distance / 38 + c.id) -
        clamp(curve * 85, -1.2, 1.2);
      c.steer = clamp((lane - c.lane) * 0.17, -0.35, 0.35);
      c.lane += dt * c.steer * 9;
    }
    c.flash = Math.max(0, c.flash - dt);
    c.boost = Math.max(0, c.boost - dt);
    c.distance += c.speed * dt;
    if (!c.finish && c.distance >= laps * length) c.finish = time;
  }
  for (const c of cars)
    for (const o of cars) {
      if (c === o || c.finish || o.finish) continue;
      const gap = mod(o.distance - c.distance);
      if (gap >= 4.67 || Math.abs(o.lane - c.lane) >= 2.3) continue;
      // A glancing hit rubs doors. Only a square rear impact stalls the chase.
      if (gap > 2.8 && c.speed > o.speed && Math.abs(o.lane - c.lane) < 1.45) {
        c.speed = Math.max(0, o.speed - 1);
        o.speed += 2;
        c.flash = 0.17;
      }
      c.contact = o.contact = 0.7;
      const push = (2.3 - Math.abs(o.lane - c.lane)) * 0.51 * (o.lane < c.lane ? -1 : 1);
      o.lane = clamp(o.lane + push, -5.8, 5.8);
      c.lane = clamp(c.lane - push, -5.8, 5.8);
    }
  // Credit each rival once per lap, only on a clean, close crossing.
  for (const c of cars) {
    if (!inputs[c.id] || c.finish || c.contact || c.flash) continue;
    for (const o of cars) {
      if (o.finish || previous[c.id] >= previous[o.id] || c.distance < o.distance) continue;
      const key = Math.floor(c.distance / length) * cars.length + o.id;
      if (Math.abs(c.lane - o.lane) > 4.5 || c.passed.has(key)) continue;
      c.passed.add(key);
      c.charge = Math.min(100, c.charge + 15);
      c.pass = 0.85;
    }
  }
}
export function rank(c, cars) {
  return (
    1 +
    cars.filter((other) => {
      if (c.finish !== other.finish) return other.finish && (!c.finish || other.finish < c.finish);
      if (!c.finish && c.distance !== other.distance) return other.distance > c.distance;
      return other.id < c.id;
    }).length
  );
}
