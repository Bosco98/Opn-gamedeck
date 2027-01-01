import { Bone, Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { on } from './anatomy.js';
import { along, smooth } from './weights.js';

// Fingers in the frame of the left hand bone: the hand hangs down, the palm
// faces the thigh and the thumb points forward. Knuckle, lengths of the three
// joints, radius at the root and at the tip, spread in degrees.
const FINGERS = [
  { name: 'index', o: [1, -90, 27], l: [43, 25, 19], r: [9.4, 7.2], spread: 5 },
  { name: 'middle', o: [2, -93, 8.5], l: [47, 29, 20], r: [9.6, 7.4], spread: 1 },
  { name: 'ring', o: [1, -89, -10], l: [43, 27, 20], r: [9.1, 7], spread: -3 },
  { name: 'little', o: [-1, -81, -27], l: [34, 20, 18], r: [8, 6.2], spread: -8 },
];
const THUMB = { name: 'thumb', o: [-8, -20, 25], l: [42, 32, 25], r: [12, 9] };
const REST = [16, 20, 12],
  rad = Math.PI / 180;

// The bones of one hand, bent a little, with their place in the building pose.
function chains(world, id, size) {
  const side = id === 'L' ? 1 : -1,
    out = [];
  for (const f of [...FINGERS, THUMB]) {
    let parent = world['hand' + id];
    const links = [];
    for (let j = 0; j < 3; j++) {
      const at = new Vector3(...(j ? [0, -f.l[j - 1], 0] : [f.o[0] * side, f.o[1], f.o[2]])).multiplyScalar(0.001 * size),
        turn =
          f === THUMB
            ? [[-46, 0, -10 * side], [16, 0, -8 * side], [6, 0, -16 * side]][j]
            : [j ? 0 : -f.spread, 0, -REST[j] * side],
        q = new Quaternion().setFromEuler(new Euler(...turn.map((v) => v * rad), 'XYZ')),
        local = new Matrix4().compose(at, q, new Vector3(1, 1, 1)),
        w = new Matrix4().multiplyMatrices(parent, local);
      links.push({ world: w, at, q, length: f.l[j] * 0.001 * size });
      parent = w;
    }
    out.push({ name: f.name, r: f.r, links });
  }
  return out;
}

// Adds the hand to the volume of the arm.
export function hand(world, volume, id, side, size) {
  const h = on(world['hand' + id], volume, side, [size, size, size]);
  // Palm: a flat block, the ball of the thumb and the heel below the little finger.
  h.lump([0, -52, 9], [14, 52, 31], 12, [-3, 0, 0]);
  h.lump([0, -50, -13], [13, 48, 27], 12, [5, 0, 0]);
  h.run([0, -82, 27], [-1, -76, -25], 11.5, 10.5, 8);
  h.run([0, 0, 9], [0, 0, -9], 18, 17.5, 14);
  h.lump([-9, -40, 21], [13, 30, 15], 12, [-24, 0, 0]);
  h.lump([-8, -46, -22], [11, 32, 12], 12);
  for (const f of FINGERS) h.lump([f.o[0] + 6, f.o[1] + 4, f.o[2]], [6, 9, 7], 7);
  for (const { name, r, links } of chains(world, id, size)) {
    const width = (j) => r[0] + ((r[1] - r[0]) * j) / 3;
    links.forEach((link, j) => {
      const b = on(link.world, volume, side, [size, 1, size]),
        l = (link.length * 1000) / 1;
      b.run([0, 0, 0], [0, -l * (j === 2 ? 0.78 : 1), 0], width(j) * (j ? 1.04 : 1), width(j + 1), name === 'thumb' && !j ? 12 : 4);
      // The pad of the finger tip and the flesh under each joint.
      if (j === 2) b.lump([-1.5, -l * 0.55, 0], [width(3) * 0.98, l * 0.5, width(3) * 1.02], 4);
      else b.lump([-2.5, -l * 0.5, 0], [width(j) * 0.86, l * 0.36, width(j) * 0.92], 5);
    });
  }
}

// Finger bones for the skeleton, and a function that closes the hands.
export function fingerBones(bones, world, size) {
  const extra = {},
    joints = [];
  for (const id of ['L', 'R'])
    for (const { name, links } of chains(world, id, size)) {
      let parent = bones['hand' + id];
      links.forEach((link, j) => {
        const bone = new Bone();
        bone.name = name + (j + 1) + id;
        bone.position.copy(link.at);
        bone.quaternion.copy(link.q);
        parent.add(bone);
        parent = bone;
        extra[bone.name] = { bone, world: link.world };
        joints.push({ bone, rest: link.q.clone(), j, thumb: name === 'thumb', side: id === 'L' ? 1 : -1, late: ['index', 'middle', 'ring', 'little', 'thumb'].indexOf(name) });
      });
    }
  const turn = new Quaternion(),
    e = new Euler();
  let last = -1;
  return {
    extra,
    // 0 is an open relaxed hand, 1 a loose fist.
    curl(amount) {
      if (Math.abs(amount - last) < 1e-3) return;
      last = amount;
      for (const { bone, rest, j, thumb, side, late } of joints) {
        const bend = thumb ? [16, 40, 52][j] * amount : ([44, 62, 36][j] + 3 * late) * amount + late * 2.5;
        bone.quaternion.copy(rest).multiply(turn.setFromEuler(thumb ? e.set((j ? 0.15 : 1.3) * bend * rad, 0, -bend * side * rad) : e.set(0, 0, -bend * side * rad)));
      }
    },
  };
}

// Weights for a point of the hand.
export function handWeights(world, id, size) {
  const lines = chains(world, id, size).map(({ name, r, links }) => {
      const points = links.map((l) => new Vector3().setFromMatrixPosition(l.world).toArray());
      points.push(new Vector3(0, -links[2].length, 0).applyMatrix4(links[2].world).toArray());
      return { name, r: r[0] * 0.001 * size, points };
    }),
    wrist = new Vector3().setFromMatrixPosition(world['hand' + id]).toArray(),
    down = new Vector3(0, -1, 0).transformDirection(world['hand' + id]).toArray();
  return (x, y, z) => {
    const p = [x, y, z],
      t = (x - wrist[0]) * down[0] + (y - wrist[1]) * down[1] + (z - wrist[2]) * down[2];
    let best = null;
    for (const f of lines) {
      let d = 1,
        reach = 0,
        s = 0;
      for (let j = 0; j < 3; j++) {
        const [a, b] = along(p, f.points[j], f.points[j + 1]);
        if (b < d) {
          d = b;
          s = reach + a;
        }
        reach += Math.hypot(...f.points[j + 1].map((v, i) => v - f.points[j][i]));
      }
      if (!best || d - f.r < best.d) best = { f, d: d - f.r, s };
    }
    const out = [],
      { f, s } = best,
      l1 = Math.hypot(...f.points[1].map((v, i) => v - f.points[0][i])),
      l2 = l1 + Math.hypot(...f.points[2].map((v, i) => v - f.points[1][i])),
      soft = 0.0065,
      a = f.name === 'thumb' ? smooth(-0.004, 0.022, s) * smooth(0.012, 0.002, best.d) : smooth(-0.008, 0.009, s) * smooth(0.01, 0.002, best.d),
      b = smooth(l1 - soft, l1 + soft, s),
      c = smooth(l2 - soft, l2 + soft, s);
    const fore = smooth(0.012, -0.043, t);
    const hand = 1 - fore,
      finger = hand * a;
    out.push(['lower' + id, fore], ['hand' + id, hand * (1 - a)], [f.name + '1' + id, finger * (1 - b)], [f.name + '2' + id, finger * b * (1 - c)], [f.name + '3' + id, finger * b * c]);
    return out.filter((w) => w[1] > 0);
  };
}
