import { Campaign } from "../emberwick/campaign.js";
import { total } from "../emberwick/chapters.js";

let target;
export function auto(r, p) {
  const s = p.floor,
    b = r.boss;
  if (b) {
    const dx = Math.sign(b.x - p.x);
    if (b.stage === 2)
      return {
        flare: b.shots.length && r.charge >= 1,
        dx: Math.abs(p.x - b.center) > 2 ? Math.sign(b.center - p.x) : 0,
        jump: p.floor
          ? b.shots.some((a) => Math.abs(a.x - p.x) < 2.45 && a.v * (p.x - a.x) > 0)
          : p.vy > 0,
      };
    if (b.stage === 1)
      return {
        dx: (p.face === 1 && p.x < b.center + 7.4) || p.x < b.center - 7.4 ? 1 : -1,
        boost: !p.cool,
        jump: false,
      };
    const at = Math.abs(p.x - b.x);
    if (r.world === 0)
      return {
        dx: b.open ? dx : Math.sign(b.center - b.side * 3.2 - p.x),
        jump: s ? !b.struck && ((b.open && at < 5) || (!b.open && at < 4.2)) : p.vy > 0,
      };
    return {
      flare: !p.shieldTime && (at < 2.7 || (b.marks && b.t > 0.75)),
      dx: b.open ? dx : Math.sign(b.center - b.side * 3 - p.x),
      boost: b.open && at < 3.65 && !p.cool,
      jump: s
        ? !b.open && ((at < 4 && b.t > 1) || b.shots.some((a) => Math.abs(a.x - p.x) < 2.7))
        : p.vy > 0,
    };
  }
  const gap = s ? r.stones[s.id + 1]?.x - s.end : 0;
  if (s) {
    target = p.x > s.end - 1.2 ? r.stones[s.id + 1] : null;
  }
  const long = target && [5, 13, 19].includes(target.id) && r.world >= 2;
  const jump = s
    ? (s.id < 22 && p.x > s.end - (gap > 6 ? 0.75 : 1)) ||
      (s.kind === "thorns" && p.x > s.center - 2.6 && p.x < s.center)
    : p.vy > 0 ||
      (long && p.airJump && p.vy < -0.32) ||
      (long && !p.airJump && target.x > p.x && r.world >= 3);
  return {
    dx: 1,
    attack: true,
    jump,
    boost:
      r.gates.some((g) => !g.open && !g.flare && Math.abs(g.x - p.x) < 1.3) ||
      r.foes.some((f) => !f.dead && f.x > p.x && f.x - p.x < 1.7 && s && s.end - p.x > 3.4),
    flare:
      (r.world < 4 && r.foes.some((f) => !f.dead && Math.abs(p.x - f.x) < 2) && !p.shieldTime) ||
      r.gates.some((g) => !g.open && g.flare && Math.abs(g.x - p.x) < 3),
  };
}

// Use controls alone, including for both rounds of lanterns and the final storm.
export function playCampaign() {
  let falls = 0,
    hits = 0,
    ticks = 0,
    seen = new Set();
  const r = new Campaign(
    (e) => {
      if (e === "rescue") falls++;
      if (e === "hurt") hits++;
    },
    { n: 0, score: 0, shards: 0 },
  );
  while (r.phase !== "won") {
    if (r.phase === "ready" || r.phase === "chapter") r.startRun();
    seen.add(r.n);
    if (r.phase !== "running" || r.time > 150)
      throw Error("Stopped at passage " + r.n + " " + r.mode + " " + r.phase);
    r.step([auto(r, r.players[0])]);
    ticks++;
  }
  if (seen.size !== total) throw Error("Skipped a passage");
  return {
    passages: seen.size,
    seconds: ticks / 120,
    falls,
    hits,
    score: r.score,
    shards: r.save.shards,
  };
}
