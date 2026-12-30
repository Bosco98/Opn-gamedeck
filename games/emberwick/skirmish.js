import { STEP } from "./course.js";

// Place the captives on level ground, before the next checkpoint.
export function populate(run) {
  const sites = {
    meadow: [0, 9, 17],
    patrol: [3, 8, 17],
    orchard: [8],
    steps: [2, 15],
    lift: [8],
    garden: [8],
    embers: [3, 17],
    chase: [],
  };
  for (const id of sites[run.mode]) {
    const s = run.stones[id];
    if (s.kind) continue;
    const home = id ? s.center : 3.65;
    const foe = run.foes.find((f) => f.home === home) || {
      home,
      x: home,
      base: s.y,
      y: s.y + 0.48,
      offset: 0,
    };
    if (!run.foes.includes(foe)) run.foes.push(foe);
    Object.assign(foe, { guard: true, flying: false, hp: id ? 4 : 3 });
  }
  // The toll keeper holds the far bank. His guard drops after each
  // shock wave. A well-timed shield reflects it for extra damage.
  run.keeper = null;
  if (!run.n || run.mode === "patrol") {
    const home = run.goal - 3;
    run.keeper = { home, x: home, base: 0, y: 0.58, hp: 6, keeper: true, offset: 0 };
    run.foes.push(run.keeper);
  }
  for (const f of run.foes) {
    f.hp ??= 1;
    f.max = f.hp;
    f.stun = 0;
    f.timer = 0;
  }
  run.cages = run.foes.filter((f) => f.guard).sort((a, b) => a.home - b.home);
}

export function patrol(run) {
  for (const f of run.foes) {
    if (f.dead) continue;
    f.stun = Math.max(0, f.stun - STEP);
    const t = f.offset + run.time * 2.4;
    if (f.keeper) {
      if (!f.timer && run.players.some((p) => p && p.x > f.home - 6)) f.timer = 2.7;
      const last = f.timer;
      f.timer = Math.max(0, f.timer - STEP);
      f.warning = f.timer > 1.75;
      f.active = false;
      f.wave = null;
      if (last > 1.75 && f.timer <= 1.75) run.emit("gust");
      if (f.timer > 1.1 && f.timer <= 1.75) {
        f.wave = f.home - (1.75 - f.timer) * 9;
        for (const p of run.players) {
          if (!p || Math.abs(p.x - f.wave) > 0.54 || p.y > 0.76 || f.reflected) continue;
          if (p.shieldTime > 1.34) {
            f.reflected = true;
            damage(run, p, f, 2);
          } else run.hurt(p);
        }
      } else f.reflected = false;
      continue;
    }
    if (!f.timer && !f.stun) {
      const target = run.players.find((p) => p && Math.abs(p.x - f.home) < 5);
      if (target) {
        f.dir = Math.sign(target.x - f.home) || -1;
        f.timer = 2;
      }
    }
    f.timer = Math.max(0, f.timer - STEP);
    f.warning = f.timer > 1.32;
    f.active = f.timer > 0.94 && !f.warning;
    const rush = f.active ? Math.sin(((1.32 - f.timer) * Math.PI) / 0.38) : 0;
    f.x = f.home + (f.timer ? f.dir * rush * (f.guard ? 1 : 2) : f.guard ? 0 : Math.sin(t) * 0.9);
    f.y = f.base + (f.flying ? 1.94 + Math.cos(t) * 0.32 - rush * 1.28 : 0.48);
  }
}

export function damage(run, p, f, amount) {
  if (!f.keeper) f.timer = 0;
  f.stun = 0.39;
  f.hp -= amount;
  if (f.hp > 0) return run.emit("hit", p);
  f.dead = true;
  run.kills++;
  if (f.guard) {
    run.fuel += 4;
    run.hearts = Math.min(run.maxHearts, run.hearts + 1);
  }
  run.emit(f.keeper ? "keeper" : f.guard ? "free" : "crack", p);
}

export function strike(run, p, input) {
  p.recovery = Math.max(0, (p.recovery || 0) - STEP);
  p.slash = Math.max(0, (p.slash || 0) - STEP);
  p.chain = Math.max(0, (p.chain || 0) - STEP);
  p.bufferStrike = input.attack ? 0.14 : Math.max(0, (p.bufferStrike || 0) - STEP);
  if (!p.recovery && p.bufferStrike) {
    p.combo = p.chain ? (p.combo % 3) + 1 : 1;
    p.chain = 0.73;
    p.recovery = p.combo === 3 ? 0.48 : 0.31;
    p.slash = 0.21;
    p.bufferStrike = 0;
    p.swing = Math.sign(input.dx) || p.face;
    p.targets = new Set();
    run.emit("slash", p);
  }
  if (!p.slash || run.boss) return;
  for (const f of run.foes) {
    const dx = (f.x - p.x) * p.swing;
    if (
      (f.keeper && f.warning) ||
      f.dead ||
      p.targets.has(f) ||
      dx < -0.55 ||
      dx > (p.combo === 3 ? 3 : 2.45) ||
      Math.abs(p.y + 1 - f.y) > 1.55
    )
      continue;
    p.targets.add(f);
    damage(run, p, f, p.combo === 3 ? 2 : 1);
  }
}
