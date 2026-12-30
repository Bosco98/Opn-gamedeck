import { realms } from "./chapters.js";

export function guardian(world, x) {
  const hp = [3, 6, 4, 5, 3][world];
  return {
    x: x + 5,
    y: 1.3,
    center: x,
    hp,
    max: hp,
    stage: 0,
    age: 0,
    t: 0,
    side: 1,
    hit: 0,
    shots: [],
    lit: [false, false, false, false],
    round: 0,
  };
}
export const lanternX = (b, i) => b.center - 6 + 4 * i;
export function objective(b, w) {
  if (b.stage === 2) return "Last breath · Survive " + Math.ceil(25 - b.t) + " s · Jump the frost";
  if (b.stage === 1)
    return (
      "Dash through four lamps · " + b.lit.filter(Boolean).length + "/4 · Ring " + (b.round + 1) + "/2"
    );
  const action = b.open
    ? w === 0
      ? "Strike or stomp!"
      : "Strike or dash!"
    : w === 0
      ? "Jump over the hart"
      : w === 3
        ? "Leave the red marks"
        : w === 1
          ? "Jump the charge"
          : "Jump the ice";
  return realms[w][1] + "  ·  " + b.hp + "/" + b.max + "  ·  " + action;
}
export function encounter(run, dt) {
  const b = run.boss,
    w = run.world;
  b.age += dt;
  b.t += dt;
  b.hit = Math.max(0, b.hit - dt);
  const riders = run.players.filter(Boolean);
  const shoot = () => {
    b.shots.push({ x: b.center + 8 * b.side, y: 0.51, v: -b.side * (w === 4 ? 7 : 5.8) });
    run.emit("gust");
  };
  if (b.stage === 0) {
    const duration = [4, 3.7, 4.3, 4, 4.1][w] - (b.hp <= b.max / 2 ? 0.38 : 0);
    if (b.t >= duration) {
      b.side *= -1;
      b.t = 0;
      b.struck = false;
      b.marks = null;
    }
    const u = b.t / duration;
    const high = w >= 2;
    if (w >= 2 && b.t < dt * 1.01) shoot();
    if (w === 3 && !b.marks) b.marks = riders.map((p) => p.x);
    // A winding-up pose, a fast charge, then a stationary weakness.
    const across = Math.max(0, Math.min(1, (u - 0.28) / 0.35));
    b.x = b.center + b.side * (6 - 12 * across);
    b.y = 1.06 + (high ? 2.65 * (1 - Math.min(1, across * 2)) : 0.11 * Math.sin(u * 30));
    b.open = u > 0.6 && !b.struck;
    for (const p of riders) {
      if (b.marks && u > 0.23 && u < 0.32 && b.marks.some((x) => Math.abs(p.x - x) < 0.96)) run.hurt(p);
      const slash = b.open && p.slash && (b.x - p.x) * p.swing >= -0.55;
      if (Math.abs(p.x - b.x) > (slash ? 2.7 : 1.53) || p.y > b.y + 1.22 || p.y + 1.55 < b.y - 1)
        continue;
      if (slash || (b.open && (w === 0 ? p.vy < 0 && p.y > b.y + 0.26 : p.dash > 0))) {
        b.hp--;
        b.hit = 0.39;
        b.struck = true;
        b.open = false;
        p.vy = 9;
        p.dash = 0;
        p.safe = 1;
        p.floor = null;
        run.emit("crack", p);
        if (!b.hp) {
          if (w !== 4) {
            run.complete(p);
            return;
          }
          b.stage = 1;
          b.t = 0;
          b.shots = [];
          return;
        }
      } else if (!b.open && !b.struck && u > 0.28 && !p.dash) run.hurt(p);
    }
  } else {
    b.x = b.center + Math.sin(b.t * 1.4) * 3;
    b.y = 3.6 + 0.3 * Math.cos(b.t * 4);
    const delay = b.stage === 1 ? 3.5 : 1.7;
    if (b.t % delay < dt) {
      shoot();
      b.side *= -1;
    }
    if (b.stage === 1) {
      if (b.t % 6 < dt && b.lit.includes(true)) b.lit[b.lit.indexOf(true)] = false;
      for (const p of riders)
        if (p.dash && p.y < 1.8) {
          b.lit.forEach((lit, i) => {
            if (!lit && Math.abs(p.x - lanternX(b, i)) < 1) {
              b.lit[i] = true;
              run.emit("spark", p);
            }
          });
        }
      if (b.lit.every(Boolean)) {
        b.round++;
        run.hearts = Math.min(run.maxHearts, run.hearts + 2);
        b.lit.fill(false);
        run.emit("fire", riders[0]);
        if (b.round === 2) {
          b.stage = 2;
          b.t = 0;
          b.shots = [];
        }
      }
    } else {
      for (const p of riders) p.x += Math.sin(b.t * 0.94) * dt * 4.6;
      if (b.t >= 25) {
        run.complete(riders[0]);
        return;
      }
    }
  }
  for (const shot of b.shots) {
    shot.x += shot.v * dt;
    for (const p of riders)
      if (Math.abs(shot.x - p.x) < 0.64 && p.y < 1 && !p.dash) {
        run.hurt(p);
        shot.done = true;
      }
  }
  b.shots = b.shots.filter((s) => !s.done && Math.abs(s.x - b.center) < 9);
  for (const p of riders) p.x = Math.max(b.center - 8, Math.min(b.center + 8, p.x));
}
