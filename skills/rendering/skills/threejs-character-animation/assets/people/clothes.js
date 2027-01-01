import { Vector3 } from 'three';
import { hard, soft } from './implicit.js';
import { along, smooth } from './weights.js';

// Clothes hang on the body: they lie on it at the shoulders and the hips and
// fall straight where the body goes in. Every piece gives a volume to mesh,
// `clip`, which is the distance to the nearest edge of the cloth, and `bump`,
// the folds.

const hash = (x, y, z) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const f = (t) => t * t * (3 - 2 * t),
  l = (a, b, t) => a + (b - a) * t;
function noise(x, y, z) {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z),
    u = f(x - i),
    v = f(y - j),
    w = f(z - k);
  return l(
    l(l(hash(i, j, k), hash(i + 1, j, k), u), l(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v),
    l(l(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), l(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), v),
    w,
  );
}
// Round ridges with soft valleys, the way thin cloth buckles.
const crease = (x, y, z) => 1 - Math.sqrt((2 * noise(x, y, z) - 1) ** 2 + 0.03);

export function wardrobe(world, body, { seed = 1, loose = 1, sleeve = 0.165, leg = 0.255, sock = 0.29 } = {}) {
  const at = (name, p = [0, 0, 0]) => new Vector3(...p).applyMatrix4(world[name]).toArray(),
    hips = at('hips'),
    { build, figure, legs } = body,
    mix = (a, b) => a + (b - a) * figure,
    Y = hips[1],
    arm = [1, -1].map((s) => [at(s > 0 ? 'upperL' : 'upperR'), at(s > 0 ? 'lowerL' : 'lowerR')]),
    thigh = [1, -1].map((s) => [at(s > 0 ? 'thighL' : 'thighR'), at(s > 0 ? 'shinL' : 'shinR')]),
    shin = [1, -1].map((s) => [at(s > 0 ? 'shinL' : 'shinR'), at(s > 0 ? 'footL' : 'footR')]),
    o = seed * 3.7;

  // Trunk of the shirt: an oval tube from the chest to the hem.
  const tube = (x, y, z) => {
    const h = y - Y,
      u = smooth(0.34, 0.02, h),
      a = (mix(0.147, 0.13) + u * (0.012 + 0.009 * loose) + mix(0, 0.024) * u) * build,
      b = (0.109 + u * (0.004 + 0.008 * loose)) * build,
      c = -0.008 - 0.004 * u,
      q = Math.sqrt((x / a) ** 2 + ((z - c) / b) ** 2);
    return hard((q - 1) * Math.min(a, b), h - 0.36, 0.12);
  };
  const legsAt = (L, x, y, z, ease) => soft(L[0].at(x, y, z), L[1].at(x, y, z), 0.03) - ease;
  const shirtAt = (T, A, L) => (x, y, z) => {
    let d = soft(T.at(x, y, z) - 0.0045, tube(x, y, z), 0.05);
    for (let i = 0; i < 2; i++) {
      const t = along([x, y, z], ...arm[i])[0];
      d = soft(d, A[i].at(x, y, z) - 0.004 - 0.0125 * loose * smooth(0.02, 0.17, t), 0.05);
    }
    // It goes over the shorts.
    if (y < Y + 0.12) d = soft(d, legsAt(L, x, y, z, 0.014 + 0.007 * smooth(0, -0.07, z)), 0.03);
    return d;
  };
  const shirtFolds = (x, y, z) => {
    const h = y - Y,
      s = Math.abs(x),
      [t] = along([x, y, z], ...arm[x > 0 ? 0 : 1]),
      sleeved = smooth(0.15 * build, 0.2 * build, s) * smooth(-0.02, 0.05, t);
    // Drapes from the chest, bunching at the waist, a pull from the armpit.
    const low = smooth(0.38, 0.06, h);
    let d = 0.0075 * low * (crease(x * 9 + o, y * 2.6 + x * 5, z * 9) - 0.55);
    d += 0.006 * smooth(0.13, 0.0, Math.abs(h - 0.09)) * (crease(x * 4 + o, y * 15 + 4 * noise(x * 5, o, z * 5), z * 4) - 0.55);
    d += 0.005 * smooth(0.13, 0.02, Math.hypot(s - 0.165 * build, y - (arm[0][0][1] - 0.1))) * (crease(s * 9 - y * 17, z * 9 + o, y * 5) - 0.55);
    d *= 1 - sleeved;
    d += 0.0065 * sleeved * smooth(0.02, 0.1, t) * (crease(t * 21 + z * 12 + o, z * 9, s * 4) - 0.55);
    return -d * (0.55 + 0.45 * loose);
  };
  // Distances to the edges, positive on the cloth.
  const neckline = (x, y, z) => (Y + 0.524 - 0.6 * z + 0.5 * (Math.sqrt(x * x + 0.0022) - 0.047) - y) / 1.2;
  const armEnd = (x, y, z) => {
    const i = x > 0 ? 0 : 1,
      [t] = along([x, y, z], ...arm[i]);
    return Math.max(sleeve - t, 2.5 * (body.arms[i].at(x, y, z) - body.torso.at(x, y, z)));
  };
  const hemline = (x, y, z) => y - (Y - 0.03 - 0.02 * smooth(0.04, -0.06, z));
  const shirt = {
    at: shirtAt(body.torso, body.arms, body.thighs),
    near: (x, y, z, r) => ({ at: shirtAt(...[[body.torso], body.arms, body.thighs].map((l) => l.map((v) => v.near(x, y, z, r))).map((l, i) => (i ? l : l[0]))) }),
    // Where the sleeve is sewn on: positive on the sleeve.
    seam: (x, y, z) => body.torso.at(x, y, z) - body.arms[x > 0 ? 0 : 1].at(x, y, z) - 0.012,
    bump: shirtFolds,
    clip: (x, y, z) => Math.min(neckline(x, y, z), armEnd(x, y, z), hemline(x, y, z)),
    neckline,
    armEnd,
    hemline,
  };

  // Shorts: tight at the waist, wide at the hem.
  const shortsAt = (T, L) => (x, y, z) => {
    let l = 1;
    for (let i = 0; i < 2; i++) {
      const [t] = along([x, y, z], ...thigh[i]),
        ease = 0.006 + 0.021 * loose * smooth(0.02, 0.26, t);
      l = soft(l, L[i].at(x, y, z) - ease, 0.014);
    }
    return soft(T.at(x, y, z) - 0.006, l, 0.05);
  };
  const legEnd = (x, y, z) => {
    const [t] = along([x, y, z], ...thigh[x > 0 ? 0 : 1]);
    // A little higher on the outside.
    return leg * legs - t - 0.018 * smooth(0.1, 0.17, Math.abs(x));
  };
  const shorts = {
    at: shortsAt(body.torso, body.thighs),
    near: (x, y, z, r) => ({ at: shortsAt(body.torso.near(x, y, z, r), body.thighs.map((a) => a.near(x, y, z, r))) }),
    bump(x, y, z) {
      const [t] = along([x, y, z], ...thigh[x > 0 ? 0 : 1]),
        s = Math.abs(x);
      return -(0.008 * smooth(0.0, 0.16, t) * (crease(x * 11 + o, y * 2.6, z * 11) - 0.55) + 0.006 * smooth(0.13, 0.02, Math.hypot(t - 0.02, s - 0.05)) * (crease(s * 12 + y * 11, y * 7 + o, z * 5) - 0.55));
    },
    clip: (x, y, z) => Math.min(legEnd(x, y, z), Y + 0.075 - y),
    legEnd,
  };

  const sockTop = (x, y, z) => along([x, y, z], ...shin[x > 0 ? 0 : 1])[0] - sock * legs;
  const socks = {
    at: (x, y, z) => body.thighs[x > 0 ? 0 : 1].at(x, y, z) - 0.0032,
    near: (x, y, z, r) => {
      const l = body.thighs[x > 0 ? 0 : 1].near(x, y, z, r);
      return { at: (a, b, c) => l.at(a, b, c) - 0.0032 };
    },
    clip: (x, y, z) => sockTop(x, y, z),
  };
  // What of the skin can be seen, with some spare under every edge.
  const shown = (x, y, z) => {
    const i = x > 0 ? 0 : 1;
    if (y < Y + 0.1 && body.thighs[i].at(x, y, z) < body.arms[i].at(x, y, z)) return Math.min(0.045 - legEnd(x, y, z), 0.025 - sockTop(x, y, z));
    return Math.max(0.035 - neckline(x, y, z), 0.045 - armEnd(x, y, z));
  };
  return { shirt, shorts, socks, shown };
}
export { noise };
