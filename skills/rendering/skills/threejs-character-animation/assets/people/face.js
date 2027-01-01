import { Bone, BufferAttribute, BufferGeometry, Color, DoubleSide, Euler, Float32BufferAttribute, Matrix4, Mesh, MeshStandardMaterial, SphereGeometry } from 'three';
import { on } from './anatomy.js';
import { quick, soft, Volume } from './implicit.js';
import { eyeMaterial } from './materials.js';
import { smooth } from './weights.js';

// The head, in millimetres from the head bone: x to the left, y up, z forward.
// The chin is at -50, the pupils at 69, the crown at 183.
const EYE = { x: 31.5, y: 69, z: 79, r: 12 };
const OPEN = { wide: 14.6, high: 4.5, low: -0.9, tilt: 5 };
const EAR = { x: 67, y: 57, z: -8 };

export function skull(world, { figure = 0, faceWidth = 1, jawWidth = 1, noseScale = 1, lips = 1, weight = 1 } = {}) {
  const v = new Volume(),
    mix = (a, b) => a + (b - a) * figure,
    w = faceWidth,
    j = jawWidth * mix(1, 0.93),
    n = noseScale * mix(1, 0.9),
    front = [0, 0, 1],
    at = on(world.head, v, 1);
  at.lump([0, 101, -3], [73 * w, 83, 94], 20);
  at.lump([0, 118, 36], [61 * w, 54, mix(59, 60)], 28);
  at.lump([0, 44, 32], [57 * w, 62, 58], 26);
  // Floor of the mouth, then the upper and the lower jaw.
  at.lump([0, -14, 44], [36 * j, 26, 44], 24);
  at.lump([0, 17, 74], [30, 21, 28], 22);
  at.lump([0, -8, 73], [28, 22, 25.5], 18);
  for (const s of [1, -1]) {
    const b = on(world.head, v, s);
    b.lump([61 * w, 88, 32], [13, 34, 34], 26);
    // Cheek bone, then the flesh of the cheek below it.
    b.lump([44 * w, 45, 58], [18.5, 12, 23], 26, [0, 26, -8]);
    b.lump([30 * w, 17, 58], [25 * weight, 33, 27.5], 28);
    b.lump([33 * w, 10, 34], [17 * weight, 30, 32], 20);
    // Jaw: up to the ear, and round to the chin.
    b.run([54 * w, 40, -4], [40 * j, -3, 5], 10, mix(10.5, 9), 16);
    b.run([40 * j, -3, 5], [mix(14, 10), -37, mix(79, 77)], mix(10.5, 9.8), mix(11, 10.8), 20);
    // Brow.
    b.run([8, 85, mix(90, 88)], [44 * w, 87, 70], mix(8.4, 6.4), mix(7, 5.8), 16);
    // Socket and the lids over the eye ball.
    b.lump([EYE.x, 69, 101], [17.5, 11, 14], 12, [0, 14, 0], 'cut');
    b.lump([EYE.x, EYE.y, EYE.z], [13.9, 13.7, 13.5], 7);
    b.lump([EYE.x + 0.4, EYE.y + OPEN.low, EYE.z + 14], [OPEN.wide, OPEN.high, 14], 1.2, [0, 0, OPEN.tilt], 'cut');
    // The corner toward the nose.
    b.run([18.4, 66.6, 96], [15.4, 65.8, 92], 1.7, 1, 1.4, 1, front, 'cut');
    const fold = [[18, 71.5, 91.6], [23, 76.2, 92.4], [31, 78.2, 92.6], [40, 76.2, 88], [46.5, 70.5, 81]];
    for (let i = 0; i < 4; i++) b.run(fold[i], fold[i + 1], 0.95, 0.95, 3, 1, front, 'cut');
  }
  at.lump([0, -37, mix(85, 83)], [mix(17, 13), 13, mix(13, 12)], 20);
  // Nose: bridge, side walls, tip, wings and nostrils.
  at.run([0, 80, 94], [0, 46, 110.5], 4.8 * n, 5.8 * n, 9);
  at.lump([0, 37.5, 113 + 14 * (n - 1)], [7.9 * n, 7.2 * n, 9 * n], 8);
  for (const s of [1, -1]) {
    const b = on(world.head, v, s);
    b.lump([8.5 * n, 46, 93], [7 * n, 21, 10], 13, [0, 26, 0]);
    b.lump([10.6 * n, 33, 104], [5.2 * n, 6.2, 9], 6, [0, 18, 0]);
    b.lump([6.4 * n, 27.6, 106.5], [2.6 * n, 2.8, 4.4], 2.4, [-14, 18, 0], 'cut');
  }
  at.run([0, 23, 101], [0, 31, 113], 3, 3.4 * n, 7);
  // Lips. The line between them is a fine cut with raised corners.
  const p = lips * mix(1, 1.04);
  for (const s of [1, -1]) {
    const b = on(world.head, v, s);
    b.run([2.4, 7.6, 100.8], [23, 2.8, 90.5], 4.5 * p, 1.7, 6);
    b.run([0, -4.8, 99.4], [21, 0.6, 90.8], 5.4 * p, 1.9, 6);
    b.run([0, 1.5, 106.4], [13, 2, 102], 1, 0.95, 1.8, 1, front, 'cut');
    b.run([13, 2, 102], [23, 3.4, 93.4], 0.95, 0.7, 3, 1, front, 'cut');
    // From the wing of the nose to the corner of the mouth.
    b.run([19, 30, 104], [29, 9, 96.5], 0.8, 0.6, 9, 1, front, 'cut');
  }
  at.run([0, 23, 106.4], [0, 13, 107.3], 1.6, 1.9, 5, 1, front, 'cut');
  // Ears.
  for (const s of [1, -1]) {
    const b = on(world.head, v, s),
      X = EAR.x * w,
      rim = (a, r = 1) => {
        const c = Math.cos(a) * r,
          d = Math.sin(a) * r;
        return [X + 8.5 - 5.5 * c, EAR.y + 26.5 * d - 3 * c, EAR.z + 14.5 * c - 5 * d];
      };
    b.lump([X + 2, EAR.y - 1, EAR.z + 1], [7.5, 26, 15], 7, [-8, -18, 0]);
    b.lump([X + 12, EAR.y - 3, EAR.z + 4], [5.5, 11, 7], 4, [-10, -20, 0], 'cut');
    for (let i = 0; i < 12; i++) {
      const a = -0.35 + (i * 4.5) / 12;
      b.run(rim(a), rim(a + 4.5 / 12), 2.5, i > 9 ? 3.2 : 2.5, 3);
    }
    for (let i = 0; i < 5; i++) {
      const a = 1 + (i * 2.6) / 5;
      b.run(rim(a, 0.58), rim(a + 0.52, 0.58), 2, 2, 3.4);
    }
    b.lump([X + 4.5, EAR.y - 23.5, EAR.z + 5], [3.8, 7.5, 6], 7);
    b.lump([X + 2, EAR.y - 5, EAR.z + 14], [4, 6, 4], 5);
  }
  return quick(v);
}

