import { laneLimit } from "./road.js";
import { nitro } from "./gearbox.js";
import { integrateCar, steerLock } from "./handling.js";
import { onWater } from "./drainage.js";
import { CatmullRomCurve3, Vector3 } from "three";

export const routes = [
  {
    name: "Lake Alta",
    surface: "Dusk · Lakeside sweepers",
    points: [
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
    ],
  },
  {
    name: "Frostline Pass",
    surface: "Snow · Climb and hairpins",
    points: [
      [206, 6, 20],
      [205, 14, -94],
      [156, 23, -174],
      [76, 30, -181],
      [23, 39, -131],
      [31, 45, -74],
      [94, 49, -46],
      [107, 52, 8],
      [61, 55, 33],
      [-6, 59, 12],
      [-55, 62, -71],
      [-62, 65, -157],
      [-119, 61, -205],
      [-203, 53, -175],
      [-216, 46, -104],
      [-156, 39, -24],
      [-158, 34, 58],
      [-196, 30, 115],
      [-158, 26, 176],
      [-59, 21, 184],
      [7, 15, 118],
      [63, 11, 105],
      [141, 6, 148],
      [202, 4, 109],
    ],
  },
  {
    name: "Port Meridian",
    surface: "Night · Docks and chicanes",
    points: [
      [219, 3, 42],
      [219, 3, -125],
      [191, 3, -191],
      [92, 4, -198],
      [43, 5, -154],
      [-21, 6, -160],
      [-77, 5, -199],
      [-193, 3, -190],
      [-223, 3, -129],
      [-220, 3, 51],
      [-179, 3, 92],
      [-121, 4, 76],
      [-76, 7, 1],
      [-18, 11, -29],
      [40, 14, 5],
      [31, 12, 70],
      [-44, 7, 112],
      [-44, 4, 173],
      [27, 3, 200],
      [135, 3, 191],
      [205, 3, 150],
    ],
  },
];
export let length, pads, routeIndex;
let samples;
const routePads = [
  [
    [75, -2],
    [242, 2.4],
    [365, -3.2],
    [570, 2],
    [695, -2],
    [849, -3.1],
    [997, 2.6],
  ],
  [
    [0.044, 2.8],
    [0.194, -1.3],
    [0.29, -2.6],
    [0.415, 1.9],
    [0.536, -1.8],
    [0.716, 3],
    [0.878, -2],
  ],
  [
    [0.066, 2.9],
    [0.171, -2],
    [0.308, -3],
    [0.403, 2.4],
    [0.5, -2.2],
    [0.685, 2.6],
    [0.802, -3],
    [0.933, 2],
  ],
];
export function selectRoute(index) {
  routeIndex = index;
  const path = new CatmullRomCurve3(
    routes[index].points.map((p) => new Vector3(...p)),
    true,
  );
  path.arcLengthDivisions = 3000;
  length = path.getLength();
  samples = path.getSpacedPoints(1600);
  pads = routePads[index].map(([s, x]) => [index === 0 ? s : s * length, x]);
}
selectRoute(0);
export const mod = (x) => ((x % length) + length) % length;
export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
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
export const laps = 2;
export function grid() {
  return [-2.6, 2.6, -3.4, 3.4, -2.4, 2.4].map((lane, id) => ({
    id,
    lane,
    distance: Math.floor(id / 2) * 12,
    speed: 0,
    steer: 0,
    charge: 60,
    boost: 0,
    burst: 0,
    lock: 0,
    burning: false,
    gear: 1,
    rpm: 0.16,
    shiftTime: 0,
    rejected: 0,

    flash: 0,
    rail: 0,
    contact: 0,
    pass: 0,
    passed: new Set(),
    slip: false,
    pad: -1,
    finish: 0,
    out: 0,
    lateral: 0,
    yaw: 0,
    heading: 0,
    travel: 0,
    wheel: 0,
    skid: 0,
    forward: 0,
    slide: 0,
    nextSlide: 0,
    drifting: false,
    banks: 0,
    bank: 0,
    committed: 0,
    targetLane: lane,
    launches: false,
    splits: [],
    lapTimes: [],
    sector: 0,
    sectorNotice: 0,
    lapStart: 0,
    bestLap: 0,
    personal: [],
  }));
}

