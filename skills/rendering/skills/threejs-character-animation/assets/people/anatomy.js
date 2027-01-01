import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { hand } from './hand.js';
import { frame, quick, soft, Volume } from './implicit.js';

// The body under the clothes, muscle by muscle. Positions are millimetres in
// the frame of the bone a muscle sits on, for the left side. The right side is
// its mirror image. The body is built with the arms and legs a little apart, so
// that nothing grows together that should not.

const APART = { arm: 42, leg: 7, elbow: 8 };

// World matrices of the bones in the pose the body is built in.
export function buildPose(bones, root) {
  const rad = Math.PI / 180,
    turn = {
      upperL: [0, 0, APART.arm],
      upperR: [0, 0, -APART.arm],
      lowerL: [-APART.elbow, 0, 0],
      lowerR: [-APART.elbow, 0, 0],
      thighL: [0, 0, APART.leg],
      thighR: [0, 0, -APART.leg],
    },
    kept = {};
  for (const [name, bone] of Object.entries(bones)) {
    kept[name] = bone.quaternion.clone();
    bone.quaternion.setFromEuler(new Euler(...(turn[name] ?? [0, 0, 0]).map((v) => v * rad)));
  }
  root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert(),
    world = Object.fromEntries(Object.entries(bones).map(([name, bone]) => [name, new Matrix4().multiplyMatrices(inverse, bone.matrixWorld)]));
  return {
    world,
    restore() {
      for (const [name, bone] of Object.entries(bones)) bone.quaternion.copy(kept[name]);
      root.updateMatrixWorld(true);
    },
  };
}

const NONE = { at: () => 1 },
  v = new Vector3(),
  q = new Quaternion();
// Places parts on a bone. `side` -1 mirrors them.
export function on(world, volume, side = 1, scale = [1, 1, 1]) {
  const mm = 0.001,
    point = ([x, y, z]) => v.set(x * side * scale[0] * mm, y * scale[1] * mm, z * scale[2] * mm).applyMatrix4(world).toArray(),
    way = ([x, y, z]) => v.set(x * side, y, z).transformDirection(world).toArray(),
    turned = (tilt) => {
      const [x, y, z] = tilt.map((a) => (a * Math.PI) / 180);
      q.setFromEuler(new Euler(x, y * side, z * side, 'YXZ'));
      return [v.set(0, 1, 0).applyQuaternion(q).transformDirection(world).toArray(), v.set(0, 0, 1).applyQuaternion(q).transformDirection(world).toArray()];
    };
  return {
    // Centre, half axes, blend, and a turn in degrees.
    lump(o, r, k = 20, tilt = [0, 0, 0], op) {
      const [up, front] = turned(tilt);
      volume.ellipsoid(frame(point(o), up, front), r.map((c, i) => c * mm * [scale[0], scale[1], scale[2]][i]), k * mm, op);
    },
    // From a to b with a radius at each end.
    run(a, b, ra, rb, k = 20, flat = 1, front = [0, 0, 1], op) {
      const from = point(a),
        to = point(b),
        d = to.map((c, i) => c - from[i]);
      volume.cone(frame(from, d, way(front)), Math.hypot(...d), ra * mm * scale[0], rb * mm * scale[0], k * mm, op, flat);
    },
    point,
    way,
  };
}

