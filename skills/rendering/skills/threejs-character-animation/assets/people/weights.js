import { Bone, Matrix4, Quaternion, Skeleton, Vector3 } from 'three';

// Which bone moves which part of the skin. Knees, elbows, hips and shoulders
// have an extra bone that turns half as far as the joint. It keeps the bend
// round, where a plain blend between two bones would fold the joint flat.
const HALF = { bendL: ['shinL', 'thighL'], bendR: ['shinR', 'thighR'], foldL: ['lowerL', 'upperL'], foldR: ['lowerR', 'upperR'], capL: ['upperL', 'collarL'], capR: ['upperR', 'collarR'], seatL: ['thighL', 'hips'], seatR: ['thighR', 'hips'] };

export function makeSkeleton(bones, pose, extra = {}) {
  const list = [],
    order = {},
    inverse = [];
  const put = (name, bone, world) => {
    order[name] = list.length;
    list.push(bone);
    inverse.push(world.clone().invert());
  };
  for (const [name, bone] of Object.entries(bones)) put(name, bone, pose.world[name]);
  const halves = [];
  const at = new Vector3(),
    a = new Quaternion(),
    b = new Quaternion(),
    one = new Vector3(1, 1, 1);
  for (const [name, [joint, parent]] of Object.entries(HALF)) {
    const bone = new Bone();
    bone.name = name;
    bone.position.copy(bones[joint].position);
    bones[parent].add(bone);
    // Built half way between the two bones of the joint.
    at.setFromMatrixPosition(pose.world[joint]);
    a.setFromRotationMatrix(pose.world[parent]).slerp(b.setFromRotationMatrix(pose.world[joint]), 0.5);
    put(name, bone, new Matrix4().compose(at, a, one));
    halves.push([bone, bones[joint]]);
  }
  for (const [name, { bone, world }] of Object.entries(extra)) put(name, bone, world);
  return {
    order,
    skeleton: new Skeleton(list, inverse),
    // Call after the pose is set, before the matrices are updated.
    follow() {
      for (const [bone, joint] of halves) bone.quaternion.identity().slerp(joint.quaternion, 0.5);
    },
  };
}

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
// How far a point is from the line between two joints, and where along it.
function along(p, a, b) {
  const x = b[0] - a[0],
    y = b[1] - a[1],
    z = b[2] - a[2],
    l = Math.sqrt(x * x + y * y + z * z),
    u = p[0] - a[0],
    v = p[1] - a[1],
    w = p[2] - a[2],
    t = (u * x + v * y + w * z) / l,
    s = Math.min(l, Math.max(0, t)) / l,
    e = u - x * s,
    f = v - y * s,
    g = w - z * s;
  return [t, Math.sqrt(e * e + f * f + g * g)];
}

