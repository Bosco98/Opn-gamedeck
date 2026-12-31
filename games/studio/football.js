import { commit, contact, jockey } from "./challenge.js";
import { clubs } from "./palette.js";
import { clamp, distance, sign, profiles, peak } from "./street.js";

export const line = 10.65,
  post = 2.02,
  bar = 2.05,
  touch = 6.62;

export const squad = profiles.map((p, i) => ({
  ...p,
  name: ["RIO", "INES", "RAFA", "NOA", "ZURI", "FINN"][i],
  signature: [
    "Quick feet",
    "Long shots",
    "Close finish",
    "Ball winner",
    "Placement",
    "Shot blocker",
  ][i],
  description: [
    "Accelerate through gaps and cut more often",
    "Find the corner from distance",
    "Hit harder inside the box",
    "Tackle from further away",
    "Thread shots past a defender",
    "Block a wider path to goal",
  ][i],
}));
const nearest = (list, pos) =>
  list.reduce((best, p) => (distance(p, pos) < distance(best, pos) ? p : best));
const idle = { x: 0, y: 0, press: {} };

export function football({ players, roster, inputs, fx, end }) {
  const sides = [roster.slice(0, 3), roster.slice(3)];
  const ball = { x: 0, y: 0.22, z: 0, vx: 0, vz: 0, vy: 0 };
  const s = {
    football: true,
    ball,
    roster,
    score: [0, 0],
    clock: 120,
    time: 0,
    hold: 0,
    window: 0.135,
    control: [],
    flight: null,
    ttl: 0,
    overtime: false,
    done: false,
  };
  const say = (message, ttl = 0.85) => Object.assign(s, { message, ttl });
  let age = 0,
    protectedTime = 0,
    freeze = 0;
  function possess(p, shield = 0.22) {
    for (const q of roster) q.pressure = 0;
    s.owner = p;
    s.control[p.team] = p;
    s.flight = null;
    s.hold = 0;
    age = 0;
    protectedTime = shield;
    // Cushion a received pass without moving the ball to a new socket.
    ball.vx *= 0.18;
    ball.vz *= 0.18;
    ball.vy = Math.min(0, ball.vy);
    p.trap = s.time ? 0.16 : 0;
    p.trapSide =
      (ball.x - p.x) * Math.cos(p.yaw) - (ball.z - p.z) * Math.sin(p.yaw) < 0
        ? -1
        : 1;
    p.touchYaw = Math.atan2(ball.x - p.x, ball.z - p.z);
    p.challenge = null;
  }
  function kickoff(team) {
    for (const [i, p] of roster.entries()) {
      const slot = i % 3,
        t = Math.floor(i / 3),
        k = sign(t);
      Object.assign(p, {
        team: t,
        slot,
        profile: squad[p.identity ?? i],
        x: -k * [team === t ? 0.58 : 3, 4.5, 8.6][slot],
        z: [0, t ? 3.6 : -3.6, 0][slot],
        vx: 0,
        vz: 0,
        yaw: (k * Math.PI) / 2,
        phase: 0,
        challenge: null,
        trap: 0,
        touchPhase: 0,
        touchYaw: (k * Math.PI) / 2,
        lostAt: -1,
        kick: 0,
        spin: 0,
        cool: 0,
        cut: 0,
        guardBlend: 0,
        stun: 0,
      });
    }
    s.control = sides.map((a) => a[0]);
    possess(s.control[team], 1.02);
    ball.x = ball.z = ball.vx = ball.vz = ball.vy = 0;
    ball.y = 0.22;
    say(
      s.overtime
        ? "Golden goal wins"
        : team
          ? "Tide   ◀   Kickoff"
          : "Kickoff   ▶   Sol",
      1.2,
    );
  }
  kickoff(0);
  function finish() {
    s.done = true;
    end(
      clubs[+(s.score[1] > s.score[0])] + " win",
      "Full time   /   Sol  " + s.score[0] + " – " + s.score[1] + "  Tide",
    );
  }
  function kick(p, kind, target, power, lift, bend = 0) {
    const d = Math.max(0.01, distance(ball, target));
    ball.vx = ((target.x - ball.x) * power) / d;
    ball.vz = ((target.z - ball.z) * power) / d;
    ball.vy = lift;
    s.flight = { kind, age: 0, bend, target, start: { ...ball } };
    p.kick = 0.32;
    p.aim = Math.atan2(ball.vx, ball.vz);
    for (const q of roster) q.pressure = 0;
    s.hold = 0;
    fx(kind === "pass" ? 215 : 138, 0.16);
  }
  function pass(p, input) {
    const candidates = sides[p.team].filter((q) => q !== p);
    function rank(q) {
      const k = sign(p.team),
        d = distance(q, p);
      const pointing =
        ((q.x - p.x) * input.x + (q.z - p.z) * input.y) / Math.max(d, 0.1);
      const space = distance(q, nearest(sides[1 - p.team], q));
      return pointing * 10 + Math.min(space, 4) + k * q.x * 0.28;
    }
    const q = candidates.sort((a, b) => rank(b) - rank(a))[0];
    const lead = distance(q, ball) / 15;
    kick(
      p,
      "pass",
      {
        x: clamp(q.x + q.vx * lead * 0.55, -10, 10),
        z: clamp(q.z + q.vz * lead * 0.55, -6, 6),
      },
      15,
      0.88,
    );
    s.flight.receiver = q;
    s.control[p.team] = q;
    say("Pass · " + q.profile.name, 0.56);
  }
  function shoot(p, input, cpu = false) {
    const k = sign(p.team),
      d = line - p.x * k;
    const error = Math.abs(s.hold - peak);
    const clean = error <= s.window;
    const skill = d < 4.6 ? p.profile.finish : p.profile.shot;
    const guard = nearest(sides[1 - p.team], { x: line * k, z: 0 });
    const corner = Math.abs(input.y) > 0.21 ? input.y : guard.z >= 0 ? -1 : 1;
    const aim = corner * (cpu ? 1.32 : 1.49);
    const miss = cpu
      ? 0
      : Math.max(0, d - 7) * 0.074 +
        Math.max(0, error - s.window) *
          (d * 0.45 + 1.15) *
          (1.25 - skill * 0.05);
    const high = s.hold > 0.8;
    const height = high ? 7.8 : clean ? 3.25 : 1.45;
    kick(
      p,
      "shot",
      { x: k * line, z: aim + corner * miss },
      (cpu ? 13 : 14) + skill * 0.38 + (clean ? 3 : 0),
      height,
      -corner * (clean ? 3.6 : 0),
    );
    say(clean ? "Clean strike" : high ? "High shot" : "Low shot");
  }
  function goal(team) {
    s.score[team]++;
    s.flight = { kind: "net", team, start: { ...ball }, age: 0 };
    freeze = 1.35;
    for (const q of roster) {
      q.challenge = null;
      q.vx = q.vz = q.kick = q.cut = q.pressure = 0;
    }
    say(clubs[team] + "  /  GOAL!", freeze);
    fx(780, 0.62);
  }
  function updateBall(dt) {
    const f = s.flight;
    if (!f) {
      const p = s.owner,
        k = sign(p.team),
        speed = Math.hypot(p.vx, p.vz);
      const desired = s.hold
        ? (k * Math.PI) / 2
        : speed > 0.6
          ? Math.atan2(p.vx, p.vz)
          : (Math.PI / 2) * k;
      // Drive a rolling ball with short touches. Its velocity survives a turn.
      // Roll around the plant foot during a reversal.
      const delta = desired - p.touchYaw;
      p.touchYaw += clamp(
        Math.atan2(Math.sin(delta), Math.cos(delta)),
        -dt * 14,
        dt * 14,
      );
      const dir = p.touchYaw;
      p.touchPhase += dt * (4 + speed * 2.7);
      const run = Math.min(1, speed / 6);
      const reach = s.hold
        ? 0.48
        : 0.49 + run * (0.26 + 0.19 * Math.sin(p.touchPhase));
      const side = run * 0.145 * Math.sin(0.5 * p.touchPhase);
      const tx = p.x + Math.sin(dir) * reach + Math.cos(dir) * side;
      const tz = p.z + Math.cos(dir) * reach - Math.sin(dir) * side;
      const response = 1 - Math.exp(-23 * dt);
      ball.vx += (p.vx + (tx - ball.x) * 12 - ball.vx) * response;
      ball.vz += (p.vz + (tz - ball.z) * 12 - ball.vz) * response;
      ball.x = clamp(ball.x + ball.vx * dt, -line + 0.04, line - 0.04);
      ball.z = clamp(ball.z + ball.vz * dt, -touch, touch);
      ball.vy -= 18 * dt;
      ball.y = Math.max(0.22, ball.y + ball.vy * dt);
      if (ball.y === 0.22)
        ball.vy = run * Math.max(0, Math.cos(p.touchPhase)) * 0.78;
      return;
    }
    f.age += dt;
    ball.vz += f.bend * dt;
    ball.vy -= 15 * dt;
    ball.x += ball.vx * dt;
    ball.z += ball.vz * dt;
    ball.y += ball.vy * dt;
    if (ball.y < 0.22) {
      ball.y = 0.22;
      ball.vy = Math.abs(ball.vy) * 0.35;
    }
    const drag = Math.exp(-dt * (ball.y < 0.25 ? 1.05 : 0.21));
    ball.vx *= drag;
    ball.vz *= drag;
    function rebound() {
      f.kind = "loose";
      f.bend = 0;
      fx(121);
      say("Rebound", 0.46);
    }
    if (Math.abs(ball.z) > touch) {
      ball.vz *= -0.74;
      ball.z = Math.sign(ball.z) * touch;
      rebound();
    }
    if (Math.abs(ball.x) >= line) {
      if (Math.abs(ball.z) < post - 0.14 && ball.y < bar - 0.12) {
        goal(+(ball.x < 0));
        return;
      }
      ball.vx *= -0.64;
      ball.x = Math.sign(ball.x) * (line - 0.01);
      rebound();
    }
    if (f.age < (f.kind === "loose" ? 0.17 : 0.04)) return;
    let closest = null,
      best = Infinity;
    for (const q of roster) {
      if (q.stun > 0 || (q === s.owner && f.age < 0.27)) continue;
      const shot = f.kind === "shot";
      if (shot && q.team === s.owner.team) continue;
      const d = distance(q, ball);
      if (
        d < best &&
        d < (shot ? 0.43 + 0.034 * q.profile.defense : 0.78) &&
        ball.y < (shot ? 1.58 : 0.68)
      ) {
        best = d;
        closest = q;
      }
    }
    if (closest) {
      if (f.kind === "shot" && Math.hypot(ball.vx, ball.vz) > 7) {
        const nx = (ball.x - closest.x) / (best || 1),
          nz = (ball.z - closest.z) / (best || 1);
        const vn = Math.min(0, ball.vx * nx + ball.vz * nz);
        ball.vx = (ball.vx - 1.8 * vn * nx) * 0.51;
        ball.vz = (ball.vz - 1.8 * vn * nz) * 0.51;
        ball.vy = 1.7;
        loose("Blocked");
        return;
      }
      if (f.kind === "loose") say("Recovered · " + closest.profile.name);
      else if (closest.team !== s.owner.team) {
        say("Intercepted");
        fx(98);
      }
      possess(closest, 0.45);
      return;
    }
    if (f.age > 1.15) f.kind = "loose";
  }
  function drive(p, x, z, speed, dt) {
    const norm = Math.max(1, Math.hypot(x, z));
    const blend = 1 - Math.exp(-dt * 13);
    const v = p.stun > 0 ? 0 : speed * (0.84 + 0.022 * p.profile.speed);
    p.vx += ((v * x) / norm - p.vx) * blend;
    p.vz += ((v * z) / norm - p.vz) * blend;
    p.x += p.vx * dt;
    p.z += p.vz * dt;
  }
  function loose(message) {
    s.hold = 0;
    s.flight = { kind: "loose", age: 0, bend: 0 };
    say(message, 0.58);
    fx(115, 0.16);
  }
  function tackle(p, input) {
    p.cool = 0.96;
    commit(p, ball, 0.36, input);
  }
  function challenges(dt) {
    for (const p of roster) {
      const c = p.challenge;
      if (!c) continue;
      const hit = contact(
        p,
        ball,
        s.owner,
        dt,
        0.91 + 0.037 * p.profile.defense,
        !s.flight &&
          s.owner.team !== p.team &&
          protectedTime <= 0 &&
          !s.owner.cut &&
          !p.stun,
      );
      if (!hit) continue;
      const sn = Math.sin(c.yaw),
        cs = Math.cos(c.yaw);
      const offset = (ball.x - s.owner.x) * cs - (ball.z - s.owner.z) * sn;
      const side = c.sweep || (Math.abs(offset) > 0.09 ? Math.sign(offset) : 1);
      ball.vx = ball.vx * 0.18 + sn * 3.1 + side * cs * 3.8;
      ball.vz = ball.vz * 0.18 + cs * 3.1 - side * sn * 3.8;
      ball.vy = 1.85;
      s.owner.stun = 0.14;
      s.owner.lostAt = s.time;
      loose("Poked loose");
    }
  }
  function update(dt, first) {
    s.time += dt;
    s.ttl -= dt;
    if (freeze > 0) {
      freeze -= dt;
      s.flight.age += dt;
      ball.x +=
        (Math.sign(ball.x) * (line + 0.77) - ball.x) * (1 - Math.exp(-dt * 12));
      ball.y = Math.max(0.22, ball.y - 3 * dt);
      if (freeze <= 0) {
        if (s.overtime || Math.max(...s.score) >= 3) finish();
        else kickoff(+(ball.x > 0));
      }
      return;
    }
    if (!s.overtime) {
      s.clock = Math.max(0, s.clock - dt);
      if (!s.clock) {
        if (s.score[0] !== s.score[1]) {
          finish();
          return;
        }
        s.overtime = true;
        say("Next goal wins", 2);
      }
    }
    protectedTime -= dt;
    age += dt;
    for (const p of roster)
      for (const key of ["stun", "cool", "cut", "kick", "trap"])
        p[key] = Math.max(0, p[key] - dt);
    for (let team = 0; team < players; team++) {
      const input = inputs[team] || idle,
        p = s.control[team];
      if (p.stun > 0 || p.challenge) continue;
      const press = first ? input.press : idle.press;
      if (!s.flight && s.owner === p) {
        if (press.b) pass(p, input);
        else if (press.y && !p.cool && !s.hold) {
          for (const q of sides[1 - team])
            if (distance(p, q) < 2.1 && (q.pressure > 0 || q.challenge)) {
              q.stun = 0.31;
              q.cool = 0.92;
              q.pressure = 0;
            }
          p.cut = 0.29;
          p.cool = 1.44 - p.profile.handle * 0.063;
          p.side =
            Math.abs(input.y) > 0.25 ? Math.sign(input.y) : p.z > 0 ? -1 : 1;
          say("Step over", 0.48);
          fx(260);
        } else if (s.hold || press.a) {
          s.hold += dt;
          if (!input.a || s.hold >= 1) shoot(p, input);
        }
      } else if (press.b) {
        s.control[team] = nearest(
          sides[team].filter((q) => q !== p),
          ball,
        );
      } else if (press.a && !p.cool && !s.flight) tackle(p, input);
    }
    for (const team of [0, 1]) {
      const k = sign(team),
        own = s.owner.team === team;
      const bots = sides[team].filter(
        (p) => team >= players || s.control[team] !== p,
      );
      const hunter = nearest(bots, ball);
      const cover = nearest(
        bots.filter((p) => p !== hunter),
        { x: -line * k, z: 0 },
      );
      for (const p of sides[team]) {
        const user = team < players && p === s.control[team],
          input = inputs[team] || idle;
        const carrier = p === s.owner && !s.flight;
        if (user || p !== hunter || own) p.pressure = 0;
        p.marking = !own && distance(p, ball) < 2.5;
        if (p.challenge) {
          const c = p.challenge;
          drive(
            p,
            Math.sin(c.yaw),
            Math.cos(c.yaw),
            c.age >= c.duration * 0.4
              ? 0
              : clamp((c.distance - 0.65) * 6, 0, 3.7),
            dt,
          );
          continue;
        }
        if (p.cut > 0) {
          drive(p, k * 0.65, p.side, 8, dt);
          continue;
        }
        if (user) {
          const [x, z] =
            !own && !s.flight
              ? jockey(p, s.owner, input, 1.13)
              : [input.x, input.y];
          drive(p, x, z, carrier && s.hold ? 2.65 : input.xBtn ? 6.8 : 4.7, dt);
          continue;
        }
        let x,
          z,
          v = 4.25;
        if (carrier) {
          const danger = distance(nearest(sides[1 - team], p), p);
          const d = line - k * p.x;
          x = k * 9.8;
          z = 1.75 * Math.sin(age * 2 + p.slot);
          if (s.hold || (age > 0.52 && d < 5.9 && Math.abs(p.z) < 4)) {
            s.hold += dt * 1.55;
            v = 1.2;
            if (s.hold >= peak) shoot(p, idle, true);
          } else if (age > 1.2 && (danger < 1.65 || age > 3.4)) pass(p, idle);
        } else if (
          s.flight?.kind === "shot" &&
          !own &&
          s.flight.age < 0.22 - 0.011 * p.profile.defense
        ) {
          x = p.x;
          z = p.z;
        } else if (
          s.flight &&
          (s.flight.receiver === p ||
            ((!own || s.flight.kind === "loose") && p === hunter))
        ) {
          x = ball.x + ball.vx * 0.12;
          z = ball.z + ball.vz * 0.12;
          v = 5.15;
        } else if (own) {
          const wing = p.slot === 1 || (s.owner.slot === 1 && p.slot === 0);
          x = k * clamp(ball.x * k + (wing ? 4 : -4), -8.7, 8.4);
          z = wing
            ? Math.abs(ball.z) > 2
              ? -Math.sign(ball.z) * 4.4
              : p.z < 0
                ? -4.4
                : 4.4
            : -ball.z * 0.46;
          if (!s.flight && age > 0.65) {
            const run = Math.sin((age - 0.65) * 2.3);
            x = clamp(x + k * run * (wing ? 1.7 : -1), -8.8, 8.8);
            z += (wing ? -Math.sign(z) : 1) * 0.86 * Math.abs(run);
          }
        } else if (p === hunter) {
          // Contain the carrier before committing a foot. Leave the lane
          // free when the human defender is already marking.
          const help =
            team < players && distance(s.control[team], s.owner) < 1.85;
          const gap = help ? 2.2 : 1.24;
          const dx = p.x - s.owner.x,
            dz = p.z - s.owner.z;
          // Cut off the lane to goal. Circle a shield rather than poking
          // repeatedly through the carrier's back.
          const flank =
            Math.abs(dz) > 0.18 ? Math.sign(dz) : p.slot === 1 ? -1 : 1;
          const trailing = dx * k > 0;
          x = s.owner.x - k * gap + (help ? 0 : s.owner.vx * 0.07);
          z =
            s.owner.z +
            (help
              ? s.owner.z > 0
                ? -1
                : 1
              : trailing
                ? flank * 1.25
                : s.owner.vz * 0.09 + flank * 0.58);
          v = team < players ? 4.35 : 3.92;
          if (
            !s.flight &&
            !p.cool &&
            !help &&
            !trailing &&
            distance(p, ball) < 1.48 &&
            distance(p, s.owner) < 1.86 &&
            age > 0.38
          ) {
            p.pressure += dt;
            if (p.pressure > 0.39 && protectedTime <= 0) {
              tackle(p);
              p.pressure = 0;
            }
          } else p.pressure = 0;
        } else if (p === cover) {
          x = -k * 9.18;
          z = clamp(ball.z * 0.38, -1.42, 1.42);
        } else {
          x = (ball.x - k * 9) * 0.5;
          z = -ball.z * 0.52;
        }
        drive(p, (x - p.x) * 1.7, (z - p.z) * 1.7, v, dt);
      }
    }
    for (let i = 0; i < 6; i++) {
      const p = roster[i];
      for (const q of roster.slice(i + 1)) {
        const d = distance(p, q);
        const width = p.cut || q.cut ? 0.56 : p.team === q.team ? 1.12 : 0.87;
        if (d >= width) continue;
        const force = ((width - d) * 0.5) / (d || 1),
          dx = (p.x - q.x) * force,
          dz = d ? (p.z - q.z) * force : force;
        p.x += dx;
        p.z += dz;
        q.x -= dx;
        q.z -= dz;
      }
    }
    for (const p of roster) {
      p.x = clamp(p.x, -10.2, 10.2);
      p.z = clamp(p.z, -6.3, 6.3);
    }
    updateBall(dt);
    challenges(dt);
  }
  s.tick = (dt) => {
    const steps = Math.ceil(dt * 90);
    for (let i = 0; i < steps && !s.done; i++) update(dt / steps, i === 0);
  };
  s.cancelGather = () => {
    s.hold = 0;
  };
  return s;
}