// Rivals look for a clear passing lane before committing. Hold that line
// long enough to draw alongside, even when the car ahead starts to turn.
function rival(c, cars, curve, dt) {
  const ahead = bend(c.distance + 22);
  let nearest,
    gap = 28;
  for (const o of cars) {
    if (o === c || o.out || o.finish) continue;
    const d = mod(o.distance - c.distance);
    if (d > 0 && d < gap && Math.abs(c.lane - o.lane) < 2.6) {
      gap = d;
      nearest = o;
    }
  }
  c.committed = Math.max(0, c.committed - dt);
  const attacking = nearest && gap < 22 && c.speed > nearest.speed - 1;
  if (!c.committed && attacking) {
    const choices = [nearest.lane - 3.6, nearest.lane + 3.6].filter(
      (x) =>
        Math.abs(x) < laneLimit - 1 &&
        !cars.some(
          (o) =>
            o !== c &&
            !o.out &&
            !o.finish &&
            Math.abs(mod(o.distance - c.distance + length / 2) - length / 2) < 16 &&
            Math.abs(o.lane - x) < 2.95,
        ),
    );
    if (choices.length) {
      c.targetLane = choices.sort((a, b) => Math.abs(a) - Math.abs(b))[0];
      c.committed = 1.45;
    }
  }
  c.slip = !!nearest && gap > 4 && Math.abs(nearest.lane - c.lane) < 1.9;
  const pad = pads.find(([s]) => s - mod(c.distance) > 0 && s - mod(c.distance) < 35);
  if (!c.committed) {
    const racingLine = clamp(curve * 112 - ahead * 64, -2.5, 2.5);
    c.targetLane =
      pad && (c.id + c.sector) % 3 !== 0
        ? pad[1]
        : c.slip && gap > 14
          ? nearest.lane
          : racingLine + (c.id % 2 ? 1 : -1) * 2.45;
  }

  c.charge = Math.min(100, c.charge + dt * (c.slip ? 19 : 1.6));
  // Protect the other driver's line. Keep clear through the entire pass,
  // including when a slower rival is still alongside on corner exit.
  for (const o of cars) {
    if (o === c || o.out || o.finish) continue;
    const offset = mod(o.distance - c.distance + length / 2) - length / 2;
    if (offset < -6 || offset > 10) continue;
    const side = Math.sign(c.lane - o.lane) || (c.id < o.id ? -1 : 1);
    const clearance = o.lane + side * 3.2;
    if (Math.abs(clearance) < laneLimit - 0.45 && (c.targetLane - clearance) * side < 0)
      c.targetLane = clearance;
  }
  const pace = (c.pace || 0) + 38 + c.id * 1.45 + 1.25 * Math.sin(c.distance / 78 + c.id * 2);
  // Brake early for the next apex. The same tire model limits every car.
  const sharp = Math.max(Math.abs(ahead), Math.abs(curve), Math.abs(bend(c.distance + 10)));
  const target = Math.min(
    pace + (c.boost ? 9 : 0),
    Math.sqrt((25 + c.id * 1.45) / Math.max(0.003, sharp)),
  );
  const following = nearest && gap < 14 && Math.abs(nearest.lane - c.lane) < 2.4;
  const error = Math.min(target, following ? nearest.speed + (gap - 8) * 1.25 : Infinity) - c.speed;
  const aim = clamp((c.targetLane - c.lane) / Math.max(12, c.speed * 0.54), -0.21, 0.21);
  const future = bend(c.distance + c.speed * 0.17);
  const steer =
    (future * (2.86 + c.speed * c.speed * 0.0014) +
      0.65 * (aim - c.travel) -
      0.48 * (c.heading - c.travel)) /
    steerLock(c.speed);
  return {
    turn: clamp(steer, -1, 1),
    gas: clamp(0.78 + error * 0.24, 0, 1),
    brake: clamp(-error * 0.13, 0, 1),
  };
}

