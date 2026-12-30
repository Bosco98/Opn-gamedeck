// World units are metres. Simulation is independent of rendering.
export const STEP = 1 / 120;
const SPEED = 8.4;
const clamp = (a, x, b) => Math.min(b, Math.max(a, x));
export const sections = ["The old aqueduct", "Shifting spans", "The thorn garden"];
export function makeCourse() {
  // Gap before, width, elevation, feature. Landmarks are also checkpoints.
  const plan = [
    [0, 12, 0],
    [2.8, 6, 0.3],
    [3.2, 5, 0.9],
    [3.6, 6, 0],
    [4.4, 5, 0.2],
    [3, 4, 1],
    [4.2, 8, 0, "fire"],
    [3.6, 5, 1, "lift"],
    [3.3, 4, 1.6],
    [3.7, 4, 0.6, "lift"],
    [4.2, 5, 0],
    [4.3, 4, 0.9, "lift"],
    [3.8, 7, 1, "fire"],
    [3.5, 15, 0, "thorns"],
    [3.2, 4, 1],
    [3.6, 5, 0.7, "lift"],
    [4, 15, 0.2, "thorns"],
    [3.5, 4, 1.2],
    [4.5, 5, 0.2, "lift"],
    [4, 9, 0, "goal"],
  ];
  let end = -6;
  const stones = [],
    sparks = [];
  for (const [gap, width, base, kind] of plan) {
    const x = end + gap;
    const id = stones.length;
    const stone = { id, x, end: x + width, center: x + width / 2, base, y: base, kind };
    if (gap) {
      const before = stones[id - 1];
      const h = Math.max(base, before.base);
      for (const t of [0.18, 0.5, 0.82])
        sparks.push({
          x: end + gap * t,
          y: h + 1.6 + Math.sin(Math.PI * t) * 1.55,
          taken: false,
        });
    }
    end = stone.end;
    stones.push(stone);
  }
  return { stones, sparks, goal: stones.at(-1).center };
}

export function runner(slot, pad) {
  return {
    slot,
    x: pad.center + slot * 0.95,
    y: pad.y,
    vx: 0,
    vy: 0,
    face: 1,
    floor: pad,
    grace: 0.11,
    dash: 0,
    ready: true,
    buffer: 0,
    safe: 0,
    jump: false,
    boost: false,
  };
}

