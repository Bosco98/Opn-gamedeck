export const disciplines = {
  cup: {
    name: "Twin Peaks Cup",
    rule: "Two heats, two trails. Swap sides at halftime. The highest combined trick score wins.",
  },
  vault: {
    name: "Double Down",
    rule: "Tap brake to bank your pot. Each clean jump adds a bonus. A collision costs the pot. The finish banks it automatically.",
  },
  downhill: {
    name: "Downhill",
    rule: "Race to the finish. Ride the blue arrows for speed. Hold jump and release at the cue for extra height.",
  },
  style: {
    name: "Slopestyle",
    rule: "Steer left or right as you flip for different tricks. Tap jump in the air to add style. Land cleanly to score.",
  },
};
const { sin, abs, exp, min, max, PI } = Math;
export const length = 1180,
  width = 5;
export const cx = (s) => 10 * sin(s / 43) - 5 * sin(s / 27) + 3 * sin(s / 92);
export function bank(x, s) {
  const fade = Math.max(
    0,
    Math.min(1, (14 - s) / 6),
    Math.min(1, (s - 285) / 6, (313 - s) / 6),
    Math.min(1, (s - 907) / 6, (934 - s) / 6),
  );
  return fade * 0.61 * (x / 5) ** 4;
}
export const cy = (s) =>
  -0.196 * s -
  6 * Math.tanh((s - 580) / 27) +
  0.68 * Math.sin(s / 7) * Math.exp(-((s - 346) ** 2) / 5000) +
  1.6 * sin(s / 24) -
  0.72 * sin(s / 13);
export const jumps = [
  0, -2.1, 1.9, 0, 2.4, -1.8, -2.5, 1.7, 0, -2.1, 2.3, 1.7, -2, 0, 1.6,
].map((x, i) => ({
  s: [
    48, 119, 188, 270, 343, 426, 498, 579, 651, 733, 805, 889, 972, 1056, 1130,
  ][i],
  x,
  w: x === 0 ? 5.8 : 3.6,
  len: i % 3 === 0 ? 9 : 7,
  h: i % 3 === 0 ? 2.25 : 1.6,
}));
export const obstacles = [
  92, 161, 235, 317, 392, 470, 550, 626, 703, 774, 854, 938, 1014, 1100,
].map((s, i) => ({
  s,
  x: [2.4, -1.8, 0.4, -2.3, 1.5][i % 5],
  type: i % 3 === 0 ? "rock" : "log",
  w: i % 3 === 0 ? 1.54 : 2.65,
}));
export const pads = jumps
  .slice(1)
  .map((j, i) => ({ s: j.s - 17, x: j.x || (-1) ** i * 1.35 }));
export const trail = { pads, cx, cy, length, width, jumps, obstacles };
export const split = (s) => 7.1 + 3.1 * (1 - Math.cos(s / 36));
const mirror = (items) => items.map((o) => ({ ...o, x: -o.x }));
export const lines = [
  { ...trail, side: -1, cx: (s) => cx(s) - split(s) },
  {
    ...trail,
    side: 1,
    cx: (s) => cx(s) + split(s),
    pads: mirror(pads),
    jumps: mirror(jumps),
    obstacles: mirror(obstacles),
  },
];
export const lip = (j, s) =>
  j.h * min(1, max(0, (s - j.s + j.len) / j.len)) ** 1.5;
