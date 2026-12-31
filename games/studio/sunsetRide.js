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
export function ride(p, input, dt, t, notify) {
  if (p.finish) return;
  const tell = (msg, hz) => {
    p.message = msg;
    p.ttl = 1;
    notify(hz);
  };
  p.ttl -= dt;
  p.landing = Math.max(0, (p.landing || 0) - dt);
  if (p.fall > 0) {
    p.fall = Math.max(0, p.fall - dt);
    if (!p.fall) {
      p.x = 0;
      p.v = 11;
      p.turn = p.vx = 0;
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
  p.turn = approach(p.turn, steer, down ? 11 : 6);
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
  const cruise = p.gas ? (fast ? 30 : 26) : fast ? 19 : 15;
  // On a fast bend, sliding trades some speed for grip. A clean release restores it.
  const scrub = clamp((Math.abs(k) * p.v - 0.13) * 14, 0, 4);
  const target = brake
    ? 7
    : p.boost
      ? fast
        ? 38
        : 34
      : sliding
        ? Math.min(cruise, fast ? (carve ? cruise : 27) : carve ? 24 : 18)
        : cruise - scrub;
  // Carve and flip boosts help carry speed. Limit the impulse at launch.
  p.v = approach(
    p.v,
    p.boost && !brake ? Math.min(target, p.v + 3.8) : target,
    brake
      ? 2.3
      : p.boost
        ? 1.55
        : target < p.v
          ? 0.52
          : p.v < 11
            ? fast
              ? 0.154
              : 0.126
            : fast
              ? 0.26
              : 0.225,
  );
  const outward =
    -k *
    Math.min(p.v, 26) ** 2 *
    (p.mode === "rain" ? 0.245 : 0.21) *
    (1 - p.slide * 0.74);
  p.vx = approach(
    p.vx,
    p.turn * (down ? 7.5 : 5.9) + outward,
    sliding ? 5.2 : down ? 8 : 4,
  );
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
      if (p.flip) {
        p.score += 120;
        p.boost = 0.55;
        tell("Kickflip", 640);
      }
      p.wing = p.flip = p.air = p.vy = 0;
    }
  }
  const prev = p.s;
  p.s += (p.v * dt) / Math.hypot(1, slope(p.s));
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
