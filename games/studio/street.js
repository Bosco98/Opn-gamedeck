import { commit, contact, jockey } from "./challenge.js";
// Court coordinates are in metres. The rim has 19 cm of radial clearance.
export const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const sign = (t) => (t ? -1 : 1);
export const hoop = (t) => ({ x: 9.6 * sign(t), z: 0, y: 2.95 });
// Ratings run from 1–10. The order matches the two three-player lineups.
export const profiles = [
  {
    name: "JET",
    signature: "Quick Cut",
    description: "Faster crossover and shorter recovery",
    speed: 10,
    handle: 10,
    shot: 6,
    finish: 6,
    defense: 6,
  },
  {
    name: "LUX",
    signature: "Deep Range",
    description: "Wider timing window beyond the arc",
    speed: 7,
    handle: 7,
    shot: 10,
    finish: 5,
    defense: 6,
  },
  {
    name: "BRICK",
    signature: "Power Finish",
    description: "Longer takeoff and stronger dunks in traffic",
    speed: 5,
    handle: 5,
    shot: 5,
    finish: 10,
    defense: 9,
  },
  {
    name: "VEX",
    signature: "Pickpocket",
    description: "Longer reach and quicker steal recovery",
    speed: 9,
    handle: 9,
    shot: 6,
    finish: 6,
    defense: 9,
  },
  {
    name: "ASH",
    signature: "Pull Up",
    description: "Less accuracy lost on moving shots",
    speed: 8,
    handle: 8,
    shot: 9,
    finish: 6,
    defense: 5,
  },
  {
    name: "ONYX",
    signature: "Rim Guard",
    description: "Extra block range in the paint",
    speed: 5,
    handle: 5,
    shot: 5,
    finish: 9,
    defense: 10,
  },
];
export const peak = 0.58;
export function windowSize(d, pressure, motion, slot) {
  return clamp(
    0.152 -
      0.012 * d -
      0.047 * pressure -
      0.035 * motion +
      (slot === 1 ? 0.018 : 0),
    0.026,
    0.15,
  );
}
function shotWindow(p, d, pressure, motion) {
  const base = windowSize(d, pressure, motion, p.profile ? undefined : p.slot);
  if (!p.profile) return base;
  const finishing = p.dunk || p.layup;
  const skill = finishing ? p.profile.finish : p.profile.shot;
  const bonus = p.profile.name === "LUX" && d >= 6.1 ? 0.024 : 0;
  return clamp(
    base + (skill - 6) * 0.005 + bonus + (finishing ? 0.024 : 0),
    0.024,
    0.18,
  );
}
// Early releases fall short. Late releases carry long. Defenders disrupt lateral aim.
export function trajectory({ p, hold, pressure, motion, dunk, random }) {
  const basket = hoop(p.team),
    d = distance(p, basket),
    dx = (basket.x - p.x) / (d || 1) || sign(p.team),
    dz = (basket.z - p.z) / (d || 1);
  const window = shotWindow(p, d, pressure, motion);
  const error = (hold - peak) / window;
  const scatter =
    0.087 +
    d * 0.023 +
    Math.max(0, d - 7) * 0.092 +
    pressure * 0.32 +
    motion * 0.13;
  const depth = clamp(error * 0.14, -1.8, 1.25) + (random() - 0.5) * scatter;
  const lateral = (random() * 2 - 1) * scatter;
  const factor = dunk
    ? p.profile?.name === "BRICK"
      ? 0.32
      : 0.45
    : p.layup
      ? 0.73
      : 1;
  const offset = Math.hypot(depth, lateral) * factor;
  const coverage =
    pressure > 0.46 ? "CONTESTED" : pressure > 0.16 ? "GUARDED" : "OPEN";
  const range = dunk
    ? "DUNK"
    : p.layup
      ? "LAYUP"
      : d > 8
        ? "DEEP 3"
        : d >= 6.1
          ? "3PT"
          : "2PT";
  return {
    x: basket.x + factor * (dx * depth - dz * lateral),
    z: factor * (dz * depth + dx * lateral),
    y: basket.y,
    offset,
    points: d >= 6.1 ? 3 : 2,
    pressure,
    distance: d,
    label:
      Math.abs(error) > 1
        ? error < 0
          ? "EARLY"
          : "LATE"
        : `${motion > 0.6 ? "MOVING" : "ON TIME"} · ${coverage} ${range}`,
  };
}
export function match({
  roster,
  players,
  inputs,
  fx,
  end,
  random = Math.random,
  tipOff = false,
}) {
  const attack = (t) => roster.slice(t * 3, t * 3 + 3);
  const nearest = (list, target) =>
    list.reduce((a, b) => (distance(a, target) < distance(b, target) ? a : b));
  const s = {
    roster,
    control: [],
    score: [0, 0],
    time: 0,
    ball: { x: 0, y: 1, z: 0 },
    message: "",
    ttl: 0,
    finished: false,
  };
  function say(text, hz, ttl = 0.95) {
    s.message = text;
    s.ttl = ttl;
    fx(hz, 0.13);
  }
  function receive(p, reset = true, resetClock = reset) {
    const passer = reset ? null : s.owner;
    s.owner = p;
    s.possessionStart = s.time;
    p.challenge = null;
    p.catchTime = s.flight?.kind === "net" ? 0 : 0.155;
    p.dribbleYaw = (sign(p.team) * Math.PI) / 2;
    // Meet a loose ball with the near hand.
    p.hand =
      s.flight?.kind === "loose" && (s.ball.z - p.z) * sign(p.team) > 0.1
        ? -1
        : 1;
    p.lowCatch =
      s.flight?.kind === "loose" ? clamp((1.05 - s.ball.y) / 0.78, 0, 1) : 0;
    p.beat = 0.5;
    // Keep each runner in their existing lane after a pass. Give the
    // passer the first cut, so a return pass can reward a give-and-go.
    const wings = attack(p.team)
      .filter((q) => q !== p)
      .sort((a, b) => a.z - b.z);
    wings[0].lane = -1;
    wings[1].lane = 1;
    s.cutter = passer || wings.find((q) => q.profile.finish >= 9) || wings[1];
    s.cutStart = s.time + (passer ? 0.12 : 1.05);
    s.cutEnd = s.cutStart + (passer ? 1.55 : 1.85);
    for (const q of roster) q.bite = 0;
    s.control[p.team] = p;
    s.flight = null;
    s.hold = 0;
    s.guard = reset ? 0.43 : 0.19;
    s.motion = 0;
    p.spin = 0;
    p.layup = p.dunk = false;
    p.reach = p.block = p.hop = 0;
    s.plan = (passer ? 0.24 : 0.48) + random() * 0.55;
    s.gather = 0;
    if (reset) {
      if (resetClock) s.clock = 16;
      s.control[1 - p.team] = nearest(attack(1 - p.team), p);
    }
  }
  function inbound(t) {
    for (const [i, p] of roster.entries()) {
      Object.assign(p, {
        profile: profiles[p.identity ?? i],
        move: "",
        side: 1,
        layup: false,
        slot: i % 3,
        team: +(i >= 3),
        vx: 0,
        vz: 0,
        phase: 0,
        spin: 0,
        block: 0,
        challenge: null,
        lostAt: -1,
        catchTime: 0,
        hand: 1,
        beat: 0.5,
        reach: 0,
        cool: 0,
        dunk: false,
        follow: 0,
        hop: 0,
      });
      p.x = sign(t) * (p.team === t ? [-3, 0, -0.7] : [1.5, 3.4, 3.6])[p.slot];
      p.z = [0, -3.4, 3.4][p.slot];
      p.yaw = (sign(p.team) * Math.PI) / 2;
    }
    receive(roster[t * 3]);
    Object.assign(s.ball, { x: s.owner.x, y: 1, z: 0 });
  }
  inbound(0);
  // The first tap commits each player to a jump. Compare the two timings
  // after the apex, then deflect the ball to the winning guard.
  if (tipOff) {
    for (const p of roster) {
      // Split the wings across the line so each side has a runner
      // ahead of the ball and an outlet behind it after the tap.
      p.x = sign(p.team) * [-0.74, -3.8, 3.8][p.slot];
      p.z = [0, -2.7, 2.7][p.slot];
    }
    s.tip = {
      at: [null, null],
      cpu: 1.1 + (0.12 + random() * 0.12) * (random() < 0.5 ? 1 : -1),
    };
    s.ball = { x: 0, y: 0.2, z: 0 };
  }
  function toss(dt) {
    const tip = s.tip;
    const age = s.time;
    const u = clamp((age - 0.36) / 0.74, 0, 1.48);
    s.ball.y = 0.2 + 3.35 * u * (2 - u);
    for (const t of [0, 1]) {
      const p = roster[t * 3];
      const tap = t < players ? inputs[t].press.a : age >= tip.cpu;
      if (tap && tip.at[t] === null) {
        tip.at[t] = age;
        p.block = 0.56;
      }
      p.block = Math.max(0, p.block - dt);
    }
    if (age < 1.43) return;
    const errors = tip.at.map((t) => Math.abs((t ?? -1) - 1.1));
    const team =
      errors[0] === errors[1]
        ? Number(random() < 0.5)
        : Number(errors[0] > errors[1]);
    s.tip = null;
    const p = roster[team * 3];
    receive(p);
    fly("tip", p, 0.25, 0.14);
    say(team ? "BLAZE BALL" : "VOLT BALL", 340, 0.71);
  }
  function blockRange(q, p) {
    const paint = q.profile.name === "ONYX" && distance(p, hoop(p.team)) < 3;
    return 1.52 + (q.profile.defense - 6) * 0.04 + (paint ? 0.45 : 0);
  }
  function contest() {
    const p = s.owner,
      h = hoop(p.team);
    let pressure = 0,
      blocked = false;
    for (const q of attack(1 - p.team)) {
      const d = distance(p, q);
      const facing =
        ((q.x - p.x) * (h.x - p.x) + (q.z - p.z) * (h.z - p.z)) /
        Math.max(0.01, d * distance(h, p));
      pressure = Math.max(
        pressure,
        clamp((2.25 - d) / 1.4, 0, 1) * (facing > 0 ? 1 : 0.28),
      );
      if (
        q.block > 0.12 &&
        q.block < 0.51 &&
        d < blockRange(q, p) &&
        facing > 0
      )
        blocked = true;
    }
    return { pressure, blocked };
  }
  function fly(kind, target, duration, lift, extra = {}) {
    s.flight = {
      kind,
      start: { ...s.ball },
      target,
      duration,
      lift,
      t: 0,
      ...extra,
    };
    s.hold = 0;
  }
  function pass(input) {
    const p = s.owner;
    const rank = (q) =>
      ((q.x - p.x) * input.x + (q.z - p.z) * input.y) /
        Math.max(0.1, distance(p, q)) +
      0.13 * distance(q, nearest(attack(1 - p.team), q)) +
      0.035 * q.x * sign(p.team) +
      (p.team >= players && cutting(q) ? 0.42 : 0);
    const to = attack(p.team)
      .filter((q) => q !== p)
      .sort((a, b) => rank(b) - rank(a))[0];
    fly("pass", to, 0.13 + distance(p, to) / 24, 0.35);
    fx(330);
  }
  function shoot() {
    const p = s.owner,
      { pressure, blocked } = contest();
    const aim = trajectory({
      p,
      hold: s.hold,
      pressure,
      motion: s.motion,
      dunk: p.dunk,
      random,
    });
    const d = distance(p, hoop(p.team));
    p.follow = 0.42;
    fly(
      "shot",
      aim,
      p.dunk ? 0.21 : p.layup ? 0.34 : 0.45 + d * 0.064,
      p.dunk ? 0.24 : p.layup ? 0.62 : 1.04 + d * 0.16,
    );
    say(aim.label, 490);
    if (blocked) rebound("BLOCK", p);
  }
  function rebound(label, origin) {
    const dir = sign(s.owner.team),
      side = random() > 0.5 ? 1 : -1;
    const air = label === "AIR BALL",
      rim = hoop(s.owner.team);
    const dx = air ? dir * 1.15 : -dir * (1.3 + random() * 2.6);
    const dz = air
      ? (origin.z - s.flight.start.z) * 0.11
      : clamp((origin.z - rim.z) * 3 + side * (0.75 + random() * 1.4), -3, 3);
    const target = {
      x: clamp(origin.x + dx, -10, 10),
      z: clamp(origin.z + dz, -5, 5),
      y: 0.27,
    };
    fly(
      "loose",
      target,
      air ? 0.38 : 0.68,
      air ? 0.13 : label === "BLOCK" ? 0.42 : 1.12,
    );
    for (const t of [0, 1]) s.control[t] = nearest(attack(t), target);
    say(label, 136, 0.67);
  }
  function advance(dt) {
    const f = s.flight,
      p = s.owner,
      b = s.ball;
    const u = (f.t = Math.min(1, f.t + dt / f.duration));
    for (const k of ["x", "y", "z"])
      b[k] = f.start[k] + ((f.target[k] ?? 1.24) - f.start[k]) * u;
    b.y += 4 * u * (1 - u) * f.lift;
    if (f.kind === "tip") {
      if (u === 1) receive(p);
    } else if (f.kind === "pass") {
      const q = attack(1 - p.team).find(
        (q) =>
          distance(q, b) <
          (q.challenge?.age >= 0.09 && q.challenge.age < 0.2
            ? q.profile.name === "VEX"
              ? 1.15
              : 1
            : 0.36),
      );
      if (u > 0.1 && q && b.y < 1.8) {
        deflect(q, "TIPPED PASS");
        return;
      }
      if (u === 1) receive(f.target, false);
    } else if (f.kind === "shot" && u === 1) {
      if (f.target.offset > 0.19) {
        rebound(f.target.offset > 0.76 ? "AIR BALL" : "OFF THE RIM", b);
        return;
      }
      s.score[p.team] += f.target.points;
      say(
        (p.dunk ? "SLAM" : p.layup ? "LAYUP" : p.team ? "BLAZE" : "VOLT") +
          " +" +
          f.target.points,
        870,
        1.45,
      );
      fly("net", { ...hoop(p.team), y: 0.27 }, 0.47, 0);
    } else if (f.kind === "net" && u === 1) {
      if (s.score[p.team] >= 11) {
        s.finished = true;
        end((p.team ? "Blaze" : "Volt") + " wins", s.score.join("  –  "));
        return;
      }
      inbound(1 - p.team);
    } else if (f.kind === "loose") {
      const cost = (q) => distance(q, b) - (q.hop > 0 && !f.poke ? 0.75 : 0);
      const q = roster.reduce((a, c) => (cost(a) < cost(c) ? a : c));
      if (u === 1) {
        // Reflect the incoming vertical speed, retaining horizontal momentum
        // until floor friction or a player stops the ball.
        if (!f.roll)
          f.roll = {
            vx: ((f.target.x - f.start.x) / f.duration) * 0.56,
            vz: ((f.target.z - f.start.z) / f.duration) * 0.56,
            vy: Math.min(
              4.8,
              ((f.start.y - f.target.y + 4 * f.lift) / f.duration) * 0.58,
            ),
            y: Math.max(0.202, b.y),
          };
        const r = f.roll;
        r.vy -= 15 * dt;
        r.y += r.vy * dt;
        if (r.y < 0.202) {
          r.y = 0.202;
          r.vy = r.vy < -0.72 ? -r.vy * 0.57 : 0;
        }
        for (const axis of ["x", "z"]) {
          const limit = axis === "x" ? 10.55 : 5.65;
          const v = "v" + axis;
          f.target[axis] += r[v] * dt;
          if (Math.abs(f.target[axis]) > limit) {
            f.target[axis] = clamp(f.target[axis], -limit, limit);
            r[v] *= -0.47;
          }
          r[v] *= Math.exp(-dt * 2.15);
          b[axis] = f.target[axis];
        }
        b.y = r.y;
      }
      if (
        u > 0.38 &&
        b.y < 1.9 + (q.hop > 0 ? 0.85 : 0) &&
        cost(q) < (f.poke ? 0.77 : 1.05)
      ) {
        receive(q, true, !f.poke || q.team !== p.team);
        say(
          f.poke
            ? p.team === q.team
              ? "RECOVERED"
              : "STEAL"
            : p.team === q.team
              ? "SECOND CHANCE"
              : "REBOUND",
          255,
          0.68,
        );
      }
    }
  }
  function gather(p, sprint) {
    const d = distance(p, hoop(p.team));
    const speed = Math.hypot(p.vx, p.vz);
    const range =
      2.2 +
      (p.profile.finish - 6) * 0.08 +
      (p.profile.name === "BRICK" ? 0.4 : 0);
    p.dunk = !!sprint && d < range;
    p.layup = !p.dunk && d < 2.75;
    s.motion =
      clamp(speed / 6, 0, 1) *
      (p.layup || p.dunk ? 0.25 : p.profile.name === "ASH" ? 0.36 : 1);
    s.hold = 0.001;
    p.spin = 0;
  }
  function dribble(p, x, z) {
    const q = nearest(attack(1 - p.team), p);
    const along = x * sign(p.team);
    p.move =
      Math.hypot(x, z) < 0.32
        ? "spin"
        : Math.abs(z) >= Math.abs(x)
          ? "cross"
          : along < 0
            ? "behind"
            : "tunnel";
    p.side =
      Math.abs(z) > 0.25 ? Math.sign(z) : Math.sign(p.z - q.z) || -p.side;
    if (Math.abs(p.z) > 4.35 && Math.abs(z) <= 0.25) p.side = -Math.sign(p.z);
    // A defender closing on a fake must plant before reversing. Never
    // steer a human defender. Their own reach already commits their feet.
    const gap = (q.x - p.x) * sign(p.team);
    const closing = -q.vx * sign(p.team) > 1.2;
    if (
      p.move !== "tunnel" &&
      (q.team >= players || s.control[q.team] !== q) &&
      gap > 0 &&
      distance(p, q) < (closing ? 2.35 : 1.85) &&
      !q.block &&
      !q.bite &&
      q.vz * p.side < 1.4
    ) {
      q.bite = 0.31 + (p.profile.handle - q.profile.defense) * 0.013;
      q.fakeSide = -p.side;
      q.cool = Math.max(q.cool, q.bite);
    }
    if (p.move !== "spin") p.hand = -p.hand;
    p.spin = 0.36;
    p.cool = 1.1 - 0.045 * p.profile.handle;
    if (p.move === "cross" && p.profile.name === "JET") p.cool -= 0.15;
    // A retreat hides the ball. Forward moves expose it again on the exit.
    s.guard = Math.max(
      s.guard,
      p.move === "behind" ? 0.36 : p.move === "spin" ? 0.27 : 0.14,
    );
    say(
      {
        cross: "CROSSOVER",
        behind: "BEHIND THE BACK",
        spin: "SPIN",
        tunnel: "TUNNEL",
      }[p.move],
      315,
      0.52,
    );
  }
  function swipe(p, input) {
    p.reach = 0.31;
    p.cool = p.profile.name === "VEX" ? 0.74 : 0.94;
    commit(p, s.ball, p.reach, input);
  }
  // Keep the dribble in simulation space. The hand follows the ball, even
  // while catching it, instead of overwriting the result of a collision.
  function dribbleBall(dt) {
    const p = s.owner,
      b = s.ball,
      k = sign(p.team);
    const speed = Math.min(1, Math.hypot(p.vx, p.vz) / 6.5);
    p.beat = (p.beat + dt * (2.18 + speed * 0.76)) % 1;
    const u = 1 - p.spin / 0.36,
      cut = Math.sin(Math.PI * u);
    const side =
      p.spin && p.move !== "spin" ? -p.hand * Math.cos(Math.PI * u) : p.hand;
    const forward =
      0.41 +
      speed * 0.19 +
      cut * (p.move === "behind" ? -1.07 : p.move === "tunnel" ? -0.46 : 0.21);
    const lateral = (0.49 + 0.135 * cut) * side;
    const t = p.beat;
    const height =
      0.203 + (0.95 - 0.21 * speed) * (4 * t * (1 - t)) * (1 - 0.93 * cut);
    const blend =
      p.catchTime > 0 ? Math.min(1, dt / p.catchTime) : 1 - Math.exp(-dt * 32);
    const yaw =
      speed > 0.13 && !p.spin ? Math.atan2(p.vx, p.vz) : (k * Math.PI) / 2;
    const turn = yaw - p.dribbleYaw;
    p.dribbleYaw +=
      Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 13));
    const sn = Math.sin(p.dribbleYaw),
      cs = Math.cos(p.dribbleYaw);
    const x = clamp(p.x + sn * forward + cs * lateral + p.vx * 0.036, -11, 11);
    const z = clamp(
      p.z + cs * forward - sn * lateral + p.vz * 0.036,
      -6.15,
      6.15,
    );
    b.x += (x - b.x) * blend;
    b.z += (z - b.z) * blend;
    b.y += (height - b.y) * (p.catchTime ? blend : 1);
    p.catchTime = Math.max(0, p.catchTime - dt);
  }
  function deflect(q, label) {
    const b = s.ball,
      p = s.owner;
    const dx = b.x - q.x,
      dz = b.z - q.z,
      d = Math.hypot(dx, dz) || 1;
    const side = Math.sign(b.z - p.z) || 1;
    const sweep = q.challenge?.sweep;
    const vx =
        p.vx * 0.23 + (1.9 * dx) / d + (sweep ? (2.8 * sweep * dz) / d : 0),
      vz = p.vz * 0.23 + 2.8 * (sweep ? (-sweep * dx) / d : side) + dz / d;
    const target = {
      x: clamp(b.x + vx * 0.48, -10.5, 10.5),
      z: clamp(b.z + vz * 0.48, -5.7, 5.7),
      y: 0.21,
    };
    if (!s.flight) p.lostAt = s.time;
    p.spin = 0;
    fly("loose", target, 0.48, 0.37, { poke: true });
    say(label, 152, 0.56);
  }
  function challenges(dt) {
    for (const p of roster) {
      if (!p.challenge) continue;
      const hit = contact(
        p,
        s.ball,
        s.owner,
        dt,
        1.05 + 0.026 * p.profile.defense,
        p.team !== s.owner.team &&
          !s.flight &&
          s.guard <= 0 &&
          !s.hold &&
          s.ball.y >= 0.42,
      );
      if (!hit) continue;
      deflect(p, "POKED LOOSE");
    }
  }
  function command(p, input) {
    if (p === s.owner && !s.flight) {
      if (input.press.b && s.hold < 0.3) {
        p.spin = 0;
        p.layup = p.dunk = false;
        pass(input);
        return;
      }
      if (!s.hold && input.press.a) gather(p, input.xBtn);
      else if (!s.hold && input.press.y && p.cool <= 0)
        dribble(p, input.x, input.y);
      if (s.hold && (!input.a || s.hold >= 1.08)) shoot();
    } else if (s.flight?.kind === "loose" || s.flight?.kind === "shot") {
      if (input.press.b)
        s.control[p.team] = nearest(
          attack(p.team).filter((q) => q !== p),
          s.flight.target,
        );
      if (input.press.a && p.cool <= 0 && !s.flight.poke) {
        p.hop = 0.45;
        p.cool = 0.68;
      }
    } else if (s.flight?.kind === "pass" && p.team !== s.owner.team) {
      if (input.press.b)
        s.control[p.team] = nearest(
          attack(p.team).filter((q) => q !== p),
          s.flight.target,
        );
      else if (input.press.a && !p.cool) swipe(p, input);
    } else if (p.team !== s.owner.team && !s.flight) {
      if (input.press.b)
        s.control[p.team] = nearest(
          attack(p.team).filter((q) => q !== p),
          s.owner,
        );
      else if (input.press.y && p.cool <= 0) {
        p.block = 0.56;
        p.cool = 0.94;
      } else if (input.press.a && p.cool <= 0) {
        swipe(p, input);
      }
    }
  }
  // Velocity is specified in the attacking team's forward axis and world Z.
  // Each move commits to its own footwork even if the stick snaps to neutral.
  function footwork(p) {
    const dir = sign(p.team),
      u = 1 - p.spin / 0.36;
    const quick = p.profile.name === "JET" && p.move === "cross";
    const pace = 7.4 + 0.2 * (p.profile.handle - 5) + (quick ? 1 : 0);
    let forward, lateral;
    switch (p.move) {
      case "cross":
        forward = u < 0.55 ? 0.15 : 0.92;
        lateral = u < 0.16 ? -0.88 : u < 0.72 ? 1 : 0.26;
        break;
      case "behind":
        forward = u < 0.68 ? -0.9 : 0.08;
        lateral = 0.7;
        break;
      case "spin":
        forward = 0.28 + 0.8 * u;
        lateral = Math.cos(Math.PI * u) * 1.28 + 0.25;
        break;
      case "tunnel": {
        // A square defender can seal the lane. A lunge opens it up.
        const stopped = attack(1 - p.team).some((q) => {
          const gap = (q.x - p.x) * dir;
          return (
            !q.reach &&
            !q.block &&
            gap > 0 &&
            gap < 1.08 &&
            Math.abs(q.z - p.z) < 0.58 &&
            Math.abs(q.vz) < 2
          );
        });
        if (stopped) {
          p.spin = 0;
          s.guard = 0;
          say("CUT OFF", 140, 0.5);
          return [-dir, 0, 2];
        }
        forward = 1;
        lateral = u < 0.45 ? 0.54 : -0.19;
        break;
      }
    }
    return [forward * dir, lateral * p.side, pace];
  }
  function cutting(p) {
    const advance = s.owner.x * sign(p.team);
    return (
      s.cutter === p && s.time >= s.cutStart && s.time < s.cutEnd && advance < 7
    );
  }
  function drive(p, dt) {
    const owner = s.owner,
      dir = sign(p.team),
      own = p.team === owner.team,
      manual = s.control[p.team] === p && p.team < players;
    let dx,
      dz,
      speed = 4.35;
    if (manual) {
      const input = inputs[p.team];
      [dx, dz] =
        !own && !s.flight ? jockey(p, owner, input, 1.34) : [input.x, input.y];
      speed = input.xBtn ? 6.45 : 4.85;
    } else {
      let target;
      if (s.flight?.kind === "loose") {
        const landing = s.flight.roll
          ? {
              x: s.ball.x + s.flight.roll.vx * 0.16,
              z: s.ball.z + s.flight.roll.vz * 0.16,
            }
          : s.flight.target;
        // Send one chaser and a second player to box out. The last
        // teammate stays available for an outlet after the recovery.
        const chase = nearest(
          attack(p.team).filter(
            (q) => q.team >= players || q !== s.control[q.team],
          ),
          landing,
        );
        if (p === chase) {
          target = landing;
          speed = 5.4;
        } else if (p.slot === (chase.slot + 1) % 3)
          target = { x: landing.x - dir * 1.2, z: landing.z * 0.58 };
        else
          target = { x: landing.x - dir * 3.8, z: landing.z > 0 ? -3.2 : 3.2 };
      } else if (s.flight?.kind === "shot")
        target = {
          x: dir * (own ? 6.6 + p.slot * 0.55 : -8.7 + p.slot * 0.4),
          z: [0, -2.4, 2.4][p.slot],
        };
      else if (p === owner) {
        const gap = distance(p, nearest(attack(1 - p.team), p)),
          d = distance(p, hoop(p.team));
        target = { x: dir * 8.8, z: d > 4 ? Math.sin(s.time * 2) * 2 : 0 };
        if (!s.flight && s.plan <= 0 && !s.hold && !p.spin) {
          if (d < 3.2 || s.clock < 4 || (d < 7 && gap > 2.2)) {
            s.gather = 0.42 + random() * 0.28;
            gather(p, true);
          } else if (
            s.clock > 6 &&
            (gap < 1.9 ||
              (cutting(s.cutter) &&
                distance(s.cutter, nearest(attack(1 - p.team), s.cutter)) >
                  2.1))
          )
            pass({ x: dir, y: 0 });
          else if (gap < 2.3 && p.cool <= 0)
            dribble(p, 0, Math.abs(p.z) > 1 ? -Math.sign(p.z) : 0);
          s.plan = 0.48 + random() * 0.58;
        }
      } else if (own) {
        const cut = cutting(p);
        const advance = owner.x * dir;
        const spacing = p.profile.shot >= 9 ? 4.35 : 7.35;
        // In the backcourt, flash to the ball and then clear the lane.
        const show = cut && advance <= 0;
        const flash = show
          ? Math.sin(
              (Math.PI * (s.time - s.cutStart)) / (s.cutEnd - s.cutStart),
            )
          : 0;
        target = {
          x:
            dir *
            (cut && !show
              ? 8.15
              : clamp(
                  advance + (p.lane > 0 ? 3.6 : 5) - flash * 1.55,
                  -3,
                  spacing,
                )),
          z:
            p.lane *
            (cut && !show
              ? owner.z * p.lane > 1.1
                ? 0.4
                : 1.65
              : 4.6 - flash * 2.1),
        };
        // Clear the driving lane when the handler attacks this wing.
        if (!cut && distance(target, owner) < 2.85) target.x -= dir * 3;
        // The trailing shooter stays in the kick-out lane instead of
        // crossing behind the shooting hand during the gather.
        if (!cut && p.x * dir < advance - 1.2 && (s.hold || s.time < 3.75)) {
          target.x = owner.x - 2.9 * dir;
          target.z = p.lane * 4.1;
        }
        if (cut && p.x * dir > advance) speed = 5.6;
      } else {
        const mark = roster[3 * owner.team + p.slot];
        const onBall = mark === owner;
        const cushion = onBall
          ? s.hold
            ? 1.06
            : owner.spin
              ? 2.1
              : 1.72
          : 2.28;
        target = {
          x: mark.x - dir * cushion,
          z: onBall ? mark.z * 0.88 : mark.z * 0.68,
        };
        if (onBall) {
          // Anticipate a drive, then close out on a shot.
          target.x += mark.vx * 0.16;
          target.z += mark.vz * 0.14;
          // Close on the dribbling hand when a stationary handler stalls.
          // Retreat between attempts so there is room to beat the press.
          if (
            !s.flight &&
            !s.hold &&
            !owner.spin &&
            !p.cool &&
            Math.hypot(owner.vx, owner.vz) < 1.35
          ) {
            const press = clamp((s.time - s.possessionStart - 2.05) * 2, 0, 1);
            const shade = Math.sin((s.time - s.possessionStart) * 3.2) * 0.28;
            target.x += dir * 0.52 * press;
            target.z += shade + (s.ball.z - owner.z) * press * 0.86;
          }
          speed = s.hold ? 5.5 : 5.05;
          if (p.bite > 0) {
            target.x = p.x - dir * 0.45;
            target.z = p.z + p.fakeSide * 1.3;
            speed = p.bite > 0.1 ? 5.1 : 1.5;
          }
        }
        if (
          mark === owner &&
          !s.flight &&
          p.cool <= 0 &&
          distance(owner, p) < blockRange(p, owner)
        ) {
          if (s.hold > 0.23 && s.hold < 0.32) {
            p.cool = 0.95;
            if (random() < 0.32) p.block = 0.56;
          } else if (
            s.guard <= 0 &&
            !s.hold &&
            owner.spin <= 0 &&
            !p.bite &&
            distance(p, s.ball) < 1.05 &&
            s.ball.y > 0.62 &&
            owner.beat < 0.55 &&
            s.time - (p.lastSwipe ?? -10) > 2.6
          ) {
            p.lastSwipe = s.time;
            swipe(p);
          }
        }
      }
      dx = target.x - p.x;
      dz = target.z - p.z;
    }
    speed *= 1 + (p.profile.speed - 7) * 0.035;
    if (p.spin > 0) [dx, dz, speed] = footwork(p);
    if (p === owner && s.hold) {
      speed = 0;
      if (p.dunk || p.layup) {
        const basket = hoop(p.team),
          d = distance(p, basket);
        const stop = p.dunk ? 0.55 : 1.05;
        if (d > stop) {
          dx = basket.x - p.x;
          dz = -p.z;
          speed = Math.min(p.dunk ? 4 : 2.8, (d - stop) * 6);
        }
      }
    }
    if (p.follow > 0 || p.block > 0 || p.reach > 0) speed *= 0.24;
    const norm = Math.max(1, Math.hypot(dx, dz)),
      ease = 1 - Math.exp(-dt * (p.spin ? 34 : 13));
    p.vx += ((speed * dx) / norm - p.vx) * ease;
    p.vz += ((speed * dz) / norm - p.vz) * ease;
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    for (const key of [
      "block",
      "cool",
      "spin",
      "reach",
      "hop",
      "follow",
      "bite",
    ])
      p[key] = Math.max(0, p[key] - dt);
    if (!p.follow && !(p === owner && s.hold)) p.dunk = p.layup = false;
  }
  s.cancelGather = () => {
    if (s.owner.team < players && !s.flight) {
      s.hold = 0;
      s.owner.dunk = s.owner.layup = false;
    }
  };
  s.tick = (dt) => {
    if (s.finished) return;
    s.time += dt;
    if (s.tip) {
      toss(dt);
      return;
    }
    s.ttl -= dt;
    s.guard -= dt;
    s.plan -= dt;
    if ((!s.flight || s.flight.kind === "pass") && (s.clock -= dt) <= 0) {
      inbound(1 - s.owner.team);
      say("SHOT CLOCK", 106);
      return;
    }
    if (s.flight?.kind === "tip") {
      for (const q of roster) q.block = Math.max(0, q.block - dt);
      advance(dt);
      return;
    }
    if (s.time >= s.cutEnd) {
      s.cutter = attack(s.owner.team).find(
        (p) => p !== s.owner && p !== s.cutter,
      );
      s.cutStart = s.time + 0.5 + random() * 0.9;
      s.cutEnd = s.cutStart + 1.3 + random() * 0.7;
    }
    // Resolve offensive protection before either team's defensive input.
    for (const t of [s.owner.team, 1 - s.owner.team])
      if (t < players) command(s.control[t], inputs[t]);
    if (s.hold) {
      if (
        s.owner.team < players &&
        !inputs[s.owner.team].x &&
        !inputs[s.owner.team].y
      )
        s.motion *= Math.exp(-dt * 3);
      s.hold += dt;
      if (s.owner.team >= players && s.hold >= s.gather) shoot();
    }
    for (const p of roster) drive(p, dt);
    // Split contact symmetrically. Leave shoulder room for the runner
    // passing a lunging defender and let teammates spread off the ball.
    for (const [i, p] of roster.entries()) {
      for (let j = i + 1; j < roster.length; j++) {
        const q = roster[j];
        const d = distance(p, q);
        const tunnel =
          (p.spin && p.move === "tunnel") || (q.spin && q.move === "tunnel");
        const width = tunnel
          ? 0.72
          : s.flight?.kind === "loose"
            ? 0.95
            : p.team === q.team
              ? 1.68
              : p === s.owner || q === s.owner
                ? 1.18
                : 1.45;
        if (d >= width) continue;
        const push = (width - d) / 2;
        const x = d ? ((p.x - q.x) * push) / d : 0;
        const z = d ? ((p.z - q.z) * push) / d : push;
        p.x += x;
        p.z += z;
        q.x -= x;
        q.z -= z;
      }
      p.x = clamp(p.x, -10.6, 10.6);
      p.z = clamp(p.z, -5.65, 5.65);
    }
    if (s.flight) advance(dt);
    else if (!s.hold) dribbleBall(dt);
    challenges(dt);
    s.window = shotWindow(
      s.owner,
      distance(s.owner, hoop(s.owner.team)),
      contest().pressure,
      s.motion || 0,
    );
  };
  return s;
}