function corner(c, input, curve, dt) {
  const slide =
    c.distance >= c.nextSlide &&
    input.drift &&
    c.speed > 18 &&
    c.skid > 0.052 &&
    curve * (c.heading - c.travel) > 0 &&
    !c.contact &&
    !c.flash;
  if (slide) {
    c.drifting = true;
    c.slide += dt * Math.min(1.7, Math.abs(curve) * 95);

    if (c.slide > 1.45) {
      // An overlong slide forfeits the reward. Tire scrub already costs speed.
      c.nextSlide = c.distance + 40;
      c.slide = 0;
      c.burst = c.boost = 0;
      c.drifting = false;
    }
  } else if (c.drifting) {
    if (c.slide >= 0.24 && !c.contact && !c.flash && Math.abs(c.lane) < laneLimit - 0.7) {
      c.charge = Math.min(100, c.charge + Math.round(6 + 11 * c.slide));
      c.burst = Math.max(c.burst, 0.37 + 0.41 * c.slide);
      c.banks++;
      c.bank = 0.85;
      c.nextSlide = c.distance + 80;
    }
    c.drifting = false;
    c.slide = 0;
  }
}
export function step(cars, inputs, time, dt, raceLaps = laps, solo = false) {
  const previous = cars.map((c) => c.distance);
  for (const c of cars) {
    if (c.out || c.finish) continue;
    c.bank = Math.max(0, c.bank - dt);
    c.contact = Math.max(0, c.contact - dt);
    c.pass = Math.max(0, c.pass - dt);
    const curve = bend(c.distance),
      input = inputs[c.id];
    const player = !!input;
    if (player) {
      c.slip =
        !solo &&
        cars.some(
          (o) =>
            !o.finish &&
            !o.out &&
            o.distance - c.distance > 4 &&
            o.distance - c.distance < 27 &&
            Math.abs(o.lane - c.lane) < 1.9,
        );
      c.charge = Math.min(100, c.charge + dt * (c.slip ? 22 : 2));
    }
    let control = player ? input : rival(c, cars, curve, dt);
    const ahead = Math.max(
      Math.abs(curve),
      Math.abs(bend(c.distance + c.speed * 0.42)),
      Math.abs(bend(c.distance + c.speed * 0.85)),
    );
    // Ease off before the apex in automatic. The player still chooses
    // the racing line, when to brake harder, and when to initiate a drift.
    if (player && !control.manual && !control.drift && control.gas) {
      const safe = Math.sqrt([34, 30, 33][routeIndex] / Math.max(0.001, ahead));
      const excess = c.speed - safe;
      if (excess > 0)
        control = {
          ...control,
          gas: control.gas * Math.max(0, 1 - excess / 3),
          brake: Math.max(control.brake, clamp((excess - 2) * 0.07, 0, 0.62)),
        };
    }
    const blocked =
      !solo &&
      cars.some(
        (o) =>
          o !== c &&
          !o.out &&
          !o.finish &&
          mod(o.distance - c.distance) < 16 &&
          Math.abs(o.lane - c.lane) < 2.5,
      );
    nitro(c, control, dt, !blocked && ahead < 0.009 && (c.speed + 6) ** 2 * ahead < 24);
    const wet = onWater(c.distance, c.lane + Math.sign(c.lane) * 0.91);
    integrateCar(
      c,
      control,
      { curve, grade: track(c.distance).dir.y, wet, surface: [1, 0.88, 0.96][routeIndex] },
      dt,
    );
    c.braking = control.brake > 0.08 || !!control.drift;
    corner(c, control, curve, dt);
    if (player) {
      for (const [i, [s, x]] of pads.entries()) {
        if (Math.abs(s - mod(c.distance)) < 4 && Math.abs(x - c.lane) < 2 && c.pad !== i) {
          c.pad = i;
          c.charge = Math.min(100, c.charge + 35);
          c.burst = Math.max(c.burst, 1.2);
        }
      }
      if (c.pad >= 0 && Math.abs(pads[c.pad][0] - mod(c.distance)) > 6) c.pad = -1;
    }
    c.flash = Math.max(0, c.flash - dt);
    c.distance += c.forward * dt;
    if (c.distance >= raceLaps * length)
      c.finish = time - (c.distance - raceLaps * length) / Math.max(0.01, c.forward);
  }
  if (solo) return;
  // Resolve each pair once. Share a rear impact without stopping the
  // faster car or steering either car into the next lane.
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const c = cars[i],
        o = cars[j];
      if (c.finish || o.finish || c.out || o.out) continue;
      const gap = mod(o.distance - c.distance + length / 2) - length / 2;
      const overlap = 2.12 - Math.abs(o.lane - c.lane);
      if (Math.abs(gap) >= 4.48 || overlap <= 0) continue;
      const [back, front] = gap >= 0 ? [c, o] : [o, c];
      const closing = back.speed - front.speed;
      if (Math.abs(gap) > 2.8 && overlap > 0.8 && closing > 0 && !back.contact) {
        const loss = Math.min(4, closing * 0.34);
        back.speed -= loss;
        front.speed += Math.min(2, loss * 0.65);
        if (closing > 12) back.flash = 0.1;
      }
      // Soft separation over several ticks. Rivals give the player space.
      const side = Math.sign(o.lane - c.lane) || 1;
      // Close the remaining overlap before the axles pass, even when a
      // stopped car is being lapped. Low-speed rubs stay gradual.
      const separation = Math.max(5, (closing * overlap) / Math.max(0.5, Math.abs(gap) - 0.5));
      const push = Math.min(overlap, dt * (back.contact ? separation : 5));
      const share = !!inputs[c.id] === !!inputs[o.id] ? 0.5 : inputs[c.id] ? 0.15 : 0.85;
      const move = clamp(
        push * share,
        Math.max(0, push - (laneLimit - side * o.lane)),
        laneLimit + side * c.lane,
      );
      c.lane -= side * move;
      o.lane += side * (push - move);
      c.contact = o.contact = 0.35;
    }
  }
  // Credit each rival once per lap, only on a clean, close crossing.
  for (const c of cars) {
    if (!inputs[c.id] || c.out || c.finish || c.contact || c.flash) continue;
    for (const o of cars) {
      if (o.out || o.finish || previous[c.id] >= previous[o.id] || c.distance < o.distance) continue;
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
      if (c.out || other.out) return c.out && (!other.out || other.out < c.out);
      if (c.finish !== other.finish) return other.finish && (!c.finish || other.finish < c.finish);
      if (!c.finish && c.distance !== other.distance) return other.distance > c.distance;
      return other.id < c.id;
    }).length
  );
}
