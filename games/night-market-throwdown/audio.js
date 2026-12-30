import { createMix } from "../../audio/mix.js";
const { unlock, hit } = createMix();
export function bell() {
  unlock();
  // Inharmonic metal resonances decay independently.
  hit(1620, 430, 0.105, 0.23, 0.73);
  for (const [f, v] of [
    [468, 0.092],
    [731, 0.047],
    [1265, 0.033],
    [1920, 0.018],
  ])
    hit(f, f * 0.995, 1.28, v);
}
export function swing(f) {
  const a = f.attack;
  const pan = f.x * 0.117;
  if (a) {
    hit(a.kick ? 560 : 1130, 345, a.start * 1.63, a.kick ? 0.198 : 0.138, 0.73, pan, 0, a.start * 0.48);
    if (a.special) hit(86, 265, 0.29, 0.146, 0, pan, 0, 0.116);
  } else if (f.dodge) hit(1730, 320, 0.29, 0.155, 0.74, pan, 0, 0.04);
}

export function strike(f, kind, blocked) {
  const pan = f.x * 0.117;
  if (blocked) {
    hit(298, 132, 0.133, 0.135, 0, pan);
    hit(973, 510, 0.16, 0.26, 0.85, pan);
    if (f.parry) {
      hit(1118, 1109, 0.44, 0.096, 0, pan);
      hit(2671, 2603, 0.21, 0.046, 0, pan);
    }
    return;
  }
  const heavy = ["uppercut", "hook", "heat", "high"].includes(kind);
  const body = kind === "body" || kind === "sweep";
  const pitch = (heavy ? 137 : body ? 154 : kind === "jab" ? 245 : 196) * (0.94 + Math.random() * 0.12);
  // Leather snap, low body impact, then a short reflection off the stalls.
  hit(body ? 1260 : 2430, 630, 0.107, heavy ? 0.47 : 0.33, 0.68, pan);
  hit(pitch, heavy ? 45 : 71, heavy ? 0.39 : 0.228, heavy ? 0.32 : 0.224, 0, pan, 0.006);
  hit(490, 191, 0.171, 0.33, 0.83, pan, 0.009);
  hit(1770, 588, 0.205, 0.094, 1, -pan, 0.061);
  if (kind === "sweep") splash(f.x);
  if (kind === "uppercut") hit(590, 2330, 0.44, 0.18, 0.82, pan, 0.054, 0.085);
  if (!f.hp) {
    hit(103, 34, 0.86, 0.37, 0, 0, 0.042);
    hit(2370, 236, 0.67, 0.41, 0.6, -pan, 0.083, 0.033);
    hit(819, 795, 0.93, 0.044, 0, pan, 0.109);
  }
}
export function splash(x) {
  hit(107, 39, 0.42, 0.247, 0, x * 0.11);
  hit(470, 1640, 0.42, 0.264, 0.56, x * 0.11, 0, 0.024);
  hit(2710, 530, 0.33, 0.145, 0.87, -x * 0.11, 0.072);
}
