import * as T from "three";
import { workshop } from "./models.js";

const up = new T.Vector3(0, 1, 0);
const vec = (x, y, z) => new T.Vector3(x, y, z);
const white = 0xf5fafc,
  ink = 0x15162c;
const sides = [-1, 1];

function pivot(parent, x = 0, y = 0, z = 0) {
  const part = new T.Group();
  part.position.set(x, y, z);
  parent.add(part);
  return part;
}

// Local +Z faces the hoop. The pelvis can drop independently of planted shoes.
export function athlete(body, index, jersey, trim, label) {
  const { oval, block, bar, finish } = workshop();
  const skin = [0xac6240, 0x733d30, 0xe7a272, 0x8e4630, 0xf1b181, 0xbd7146][
    index
  ];
  const hair = [0x201624, 0x271622, 0xa84825, 0x20162e, 0x53303a, 0x251727][
    index
  ];
  const accent = index % 3 === 1 ? 0xffce45 : white;
  const jerseyWidth = [0.514, 0.555, 0.54][index % 3];
  const hips = pivot(body),
    chest = pivot(hips),
    head = pivot(chest, 0, 0.826, 0.038);
  const shoulders = jerseyWidth * 0.54;
  const crotchHeight = [0.868, 0.91, 0.948][index % 3];
  block(hips, trim, 0, 0.005, 0, 0.479, 0.235, 0.35, 0.1);
  block(chest, jersey, 0, 0.279, 0, 0.442, 0.491, 0.339, 0.106);
  block(chest, jersey, 0, 0.416, 0, jerseyWidth, 0.373, 0.356, 0.107);
  block(chest, trim, 0, 0.095, 0, 0.461, 0.061, 0.354, 0.029);
  bar(chest, skin, vec(0, 0.532, 0), vec(0, 0.745, 0.025), 0.125, 0.105);
  oval(chest, trim, 0, 0.579, 0, 0.328, 0.102, 0.293);
  for (const s of sides) {
    block(
      chest,
      trim,
      s * 0.217,
      0.264,
      0,
      0.048,
      0.349,
      0.186,
      0.022,
      0,
      0,
      -s * 0.08,
    );
    block(
      chest,
      white,
      s * 0.236,
      0.273,
      0,
      0.022,
      0.321,
      0.055,
      0.01,
      0,
      0,
      -s * 0.08,
    );
    oval(chest, jersey, s * 0.176, 0.548, 0, 0.171, 0.147, 0.298);
    const number = new T.Mesh(new T.PlaneGeometry(0.29, 0.29), label);
    number.position.set(0, 0.359, s * 0.18);
    if (s < 0) number.rotation.y = Math.PI;
    chest.add(number);
  }

  oval(head, skin, 0, 0, 0, 0.388, 0.465, 0.402);
  oval(head, skin, 0, -0.092, 0.067, 0.325, 0.259, 0.278);
  oval(head, skin, 0, -0.059, 0.195, 0.066, 0.077, 0.064);
  for (const s of sides) {
    oval(head, skin, s * 0.185, -0.032, 0, 0.068, 0.112, 0.072);
    oval(head, ink, s * 0.075, -0.011, 0.184, 0.039, 0.052, 0.021);
    block(
      head,
      hair,
      s * 0.076,
      0.032,
      0.186,
      0.071,
      0.019,
      0.019,
      0,
      0,
      0,
      s * 0.133,
    );
  }
  oval(head, hair, 0, 0.119, -0.025, 0.417, 0.273, 0.432);
  if (index === 1 || index === 5) {
    for (let j = 0; j < 10; j++) {
      const a = j * 0.628;
      oval(
        head,
        hair,
        Math.sin(a) * 0.153,
        0.192,
        Math.cos(a) * 0.15,
        0.172,
        0.159,
        0.171,
      );
    }
    oval(head, hair, 0, 0.209, 0, 0.321, 0.211, 0.339);
  }
  if (index === 2 || index === 3) {
    oval(head, hair, 0, 0.158, -0.193, 0.264, 0.242, 0.228);
    if (index === 3)
      for (let j = -2; j <= 2; j++)
        bar(
          head,
          hair,
          vec(j * 0.039, 0.157, -0.236),
          vec(j * 0.067, -0.168, -0.267),
          0.042,
          0.028,
        );
  }
  if (index === 0 || index === 4)
    block(head, hair, 0, 0.168, 0, 0.366, 0.175, 0.36, 0.078);
  bar(
    head,
    index % 3 === 1 ? jersey : accent,
    vec(0, 0.061, -0.018),
    vec(0, 0.124, -0.018),
    0.217,
    0.219,
  );
  block(head, trim, 0, 0.091, 0.201, 0.083, 0.038, 0.013);

  // Two links per limb, with the knee leading and the elbow trailing.
  const limbs = [];
  for (const s of sides)
    for (const arm of [false, true]) {
      const upper = pivot(body),
        lower = pivot(body),
        end = pivot(body);
      const sleeve = s === (index % 2 ? -1 : 1);
      const band = (node, c, start, stop, r, r2 = r) =>
        bar(node, c, vec(0, start, 0), vec(0, stop, 0), r, r2);
      if (arm) {
        oval(upper, skin, 0, 0, 0, 0.21, 0.613, 0.22);
        band(upper, skin, 0, 1, 0.101, 0.072);
        oval(upper, skin, 0, 0.47, 0, 0.192, 0.684, 0.191);
        band(upper, sleeve ? ink : trim, 0.67, 0.843, 0.095, 0.087);
        oval(lower, sleeve ? ink : skin, 0, 0, 0, 0.159, 0.484, 0.16);
        band(lower, sleeve ? ink : skin, 0, 1, 0.08, 0.054);
        band(lower, sleeve ? jersey : white, 0.737, 0.942, 0.071, 0.065);
        oval(end, skin, 0, 0, 0, 0.145, 0.156, 0.192);
        oval(end, skin, -s * 0.061, 0.011, 0.009, 0.071, 0.089, 0.112);
      } else {
        band(upper, skin, 0.52, 1, 0.111, 0.092);
        band(upper, trim, 0, 0.663, 0.132, 0.15);
        band(upper, jersey, 0.56, 0.679, 0.153);
        band(upper, white, 0.538, 0.572, 0.152);
        block(upper, jersey, s * 0.134, 0.304, 0, 0.035, 0.575, 0.067, 0.016);
        oval(lower, sleeve ? ink : skin, 0, 0, 0, 0.197, 0.464, 0.199);
        band(lower, skin, 0, 1, 0.091, 0.064);
        if (sleeve) band(lower, ink, 0, 0.407, 0.101, 0.092);
        band(lower, white, 0.479, 1, 0.092, 0.075);
        band(lower, trim, 0.538, 0.617, 0.094, 0.091);
        block(end, white, 0, -0.079, 0.049, 0.19, 0.058, 0.354, 0.027);
        block(end, jersey, 0, -0.016, 0.048, 0.183, 0.113, 0.342, 0.051);
        block(end, trim, 0, 0.031, -0.029, 0.18, 0.126, 0.179, 0.047);
        block(end, accent, 0, 0.039, 0.079, 0.151, 0.033, 0.076, 0.016, 0.272);
      }
      const origin = vec(),
        axis = vec(),
        pole = vec(),
        joint = vec();
      function link(node, a, b) {
        node.position.copy(a);
        node.scale.y = axis.subVectors(b, a).length();
        node.quaternion.setFromUnitVectors(up, axis.normalize());
      }
      limbs.push(
        (p, running, jump, handler, shooting, release, defending, bounce) => {
          const stride = s * Math.sin(p.phase) * running;
          const target = end.position;
          if (arm) {
            origin
              .set(s * shoulders, 0.502, 0)
              .applyQuaternion(chest.quaternion)
              .add(hips.position);
            if (shooting) {
              target.set(
                s < 0 ? 0.137 : 0.533,
                1.875 + jump * 0.413,
                0.393 + release * 0.166,
              );
            } else if (p.reach > 0 && s > 0) target.set(0.322, 1.244, 0.815);
            else if (handler && s > 0)
              target.set(0.401, 0.853 + 0.513 * bounce, 0.45);
            else if (defending && running < 0.57)
              target.set(s * 0.91, 1.207 + stride * 0.26, 0.183);
            else
              target.set(
                s * 0.448,
                hips.position.y + 0.013 + Math.abs(stride) * 0.167,
                0.276 - stride * 0.475,
              );
            pole.set(s * 0.471, -0.36, -1);
          } else {
            origin.set(s * 0.127, 0, 0).add(hips.position);
            const lift = Math.max(0, s * Math.cos(p.phase)) * running;
            target.set(
              s * (defending ? 0.286 : 0.202),
              0.108 + lift * 0.259 + jump * 0.191,
              stride * 0.376 + s * 0.051 - jump * 0.23,
            );
            end.rotation.set(lift * 0.432 + jump * 0.156, s * 0.125, 0);
            pole.set(s * 0.215, 0, 1);
          }
          const len = arm ? 0.366 : crotchHeight / 2 - 0.021;
          axis.subVectors(target, origin);
          const height = Math.sqrt(
            Math.max(0.001, len * len - axis.lengthSq() / 4),
          );
          axis.normalize();
          pole.addScaledVector(axis, -pole.dot(axis)).normalize();
          joint.lerpVectors(origin, target, 0.5).addScaledVector(pole, height);
          link(upper, origin, joint);
          link(lower, joint, target);
        },
      );
    }
  finish();
  return (p, running, jump, handler, shooting, release, defending, time) => {
    const bounce = Math.abs(Math.sin(time * 10));
    hips.position.y =
      crotchHeight +
      0.044 * Math.abs(Math.sin(p.phase)) * running -
      (defending ? 0.065 : shooting && !release ? 0.091 : 0);
    chest.rotation.set(
      shooting ? -0.051 : 0.086 + running * 0.134,
      shooting ? 0.266 : Math.sin(p.phase) * running * 0.226,
      handler ? -0.072 : 0,
    );
    head.rotation.set(-chest.rotation.x - 0.084, -chest.rotation.y * 0.73, 0);
    for (const update of limbs)
      update(p, running, jump, handler, shooting, release, defending, bounce);
  };
}
