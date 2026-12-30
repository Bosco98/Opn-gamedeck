export const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const { sin, cos, abs, hypot, PI } = Math;
const RAD = PI * 2;
export const distance = (p, q) => hypot(p.x - q.x, p.z - q.z);
export const isRoad = (id) => !["ink", "court", "isle"].includes(id);
export const colors = [0x31e5ef, 0xff5075, 0xffcb34, 0x875cff, 0x8ce063, 0xff7d33];
export const pads = [
  [0, 0, 6, 0],
  [-9, -5, 4, 0.65],
  [-13, 4, 4, 1.5],
  [-5, 12, 5, 0.75],
  [5, 10, 4, 1.7],
  [12, 4, 4, 0.8],
  [12, -6, 5, 1.6],
  [4, -12, 5, 0.65],
  [-5, -13, 4, 1.4],
].map(([x, z, r, y]) => ({ x, z, r, y }));
export function floor(p) {
  return Math.max(-2, ...pads.map((q) => (distance(p, q) < q.r ? q.y : -2)));
}
export const tiles = Array.from({ length: 187 }, (_, i) => ({
  x: (i % 17) - 8,
  z: Math.floor(i / 17) - 5,
}));
const routes = {
  gt: [27, 54, 9, 24],
  kart: [18, 45, 7, 18],
  jet: [24, 70, 14, 35],
  wall: [12, 48, 4, 22],
  bike: [17, 58, 6, 17],
  deck: [13, 42, 4, 18],
  ski: [16, 65, 4, 29],
};
export function path(s, id) {
  const [a, b, c, d] = routes[id] || routes.gt;
  return a * sin(s / b) + c * sin(s / d);
}
export const hill = (s, id) =>
  id === "jet"
    ? 6 * sin(s / 32)
    : id === "ski" || id === "bike" || id === "deck"
      ? 2 * sin(s / 32) - s * 0.095
      : 3 * sin(s / 49);
