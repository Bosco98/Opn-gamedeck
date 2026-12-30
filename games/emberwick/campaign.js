import { populate, patrol, strike, damage } from "./skirmish.js";
import { Run, runner, STEP } from "./course.js";
import { chapters, passages, total, realms } from "./chapters.js";
import { route } from "./journey.js";
import { guardian, encounter, objective } from "./encounters.js";

const key = "emberwick:journey:2";
export function load() {
  try {
    const s = JSON.parse(localStorage.getItem(key));
    if (
      Number.isInteger(s?.n) &&
      s.n >= 0 &&
      s.n <= total &&
      Number.isSafeInteger(s.score) &&
      Number.isSafeInteger(s.shards) &&
      Number.isInteger(s.seals ?? 0) &&
      (s.seals ?? 0) >= 0 &&
      (s.seals ?? 0) <= s.n
    )
      return s;
  } catch {}
  return { n: 0, score: 0, shards: 0 };
}
export class Campaign extends Run {
  constructor(emit, save = load()) {
    super(emit);
    this.save = save;
    this.prepare(Math.min(save.n, total - 1));
    this.phase = save.n === total ? "won" : "ready";
  }
  prepare(n) {
    Object.assign(this, route(n));
    this.n = n;
    this.progress = this.time = this.checkpoint = this.rescues = this.count = this.streak = 0;
    this.score = this.save.score;
    this.boss = null;
    this.maxHearts = this.hearts = 5;
    this.fuel = 90;
    this.seals = this.save.seals || 0;
    this.visited = new Set();
    this.brokenJar = false;
    this.wall = -9;
    this.charge = 1;
    this.flash = 0;
    this.kills = 0;
    populate(this);
    this.players = this.players.map((p, i) => (p ? runner(i, this.stones[0]) : null));
  }
  get chapter() {
    return chapters[Math.floor(this.n / passages)];
  }
  get challenge() {
    const glass = this.shards.filter((s) => s.taken).length;
    switch (this.mode) {
      case "meadow":
        return ["Carry the flame without falling", !this.rescues];
      case "chase":
        return ["Outrun the tide in 49 s", this.time < 49];
      case "steps":
        return ["Cross without a hit", !this.brokenJar];
      case "orchard":
        return ["Gather blue glass · " + glass + "/3", glass === 3];
      case "lift":
        return ["Ride two lifts · " + this.visited.size + "/2", this.visited.size >= 2];
      case "patrol":
        return ["Break three shadows · " + this.kills + "/3", this.kills >= 3];
      case "garden":
        return ["Clear the thorns without a rescue", !this.rescues];
      default:
        return ["Gather sparks · " + this.count + "/28", this.count >= 28];
    }
  }
  get mission() {
    if (this.boss) return objective(this.boss, this.world);
    if (this.keeper && !this.keeper.dead && this.keeper.home - this.progress < 11)
      return this.keeper.warning
        ? "Toll Keeper  ·  Jump the wave or reflect it with E / X"
        : "Toll Keeper  ·  Strike now with J / Y";
    const captive = this.cages.find((f) => !f.dead);
    if (captive && captive.home - this.progress < 10)
      return (
        "Move close and hold J / Y  ·  Free the lanterns " +
        this.cages.filter((f) => f.dead).length +
        "/" +
        this.cages.length
      );
    const gate = this.gates.find((g) => !g.open && g.x - this.progress < 13);
    if (gate) return gate.flare ? "E / X · Burn the violet ward" : "Shift / B · Dash through bronze";
    const next = this.stones.find((s) => s.x > this.progress && s.x - this.progress < 15);
    if (next && [5, 13, 19].includes(next.id) && this.world >= 2)
      return this.world >= 3 && next.id === 19
        ? "Jump twice and hold to glide"
        : "Jump again in the air";
    if (this.progress < 17 && this.n === 0) return "Follow the sparks · Hold Space / A to jump";
    if (this.progress < 17 && this.n % (10 * passages) === 0) return realms[this.world - 1][3];
    if (captive)
      return (
        "Free the lanterns  ·  " + Math.ceil(captive.home - this.progress) + " m to the next guard →"
      );
    if (this.cages.length) return "Lead the lights to the beacon →  ·  " + this.challenge[0];
    const [goal, met] = this.challenge;
    return (met ? "◆  " : "◇  ") + goal;
  }
  persist() {
    try {
      localStorage.setItem(key, JSON.stringify(this.save));
    } catch {
      this.unsaved = true;
    }
  }
  startRun(slots = [true, false]) {
    if (this.phase === "won") this.save = { n: 0, score: 0, shards: 0 };
    this.prepare(this.save.n);
    this.players = slots.map((on, i) => (on ? runner(i, this.stones[0]) : null));
    this.phase = "running";
    this.emit("start");
    if (this.save.arena && this.guardian) this.arrive(this.players.find(Boolean));
  }
  hurt(p) {
    if (p.safe) return;
    this.brokenJar = true;
    p.safe = 1.45;
    this.hearts--;
    this.streak = 0;
    this.emit("hurt", p);
  }
  rescue(p) {
    super.rescue(p);
    this.wall = Math.min(this.wall, p.x - 8);
  }
  complete(p) {
    const earned = this.boss ? this.save.earned : this.challenge[1];
    if (earned) {
      this.seals++;
      this.score += 300;
    }
    this.score += this.hearts * 50 + this.kills * 25;
    this.save = {
      n: this.n + 1,
      seals: this.seals,
      score: this.score,
      shards: this.save.shards + this.shards.filter((s) => s.taken).length,
    };
    this.persist();
    this.emit("passage", p);
    if (this.save.n === total) {
      this.phase = "won";
      this.boss = null;
      this.emit("won", p);
    } else if (this.save.n % passages === 0) {
      this.phase = "chapter";
      this.boss = null;
    } else this.prepare(this.save.n);
  }
  arrive(p) {
    if (this.boss) return;
    if (!this.guardian) {
      this.complete(p);
      return;
    }
    // Keep the arena as a retry point. Stash the approach score once.
    if (!this.save.arena) {
      this.save = {
        ...this.save,
        score: this.score,
        arena: true,
        earned: this.challenge[1],
        shards: this.save.shards + this.shards.filter((s) => s.taken).length,
      };
      this.persist();
    }
    this.shards.forEach((s) => (s.taken = false));
    this.checkpoint = 21;
    this.progress = this.goal;
    this.boss = guardian(this.world, this.goal);
    this.maxHearts = this.hearts = 5 + Math.min(2, Math.floor(this.seals / 100));
    for (const q of this.players)
      if (q) {
        Object.assign(q, runner(q.slot, this.stones.at(-1)), { x: this.goal - 4 + q.slot, safe: 1 });
      }
    this.emit("gust");
  }
  step(inputs) {
    if (this.phase !== "running") return;
    const n = this.n;
    this.flash = Math.max(0, this.flash - STEP);
    if (this.boss) this.fuel += STEP;
    if (this.mode === "chase" && !this.boss) this.wall += STEP * (4.65 + this.world * 0.27);
    if (!this.boss) patrol(this);
    super.step(inputs);
    if (this.n !== n || this.phase !== "running") return;
    if (this.boss) encounter(this, STEP);
    if (this.hearts <= 0 && this.phase === "running") {
      this.phase = "lost";
      this.emit("lost");
    }
  }
  move(p, input) {
    const n = this.n;
    strike(this, p, input);
    p.cool = Math.max(0, (p.cool || 0) - STEP);
    if (p.floor) p.airJump = this.world >= 2;
    if (this.world >= 2 && input.jump && !p.jump && !p.floor && p.grace <= 0 && p.airJump && !p.dash) {
      p.vy = 12.6;
      p.airJump = false;
      this.emit("jump", p);
    }
    if (this.world >= 3 && input.jump && p.vy < -3.4 && p.y > 0) p.vy = -3.4;
    // Marn's bell jar can catch a hit. Its light breaks free in the mines.
    if (this.world < 4 && input.flare && !p.flare && !p.shieldTime) {
      p.shieldTime = 2;
      p.safe = Math.max(p.safe, 0.66);
      this.emit("shield", p);
    }
    p.shieldTime = Math.max(0, (p.shieldTime || 0) - STEP);
    if (this.world >= 4 && input.flare && !p.flare && this.charge >= 1) {
      this.charge = 0;
      this.flash = 0.48;
      this.emit("crack", p);
      for (const g of this.gates) if (Math.abs(p.x - g.x) < 6) g.open = true;
      for (const f of this.foes)
        if (!f.dead && Math.abs(p.x - f.x) < 6) {
          damage(this, p, f, 4);
        }
      if (this.boss) this.boss.shots = [];
    }
    p.flare = input.flare;
    const wasDashing = p.dash,
      count = this.count;
    super.move(p, { ...input, boost: this.world > 0 && !p.cool && input.boost && !p.heldDash });
    p.heldDash = input.boost;
    if (this.n !== n || this.phase !== "running") return;
    if (!wasDashing && p.dash) p.cool = 0.84;
    this.charge = Math.min(1, this.charge + STEP / 9 + (this.count - count) * 0.2);
    if (this.boss) return;
    if (p.floor?.kind === "lift") this.visited.add(p.floor.id);
    if (p.x < this.wall) {
      this.hurt(p);
      this.rescue(p);
      return;
    }
    if (this.keeper && !this.keeper.dead && p.x > this.keeper.home - 1) {
      p.x = this.keeper.home - 1;
      p.vx = 0;
    }
    for (const f of this.cages)
      if (!f.dead && p.x > f.home - 0.85 && p.x < f.home + 2) {
        p.x = f.home - 0.85;
        p.vx = 0;
      }
    for (const gate of this.gates)
      if (!gate.open && p.x >= gate.x - 0.6) {
        if (!gate.flare && p.dash) {
          gate.open = true;
          this.emit("crack", p);
        } else p.x = gate.x - 0.6;
      }
    for (const s of this.shards)
      if (!s.taken && Math.hypot(p.x - s.x, p.y + 1 - s.y) < 1.08) {
        s.taken = true;
        this.score += 150;
        this.hearts = Math.min(5, this.hearts + 1);
        this.emit("spark", p);
      }
    for (const f of this.foes) {
      if (
        f.dead ||
        f.keeper ||
        f.stun ||
        Math.abs(p.x - f.x) > (f.guard ? 1.12 : 0.77) ||
        p.y > f.y + 0.65 ||
        p.y + 1.58 < f.y - 0.46
      )
        continue;
      if (p.dash || p.shieldTime > 1.34 || (p.vy < 0 && p.y > f.y + 0.06)) {
        damage(this, p, f, 1);
        if (!p.dash && !(p.shieldTime > 1.34)) {
          p.vy = 10;
          p.floor = null;
        }
      } else if (f.active) this.hurt(p);
    }
  }
}