// `figure` goes from 0, broad shoulders and narrow hips, to 1, the other way
// round. `muscle` and `weight` are around 1.
export function anatomy(world, { figure = 0, muscle = 1, weight = 1, build = 1, legs = 1 } = {}) {
  const mix = (a, b) => a + (b - a) * figure,
    m = muscle,
    w = weight,
    torso = new Volume(),
    arms = [new Volume(), new Volume()],
    thighs = [new Volume(), new Volume()];
  {
    const at = on(world.hips, torso, 1, [build, 1, build]);
    // Pelvis, belly, ribs and shoulder girdle, from the hips bone up.
    at.lump([0, 32, -14], [mix(148, 158), 92, 98 * w], 30);
    at.lump([0, 110, -2], [mix(126, 119) * w, 110, 88 * w], 45);
    at.lump([0, 215, -6], [mix(130, 116) * w, 130, 90 * w], 45);
    at.lump([0, 335, -14], [mix(146, 128), 150, 106], 45);
    at.lump([0, 430, -26], [mix(138, 120), 72, 82], 45);
    for (const s of [1, -1]) {
      const b = on(world.hips, torso, s, [build, 1, build]);
      // Seat.
      b.lump([68, -28, -62], [74, mix(80, 84), 66 * w], 28, [18, 0, 0]);
      b.lump([mix(94, 98), 14, -18], [mix(56, 62) * w, 96, 74], 60);
      // Chest.
      if (figure < 0.5) b.lump([66, 372, 54], [74 * m, 52, 40 * m], 34, [-14, 12, -12]);
      else b.lump([62, 342, 58], [58, 56, 46], 40, [-16, 12, 0]);
      // Back: the broad muscle, the shoulder blade, and the two along the spine.
      b.lump([mix(108, 92), 320, -46], [40 * m, 118, 52], 40, [0, 0, -10]);
      b.lump([mix(92, 82), 410, -84], [52, 62, 24 * m], 36, [8, -14, 10]);
      b.lump([30, 170, -78], [24, 150, 22], 26, [-4, 0, 0]);
      // From the neck to the shoulder.
      b.run([22, 566, -34], [mix(150, 134), 480, -26], mix(34, 27) * m, mix(30, 26) * m, 44);
      b.run([20, 520, -30], [mix(128, 112), 455, -22], 46, 44, 40);
      // Collar bone.
      b.run([18, 484, 46], [mix(148, 130), 500, 2], 8.5, 9, 20);
    }
    // Neck.
    at.run([0, 490, -18], [0, 606, -4], mix(58, 49), mix(52, 44), 34);
    // Up to the skull, which takes over from here.
    at.run([0, 600, -10], [0, 668, -16], mix(50, 43), mix(40, 36), 26);
    for (const s of [1, -1]) {
      const b = on(world.hips, torso, s, [build, 1, build]);
      b.run([50, 652, -14], [15, 494, 40], mix(11, 8.5), mix(8.5, 7), 22);
    }
    at.lump([0, 560, 42], [mix(13, 9), 22, mix(16, 12)], 16);
  }
  [1, -1].forEach((s, i) => {
    const id = i ? 'R' : 'L',
      size = mix(1, 0.86) * build,
      u = on(world['upper' + id], arms[i], s, [size, 1, size]),
      f = on(world['lower' + id], arms[i], s, [mix(1, 0.89) * build, 1, mix(1, 0.89) * build]);
    // Shoulder cap: three heads that meet in a point on the outside.
    u.lump([2, -12, 0], [44 * m, 50, 47 * m], 30);
    u.lump([14, -58, 2], [31 * m, 78, 40 * m], 26, [0, 0, 5]);
    u.lump([4, -46, 28], [27 * m, 66, 24 * m], 22, [-10, 0, 4]);
    u.lump([4, -46, -26], [27 * m, 64, 24 * m], 22, [12, 0, 4]);
    // Upper arm.
    u.run([0, -40, 0], [0, -292, 0], 40, 32, 24);
    u.lump([-5, -176, 23], [31 * m, 88, 27 * m], 20, [3, 0, 0]);
    u.lump([7, -140, -24], [30 * m, 92, 27 * m], 22, [-2, 0, 0]);
    u.lump([-13, -170, -22], [22 * m, 92, 22 * m], 20);
    // Elbow.
    u.lump([0, -300, -3], [37, 34, 30], 20);
    u.lump([-1, -302, -27], [13, 21, 10], 12);
    // Forearm: thick below the elbow, flat at the wrist.
    f.run([0, 0, 2], [0, -240, 0], 33, 21, 22, 0.94);
    f.lump([15, -58, 13], [25 * m, 82, 26 * m], 20, [-3, 0, -4]);
    f.lump([-13, -74, 3], [24 * m, 84, 29 * m], 20, [0, 0, 3]);
    f.lump([4, -84, -17], [20 * m, 88, 18 * m], 18);
    f.lump([0, -226, 0], [17.5, 44, 26], 18);
    f.lump([5, -236, -17], [9, 14, 9], 9);
    hand(world, arms[i], id, s, mix(1, 0.9) * Math.sqrt(build));
  });
  [1, -1].forEach((s, i) => {
    const id = i ? 'R' : 'L',
      wide = [build * mix(1, 1.0), legs, build],
      t = on(world['thigh' + id], thighs[i], s, wide),
      c = on(world['shin' + id], thighs[i], s, [mix(1, 0.95) * Math.max(0.96, build), legs, mix(1, 0.95) * Math.max(0.96, build)]);
    t.run([2, -20, -6], [0, -430, 2], mix(77, 80) * w, 46, 30);
    t.lump([4, -190, 32], [45 * m, 178, 45 * m], 26, [-3, 0, 0]);
    t.lump([27, -218, 10], [42 * m, 172, 48 * m], 26, [0, 0, -2]);
    t.lump([-25, -334, 22], [27 * m, 62, 30 * m], 18, [0, 0, -8]);
    t.lump([24, -338, 22], [22 * m, 60, 28 * m], 18, [0, 0, 6]);
    t.lump([-26, -110, -6], [46, 130, 56], 30, [0, 0, 4]);
    t.lump([0, -200, -38], [48 * m, 172, 40 * m], 26, [2, 0, 0]);
    // Knee: cap, joint and the tendon below.
    t.lump([0, -438, -1], [45, 50, 45], 26);
    t.lump([0, -432, 38], [21, 27, 12], 16, [4, 0, 0]);
    t.lump([-24, -412, -32], [11, 60, 11], 12);
    t.lump([24, -412, -30], [10, 60, 10], 12);
    // Lower leg.
    c.run([0, -20, 6], [0, -400, 0], 43, 28, 24);
    c.lump([0, -52, 38], [13, 24, 10], 14);
    c.lump([-19, -118, -26], [32 * m, 88, 36 * m], 20, [-3, 0, -3]);
    c.lump([19, -106, -24], [29 * m, 80, 34 * m], 20, [-3, 0, 3]);
    c.lump([0, -205, -16], [36 * m, 112, 28 * m], 24);
    c.lump([14, -132, 20], [23 * m, 112, 20 * m], 18, [-2, 0, 0]);
    c.run([-7, -70, 32], [-6, -350, 21], 14, 12, 16);
    c.lump([0, -372, -27], [9.5, 78, 12], 14, [3, 0, 0]);
    c.lump([-26, -424, 2], [13, 17, 15], 12);
    c.lump([26, -434, -4], [12, 18, 14], 12);
    c.run([0, -390, 0], [0, -450, 6], 29, 31, 14);
  });
  // The arm melts into the chest and back, the legs into the pelvis, but not
  // into each other.
  const join = 0.034,
    hip = 0.04;
  const whole = (x, y, z, T, A, L) => {
    let d = T.at(x, y, z);
    for (const a of A) d = soft(d, a.at(x, y, z), join);
    const l = soft(L[0].at(x, y, z), L[1].at(x, y, z), 0.012);
    return soft(d, l, hip);
  };
  return {
    torso: quick(torso),
    arms: arms.map(quick),
    thighs: thighs.map(quick),
    figure,
    build,
    legs,
    at: (x, y, z) => whole(x, y, z, torso, arms, thighs),
    near(x, y, z, reach) {
      const all = [torso, ...arms, ...thighs],
        d = all.map((a) => a.at(x, y, z)),
        // A limb too far away to touch anything here is left out.
        end = Math.min(...d) + 2.2 * reach + 0.05,
        [T, a, b, l, r] = all.map((v, i) => (d[i] < end ? v.near(x, y, z, reach) : NONE));
      const A = [a, b].filter((v) => v !== NONE),
        L = [l, r];
      if (l === NONE && r === NONE && !A.length) return T;
      return { at: (i, j, k) => whole(i, j, k, T, A, L) };
    },
  };
}
