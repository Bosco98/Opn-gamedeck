// Court coordinates are in metres. The rim has 19 cm of radial clearance.
export const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const sign = (t) => (t ? -1 : 1);
export const hoop = (t) => ({ x: 9.6 * sign(t), z: 0, y: 2.95 });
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
// Early releases fall short. Late releases carry long. Defenders disrupt lateral aim.
export function trajectory({ p, hold, pressure, motion, dunk, random }) {
  const basket = hoop(p.team),
    d = distance(p, basket),
    dx = (basket.x - p.x) / (d || 1) || sign(p.team),
    dz = (basket.z - p.z) / (d || 1);
  const window = windowSize(d, pressure, motion, p.slot);
  const error = (hold - peak) / window;
  const scatter =
    0.087 +
    d * 0.023 +
    Math.max(0, d - 7) * 0.092 +
    pressure * 0.32 +
    motion * 0.13;
  const depth = clamp(error * 0.14, -1.8, 1.25) + (random() - 0.5) * scatter;
  const lateral = (random() * 2 - 1) * scatter;
  const factor = dunk ? 0.32 : 1;
  const offset = Math.hypot(depth, lateral) * factor;
  return {
    x: basket.x + factor * (dx * depth - dz * lateral),
    z: factor * (dz * depth + dx * lateral),
    y: basket.y,
    offset,
    points: d >= 6.1 ? 3 : 2,
    label:
      Math.abs(error) > 1
        ? error < 0
          ? "EARLY"
          : "LATE"
        : pressure > 0.46
          ? "CONTESTED"
          : dunk
            ? "DUNK"
            : motion > 0.6
              ? "OFF BALANCE"
              : d > 8
                ? "DEEP"
                : "ON TIME",
  };
}
export function match({
  roster,
  players,
  inputs,
  fx,
  end,
  random = Math.random,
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
  function receive(p, reset = true) {
    s.owner = p;
    s.control[p.team] = p;
    s.flight = null;
    s.hold = 0;
    s.guard = 0.43;
    s.plan = 0.48 + random() * 0.55;
    s.gather = 0;
    if (reset) {
      s.clock = 16;
      s.control[1 - p.team] = nearest(attack(1 - p.team), p);
    }
  }
  function inbound(t) {
    for (const [i, p] of roster.entries()) {
      Object.assign(p, {
        slot: i % 3,
        team: +(i >= 3),
        vx: 0,
        vz: 0,
        phase: 0,
        spin: 0,
        block: 0,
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
      if (q.block > 0.12 && q.block < 0.51 && d < 1.65 && facing > 0)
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
      0.035 * q.x * sign(p.team);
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
      p.dunk ? 0.21 : 0.45 + d * 0.064,
      p.dunk ? 0.24 : 1.04 + d * 0.16,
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
    if (f.kind === "pass") {
      const q = nearest(attack(1 - p.team), b);
      if (u > 0.1 && distance(q, b) < (q.reach > 0 ? 1 : 0.42)) {
        receive(q);
        say("INTERCEPTED", 175);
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
        (p.dunk ? "SLAM" : p.team ? "BLAZE" : "VOLT") + " +" + f.target.points,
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
      const cost = (q) => distance(q, b) - (q.hop > 0 ? 0.75 : 0);
      const q = roster.reduce((a, c) => (cost(a) < cost(c) ? a : c));
      if (u === 1) {
        f.ground = (f.ground || 0) + dt;
        b.y +=
          Math.abs(Math.sin(f.ground * 10)) * 0.74 * Math.exp(-f.ground * 2.6);
      }
      if (u > 0.38 && b.y < 1.9 + (q.hop > 0 ? 0.85 : 0) && cost(q) < 1.05) {
        receive(q);
        say(p.team === q.team ? "SECOND CHANCE" : "REBOUND", 255, 0.68);
      }
    }
  }
  function command(p, input) {
    if (p === s.owner && !s.flight) {
      if (input.press.b) {
        pass(input);
        return;
      }
      if (input.press.y && p.cool <= 0) {
        p.spin = 0.36;
        p.cool = 1.18;
        s.guard = 0.4;
      }
      if (input.press.a && !s.hold) {
        s.motion = clamp(Math.hypot(p.vx, p.vz) / 6, 0, 1);
        p.dunk = input.xBtn && distance(p, hoop(p.team)) < 2.25;
        s.hold = 0.001;
      }
      if (s.hold && (!input.a || s.hold >= 1.08)) shoot();
    } else if (s.flight?.kind === "loose" || s.flight?.kind === "shot") {
      if (input.press.b)
        s.control[p.team] = nearest(
          attack(p.team).filter((q) => q !== p),
          s.flight.target,
        );
      if (input.press.a && p.cool <= 0) {
        p.hop = 0.45;
        p.cool = 0.68;
      }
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
        p.reach = 0.26;
        p.cool = 0.78;
        if (
          !s.hold &&
          s.guard <= 0 &&
          distance(p, s.owner) < 1.43 &&
          s.owner.spin <= 0
        ) {
          receive(p);
          say("STEAL", 190);
        }
      }
    }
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
      dx = input.x;
      dz = input.y;
      speed = input.xBtn ? 6.45 : 4.85;
      if (p.spin > 0) {
        speed = 8;
        if (!dx && !dz) dx = dir;
      }
    } else {
      let target;
      if (s.flight?.kind === "loose") target = s.flight.target;
      else if (s.flight?.kind === "shot")
        target = {
          x: dir * (own ? 6.6 + p.slot * 0.55 : -8.7 + p.slot * 0.4),
          z: [0, -2.4, 2.4][p.slot],
        };
      else if (p === owner) {
        const gap = distance(p, nearest(attack(1 - p.team), p)),
          d = distance(p, hoop(p.team));
        target = { x: dir * 8.8, z: d > 4 ? Math.sin(s.time * 2) * 2 : 0 };
        if (!s.flight && s.plan <= 0 && !s.hold) {
          if (d < 3.2 || s.clock < 4 || (d < 7 && gap > 2.2)) {
            s.gather = 0.42 + random() * 0.28;
            s.motion = 0.18;
            p.dunk = d < 1.8;
            s.hold = 0.001;
          } else if (gap < 1.9 && s.clock > 7) pass({ x: dir, y: 0 });
          else if (gap < 2.3) {
            p.spin = 0.36;
            s.guard = 0.4;
          }
          s.plan = 0.85;
        }
      } else if (own) {
        const wing = attack(p.team)
          .filter((q) => q !== owner)
          .indexOf(p);
        target = {
          x:
            dir *
            clamp(
              owner.x * dir + 4.3 + 1.5 * Math.sin(s.time + p.slot),
              -3,
              8.5,
            ),
          z: (wing ? 1 : -1) * (3.6 + Math.cos(s.time)),
        };
      } else {
        const mark = roster[3 * owner.team + p.slot];
        target = {
          x: mark.x - dir * (mark === owner ? 1.27 : 1.94),
          z: mark.z * 0.86,
        };
        if (
          mark === owner &&
          !s.flight &&
          p.cool <= 0 &&
          distance(owner, p) < 1.65
        ) {
          if (s.hold > 0.23 && s.hold < 0.32) {
            p.cool = 0.95;
            if (random() < 0.32) p.block = 0.56;
          } else if (
            s.guard <= 0 &&
            !s.hold &&
            owner.spin <= 0 &&
            random() < dt * 0.23
          ) {
            p.reach = 0.24;
            p.cool = 1;
            s.guard = 0.25;
            if (distance(owner, p) < 1.38 && random() < 0.58) {
              receive(p);
              say("STOLEN", 175);
            }
          }
        }
      }
      dx = target.x - p.x;
      dz = target.z - p.z;
    }
    if (p === owner && s.hold) {
      speed = 0;
      if (p.dunk) {
        const basket = hoop(p.team),
          d = distance(p, basket);
        if (d > 0.55) {
          dx = basket.x - p.x;
          dz = -p.z;
          speed = Math.min(4, (d - 0.55) * 6);
        }
      }
    }
    if (p.follow > 0 || p.block > 0 || p.reach > 0) speed *= 0.24;
    const norm = Math.max(1, Math.hypot(dx, dz)),
      ease = 1 - Math.exp(-dt * 13);
    p.vx += ((speed * dx) / norm - p.vx) * ease;
    p.vz += ((speed * dz) / norm - p.vz) * ease;
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    for (const key of ["block", "cool", "spin", "reach", "hop", "follow"])
      p[key] = Math.max(0, p[key] - dt);
    if (!p.follow && !(p === owner && s.hold)) p.dunk = false;
  }
  s.cancelGather = () => {
    if (s.owner.team < players && !s.flight) {
      s.hold = 0;
      s.owner.dunk = false;
    }
  };
  s.tick = (dt) => {
    if (s.finished) return;
    s.time += dt;
    s.ttl -= dt;
    s.guard -= dt;
    s.plan -= dt;
    if ((!s.flight || s.flight.kind === "pass") && (s.clock -= dt) <= 0) {
      inbound(1 - s.owner.team);
      say("SHOT CLOCK", 106);
      return;
    }
    for (let t = 0; t < players; t++) command(s.control[t], inputs[t]);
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
    for (const p of roster) {
      for (const q of roster) {
        if (p === q) continue;
        const d = distance(p, q),
          width = p.spin || q.spin ? 0.54 : 0.88;
        if (d < width && d > 0) {
          p.x += ((p.x - q.x) * (width - d) * 0.5) / d;
          p.z += ((p.z - q.z) * (width - d) * 0.5) / d;
        }
      }
      p.x = clamp(p.x, -10.6, 10.6);
      p.z = clamp(p.z, -5.65, 5.65);
    }
    if (s.flight) advance(dt);
    s.window = windowSize(
      distance(s.owner, hoop(s.owner.team)),
      contest().pressure,
      s.motion || 0,
      s.owner.slot,
    );
  };
  return s;
}
