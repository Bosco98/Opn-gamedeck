// The wake narrows with distance. Pull out of it with a short reserve.
export function driveKart(p, pack, pad, steer, brake, dt, tell, first = true) {
  const human = !!pad;
  p.turn += (steer - p.turn) * (1 - Math.exp(-dt * (p.slick ? 4.4 : 10)));
  const wake =
    p.v > 14 &&
    !brake &&
    pack.some((q) => {
      const gap = q.s - p.s;
      return (
        !q.out &&
        !q.finished &&
        gap > 2 &&
        gap < 13 &&
        q.v > 15 &&
        Math.abs(q.x - p.x) < 1.65 - gap * 0.044 &&
        q.h < 1
      );
    });
  p.draft = Math.max(0, Math.min(1, p.draft + dt * (wake ? 1.7 : -1.2)));
  const sliding =
    human && pad.b && !brake && p.v > 9 && !p.h && Math.abs(p.turn) > 0.2;
  if (sliding)
    p.charge = Math.min(2, p.charge + dt * (0.84 + Math.abs(p.turn) * 0.65));
  else if (p.charge && (!pad?.b || brake)) {
    if (p.charge >= 0.34 && !brake) {
      p.boost = Math.max(p.boost, p.charge + 0.46);
      tell(p, p.charge > 1.15 ? "Super drift" : "Drift boost", 640);
    }
    p.charge = 0;
  }
  if (p.gadget && (human ? first && pad.press.x : p.ttl <= 0)) {
    if (p.gadget === "Pulse") {
      for (const q of pack)
        if (
          q !== p &&
          !q.out &&
          !q.finished &&
          Math.abs(q.s - p.s) < 13 &&
          !q.h &&
          q.immunity <= 0
        ) {
          q.stun = 0.48;
          q.immunity = 3;
          tell(q, (p.name || "Rival") + " · Pulse", 150);
        }
    } else if (p.gadget === "Vault") {
      p.h = Math.max(0.05, p.h);
      p.vy = 10.3;
    } else if (p.gadget === "Shield") {
      p.immunity = 5;
      p.ward = 5;
      p.stun = 0;
    } else p.boost = Math.max(p.boost, 1.8);
    tell(p, p.gadget, 720);
    p.gadget = p.reserve?.shift() || "";
  }
  p.immunity -= dt;
  return sliding;
}

export function position(p, pack) {
  if (p.out) return p.out;
  return (
    1 +
    pack.filter((q) =>
      q.out
        ? false
        : q.finished
          ? !p.finished || q.finished < p.finished
          : !p.finished && q.s > p.s,
    ).length
  );
}