export class Run {
  constructor(emit = () => {}) {
    Object.assign(this, makeCourse());
    this.emit = emit;
    this.players = [runner(0, this.stones[0]), null];
    this.phase = "ready";
    this.time = 0;
    this.fuel = 65;
    this.score = 0;
    this.rescues = 0;
    this.streak = 0;
    this.count = 0;
    this.checkpoint = 0;
    this.progress = 0;
  }
  startRun(slots = [true, false]) {
    Object.assign(this, new Run(this.emit));
    this.players = slots.map((live, i) => (live ? runner(i, this.stones[0]) : null));
    this.phase = "running";
    this.emit("start");
  }
  setSlot(i, on) {
    if (!on) this.players[i] = null;
    else if (!this.players[i]) {
      const mate = this.players[1 - i];
      this.players[i] = runner(i, mate?.floor || this.stones[this.checkpoint]);
      if (mate?.floor) this.players[i].x = mate.x + 0.45;
      this.players[i].safe = 1.1;
    }
  }
  rescue(p) {
    const pad = this.stones[this.checkpoint];
    const friend = this.players.find((q) => q && q !== p && q.floor && q.x > pad.center);
    Object.assign(p, runner(p.slot, friend?.floor || pad));
    if (friend) p.x = friend.x;
    p.safe = 1.1;
    this.streak = 0;
    this.fuel = Math.max(0, this.fuel - 3);
    this.rescues++;
    this.emit("rescue", p);
  }
  step(inputs) {
    if (this.phase !== "running") return;
    this.time += STEP;
    this.fuel -= STEP;
    for (const stone of this.stones)
      if (stone.kind === "lift") stone.y = stone.base + 0.7 * Math.sin(this.time * 1.95 + stone.id);
    const course = this.stones;
    for (const p of this.players) {
      if (!p) continue;
      this.move(p, inputs[p.slot]);
      if (course !== this.stones) return;
      if (this.phase !== "running") return;
    }
    // Teleport a trailing partner to a safe landing instead of pulling the camera away.
    if (this.players.every(Boolean)) {
      for (const p of this.players) {
        const q = this.players[1 - p.slot];
        if (q.x - p.x > 10 && q.floor) {
          Object.assign(p, runner(p.slot, q.floor), { safe: 1 });
          p.x = Math.max(q.floor.x, q.x - 0.55);
        }
      }
    }
    if (this.fuel <= 0) {
      this.fuel = 0;
      this.phase = "lost";
      this.emit("lost");
    }
  }
  move(p, input) {
    p.safe = Math.max(0, p.safe - STEP);
    const dir = Math.sign(input.dx);
    if (dir) p.face = dir;
    if (p.floor) {
      p.y = p.floor.y;
      p.grace = 0.11;
      p.ready = true;
    } else p.grace -= STEP;
    p.buffer = input.jump && !p.jump ? 0.15 : p.buffer - STEP;
    if (input.boost && !p.boost && p.ready && !p.dash) {
      p.dash = 0.15;
      p.ready = false;
      p.vx = p.face * 18;
      p.vy = 0;
      p.floor = null;
      p.grace = 0;
      this.emit("dash", p);
    }
    if (p.buffer > 0 && p.grace > 0 && !p.dash) {
      p.vy = 13.5;
      p.grace = 0;
      p.floor = null;
      p.buffer = 0;
      this.emit("jump", p);
    }
    if (!input.jump && p.jump && p.vy > 7.5) p.vy = 7.5;
    p.jump = input.jump;
    p.boost = input.boost;
    if (p.dash > 0) {
      p.dash = Math.max(0, p.dash - STEP);
      if (!p.dash) p.vx = p.face * SPEED;
    } else {
      p.vx += clamp(-0.58, dir * SPEED - p.vx, 0.58);
      p.vy -= 32 * STEP;
    }
    const last = p.y;
    p.x = clamp(
      this.stones[this.checkpoint].x + 0.35,
      p.x + p.vx * STEP,
      this.goal + (this.boss ? 8 : 3),
    );
    p.y += p.vy * STEP;
    p.floor = null;
    for (const s of this.stones) {
      if (p.x < s.x - 0.16 || p.x > s.end + 0.16) continue;
      if (!p.dash && p.vy <= 0 && last >= s.y - 0.02 && p.y <= s.y) {
        if (last > s.y + 0.04) this.emit("land", p);
        p.floor = s;
        p.vy = 0;
        p.y = s.y;
        if (s.kind === "fire" && s.id > this.checkpoint) {
          this.checkpoint = s.id;
          this.fuel += 6;
          this.score += 250;
          this.emit("fire", p);
        }
      }
      if (
        s.kind === "thorns" &&
        !p.safe &&
        Math.abs(p.x - s.center) < 0.76 &&
        p.y < s.y + 0.56 &&
        p.y > s.y - 1
      ) {
        this.rescue(p);
        return;
      }
    }
    if (p.y < -4) {
      this.rescue(p);
      return;
    }
    for (const spark of this.sparks) {
      if (spark.taken || Math.abs(p.x - spark.x) > 1) continue;
      if (Math.hypot(p.x - spark.x, p.y + 0.9 - spark.y) < 1.08) {
        spark.taken = true;
        this.streak++;
        this.count++;
        this.score += 25 * Math.min(4, 1 + Math.floor(this.streak / 6));
        this.fuel += 0.48;
        this.emit("spark", { x: spark.x, y: spark.y, slot: p.slot });
      }
    }
    this.progress = Math.max(this.progress, p.x);
    if (p.x >= this.goal - 0.7 && p.floor?.kind === "goal") {
      this.arrive(p);
    }
  }
  arrive(p) {
    this.phase = "won";
    this.score += Math.round(this.fuel) * 10;
    this.emit("won", p);
  }
}