// The body and the head as one volume, so the neck runs into the jaw.
export function join(body, head, up) {
  const k = 0.03;
  return {
    at: (x, y, z) => (y > up - 0.16 ? soft(body.at(x, y, z), head.at(x, y, z), k) : body.at(x, y, z)),
    near(x, y, z, r) {
      if (y < up - 0.17 - r) return body.near(x, y, z, r);
      const h = head.near(x, y, z, r);
      if (y > up + 0.1 + r) return h;
      const b = body.near(x, y, z, r);
      return { at: (i, j, l) => soft(b.at(i, j, l), h.at(i, j, l), k) };
    },
  };
}

// Colours of the face: lips, cheeks, lids, and the shadow of a shaved beard.
export function complexion(profile) {
  const { figure, lips = 1, faceWidth: w } = profile,
    base = new Color(profile.skin),
    blood = base.clone().multiply(new Color(1.0, 0.7, 0.66)),
    lip = base.clone().multiply(new Color(0.86, 0.52, 0.55)).lerp(new Color(0x9a5254), 0.25),
    lid = base.clone().multiply(new Color(0.9, 0.8, 0.79)),
    // Hair just under the skin looks cooler than the hair itself.
    shaved = base.clone().lerp(new Color(profile.hairColor), 0.42).multiply(new Color(0.93, 0.97, 1.02)),
    p = lips * (1 + 0.04 * figure);
  const blob = (x, y, z, o, r) => smooth(1, 0.15, Math.hypot(x - o[0], y - o[1], z - o[2]) / r);
  const beard = (x, y, z) => {
    const s = Math.abs(x),
      // Lower edge at the throat, upper edge from the ear to the corner of the mouth.
      wild = 2.5 * Math.sin(z * 0.31 + s * 0.2) + 1.5 * Math.sin(z * 0.83),
      low = smooth(-66, -50, y + 0.28 * (z - 60)),
      top = 4 + 46 * Math.min(1, Math.max(0, 1 - (z - 6) / 74)) ** 1.7 - 10 * smooth(34, 22, s) * smooth(-8, -26, y),
      jaw = smooth(top + 8 + wild, top - 6 + wild, y) * smooth(1, 12, z + 0.12 * y),
      lipOff = 1 - smooth(27, 21, s) * smooth(-17, -11, y) * smooth(13, 8, y),
      moustache = smooth(30, 23, s) * smooth(25, 20, y + 0.12 * s) * smooth(6, 11, y) * smooth(70, 90, z);
    return Math.max(low * jaw * lipOff, moustache * (1 - 0.4 * smooth(4, 0, s)));
  };
  return {
    beard,
    paint(c, x, y, z) {
      const s = Math.abs(x);
      c.copy(base);
      if (z > 20) {
        c.lerp(blood, 0.34 * blob(s, y, z, [42 * w, 34, 80], 30) + 0.3 * blob(s, y, z, [0, 37, 122], 15) + 0.12 * blob(s, y, z, [0, -40, 96], 16));
        c.lerp(lid, 0.4 * smooth(21, 13, Math.hypot((s - EYE.x) * 0.8, y - EYE.y - 1.5)));
        if (profile.shave || profile.beard) c.lerp(shaved, (profile.beard ? 0.75 : 0.5 * profile.shave) * beard(x, y, z));
        const u = Math.min(1, s / 24.5),
          upper = 2 + (9 * p - 1.7 * smooth(4, 0, s)) * (1 - u ** 1.7),
          lower = 1.8 - 11.4 * p * Math.sqrt(Math.max(0, 1 - u * u)),
          inside = smooth(upper + 0.8, upper - 0.5, y) * smooth(lower - 0.8, lower + 0.7, y) * smooth(1, 0.93, s / 25.5);
        if (z > 82) c.lerp(lip, inside * (0.6 + 0.16 * figure));
      }
      c.lerp(blood, 0.42 * smooth(68 * w, 77 * w, s) * smooth(20, 34, y) * smooth(96, 84, y));
    },
  };
}

