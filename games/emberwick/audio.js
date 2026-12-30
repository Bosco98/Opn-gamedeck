import { createMix } from "../../audio/mix.js";
const { unlock, hit, layer } = createMix();
const breeze = layer(0.85, -0.28),
  flame = layer(0.72, 0.27);

// Let the wind swell and the fire flicker as fuel runs down.
export function ambience(time, fuel) {
  const gust = Math.sin(time * 0.77) * Math.sin(time * 0.39);
  breeze(320 + gust * 104, 0.065 + gust * 0.029, 0.24);
  flame(1160 + Math.sin(time * 7.1) * 230, 0.019 + Math.min(1, fuel / 32) * 0.015, 0.14);
}

export function forest(event, p, streak) {
  if (event === "start") unlock();
  const pan = p?.slot ? 0.24 : -0.24;
  const ring = (f, amp, delay = 0) => {
    hit(f, f * 0.996, 0.87, amp, 0, pan, delay, 0.008);
    hit(f * 2.71, f * 2.7, 0.36, amp * 0.28, 0, -pan, delay);
    hit(f * 1.006, f, 0.62, amp * 0.31, 0, -pan, delay + 0.023, 0.014);
  };
  switch (event) {
    case "slash":
      hit(1390, 280, .13, .105, .88, pan);
      break;
    case "hit":
      hit(202, 53, .16, .24, .26, pan);
      break;
    case "keeper":
    case "free":
      ring(769,.09);
      ring(1154,.06,.12);
      break;
    case "start":
      breeze(321, 0.064, 0.55);
      flame(1150, 0.024, 0.25);
      hit(260, 1250, 0.65, 0.23, 0.78, 0, 0, 0.09);
      break;
    case "gust":
      hit(1270, 208, 0.82, 0.33, 0.72, pan, 0, 0.16);
      break;
    case "shield":
      ring(597, 0.063);
      break;
    case "hurt":
      hit(266, 56, 0.34, 0.17);
      hit(870, 232, 0.32, 0.23, 0.8);
      break;
    case "crack":
      hit(147, 50, 0.33, 0.23);
      hit(2240, 462, 0.24, 0.36, 0.76, pan);
      ring(486, 0.052, 0.068);
      break;
    case "jump":
      hit(226, 129, 0.105, 0.083, 0, pan);
      hit(460, 1950, 0.24, 0.14, 0.91, pan, 0, 0.033);
      break;
    case "land": {
      const strength = Math.min(1, Math.abs(p.vy) / 15);
      hit(160, 60, 0.22, 0.085 + 0.1 * strength, 0, pan);
      hit(1280, 290, 0.17, 0.22 * strength, 0.87, pan);
      hit(2460, 890, 0.14, 0.07, 1.2, pan, 0.039);
      break;
    }
    case "dash":
      hit(2200, 210, 0.39, 0.32, 0.6, pan, 0, 0.027);
      hit(186, 67, 0.35, 0.156, 0, pan, 0.025);
      hit(870, 3700, 0.26, 0.09, 1.25, -pan, 0.055, 0.057);
      break;
    case "spark":
      ring(861 + Math.min(streak, 8) * 53, 0.073);
      break;
    case "fire":
      hit(94, 56, 0.64, 0.17);
      hit(220, 1760, 0.93, 0.39, 0.67, pan, 0, 0.078);
      for (let i = 0; i < 8; i++) hit(1600 + Math.random() * 2200, 790, 0.071, 0.122, 1, pan, 0.073 * i);
      ring(532, 0.087, 0.117);
      break;
    case "rescue":
      hit(365, 78, 0.57, 0.12);
      hit(1400, 250, 0.61, 0.23, 0.71, pan, 0, 0.051);
      ring(462, 0.046, 0.32);
      break;
    case "lost":
    case "won":
      breeze(225, 0, 0.23);
      flame(640, 0, 0.21);
      hit(265, 54, 0.91, 0.16);
      if (event === "won") ring(714, 0.113, 0.08);
      else hit(1750, 90, 0.8, 0.21, 0.8, 0, 0, 0.073);
  }
}