export const width = (id) => ({ gt: 8, kart: 7, wall: 4.6, ski: 9, deck: 6, bike: 6, jet: 7 })[id];
const lengths = { gt: 1780, kart: 1100, jet: 1950, wall: 860, deck: 740, ski: 1010, bike: 850 };
export function start(id, count = 1) {
  const road = isRoad(id),
    len = lengths[id];
  const field = road ? (["kart", "gt", "jet"].includes(id) ? 6 : count) : id === "isle" ? count : 2;
  const riders = Array.from({ length: field }, (_, i) => ({
    i,
    bot: i >= count,
    x: road ? (field === 1 ? 0 : i % 2 ? 2 : -2) : id === "isle" ? i * 1.5 : i ? 4 : -4,
    z: 0,
    y: 0,
    vy: 0,
    dx: 0,
    dz: 0,
    face: 0,
    s: -Math.floor(i / 2) * 5,
    speed: 0,
    score: 0,
    cool: 0,
    stun: 0,
    energy: id === "jet" ? 45 : 0,
    turn: 0,
    angle: 0,
    tricks: 0,
    next: 0,
    combo: 0,
    held: 0,
    charge: 0,
    penalty: 0,
    clock: 44,
    home: { x: 0, z: 0 },
    air: 0,
  }));
  const objects = [];
  if (road)
    for (
      let n = 0, s = 42;
      s < len - 10;
      n++, s += id === "gt" ? 68 : id === "ski" ? 39 : id === "deck" ? 52 : 45
    ) {
      const kind = {
        gt: "apex",
        ski: "gate",
        bike: "ramp",
        kart: "crate",
        jet: n % 3 === 2 ? "beam" : "ring",
        wall: n % 3 === 2 ? "gap" : "lantern",
        deck: n % 2 ? "rail" : "coin",
      }[id];
      objects.push({ kind, s, x: kind === "gap" ? 0 : sin(n * 2.32 + 0.8) * width(id) * 0.56 });
    }
  return {
    id,
    count,
    road,
    len,
    riders,
    objects,
    t: 0,
    winner: "",
    message: "",
    until: 0,
    paint: tiles.map(() => -1),
    shots: [],
    seeds: pads.filter((_, i) => [2, 3, 4, 6, 8].includes(i)).map((q) => ({ ...q, found: false })),
    ball: { owner: 0, lock: 1.55, x: 0, z: 0 },
    events: [],
  };
}
function note(g, p, text, tone = "gain") {
  g.actor = p.i;
  g.message = (g.count > 1 ? "P" + (p.i + 1) + " · " : "") + text;
  g.until = g.t + 1.05;
  g.events.push([p.i, tone]);
}
function finish(g, win) {
  if (!g.winner) {
    g.winner = win;
    g.events.push([0, "end"]);
  }
}
function result(g) {
  const [a, b] = g.riders;
  return a.score === b.score
    ? "Draw"
    : (a.score > b.score ? "Player 1" : b.bot ? "Computer" : "Player 2") + " wins";
}
function jump(p, h) {
  p.vy = h;
  p.y = 0.02;
  p.air = 0;
}
function flight(p, dt, gravity) {
  if (!p.y && !p.vy) return false;
  p.air += dt;
  p.vy -= gravity * dt;
  p.y += p.vy * dt;
  if (p.y > 0) return false;
  p.y = p.vy = 0;
  return true;
}
export function rank(g, p) {
  return 1 + g.riders.filter((q) => (p.done ? q.done && q.done < p.done : q.done || q.s > p.s)).length;
}
export function roadPoints(g, p) {
  return g.id === "ski" ? p.done + p.penalty : g.id === "wall" ? p.clock : p.score;
}
function race(g, p, k, dt) {
  const { id, len } = g,
    w = width(id);
  if (p.done) return;
  const max = { gt: 47, kart: 32, jet: 51, wall: 22, deck: 20, ski: 29, bike: 24 }[id];
  const ahead = g.riders
    .filter((q) => q.s > p.s && q.s - p.s < 16 && abs(q.x - p.x) < 2)
    .sort((a, b) => a.s - b.s)[0];
  const bend = (path(p.s + 8, id) - 2 * path(p.s, id) + path(p.s - 8, id)) / 64;
  let target = max,
    grip = 7,
    steer = k.x;
  p.boost = false;
  p.shield = false;
  p.grinding = false;
  if (p.bot) {
    steer = clamp((sin(g.t * 0.74 + p.i * 2.3) * w * 0.62 - p.x) * 0.55 + bend * 14, -1, 1);
    const pace = { gt: 0.882, kart: 0.88, jet: 0.91 }[id];
    target *=
      pace +
      0.029 * p.i +
      0.044 * sin(g.t * 0.47 + p.i) +
      clamp((g.riders[0].s - p.s) / 1200, -0.03, 0.04);
  } else if (id === "gt") {
    target *= k.b ? 0.41 : k.a ? 1 : 0.52;
    p.boost = k.a && ahead && ahead.s - p.s > 2.5;
    if (p.boost) target *= 1.13;
    if (p.turbo > g.t) target *= 1.14;
    grip = k.b ? 10 : 5.5;
  } else if (id === "kart") {
    if (k.b && abs(steer) > 0.3) {
      grip = 3;
      target *= 0.86;
      p.charge = Math.min(1, p.charge + dt);
    } else if (p.charge) {
      if (p.charge > 0.38) p.turbo = g.t + 1;
      p.charge = 0;
    }
    if (k.tap && p.energy) {
      const rival = g.riders.filter((q) => q.s > p.s && !q.done).sort((a, b) => a.s - b.s)[0];
      if (rival) {
        rival.stun = 1.4;
        note(g, p, "Pulse hit");
      } else {
        p.turbo = g.t + 1.65;
        note(g, p, "Clear road · Turbo");
      }
      p.energy = 0;
    }
    if (p.turbo > g.t) {
      p.boost = true;
      target *= 1.32;
    }
  } else if (id === "ski") {
    target *= k.b ? 0.54 : k.a ? 1.23 : 0.86;
    grip = k.b ? 11 : k.a ? 3 : 6;
  } else if (id === "jet") {
    p.shield = k.b && p.energy > 0;
    p.boost = !p.shield && k.a && p.energy > 0;
    if (p.boost || p.shield) p.energy = Math.max(0, p.energy - dt * (p.shield ? 9 : 23));
    if (p.boost) target *= 1.42;
  } else if (id === "wall") {
    target *= k.b ? 0.56 : 1;
    p.clock = Math.max(0, p.clock - dt);
    if (k.tap && !p.y) jump(p, 7.2);
    if (!p.clock) {
      p.done = g.t;
      p.failed = true;
      return;
    }
  } else if (id === "bike") {
    target *= k.a ? 1.12 : 0.75;
    if (p.y && k.b) p.angle += dt * RAD * 1.1;
    if (p.y && !k.b) p.angle += (Math.round(p.angle / RAD) * RAD - p.angle) * Math.min(1, dt * 9);
  } else if (id === "deck") {
    if (k.tap && !p.y) {
      jump(p, 7);
      p.flipped = false;
    } else if (k.tap && !p.flipped && p.vy > 0) {
      p.flipped = true;
      p.flipAt = g.t;
    }
    if (p.flipped) p.angle = RAD * clamp((g.t - p.flipAt) / 0.5, 0, 1);
    const rail = g.objects[p.next - 1];
    if (
      rail?.kind === "rail" &&
      p.s - rail.s < 20 &&
      k.b &&
      abs(p.x - rail.x) < 1.65 &&
      (p.onRail || p.y > 0.2)
    ) {
      p.x = rail.x;
      p.y = 0.85;
      p.vy = 0;
      p.score += dt * 55;
      p.grinding = true;
      steer = 0;
      if (!p.onRail) note(g, p, "Rail locked");
    }
    p.onRail = p.grinding;
  }
  if (p.stun) target *= 0.55;
  p.speed += (target - p.speed) * Math.min(1, dt * (p.speed > target ? 2.8 : 1.33));
  const slide = bend * p.speed * p.speed * (id === "gt" ? 0.87 : 0.48);
  p.dx += (steer * 12 - slide / grip - p.dx) * Math.min(1, grip * dt);
  p.x += p.dx * dt;
  if (abs(p.x) > w - 0.6) {
    p.x = Math.sign(p.x) * (w - 0.6);
    p.dx *= 0.25;
    p.speed *= Math.exp(-dt * 0.85);
  }
  p.s += p.speed * dt;
  const obj = g.objects[p.next];
  if (!p.bot && obj && p.s >= obj.s) {
    p.next++;
    const gap = abs(p.x - obj.x);
    switch (obj.kind) {
      case "gate":
        if (gap < 2.7) {
          p.score++;
          note(g, p, "Clean gate");
        } else {
          p.penalty += 2;
          note(g, p, "Missed gate +2 s", "miss");
        }
        break;
      case "crate":
        if (gap < 2) {
          p.energy = 1;
          note(g, p, "Pulse ready");
        }
        break;
      case "ring":
        if (gap < 2.5) {
          p.energy = Math.min(100, p.energy + 26);
          note(g, p, "Energy +26");
        }
        break;
      case "beam":
        if (gap < 2.7 && !p.shield) {
          p.stun = 1.65;
          note(g, p, "Barrier hit", "miss");
        }
        break;
      case "gap":
        if (p.y < 0.45) {
          p.clock = Math.max(0, p.clock - 3);
          p.stun = 0.6;
          note(g, p, "Broken stone −3 s", "miss");
        } else note(g, p, "Cleared");
        break;
      case "lantern":
        if (gap < 1.9) {
          p.clock += 2;
          p.score++;
          note(g, p, "Lantern +2 s");
        }
        break;
      case "ramp":
        if (gap < 2.8) {
          jump(p, 10);
          p.score += 20;
          note(g, p, "Airborne");
        }
        break;
      case "coin":
        if (gap < 1.6) {
          p.score += 90;
          note(g, p, "Token +90");
        }
        break;
      case "apex":
        if (gap < 2.3) {
          p.turbo = g.t + 0.95;
          p.score++;
          note(g, p, "Racing line");
        }
        break;
    }
  }
  if (!p.grinding && flight(p, dt, 17)) {
    if (id === "bike" && p.angle > 1) {
      if (cos(p.angle) > 0.63) {
        const points = 100 * Math.round(p.angle / RAD);
        p.score += points;
        note(g, p, "Clean flip +" + points);
      } else {
        p.stun = 1;
        note(g, p, "Rough landing", "miss");
      }
    }
    if (id === "deck" && p.flipped) {
      if (p.angle > 6) {
        p.combo = g.t - p.last < 3 ? Math.min(5, p.combo + 1) : 1;
        p.score += 40 * p.combo;
        p.last = g.t;
        note(g, p, "Flip ×" + p.combo);
      } else {
        p.stun = 0.5;
        note(g, p, "Late flip", "miss");
      }
      p.flipped = false;
    }
    p.angle = 0;
  }
  if (p.s >= len) p.done = g.t;
}
// Separate adjacent bodies without taking speed away from either player.
function separate(g) {
  const w = g.road ? width(g.id) - 0.6 : g.id === "court" ? 8.5 : 8.2;
  const length = g.id === "gt" ? 4.15 : g.id === "jet" ? 4 : 2.7;
  for (const p of g.riders)
    for (const q of g.riders) {
      if (p.i >= q.i || p.done || q.done) continue;
      if (g.road && (Math.abs(p.s - q.s) > length || Math.abs(p.y - q.y) > 1.6)) continue;
      const gap = g.road ? (g.id === "jet" ? 3 : g.riders.length === 2 ? 0.88 : 2.35) : 1.04;
      const dz = g.road ? 0 : p.z - q.z;
      const dist = hypot(p.x - q.x, dz);
      if (dist >= gap) continue;
      const push = (gap - dist) * 0.5;
      const dx = dist ? (p.x - q.x) / dist : -1;
      p.x = clamp(p.x + push * dx, -w, w);
      q.x = clamp(q.x - push * dx, -w, w);
      if (!g.road && dist) {
        const z = g.id === "court" ? 4.8 : 5.2;
        p.z = clamp(p.z + (push * dz) / dist, -z, z);
        q.z = clamp(q.z - (push * dz) / dist, -z, z);
      }
    }
}
function settle(g) {
  const humans = g.riders.slice(0, g.count);
  if (!humans.every((p) => p.done)) return;
  const [p, q] = humans,
    id = g.id;
  const score = (p) =>
    ["bike", "deck", "wall"].includes(id) ? roadPoints(g, p) : -(p.done + p.penalty);
  if (q) {
    if (p.failed && q.failed) return finish(g, "Time expired");
    finish(g, score(p) === score(q) ? "Draw" : score(p) > score(q) ? "Player 1 wins" : "Player 2 wins");
  } else if (p.failed) finish(g, "Time expired");
  else if (g.riders.length > 1) finish(g, "Place " + rank(g, p) + " of " + g.riders.length);
  else if (id === "ski") finish(g, (p.done + p.penalty).toFixed(2) + " seconds");
  else if (id === "wall") finish(g, "Citadel reached");
  else finish(g, Math.floor(p.score) + " points");
}
function move(p, k, dt, speed, x, z) {
  const m = Math.max(1, hypot(k.x, k.z));
  if (p.stun) speed *= 0.22;
  p.dx += ((k.x / m) * speed - p.dx) * Math.min(1, dt * 11);
  p.dz += ((k.z / m) * speed - p.dz) * Math.min(1, dt * 11);
  p.x = clamp(p.x + p.dx * dt, -x, x);
  p.z = clamp(p.z + p.dz * dt, -z, z);
  if (hypot(k.x, k.z) > 0.15) p.face = Math.atan2(-k.x, -k.z);
}
function ink(g, p, k, q, dt) {
  if (p.bot) {
    const a = Math.floor(g.t / 2.4) * 2.4;
    k = {
      x: clamp(7 * sin(a) - p.x, -1, 1),
      z: clamp(4 * cos(a * 0.73) - p.z, -1, 1),
      a: g.t % 1 < 0.72,
      b: distance(p, q) < 3,
    };
  }
  move(p, k, dt, 6.3, 8.2, 5.2);
  p.fire = Math.max(0, (p.fire || 0) - dt);
  if (k.b && !p.cool && !p.stun) {
    p.cool = 4;
    tiles.forEach((t, i) => {
      if (distance(p, t) < 3.25) g.paint[i] = p.i;
    });
    if (distance(p, q) < 3.5) {
      q.stun = 0.5;
      q.dx = (q.x - p.x) * 10;
      q.dz = (q.z - p.z) * 10;
    }
    if (!p.bot) note(g, p, "Paint burst");
  }
  if ((k.a || k.tap) && !p.fire && !p.stun) {
    p.fire = 0.16;
    if (!k.x && !k.z) p.face = Math.atan2(p.x - q.x, p.z - q.z);
    g.shots.push({ x: p.x, z: p.z, i: p.i, dx: -sin(p.face) * 13, dz: -cos(p.face) * 13, life: 0.62 });
  }
}
function paint(g, dt) {
  g.shots = g.shots.filter((s) => {
    s.x += dt * s.dx;
    s.z += dt * s.dz;
    s.life -= dt;
    const q = g.riders[1 - s.i];
    const hit = distance(q, s) < 0.88;
    if (hit) {
      q.dx = s.dx;
      q.dz = s.dz;
      q.stun = 0.14;
    }
    const alive = s.life > 0 && !hit && abs(s.x) < 8.6 && abs(s.z) < 5.6;
    tiles.forEach((t, i) => {
      if (distance(t, s) < (alive ? 0.68 : 1.7)) g.paint[i] = s.i;
    });
    return alive;
  });
  for (const p of g.riders) p.score = g.paint.filter((c) => c === p.i).length;
  if (g.t >= 60) finish(g, result(g));
}
export const hoop = (i) => ({ x: i ? -7.6 : 7.6, z: 0 });
export function meter(p) {
  return 1 - abs(1 - ((p.held * 1.45) % 2));
}
export function tolerance(p, q) {
  return (distance(p, hoop(p.i)) > 5 ? 0.1 : 0.19) * (distance(p, q) < 1.5 ? 0.76 : 1);
}
function court(g, p, k, q, dt) {
  const b = g.ball,
    owns = b.owner === p.i,
    goal = hoop(p.i);
  if (p.bot) {
    const dest = owns ? goal : q;
    const close = distance(p, goal) < 4;
    k = {
      x: owns && close ? 0 : clamp(dest.x - p.x, -1, 1),
      z: owns && close ? 0 : clamp(dest.z - p.z + sin(g.t * 3), -1, 1),
      a: owns && close && p.held < 0.44 + 0.17 * sin(g.t * 0.7),
      b: !owns && distance(p, q) < 1.65,
    };
  }
  move(p, k, dt, owns ? 5.3 : 6.1, 8.5, 4.8);
  if (!owns) {
    p.held = 0;
    if (k.b && !p.cool && b.owner === q.i && !b.lock) {
      p.cool = 1.8;
      if (distance(p, q) < 1.9) {
        b.owner = p.i;
        b.lock = 1.6;
        q.stun = 0.46;
        note(g, p, "Steal");
      }
    }
    return;
  }
  b.x = p.x;
  b.z = p.z;
  if (k.a || k.tap) p.held += dt;
  else if (p.held) {
    const d = distance(p, goal);
    const made = abs(meter(p) - 0.8) < tolerance(p, q);
    Object.assign(b, {
      owner: -1,
      from: p.i,
      u: 0,
      x0: p.x,
      z0: p.z,
      goal,
      made,
      points: d > 5 ? 3 : 2,
    });
    p.held = 0;
  }
}
function shoot(g, dt) {
  const b = g.ball;
  b.lock = Math.max(0, b.lock - dt);
  if (b.owner !== -1) return;
  b.u = Math.min(1, b.u + dt * 1.45);
  b.x = b.x0 + (b.goal.x - b.x0) * b.u;
  b.z = b.z0 + (b.goal.z + (b.made ? 0 : 0.97) - b.z0) * b.u;
  if (b.u < 1) return;
  const p = g.riders[b.from];
  if (b.made) {
    p.score += b.points;
    note(g, p, "Basket +" + b.points);
  } else note(g, p, "Off the rim", "miss");
  b.owner = 1 - b.from;
  b.lock = 1.65;
  if (p.score >= 5) finish(g, result(g));
}
function explore(g, p, k, dt) {
  const ground = floor(p);
  if (k.tap && ground >= 0 && p.y <= ground + 0.01) {
    p.vy = 9;
    p.y += 0.03;
  }
  p.glide = k.b && p.vy < 0;
  move(p, k, dt, p.glide ? 9 : 6.5, 18, 18);
  const h = floor(p);
  p.vy = Math.max(p.glide ? -1.2 : -22, p.vy - dt * 17);
  p.y += p.vy * dt;
  if (h >= 0 && p.y >= h - 0.28 && p.y < h && p.vy <= 0) {
    p.y = h;
    p.vy = 0;
    p.home = pads.find((t) => distance(t, p) < t.r && t.y === h) || pads[0];
  }
  if (p.y < -1.3) {
    Object.assign(p, { x: p.home.x, z: p.home.z, y: p.home.y || 0, vy: 0, dx: 0, dz: 0 });
    note(g, p, "Try jumping from the edge", "miss");
  }
  for (const s of g.seeds)
    if (!s.found && distance(p, s) < 1.65 && p.y >= s.y - 0.1) {
      s.found = true;
      p.score++;
      note(g, p, "Moonseed recovered");
    }
  if (g.seeds.every((s) => s.found) && g.riders.every((r) => hypot(r.x, r.z) < 2 && r.y >= 0))
    finish(g, "The tree blooms");
}
export function step(g, keys, dt) {
  if (g.winner) return;
  g.t += dt;
  for (const p of g.riders) {
    const k = keys[p.i] || { x: 0, z: 0 },
      q = g.riders[1 - p.i];
    p.stun = Math.max(0, p.stun - dt);
    p.cool = Math.max(0, p.cool - dt);
    if (g.road) race(g, p, k, dt);
    else if (g.id === "court") court(g, p, k, q, dt);
    else if (g.id === "ink") ink(g, p, k, q, dt);
    else explore(g, p, k, dt);
  }
  if (g.id !== "isle") separate(g);
  if (g.road) settle(g);
  if (g.id === "court") shoot(g, dt);
  if (g.id === "ink") paint(g, dt);
}
