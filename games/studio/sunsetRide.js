// Coordinates are metres along the descent, with x measured across the road.
export const length = 1400,
  width = 5.5;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const cx = (s) =>
  19 * Math.sin(s / 62) + 8 * Math.sin(s / 34) - 3 * Math.sin(s / 21);
export const cy = (s) =>
  -s * 0.079 - 1.65 * Math.sin(s / 42) - 0.45 * Math.sin(s / 24);
export const slope = (s) => (cx(s + 1) - cx(s - 1)) * 0.5;
export const bend = (s) => (slope(s + 3) - slope(s - 3)) / 6;
export const runs = {
  rain: {
    name: "Rain Chase",
    rule: "Chase Mika down the rain-slick coast. Slide through turns, then release to accelerate. Jump the barriers.",
  },
  coast: {
    name: "Last Light",
    rule: "Reach the lighthouse in 60 seconds. Cut through bends and land kickflips for speed. Beat your best time.",
  },
  bounty: {
    name: "High Stakes",
    rule: "Collect 12 stars. Take the open lane for one or jump a striped barrier for three. Finish before time runs out.",
  },
  sky: {
    name: "Cloud Courier",
    rule: "Catch 5 sky rings. Hold Jump to glide. Spend the same energy on a surge with I or Y. Carve to recharge.",
  },
  park: {
    name: "Boardwalk",
    rule: "Jump onto a rail and hold Grind. Land 3,000 points in one session.",
  },
};
export function route(mode) {
  const phase = { rain: 0, coast: 155, bounty: 306, sky: 625 }[mode] ?? 0;
  const sign = mode === "coast" ? -1 : 1;
  const shift = sign * cx(phase);
  return {
    cx: (s) => sign * cx(s + phase) - shift,
    slope: (s) => sign * slope(s + phase),
    bend: (s) => sign * bend(s + phase),
  };
}
export function skater(i, mode = "rain") {
  const path = route(mode);
  return {
    mode,
    path,
    stars: 0,
    rings: 0,
    s: 0,
    x: i ? -1.35 : 1.35,
    v: 7,
    turn: 0,
    load: 0,
    heading: 0,
    tuck: 0,
    compression: 0,
    chatter: 0,
    slip: 0,
    vx: 0,
    slide: 0,
    air: 0,
    h: 0,
    vy: 0,
    flip: 0,
    wing: 0,
    fall: 0,
    falls: 0,
    scrape: 0,
    gas: false,
    score: 0,
    meter: mode === "sky" ? 100 : 0,
    boost: 0,
    ttl: 0,
    message: "",
    buffer: 0,
    charge: 0,
    combo: 0,
    safe: 0,
  };
}
export function ride(p, input, dt, t, notify, contact) {
  if (p.finish) return;
  const tell = (msg, hz) => {
    p.message = msg;
    p.ttl = 1;
    notify(hz);
  };
  p.ttl -= dt;
  p.chatter *= Math.exp(-32 * dt);
  p.landing = Math.max(0, (p.landing || 0) - dt);
  if (p.fall > 0) {
    p.fall = Math.max(0, p.fall - dt);
    if (!p.fall) {
      p.x = 0;
      p.v = 11;
      p.heading = p.load = p.turn = p.vx = 0;
      p.safe = 1;
    }
    return;
  }
  p.safe -= dt;
  const { bend, slope } = p.path;
  const k = bend(p.s),
    steer = clamp(input.x ?? 0, -1, 1),
    down = !p.h;
  p.gas = input.a || input.y < -0.25;
  const sliding = down && !!input.xBtn && p.v > 8;
  const approach = (x, to, rate) => x + (to - x) * (1 - Math.exp(-rate * dt));
  // Weight moves first. The trucks centre faster than they load.
  p.load = approach(p.load, steer, down ? 23 : 8);
  p.turn = approach(p.turn, p.load, down ? (steer ? 14 : 26) : 5);
  // Unfold to move weight across the deck before entering a carve.
  p.tuck = approach(
    p.tuck,
    down && !sliding && !(input.y > 0.5)
      ? clamp((p.v - 11) / 7, 0, 1) * (1 - Math.abs(p.load))
      : 0,
    9,
  );
  const sky = p.mode === "sky";
  p.slide = approach(p.slide, +sliding, 12);
  const carve = sliding && k * p.turn > 0.0012;
  if (carve) {
    p.charge = Math.min(1.5, p.charge + dt);
    if (sky) p.meter = Math.min(100, p.meter + dt * 42);
  }
  if (!sliding) {
    if (!input.xBtn && down && !input.press.b && p.charge > 0.26) {
      p.boost = 0.28 + p.charge * 0.55;
      tell("Clean release", 740);
      p.score += Math.round(90 * p.charge);
    }
    p.charge = 0;
  }
  p.boost = Math.max(0, p.boost - dt);
  if (sky && input.press.y && p.meter >= 45 && !p.boost) {
    p.meter -= 45;
    p.boost = 1.6;
    tell("Surge", 820);
  }
  const brake = input.y > 0.5;
  const fast = p.mode === "rain" || p.mode === "coast";
  // Resolve gravity along the local road tangent. Pushing fades into
  // a tuck at speed. Releasing push raises drag without applying brakes.
  const grade = (cy(p.s - 1) - cy(p.s + 1)) / 2;
  const tangent = Math.hypot(1, slope(p.s));
  // Amplify gravity for the compressed length of the course.
  const gravity = (3.8 * 9.81 * grade) / Math.hypot(tangent, grade);
  const drive = clamp(1 - (p.v - 10) / 7, 0, 1);
  const stroke = 1 + 0.38 * drive * Math.sin(t * 1.13 * Math.PI * 2);
  const drag = ((fast ? 0.00255 : 0.0035) + (p.gas ? 0 : 0.00065)) * p.v ** 2;
  const scrub = sliding ? (carve ? 0.9 : 1.9) : 0.42 * p.turn ** 2;
  const push = p.gas && !sliding ? 2.3 * drive * stroke : 0;
  const force = down ? gravity + push - 0.13 - scrub : 0;
  const accel = brake && down ? -9 : force - drag + (p.boost ? 5 : 0);
  p.v = clamp(p.v + Math.min(5.85, accel) * dt, 7, fast ? 38 : 34);

  // Steering changes the rolling angle. Sideways travel grows with speed.
  // In flight keep takeoff momentum and allow only a small correction.
  const load = ((cy(p.s + 2) + cy(p.s - 2) - 2 * cy(p.s)) * p.v ** 2) / 4;
  p.compression = approach(
    p.compression,
    down ? clamp(load * 0.024 + Math.abs(p.turn) * 0.055, -0.05, 0.1) : 0,
    16,
  );
  // At the grip limit the nose runs wide, especially on wet bends.
  const demand = Math.abs(k) * p.v ** 2 + Math.abs(p.turn) * p.v * 0.3;
  const limit = p.mode === "rain" ? 14 : 17;
  p.slip = approach(
    p.slip,
    down && !sliding ? clamp((demand - limit) / 7, 0, 1) : 0,
    12,
  );
  // Integrate truck rotation instead of steering sideways across the lane.
  // Follow part of the road curvature, leaving the rider to set the line.
  const roadAngle = Math.atan(slope(p.s));
  const curveRate = (k * p.v) / tangent ** 3;
  const grip = 1 - 0.38 * p.slip;
  const wheelAngle = 0.067 * p.turn * (0.45 + 0.55 * Math.abs(p.turn));
  const yawRate = (Math.max(16, p.v) * Math.tan(wheelAngle)) / 0.71;
  if (down || sky) {
    const recovery = Math.abs(steer) < 0.04 && !sliding;
    const trail = recovery ? 19 : sliding ? 4 : 5.1;
    const twist = recovery ? 0 : yawRate * grip * (sliding ? 1.16 : 1);
    const drift = curveRate * (sliding ? 0.12 : 0.66 + 0.28 * p.slip);
    p.heading = clamp(
      approach(p.heading, twist / trail - drift / 5.1, trail),
      -0.49,
      0.49,
    );
  } else {
    p.heading += (0.12 * steer - curveRate) * dt;
  }
  const direction = clamp(roadAngle + p.heading, -1.19, 1.19);
  const forward = p.v * Math.cos(direction);
  const rolling = p.v * Math.sin(direction) - slope(p.s) * forward;
  p.vx = approach(p.vx, rolling, sliding ? 6 : 44);
  p.x += p.vx * dt;
  if (input.press.b) p.buffer = 0.14;
  if (p.buffer > 0 && down) {
    p.vy = 7.35;
    p.h = 0.001;
    p.air = 0;
    p.buffer = 0;
    notify(375);
  }
  p.buffer -= dt;
  if (p.h) {
    p.air += dt;
    const gliding = sky && !!input.b && p.air > 0.19 && p.meter > 0;
    p.wing = approach(p.wing, +gliding, 12);
    if (gliding) {
      p.meter = Math.max(0, p.meter - 28 * dt);
      p.vy = approach(p.vy, (2.85 - p.h) * 3, 5);
    } else p.vy -= 17.5 * dt;
    p.h = Math.max(0, p.h + p.vy * dt);
    if (!sky && input.press.y && p.air < 0.24 && !p.flip) p.flip = 0.001;
    if (p.flip) p.flip = Math.min(1, p.flip + dt * 2.25);
    if (!p.h) {
      p.landing = 0.2;
      contact?.("land", 1);
      if (p.flip) {
        p.score += 120;
        p.boost = 0.55;
        tell("Kickflip", 640);
      }
      p.wing = p.flip = p.air = p.vy = 0;
    }
  }
  const prev = p.s;
  p.s += forward * dt;
  // Road UV repeats every 22 metres. Front and rear trucks hit each
  // joint separately, regardless of the render rate.
  if (!p.h && down) {
    const phase = p.s % 22;
    const rough = phase > 11 && phase < 14 && p.x < -0.5;
    const seam = [0.35, -0.35].some(
      (offset) =>
        Math.floor((prev + offset - 5.5) / 22) !==
        Math.floor((p.s + offset - 5.5) / 22),
    );
    if (
      seam ||
      ((rough || p.slip > 0.28 || sliding || p.scrape) &&
        Math.floor(prev / 1.7) !== Math.floor(p.s / 1.7))
    ) {
      p.chatter = (seam ? 1 : 0.6) * Math.min(1, p.v / 24);
      contact?.(seam ? "joint" : "grit", p.chatter);
    }
  }
  const crash = (msg) => {
    p.fall = 0.82;
    p.falls++;
    p.v =
      p.vx =
      p.h =
      p.vy =
      p.air =
      p.slide =
      p.charge =
      p.flip =
      p.boost =
      p.wing =
      p.combo =
        0;
    tell(msg, 95);
  };
  // A glancing touch sheds lateral momentum. Riding the rail costs speed
  // continuously, without locking steering or granting barrier immunity.
  p.scrape = Math.max(0, p.scrape - dt);
  const edge = width - 0.22;
  if (!p.h && Math.abs(p.x) >= edge) {
    const side = Math.sign(p.x);
    if (!p.scrape) {
      p.v *= 1 - Math.min(0.08, Math.max(0, side * p.vx) * 0.01);
      notify(165);
    }
    p.scrape = 0.24;
    p.x = side * edge;
    const rebound = side * steer > 0 ? 0 : 0.055;
    p.heading = side * Math.min(side * p.heading, -rebound);
    p.vx = side * Math.min(side * p.vx, -0.85);
    if (p.v > 11) p.v = approach(p.v, 11, 1.35);
  }
  p.x = clamp(p.x, -width, width);
  for (const gate of obstacles) {
    if (prev >= gate.s || p.s < gate.s) continue;
    if (sky) {
      if (Math.hypot(p.x - gate.x, p.h + 0.65 - 3.5) <= 1.8 && p.h > 1.6) {
        p.rings++;
        p.meter = Math.min(100, p.meter + 48);
        tell("Ring  +48", 840);
      }
      continue;
    }
    if (p.mode === "bounty" && Math.abs(p.x + gate.x) < 1.65) {
      p.stars++;
      tell("+1 star", 580);
    }
    if (Math.abs(p.x - gate.x) < 1.65) {
      if (p.h < 0.48 && p.safe <= 0) {
        crash("Barrier");
        return;
      }
      if (p.h >= 0.48) {
        if (p.mode === "bounty") {
          p.stars += 3;
          tell("+3 stars", 900);
        } else {
          p.score += 100;
          tell("Cleared", 820);
        }
      }
    }
  }
  if (p.s >= length) p.finish = t - (p.s - length) / p.v;
}
export const obstacles = Array.from({ length: 8 }, (_, i) => ({
  s: 154 + 154 * i,
  x: i % 2 ? -2.1 : 2.1,
}));
export function rival(p, t) {
  if (p.finish) return;
  const target = -1.85 * Math.cos(p.s * 0.038);
  const gate = obstacles.find((q) => q.s > p.s && q.s - p.s < 42);
  const x = gate ? -gate.x : target;
  p.turn = clamp((x - p.x) * 0.65, -1, 1);
  p.x += (p.turn * 5) / 60;
  p.gas = true;
  p.v = 7 + 20.2 * (1 - Math.exp(-t * 0.215)) + Math.sin(t * 0.85) * 0.94;
  p.s += p.v / 60 / Math.hypot(1, slope(p.s));
  p.slide = Math.min(1, Math.abs(bend(p.s)) * 60);
  if (!p.finish && p.s >= length) p.finish = t;
}