export function rider(i, mode = "downhill") {
  return {
    mode,
    pot: 0,
    bet: 0,
    pending: 0,
    line: lines[i],
    s: 0,
    x: 0,
    v: 0,
    turn: 0,
    h: 0,
    vy: 0,
    air: 0,
    landing: 0,
    spin: 0,
    roll: 0,
    yaw: 0,
    crash: 0,
    boost: 0,
    score: 0,
    chain: 0,
    next: 0,
    finish: 0,
    notice: "",
    ttl: 0,
    queue: 0,
    hop: 0,
    poseQueue: 0,
    popReady: false,
    pop: false,
    load: 0,
    chainTime: 0,
    extension: 0,
    stunts: 0,
  };
}
function say(p, text) {
  p.notice = text;
  p.ttl = 1.05;
}
function bankScore(p) {
  if (!p.pot) return;
  p.score += p.pot;
  say(p, "Banked +" + p.pot);
  p.pot = p.bet = 0;
}
export function potential(p) {
  const mult = min(3, max(1, p.chain + (p.shortHop ? 0 : 1)));
  return Math.round(p.pending * (1 + (mult - 1) * 0.25) * (1 + 0.35 * p.bet));
}
export function reward(p, base) {
  if (p.mode === "vault") {
    p.pot += Math.round(base * (1 + p.bet * 0.35));
    p.bet = min(4, p.bet + 1);
  } else p.score += base;
}
function bump(p) {
  p.v *= 0.65;
  p.crash = 0.48;
  p.chain = p.boost = 0;
  say(p, p.pot ? "Lost " + p.pot : "Rough line");
  p.pot = p.bet = 0;
}
export function rival(p, level) {
  const j = p.line.jumps[p.next],
    o = p.line.obstacles.find((o) => o.s > p.s);
  const miss = (p.next * 7 + 2) % 11 < [7, 4, 0][level];
  let target = p.next === 0 ? 0 : j && !miss ? j.x : 1.5 * p.line.side;
  if (
    o &&
    o.s - p.s < 26 &&
    (!j || j.s > o.s) &&
    abs(target - o.x) < o.w / 2 + 0.5
  )
    target = o.x > 0 ? -1.6 : 2;
  const x = max(-1, min(1, (target - p.x) * 0.84));
  return {
    x,
    a: true,
    b: !!p.ramp && level === 2,
    press: {
      y: p.bet >= level + 2,
      b: level > 0 && p.air > 0.1 && p.air < 0.13 && p.next % (4 - level) === 0,
      x: !!p.ramp && !miss && j.s - p.s < 2,
    },
    power: [0.65, 0.87, 0.97][level],
  };
}
function launch(p, speed, shortHop = false) {
  p.shortHop = shortHop;
  p.popReady = p.pop = false;
  p.air = 0.001;
  p.load = 0;
  p.pending = 0;
  p.moves = [];
  p.vy = speed;
  p.ramp = null;
  p.hop = 0;
}
function launchRamp(p) {
  const perfect = p.pop;
  const lift = perfect ? 3.55 : max(3 * p.load, p.hop ? 1.7 : 0);
  launch(p, 3.5 + 0.15 * p.v + lift);
  if (perfect) {
    p.pending = 100;
    p.moves.push("Pop");
    say(p, "Perfect pop");
  }
}
// A straight hop only becomes a preload if it would intersect the deck.
// The on-screen prompt must use the same bounds as the input handler.
export function inLaunchZone(p, j = p.line.jumps[p.next]) {
  return (
    !!j &&
    !p.air &&
    p.v > 3 &&
    Math.abs(p.x - j.x) <= j.w / 2 &&
    j.s - j.len - p.s <= max(2, p.v * 0.65)
  );
}
export function ride(p, input, dt, time) {
  if (p.finish) return;
  const { jumps, pads, obstacles } = p.line;
  const prev = p.s;
  if (!p.air && (p.chainTime -= dt) <= 0) p.chain = 0;
  p.gas = input.a || input.y < -0.25;
  const braking = input.yBtn || input.y > 0.4;
  if (input.press.y || (braking && !p.brake)) bankScore(p);
  p.brake = braking;
  for (const key of [
    "landing",
    "crash",
    "boost",
    "ttl",
    "queue",
    "hop",
    "poseQueue",
  ])
    p[key] = max(0, p[key] - dt);
  p.turn += (input.x - p.turn) * (1 - exp(-(p.air ? 5 : 12) * dt));
  if (input.press.x) {
    p.queue = 0.45;
    p.direction = Math.sign(input.x) * (abs(input.x) > 0.3);
  }
  if (input.press.b) {
    if (p.air) p.poseQueue = 0.18;
    else if (p.v > 3) p.hop = 0.23;
  }
  if (p.popReady && !input.b) p.pop = true;
  p.popReady = false;
  if (!p.air && input.b) p.load = min(1, p.load + dt * 2.5);
  else if (!p.hop) p.load = max(0, p.load - dt * 3);
  if (!p.air) {
    const slope = cy(p.s) - cy(p.s + 1);
    p.v = max(
      0,
      p.v +
        dt *
          (9 * slope +
            (p.gas ? (7.6 + max(0, 3 - p.v * 0.24)) * (input.power ?? 1) : 0) +
            (p.boost ? 6 : 0) -
            (p.brake ? 16 : 0) -
            0.019 * p.v * p.v -
            (abs(p.x) > 4.6 ? 3 : 0)),
    );
  }
  const prevX = p.x;
  p.s += p.v * dt;
  p.x = max(
    -4.85,
    min(4.85, p.x + p.turn * min(p.v * 0.62, p.air ? 3.6 : 8.5) * dt),
  );
  const j = jumps[p.next];
  // The deck is a landing surface even when we enter partway up a ramp.
  // Slide along raised sides instead of snapping up onto the deck.
  if (
    j &&
    abs(prevX - j.x) > j.w / 2 &&
    abs(p.x - j.x) <= j.w / 2 &&
    lip(j, p.s) > p.h + 0.22
  )
    p.x = prevX;
  const onDeck = j && p.s >= j.s - j.len && abs(p.x - j.x) <= j.w / 2;
  const floor = onDeck ? lip(j, p.s) : 0;
  if (!p.air) {
    if (onDeck) {
      p.ramp = j;
      p.h = floor;
      p.popReady =
        !!input.b && !p.pop && p.load >= 0.25 && j.s - p.s <= p.v * 0.2;
      if (p.queue) p.queue = 0.45;
      if (p.s >= j.s) launchRamp(p);
    } else if (p.ramp) launch(p, 1.5);
    else if (p.hop && !inLaunchZone(p, j)) launch(p, 4.4, true);
  }
  if (p.air) {
    p.air += dt;
    p.vy -= 15 * dt;
    p.h += p.vy * dt;
    const takeoff = jumps[p.next - 1];
    if (
      takeoff &&
      prev < takeoff.s + 11 &&
      p.s >= takeoff.s + 11 &&
      Math.hypot(takeoff.x - p.x, p.h + 0.86 - takeoff.h - 3.95) < 1.24 &&
      p.h > takeoff.h + 2.3
    ) {
      p.pending += 200;
      p.moves.push("Ring");
    }
    const remaining = (p.vy + Math.sqrt(max(0, p.vy ** 2 + 30 * p.h))) / 15;
    if (p.poseQueue && !p.style && remaining > 0.49) {
      p.poseQueue = 0;
      p.style = ["Spread", "Superman", "Tabletop"][p.stunts++ % 3];
      p.stretch = 0;
    }
    if (p.style) {
      p.stretch += dt;
      p.extension = sin(PI * min(1, p.stretch / 0.48));
      if (p.stretch >= 0.48) {
        p.pending += p.shortHop ? 20 : 120;
        p.moves.push(p.style);
        p.style = null;
      }
    }
    if (p.queue && !p.trick && remaining > (p.shortHop ? 0.35 : 0.69)) {
      p.trick = p.shortHop
        ? "Whip"
        : p.direction
          ? p.direction > 0
            ? "360"
            : "Front flip"
          : "Backflip";
      p.duration = p.trick === "Whip" ? 0.34 : 0.68;
      p.elapsed = 0;
      p.queue = 0;
    }
    if (p.trick) {
      p.elapsed += dt;
      const f = min(1, p.elapsed / p.duration);
      const angle = 2 * PI * f * f * (3 - 2 * f);
      if (p.trick === "Whip") {
        p.yaw = 1.18 * sin(f * PI);
        p.roll = -0.53 * sin(f * PI);
      } else if (p.trick === "360") p.yaw = angle;
      else p.spin = angle * (p.trick === "Front flip" ? -1 : 1);
      if (f === 1) {
        p.pending += p.shortHop ? 40 : 300;
        p.moves.push(p.trick);
        p.trick = null;
        p.roll = p.spin = p.yaw = 0;
      }
    }
    if (p.h <= floor) {
      p.h = floor;
      p.vy = p.air = 0;
      p.landing = 0.25;
      if (p.trick || p.pending) {
        if (p.trick) bump(p);
        else {
          const base = p.pending;
          p.chainTime = 3.85;
          p.chain = p.shortHop ? max(1, p.chain) : min(3, p.chain + 1);
          const pts = base * (1 + (p.chain - 1) * 0.25);
          reward(p, pts);
          if (!p.shortHop) {
            p.boost = base < 250 ? 0.45 : 1.65;
            p.v = min(32, p.v + (base < 250 ? 0.65 : 2.4));
          }
          say(p, p.moves.join(" + ") + "  +" + pts);
        }
      }
      p.pending = p.queue = p.poseQueue = 0;
      p.trick = p.style = null;
      p.extension = 0;
      p.roll = p.spin = p.yaw = 0;
      if (onDeck) {
        p.ramp = j;
        if (p.s >= j.s) launchRamp(p);
      }
    }
  }
  if (j && p.s >= j.s) p.next++;
  for (const pad of pads)
    if (prev < pad.s && p.s >= pad.s && abs(p.x - pad.x) < 1.1 && p.h < 0.16) {
      p.boost = 1.05;
      p.v = min(31, p.v + 2.1);
      say(p, "Sprint");
    }
  for (const o of obstacles)
    if (
      prev < o.s &&
      p.s >= o.s &&
      abs(p.x - o.x) < o.w * 0.5 + 0.14 &&
      p.h < 0.58
    )
      bump(p);
  if (p.s >= length) {
    p.finish = time - (p.s - length) / max(0.01, p.v);
    p.s = length;
    bankScore(p);
  }
}
