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
  return [-1.9, 1.9, -2, 2, -2, 2].map((lane, id) => ({
    id,
    lane,
    distance: Math.floor(id / 2) * 8,
    speed: 0,
    steer: 0,
    charge: 60,
    boost: 0,
    burst: 0,
    lock: 0,
    kick: 0,
    burning: false,
    gear: 1,
    rpm: 0.16,
    shiftTime: 0,
    rejected: 0,

    flash: 0,
    recover: 0,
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
    const d = o.distance - c.distance;
    if (d > 0 && d < gap && Math.abs(c.lane - o.lane) < 2.6) {
      gap = d;
      nearest = o;
    }
  }
  c.committed = Math.max(0, c.committed - dt);
  const attacking = nearest && gap < 15 && c.speed > nearest.speed - 1;
  if (!c.committed && attacking) {
    const choices = [nearest.lane - 3.1, nearest.lane + 3.1].filter(
      (x) =>
        Math.abs(x) < 4.95 &&
        !cars.some(
          (o) =>
            o !== c &&
            !o.out &&
            !o.finish &&
            Math.abs(o.distance - c.distance) < 8 &&
            Math.abs(o.lane - x) < 2.3,
        ),
    );
    if (choices.length) {
      c.targetLane = choices.sort((a, b) => Math.abs(a) - Math.abs(b))[0];
      c.committed = 1.05;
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
          : racingLine + (c.id % 2 ? 1 : -1) * 1.48;
  }

  c.charge = Math.min(100, c.charge + dt * (c.slip ? 19 : 1.6));
  if (
    c.speed > 32 &&
    !c.boost &&
    c.charge >= 48 &&
    Math.abs(ahead) < 0.009 &&
    (!nearest || c.committed)
  ) {
    c.burst = 1.05;
    c.charge -= 48;
  }
  const pace = (c.pace || 0) + 39 + c.id * 1.75 + 1.25 * Math.sin(c.distance / 78 + c.id * 2);
  // Brake early for the next apex. The same tire model limits every car.
  const sharp = Math.max(Math.abs(ahead), Math.abs(curve), Math.abs(bend(c.distance + 10)));
  const target = Math.min(
    pace + (c.boost ? 9 : 0),
    Math.sqrt((25 + c.id * 1.45) / Math.max(0.003, sharp)),
  );
  const error = target - c.speed;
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
      c.speed *= 0.76;
      c.flash = 0.27;
      c.slide = 0;
      c.burst = c.boost = 0;
      c.drifting = false;
    }
  } else if (c.drifting) {
    if (c.slide >= 0.24 && !c.contact && !c.flash && Math.abs(c.lane) < 5.15) {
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
    const manual = input && !c.finish;
    if (manual) {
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
    const control = manual ? input : rival(c, cars, curve, dt);
    nitro(c, control, dt);
    const wet = onWater(c.distance, c.lane + Math.sign(c.lane) * 0.91);
    integrateCar(
      c,
      control,
      { curve, grade: track(c.distance).dir.y, wet, surface: [1, 0.88, 0.96][routeIndex] },
      dt,
    );
    corner(c, control, curve, dt);
    if (manual) {
      for (const [i, [s, x]] of pads.entries()) {
        if (Math.abs(s - mod(c.distance)) < 4 && Math.abs(x - c.lane) < 2 && c.pad !== i) {
          c.pad = i;
          c.charge = Math.min(100, c.charge + 35);
          c.burst = c.boost = Math.max(c.burst, 1.2);
          c.kick = 0.21;
        }
      }
      if (c.pad >= 0 && Math.abs(pads[c.pad][0] - mod(c.distance)) > 6) c.pad = -1;
    }
    c.flash = Math.max(0, c.flash - dt);
    c.burst = Math.max(0, c.burst - dt);
    c.distance += c.forward * dt;
    if (c.distance >= raceLaps * length)
      c.finish = time - (c.distance - raceLaps * length) / Math.max(0.01, c.forward);
  }
  if (solo) return;
  for (const c of cars)
    for (const o of cars) {
      if (c === o || c.finish || o.finish || c.out || o.out) continue;
      const gap = mod(o.distance - c.distance);
      if (gap >= 4.67 || Math.abs(o.lane - c.lane) >= 2.3) continue;
      // A glancing hit rubs doors. Only a square rear impact stalls the chase.
      if (gap > 2.8 && c.speed > o.speed && Math.abs(o.lane - c.lane) < 1.45) {
        c.speed = Math.max(0, o.speed - 1);
        o.speed += 2;
        c.flash = 0.17;
      }
      if (!c.contact && !o.contact) {
        const side = Math.sign(o.lane - c.lane) || 1;
        const impulse = clamp((c.lateral - o.lateral) * side * 0.38 + 1.15, 0, 4.1);
        c.travel -= (side * impulse) / Math.max(16, c.speed);
        o.travel += (side * impulse) / Math.max(16, o.speed);
        c.yaw -= side * 0.12;
        o.yaw += side * 0.12;
      }
      c.contact = o.contact = 0.7;
      const push = (2.3 - Math.abs(o.lane - c.lane)) * 0.51 * (o.lane < c.lane ? -1 : 1);
      o.lane = clamp(o.lane + push, -5.8, 5.8);
      c.lane = clamp(c.lane - push, -5.8, 5.8);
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
