export type Gate = { x: number; s: number; width: number; kind: string };
type Rider = {
  x: number;
  s: number;
  air: number;
  fall: number;
  finish: number | null;
  hopLaunch: number;
};
export const gold = (gate: Gate, i: number) =>
  gate.x + (i % 2 ? -1 : 1) * gate.width * 0.56;
export function eventState() {
  return {
    score: 0,
    next: 0,
    chain: 0,
    crowns: 0,
    notice: "",
    until: 0,
    lastSector: -1,
    landings: 0,
    falling: false,
    airStart: 0,
    peak: 0,
    prevX: 0,
    prevS: 0,
  };
}
export type Card = ReturnType<typeof eventState>;
// Only count each plane once, even when the recovery starts uphill.
export function judge(c: Card, p: Rider, gates: Gate[], time: number) {
  const tell = (message: string) => {
    c.notice = message;
    c.until = time + 1.25;
  };
  if (p.fall && !c.falling) {
    c.chain = 0;
    tell("Chain lost");
  }
  c.falling = !!p.fall;
  if (p.hopLaunch && p.air > 0 && !p.fall) {
    if (!c.peak) c.airStart = p.s;
    c.peak = Math.max(c.peak, p.air);
  }
  const g = gates[c.next];
  if (g && p.s >= g.s) {
    const x =
      c.prevX +
      ((p.x - c.prevX) * (g.s - c.prevS)) / Math.max(0.001, p.s - c.prevS);
    const crown = Math.abs(x - gold(g, c.next)) <= 1.55;
    c.next++;
    if (!p.fall && Math.abs(x - g.x) <= g.width && p.air <= 4) {
      c.chain = crown ? Math.min(3, c.chain + 1) : 0;
      if (crown) c.crowns++;
      const points = crown ? 150 * c.chain : 75;
      c.score += points;
      tell((crown ? "Crown ×" + c.chain : "Gate") + " +" + points);
    } else {
      c.chain = 0;
      tell("Gate missed");
    }
  }
  if (c.peak && (!p.air || p.fall || p.finish !== null)) {
    if (
      c.next !== c.lastSector &&
      !p.fall &&
      p.finish === null &&
      c.peak > 0.36 &&
      p.s - c.airStart > 5
    ) {
      const bonus = Math.min(75, 5 * Math.round((p.s - c.airStart) / 2));
      c.landings++;
      c.lastSector = c.next;
      c.score += bonus;
      tell((time < c.until ? c.notice + "  ·  " : "") + "Landed +" + bonus);
    }
    c.peak = 0;
  }
  c.prevX = p.x;
  c.prevS = p.s;
}
export function medal(score: number) {
  return score >= 1000
    ? "Gold"
    : score >= 550
      ? "Silver"
      : score >= 300
        ? "Bronze"
        : "No medal";
}

// Extend the native hop only when the simulation accepts a new takeoff.
// The launch marker also covers a buffered jump accepted during a landing.
export function lift(
  p: { hopTick?: number; hopLaunch: number; vy: number; fall: number },
  previous?: number,
) {
  if (p.hopLaunch && !p.fall && p.hopTick !== previous) p.vy += 4.3;
}