export function outcome(mode, riders, players, t) {
  const racers = riders.slice(0, mode === "rain" ? 2 : players);
  const first = Math.min(...racers.map((p) => p.finish ?? Infinity));
  const limit = mode === "coast" ? 60 : 120;
  if (
    t < limit &&
    t - first < 12 &&
    racers.some((p) => !p.finish) &&
    !(players === 1 && racers[0].finish)
  )
    return;
  const score = (p) =>
    mode === "sky" ? p.rings : mode === "bounty" ? p.stars : 0;
  const label = mode === "sky" ? "rings" : "stars";
  const target = mode === "sky" ? 5 : mode === "bounty" ? 12 : 0;
  const a = racers[0],
    b = racers[1];
  let title;
  if (!racers.some((p) => p.finish)) title = "Time up";
  else if (!b) title = score(a) >= target ? "Run complete" : "Target missed";
  else {
    const diff = !a.finish
      ? -1
      : !b.finish
        ? 1
        : score(a) - score(b) || b.finish - a.finish;
    title =
      diff === 0
        ? "Draw"
        : players === 1
          ? diff > 0
            ? "First place"
            : "Mika wins"
          : diff > 0
            ? "Player 1 wins"
            : "Player 2 wins";
  }
  if (players === 1 && mode === "rain" && a.finish && !b.finish)
    return [
      title,
      a.finish.toFixed(2) +
        " s  ·  " +
        Math.round(length - b.s) +
        " m ahead  ·  " +
        a.score +
        " pts",
    ];
  return [
    title,
    racers
      .map(
        (p, i) =>
          (i ? (players === 2 ? "P2" : "Mika") : "P1") +
          " · " +
          (p.finish ? p.finish.toFixed(2) + " s" : "DNF") +
          (target ? " · " + score(p) + " " + label : ""),
      )
      .join("   /   "),
  ];
}