// Eye balls, lids that blink and lashes.
export function eyes(bones, world, profile, updates) {
  const extra = {},
    mm = 0.001,
    lids = [],
    balls = [];
  const material = eyeMaterial(profile.eyes);
  for (const [id, s] of [['L', 1], ['R', -1]]) {
    const at = [EYE.x * s * mm, EYE.y * mm, EYE.z * mm];
    for (const name of ['eye', 'lid']) {
      const bone = new Bone();
      bone.name = name + id;
      bone.position.set(...at);
      bones.head.add(bone);
      extra[name + id] = { bone, world: new Matrix4().multiplyMatrices(world.head, new Matrix4().makeTranslation(...at)) };
      (name === 'eye' ? balls : lids).push(bone);
    }
    const g = new SphereGeometry(EYE.r * mm, 36, 26).rotateX(Math.PI / 2),
      ball = new Mesh(g, material);
    ball.name = 'Eye ' + id;
    extra['eye' + id].bone.add(ball);
    extra['lid' + id].bone.add(lashes(s, profile));
  }
  const turn = new Euler();
  let next = 1.4 + (profile.seed % 7) * 0.35,
    until = 0;
  updates.push((time, look = [0, 0]) => {
    if (time > next) {
      until = next + 0.17;
      next += 2.2 + 3.6 * Math.abs(Math.sin(profile.seed * 12.9 + time * 7.3));
    }
    const t = (until - time) / 0.17,
      shut = t > 0 && t < 1 ? smooth(0, 0.55, t) * smooth(1, 0.65, t) : 0;
    for (const b of lids) b.rotation.x = 0.68 * shut + 0.25 * look[1];
    // The eyes hold still, then jump to a new point close by.
    const k = Math.floor(time * 0.9 + profile.seed),
      x = 0.05 * Math.sin(k * 91.7) + look[0],
      y = 0.025 * Math.sin(k * 47.3) + look[1];
    for (const b of balls) b.setRotationFromEuler(turn.set(y, x, 0));
  });
  return {
    extra,
    // Share of the lid bone for a point of the face, in millimetres.
    lid(x, y, z) {
      const s = Math.abs(x),
        d = Math.hypot(s - EYE.x, y - EYE.y, z - EYE.z);
      return smooth(19, 14.6, d) * smooth(-2, 2.4, y - EYE.y + 0.05 * (s - EYE.x)) * smooth(13.5, 9.5, y - EYE.y) * smooth(EYE.z - 4, EYE.z + 3, z);
    },
  };
}