// Weights for a point of the body or its clothes in the building pose. Returns
// a list of [bone, share].
export function makeWeights(pose, body, { leg: follow = 1 } = {}) {
  const o = Object.fromEntries(Object.entries(pose.world).map(([name, m]) => [name, new Vector3().setFromMatrixPosition(m).toArray()])),
    tip = (name, [x, y, z]) => new Vector3(x, y, z).applyMatrix4(pose.world[name]).toArray();
  const chain = (x, y, z) => {
    // Up the spine by height alone.
    const up = [
      ['hips', 1],
      ['spine', smooth(o.hips[1] + 0.035, o.hips[1] + 0.185, y)],
      ['chest', smooth(o.hips[1] + 0.185, o.hips[1] + 0.355, y)],
      ['neck', smooth(o.neck[1] - 0.02, o.neck[1] + 0.055, y + 0.25 * z)],
      ['head', smooth(o.head[1] - 0.05, o.head[1] - 0.004, y + 0.5 * (z - o.head[2]))],
    ];
    const list = [];
    for (let i = 0; i < up.length; i++) list.push([up[i][0], up[i][1] * (i + 1 < up.length ? 1 - up[i + 1][1] : 1)]);
    // Each blend counts from the one before it.
    let left = 1;
    for (let i = up.length - 1; i >= 0; i--) {
      const share = left * up[i][1];
      list[i][1] = share;
      left -= share;
    }
    return list;
  };
  return (x, y, z) => {
    const p = [x, y, z],
      id = x >= 0 ? 'L' : 'R',
      side = x >= 0 ? 1 : -1,
      out = new Map(),
      add = (name, w) => w > 0 && out.set(name, (out.get(name) ?? 0) + w);
    // Arm: where the arm's own volume is nearer than the trunk's.
    const s = o['upper' + id],
      e = o['lower' + id],
      h = o['hand' + id],
      [ta] = along(p, s, e),
      isArm = body ? smooth(-0.02, 0.04, body.torso.at(x, y, z) - body.arms[side > 0 ? 0 : 1].at(x, y, z)) : 0;
    let rest = 1;
    if (isArm > 0) {
      const tl = along(p, e, h)[0],
        fore = smooth(-0.045, 0.045, tl),
        wrist = smooth(0.215, 0.272, tl);
      add('hand' + id, isArm * wrist);
      add('lower' + id, isArm * (1 - wrist) * smooth(0.5, 1, fore));
      add('fold' + id, isArm * (1 - wrist) * (1 - Math.abs(2 * fore - 1)) * 1);
      const upper = isArm * (1 - wrist) - (out.get('lower' + id) ?? 0) - (out.get('fold' + id) ?? 0);
      const cap = 1 - smooth(0.0, 0.11, ta);
      add('cap' + id, Math.max(0, upper) * cap);
      add('upper' + id, Math.max(0, upper) * (1 - cap));
      rest = 1 - isArm;
    }
    // Collar: the top of the shoulder between neck and arm.
    const lift = rest * smooth(0.05, 0.15, Math.abs(x)) * smooth(s[1] - 0.12, s[1] + 0.02, y) * smooth(o.neck[1] + 0.07, o.neck[1] + 0.03, y);
    add('collar' + id, lift * 0.85);
    rest -= lift * 0.85;
    // Leg.
    const t = o['thigh' + id],
      k = o['shin' + id],
      f = o['foot' + id],
      [tt] = along(p, t, k),
      // The crease of the hip runs up and outward, the seat stays with the pelvis longer.
      crease = tt - 0.25 * (Math.abs(x) - Math.abs(t[0])) * 1 + (z < t[2] ? 0.5 : 0.1) * (z - t[2]),
      leg = follow * rest * smooth(-0.045, 0.1, crease) * smooth(o.hips[1] + 0.1, o.hips[1] + 0.03, y) * (follow < 1 ? 1 : smooth(-0.012, 0.02, side * x + Math.max(0, tt - 0.05)));
    if (leg > 0) {
      const tl = along(p, k, f)[0],
        low = smooth(-0.06, 0.06, tl),
        ankle = smooth((f[1] - k[1]) * -1 * 0.93, (f[1] - k[1]) * -1 * 1.04, tl),
        // A shirt hangs over both legs at once.
        own = follow < 1 ? smooth(-0.1, 0.1, side * x) : 1;
      add('foot' + id, leg * ankle);
      add('shin' + id, leg * (1 - ankle) * smooth(0.5, 1, low));
      add('bend' + id, leg * (1 - ankle) * (1 - Math.abs(2 * low - 1)));
      const thigh = Math.max(0, leg * (1 - ankle) - (out.get('shin' + id) ?? 0) - (out.get('bend' + id) ?? 0)),
        seat = 1 - smooth(0.02, 0.15, crease);
      for (const [i, share] of [[id, own], [id === 'L' ? 'R' : 'L', 1 - own]]) {
        add('seat' + i, thigh * seat * share);
        add('thigh' + i, thigh * (1 - seat) * share);
      }
      rest -= leg;
    }
    if (rest > 0) for (const [name, w] of chain(x, y, z)) add(name, w * rest);
    return [...out];
  };
}
export { smooth, along };
