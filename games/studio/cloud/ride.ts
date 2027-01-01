export const distance = 1280;
export const cx = (s: number) =>
  13 * Math.sin(s / 42) - 6 * Math.sin(s / 21) + 4 * Math.sin(s / 72);
export const cy = (s: number) =>
  -0.145 * s + 1.5 * Math.sin(s / 24) - 0.55 * Math.sin(s / 12);
export const gates = [1, -1, -1, 1, -1, 1, 1, -1, 1, -1, -1, 1, 1, -1, 1].map(
  (side, i) => ({ s: i * 80 + 44, side }),
);
export const galleries = [88, 328, 568, 808, 1048, 1208];
export function local(s: number) {
  for (const start of galleries)
    if (s >= start && s <= start + 32) return s - start;
  return 0;
}
export interface Input {
  x: number;
  y: number;
  a: boolean;
  xBtn: boolean;
  yBtn: boolean;
  press: { b?: boolean };
}
export function rider(index: number) {
  return {
    x: index ? 1 : -1,
    s: 0,
    v: 0,
    turn: 0,
    h: 0,
    vy: 0,
    air: 0,
    gas: false,
    brake: false,
    tuck: 0,
    landing: 0,
    crash: 0,
    boost: 0,
    next: 0,
    streak: 0,
    bonus: 0,
    notice: "",
    ttl: 0,
    finished: 0,
    buffer: 0,
  };
}
export type Rider = ReturnType<typeof rider>;
export function trial(players: number) {
  const riders = Array.from({ length: players }, (_, i) => rider(i));
  const state = { time: 0, left: 54, riders, result: "" };
  function tick(inputs: Input[], dt: number) {
    if (state.result) return;
    state.time += dt;
    state.left -= dt;
    for (const [i, p] of riders.entries()) {
      if (p.finished) continue;
      const pad = inputs[i];
      p.gas = pad.a || pad.y < -0.28;
      p.brake = pad.yBtn || pad.y > 0.4;
      for (const key of ["crash", "landing", "ttl", "boost", "buffer"] as const)
        p[key] = Math.max(0, p[key] - dt);
      if (pad.press.b) p.buffer = 0.14;
      const damp = (a: number, b: number, k: number) =>
        a + (b - a) * (1 - Math.exp(-k * dt));
      p.turn = damp(p.turn, pad.x, p.air ? 4 : 13);
      p.tuck = damp(p.tuck, pad.xBtn && !p.brake ? 1 : 0, 7);
      const slope = cy(p.s) - cy(p.s + 1);
      const curve = cx(p.s + 3) + cx(p.s - 3) - 2 * cx(p.s);
      if (!p.air)
        p.v = Math.max(
          0,
          p.v +
            dt *
              (slope * 9 +
                (p.gas ? 7.8 : 0) +
                (p.boost ? 7 : 0) -
                0.023 * p.v ** 2 * (1 - 0.33 * p.tuck) -
                (p.brake ? 17 : 0)),
        );
      const drift = curve * p.v ** 2 * 0.034 * (0.25 + 0.75 * p.tuck);
      p.x +=
        dt *
        (p.turn * Math.min(9, p.v * 0.85) * (p.air ? 0.48 : 1 - 0.26 * p.tuck) -
          drift);
      if (Math.abs(p.x) > 3.35) {
        p.x = Math.sign(p.x) * 3.35;
        p.v *= Math.exp(-dt * 0.43);
      }
      if (p.buffer && !p.air && p.v > 2) {
        p.vy = 6.1;
        p.air = 0.001;
        p.buffer = 0;
      }
      if (p.air) {
        p.air += dt;
        p.vy -= 16 * dt;
        p.h += p.vy * dt;
        if (p.h <= 0) {
          p.air = p.h = p.vy = 0;
          p.landing = 0.25;
        }
      }
      p.s += p.v * dt;
      const g = gates[p.next];
      if (g && p.s >= g.s) {
        p.next++;
        p.ttl = 1.15;
        const lane = p.x * g.side;
        const jump = lane > 0.24 && p.h >= 0.55;
        const safe = lane < -0.24;
        if (jump || safe) {
          const bonus = (jump ? 3 : 1) / players;
          p.bonus += bonus;
          state.left += bonus;
          p.streak = jump ? p.streak + 1 : 0;
          p.notice =
            (jump ? (p.streak > 1 ? "Vault ×" + p.streak : "Vault") : "Arch") +
            "  +" +
            bonus +
            " s";
          if (jump) {
            p.boost = 1.3;
            p.v = Math.min(30, p.v + 2.6);
          }
        } else {
          p.notice = "Clipped";
          p.crash = 0.46;
          p.v *= 0.74;
          p.streak = p.boost = 0;
        }
      }
      if (p.s >= distance) {
        p.finished = state.time;
        p.s = distance;
        p.v = 0;
        p.gas = false;
      }
    }
    if (state.left <= 0) state.result = "Time up";
    else if (riders.every((p) => p.finished)) state.result = "Clear sky";
  }
  return { state, tick };
}