// A dark fringe along the upper lid, with single lashes toward the outer corner.
function lashes(side, profile) {
  const position = [],
    index = [],
    mm = 0.001,
    r = 13.9,
    long = 3.4 + 3.4 * profile.figure,
    n = 34;
  const edge = (u) => {
    const x = OPEN.wide * 0.97 * u,
      y = OPEN.high * Math.sqrt(Math.max(0, 1 - u * u)) + OPEN.low + x * Math.sin((OPEN.tilt * Math.PI) / 180);
    return [x + 0.4, y, Math.sqrt(Math.max(0, r * r - x * x - y * y))];
  };
  for (let i = 0; i < n; i++) {
    const u = -0.86 + (1.84 * i) / (n - 1),
      [x, y, z] = edge(u),
      [x2, y2, z2] = edge(Math.min(1, u + 0.05)),
      l = long * (0.45 + 0.55 * smooth(-0.8, 0.7, u)),
      out = 0.25 + 0.6 * u,
      k = position.length / 3;
    position.push(x, y - 0.5, z - 0.1, x2, y2 - 0.5, z2 - 0.1, x + 0.3 + l * out * 0.5, y + 0.2 * l, z + 0.72 * l, x + l * out, y + 0.62 * l, z + 0.95 * l);
    index.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
    if (i < n - 1) {
      const [a, b, c] = edge(-0.86 + (1.84 * (i + 1)) / (n - 1)),
        q = position.length / 3;
      position.push(x, y + 0.5, z + 0.05, a, b + 0.5, c + 0.05, x, y - 0.75, z, a, b - 0.75, c);
      index.push(q, q + 2, q + 1, q + 1, q + 2, q + 3);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(position.map((v, i) => v * mm * (i % 3 ? 1 : side)), 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const n3 = g.getAttribute('normal');
  for (let i = 0; i < n3.count; i++) n3.setXYZ(i, 0, 0.3, 0.95);
  g.setAttribute('color', new BufferAttribute(new Float32Array(position.length).fill(1), 3));
  const mesh = new Mesh(g, lashMaterial());
  mesh.name = 'Lashes';
  return mesh;
}
const lashMaterial = () => new MeshStandardMaterial({ color: 0x0d0907, roughness: 1, envMapIntensity: 0.25, side: DoubleSide });
