import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { workshop } from "./models.js";

const vec = (x, y, z) => new T.Vector3(x, y, z);
const up = vec(0, 1, 0),
  sides = [-1, 1];
const down = vec(0, -1, 0),
  flip = new T.Quaternion(1, 0, 0, 0);
const white = 0xfffaf1,
  ink = 0x16172f;
const { sin, cos, PI, abs, max, min } = Math;
function pivot(parent, x = 0, y = 0, z = 0) {
  const node = new T.Group();
  node.position.set(x, y, z);
  parent.add(node);
  return node;
}

// Horizontal cross sections [height, half width, half depth, forward offset].
// Paint panels per quad after smoothing so seams stay sharp over curved muscles.
function sculpt(node, rows, paint, roundness = 1) {
  const vertices = [],
    faces = [],
    colors = [],
    n = 24;
  const curve = (t) => Math.sign(t) * abs(t) ** roundness;
  const color = new T.Color();
  rows.forEach(([y, w, d, z = 0], row) => {
    for (let i = 0; i < n; i++) {
      const angle = (i * 2 * PI) / n;
      vertices.push(w * curve(sin(angle)), y, z + d * curve(cos(angle)));
      if (!row) continue;
      const a = (row - 1) * n + i,
        b = (row - 1) * n + ((i + 1) % n);
      faces.push(a, b, a + n, b, b + n, a + n);
      color.set(typeof paint === "function" ? paint(row - 1, i) : paint);
      for (let j = 0; j < 6; j++) colors.push(color.r, color.g, color.b);
    }
  });
  const source = new T.BufferGeometry();
  source.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  source.setIndex(faces);
  source.computeVertexNormals();
  const geometry = source.toNonIndexed();
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  (node.userData.sections ??= []).push(geometry);
}

// Local +Z faces forward. The returned socket is the ball center in body space.
export function athlete(body, index, jersey, trim, label) {
  const { oval, bar, block, finish } = workshop();
  const skin = [0xb96b48, 0x784032, 0xe69667, 0x924936, 0xf1ad79, 0x63362e][
    index
  ];
  const hair = [0x23172a, 0x201427, 0x982e21, 0x24132d, 0x4b2430, 0x1a1427][
    index
  ];
  const accent = [0xffc228, 0xdcff4c, 0xffedc7, 0xffce36, 0x86fff0, 0xffae2e][
    index
  ];
  const lip = new T.Color(skin).multiplyScalar(0.35);
  const build = [0.94, 1.12, 1.02, 0.93, 1.03, 1.16][index];
  const standing = [0.9, 0.94, 1.01, 0.91, 0.96, 1][index];
  const hips = pivot(body),
    chest = pivot(hips),
    head = pivot(chest, 0, 0.895, 0.059);
  chest.scale.x = build;
  head.scale.x = 1 / build;
  const band = (node, c, a, b, r, end = r) =>
    bar(node, c, vec(0, a, 0), vec(0, b, 0), r, end);
  block(hips, trim, 0, 0, 0, 0.522, 0.223, 0.388, 0.094);
  sculpt(
    chest,
    [
      [0.013, 0, 0],
      [0.018, 0.278, 0.195],
      [0.064, 0.278, 0.197],
      [0.084, 0.258, 0.184],
      [0.123, 0.264, 0.18],
      [0.218, 0.233, 0.177],
      [0.34, 0.261, 0.2],
      [0.459, 0.298, 0.201],
      [0.546, 0.297, 0.172],
      [0.608, 0.213, 0.137],
      [0.629, 0.128, 0.121],
      [0.627, 0, 0],
    ],
    (row, i) => {
      const panel = i % 12;
      if (row === 1 || row === 9) return trim;
      if (row === 2 || row === 10) return accent;
      if (panel === 5 || panel === 6) return trim;
      if (panel === 4 || panel === 7) return index % 2 ? white : accent;
      return jersey;
    },
    0.69,
  );
  band(chest, skin, 0.585, 0.787, 0.124, 0.106);
  for (const s of sides) {
    bar(chest, trim, vec(0, 0.488, 0.19), vec(s * 0.139, 0.599, 0.102), 0.023);
    bar(
      chest,
      accent,
      vec(0, 0.476, 0.195),
      vec(s * 0.133, 0.58, 0.123),
      0.009,
    );
    oval(chest, trim, s * 0.26, 0.509, 0, 0.121, 0.18, 0.342);
    const number = new T.Mesh(new T.PlaneGeometry(0.287, 0.267), label);
    number.position.set(0, 0.341, s * 0.203);
    if (s < 0) number.rotation.y = PI;
    chest.add(number);
  }
  sculpt(
    head,
    [
      [-0.238, 0, 0, 0.087],
      [-0.223, 0.085, 0.088, 0.095],
      [-0.16, 0.161, 0.154, 0.052],
      [-0.067, 0.203, 0.202, 0.015],
      [0.015, 0.211, 0.212],
      [0.104, 0.209, 0.208],
      [0.195, 0.16, 0.159],
      [0.231, 0, 0],
    ],
    skin,
    0.82,
  );
  oval(head, skin, 0, -0.054, 0.212, 0.073, 0.079, 0.068);
  oval(head, lip, 0, -0.08, 0.231, 0.048, 0.012, 0.017);
  oval(
    head,
    lip,
    0,
    -0.138,
    0.211,
    0.113,
    0.015,
    0.014,
    0,
    0,
    index % 2 ? 0.075 : -0.073,
  );
  for (const s of sides) {
    oval(head, skin, s * 0.206, -0.048, -0.002, 0.079, 0.128, 0.085);
    oval(head, lip, s * 0.226, -0.041, 0.022, 0.03, 0.069, 0.042);
    if (index !== 2)
      oval(head, accent, s * 0.225, -0.094, 0.022, 0.036, 0.036, 0.037);
    oval(
      head,
      ink,
      s * 0.086,
      -0.006,
      0.199,
      0.113,
      0.056,
      0.021,
      0,
      s * 0.26,
      s * 0.144,
    );
    oval(
      head,
      white,
      s * 0.086,
      -0.011,
      0.201,
      0.105,
      0.047,
      0.023,
      0,
      s * 0.26,
      s * 0.144,
    );
    oval(head, ink, s * 0.08, -0.009, 0.213, 0.043, 0.049, 0.017);
    oval(head, white, s * 0.08 - 0.006, 0.001, 0.221, 0.011, 0.012, 0.006);
    bar(
      head,
      hair,
      vec(s * 0.032, 0.023, 0.213),
      vec(s * 0.113, 0.051, 0.19),
      0.016,
      0.022,
    );
    bar(
      head,
      hair,
      vec(s * 0.113, 0.051, 0.19),
      vec(s * 0.163, 0.045, 0.154),
      0.022,
      0.005,
    );
  }
  oval(head, hair, 0, 0.091, -0.04, 0.444, 0.358, 0.422);
  if (index === 0) {
    // Square fade with a notched lightning stripe.
    block(head, hair, 0, 0.197, -0.005, 0.439, 0.25, 0.421, 0.071);
    for (const s of sides) {
      bar(
        head,
        accent,
        vec(s * 0.22, 0.143, -0.088),
        vec(s * 0.22, 0.191, 0.024),
        0.012,
      );
      bar(
        head,
        accent,
        vec(s * 0.22, 0.191, 0.024),
        vec(s * 0.22, 0.179, 0.107),
        0.012,
      );
    }
  } else if (index === 1) {
    for (let i = 0; i < 14; i++) {
      const a = (i * PI) / 7;
      oval(
        head,
        hair,
        0.194 * sin(a),
        0.188 + 0.034 * sin(a * 5),
        0.18 * cos(a) - 0.036,
        0.224,
        0.226,
        0.216,
      );
    }
    oval(head, hair, 0, 0.244, -0.029, 0.448, 0.285, 0.459);
    oval(head, hair, 0, -0.195, 0.128, 0.257, 0.142, 0.161);
  } else if (index === 2) {
    for (const s of sides) {
      oval(head, hair, s * 0.187, 0.221, -0.136, 0.26, 0.266, 0.259);
      oval(
        head,
        accent,
        s * 0.162,
        0.173,
        -0.103,
        0.24,
        0.059,
        0.245,
        0,
        0,
        -s * 0.38,
      );
    }
    oval(head, hair, 0, 0.161, 0.07, 0.422, 0.206, 0.288);
  } else if (index === 3) {
    for (let i = -3; i <= 3; i++) {
      const a = vec(i * 0.047, 0.181, -0.108),
        b = vec(i * 0.065, 0.103, -0.269 + 0.01 * i * i);
      const c = vec(i * 0.074, -0.128 + 0.014 * i * i, -0.316 + 0.011 * i * i);
      bar(head, hair, a, b, 0.061, 0.051);
      bar(head, hair, b, c, 0.053, 0.034);
      bar(
        head,
        i % 2 ? accent : jersey,
        c,
        c.clone().add(vec(0, -0.059, 0)),
        0.037,
        0.029,
      );
    }
    oval(head, hair, 0, 0.192, 0, 0.428, 0.181, 0.453);
  } else if (index === 4) {
    for (let i = -2; i <= 2; i++)
      oval(
        head,
        i === 2 ? accent : hair,
        i * 0.063,
        0.2 + 0.017 * i,
        0.019,
        0.149,
        0.285,
        0.397,
        0.21,
        0,
        -0.6,
      );
    // Wraparound sport glasses
    for (const s of sides) {
      block(
        head,
        trim,
        s * 0.096,
        -0.009,
        0.204,
        0.185,
        0.095,
        0.052,
        0.026,
        0,
        s * 0.32,
      );
      block(
        head,
        ink,
        s * 0.096,
        -0.009,
        0.216,
        0.161,
        0.071,
        0.047,
        0.02,
        0,
        s * 0.32,
      );
      bar(
        head,
        accent,
        vec(s * 0.086, -0.036, 0.25),
        vec(s * 0.11, 0.018, 0.241),
        0.007,
      );
    }
  } else {
    oval(head, hair, 0, -0.177, 0.093, 0.334, 0.226, 0.217);
    for (const s of sides)
      bar(
        head,
        hair,
        vec(s * 0.18, 0.04, 0.059),
        vec(s * 0.132, -0.177, 0.122),
        0.041,
        0.056,
      );
    oval(head, jersey, 0, 0.172, -0.012, 0.481, 0.274, 0.491);
    block(
      head,
      trim,
      0.043,
      0.121,
      -0.252,
      0.384,
      0.049,
      0.29,
      0.024,
      0.092,
      -0.18,
    );
    oval(head, accent, 0, 0.309, 0, 0.052, 0.026, 0.052);
  }
  if (index !== 4) {
    band(head, index === 5 ? trim : jersey, 0.067, 0.135, 0.234, 0.236);
    band(head, index === 5 ? jersey : accent, 0.074, 0.09, 0.236, 0.237);
    block(head, white, 0, 0.106, 0.236, 0.061, 0.026, 0.009, 0, 0, 0, 0.26);
  }

  const limbs = [],
    socket = vec();
  for (const s of sides)
    for (const arm of [false, true]) {
      const upper = pivot(body),
        lower = pivot(body),
        end = pivot(body);
      const sleeve = s === (index % 2 ? -1 : 1),
        guard = sleeve ? ink : skin;
      if (arm) {
        oval(upper, skin, 0, 0, 0, 0.243, 0.609, 0.249);
        sculpt(
          upper,
          [
            [0, 0.113, 0.115],
            [0.23, 0.122, 0.121],
            [0.36, 0.1, 0.104],
            [0.55, 0.109, 0.113],
            [0.76, 0.092, 0.094],
            [1, 0.078, 0.075],
          ],
          (row) => (row === 4 ? guard : skin),
        );
        band(upper, sleeve ? ink : trim, 0.623, 0.763, 0.111, 0.101);
        band(upper, accent, 0.623, 0.657, 0.113, 0.112);
        oval(lower, guard, 0, 0, 0, 0.17, 0.46, 0.169);
        sculpt(
          lower,
          [
            [0, 0.084, 0.084],
            [0.25, 0.094, 0.094],
            [0.69, 0.071, 0.07],
            [0.97, 0.057, 0.056],
            [1, 0, 0],
          ],
          guard,
        );
        band(lower, sleeve ? jersey : white, 0.721, 0.946, 0.078, 0.07);
        band(lower, trim, 0.771, 0.824, 0.079, 0.078);
        oval(end, skin, 0, 0, 0.018, 0.167, 0.109, 0.18);
        for (let j = -1; j <= 2; j++)
          oval(
            end,
            skin,
            (j - 0.5) * 0.038,
            -0.016,
            0.102 - abs(j - 0.5) * 0.012,
            0.044,
            0.061,
            0.121,
            0.33,
          );
        oval(
          end,
          skin,
          -s * 0.078,
          -0.025,
          0.027,
          0.067,
          0.077,
          0.13,
          0,
          -s * 0.47,
        );
      } else {
        band(upper, guard, 0.5, 1, 0.12, 0.095);
        sculpt(
          upper,
          [
            [0, 0.141, 0.171],
            [0.25, 0.162, 0.182],
            [0.62, 0.173, 0.195],
            [0.66, 0.175, 0.196],
            [0.74, 0.177, 0.198],
            [0.75, 0, 0],
          ],
          (row, i) =>
            row === 3
              ? jersey
              : row === 2
                ? white
                : abs(i - 5.5) < 1 || abs(i - 17.5) < 1
                  ? accent
                  : trim,
          0.78,
        );
        oval(lower, guard, 0, 0, 0, 0.2, 0.449, 0.202);
        sculpt(
          lower,
          [
            [0, 0.095, 0.096],
            [0.26, 0.107, 0.111],
            [0.441, 0.097, 0.1],
            [0.514, 0.091, 0.096],
            [0.57, 0.09, 0.093],
            [0.625, 0.087, 0.089],
            [1, 0.067, 0.068],
          ],
          (row) => (row < 2 ? guard : row === 3 ? trim : white),
        );
        block(end, ink, 0, -0.103, 0.064, 0.232, 0.034, 0.424, 0.016);
        block(end, white, 0, -0.075, 0.064, 0.234, 0.055, 0.43, 0.026);
        block(
          end,
          sleeve ? jersey : trim,
          0,
          -0.012,
          0.06,
          0.224,
          0.142,
          0.416,
          0.061,
        );
        block(
          end,
          sleeve ? trim : jersey,
          0,
          0.043,
          -0.037,
          0.223,
          0.162,
          0.213,
          0.048,
        );
        for (let j = 0; j < 3; j++)
          block(
            end,
            white,
            0,
            0.092 - j * 0.021,
            0.054 + j * 0.036,
            0.143,
            0.021,
            0.022,
            0.009,
            0.5,
          );
        block(
          end,
          accent,
          s * 0.109,
          0.012,
          0.034,
          0.019,
          0.052,
          0.182,
          0.009,
          0,
          0.03,
          -0.09,
        );
      }
      const origin = vec(),
        axis = vec(),
        pole = vec(),
        joint = vec();
      function link(node, a, b) {
        node.position.copy(a);
        node.scale.y = axis.subVectors(b, a).length();
        // Bend from the resting direction to keep the shorts stripe outside.
        axis.normalize();
        if (arm) node.quaternion.setFromUnitVectors(up, axis);
        else node.quaternion.setFromUnitVectors(down, axis).multiply(flip);
      }
      limbs.push((p, running, air, handler, shooting, release, defending) => {
        const stride = s * sin(p.phase) * running;
        const target = end.position;
        if (arm) {
          origin
            .set(s * 0.316 * build, 0.504, 0)
            .applyQuaternion(chest.quaternion)
            .add(hips.position);
          end.rotation.set(0.91, s * 0.21, 0);
          if (p.block > 0) {
            target.set(s * 0.53, origin.y + 0.635, 0.282);
            end.rotation.x = -1.28;
          } else if (p.dunk && s > 0) {
            target.set(0.296, origin.y + 0.717, 0.183);
            end.rotation.x = -1.01;
          } else if (shooting && !p.dunk) {
            target.copy(socket);
            target.x += s * 0.247;
            target.y -= 0.133;
            target.z -= 0.098;
            end.rotation.set(-0.68 + release * 1.45, -s * 0.65, s * 0.8);
          } else if (p.reach > 0 && s > 0) {
            target.set(0.344, 1.25, 0.804);
            end.rotation.x = 0.14;
          } else if (handler && s > 0) {
            target.copy(socket);
            target.y = max(0.815, socket.y + 0.285);
            target.z -= 0.054;
            end.rotation.x = 0.33;
          } else if (defending && running < 0.55) {
            target.set(s * 0.96, origin.y - 0.065 + stride * 0.23, 0.24);
            end.rotation.set(0.28, s * 1.37, 0);
          } else {
            target.set(
              s * (0.47 + 0.07 * air),
              hips.position.y + 0.028 + abs(stride) * 0.211,
              0.194 - stride * 0.426,
            );
            end.rotation.x = 0.86 + stride * 0.712;
          }
          pole.set(s * 0.44, -0.34, -1);
        } else {
          origin.set(s * 0.139, 0, 0).add(hips.position);
          const lift = max(0, s * cos(p.phase)) * running * (1 - air);
          target.set(
            s * (defending ? 0.305 : 0.21),
            0.12 + 0.282 * lift + air * (p.dunk && s < 0 ? 0.413 : 0.144),
            stride * 0.354 * (1 - air) +
              s * 0.056 -
              air * (p.dunk && s < 0 ? -0.261 : 0.262),
          );
          end.rotation.set(lift * 0.68 + air * 0.46, s * 0.144, 0);
          pole.set(s * 0.24, 0, 1);
        }
        const len = arm ? 0.375 : standing * 0.47;
        axis.subVectors(target, origin);
        const height = Math.sqrt(max(0.0002, len * len - axis.lengthSq() / 4));
        axis.normalize();
        pole.addScaledVector(axis, -pole.dot(axis)).normalize();
        joint.lerpVectors(origin, target, 0.5).addScaledVector(pole, height);
        link(upper, origin, joint);
        link(lower, joint, target);
      });
    }
  finish();
  // Fold the custom surfaces into each moving part's existing draw call.
  body.traverse((node) => {
    if (!node.userData.sections) return;
    const mesh = node.children.at(-1);
    mesh.geometry = mergeGeometries([mesh.geometry, ...node.userData.sections]);
    delete node.userData.sections;
  });
  return (p, running, jump, handler, shooting, release, defending, time) => {
    const air = min(1, jump * 2),
      spin = p.spin > 0 ? sin((PI * p.spin) / 0.4) : 0;
    const bounce = abs(sin(time * 10)),
      stride = sin(p.phase) * running;
    hips.position.set(
      -0.038 * stride,
      standing +
        0.014 * sin(3 * time + index) -
        0.047 * stride * stride -
        0.072 * spin -
        (defending
          ? 0.071
          : shooting
            ? 0.112 * (1 - release)
            : handler
              ? 0.045
              : 0) +
        air * 0.034,
      0,
    );
    chest.rotation.set(
      shooting ? -0.056 : 0.119 + 0.157 * running + 0.13 * spin,
      shooting ? 0.164 : -stride * 0.26 + 0.46 * spin,
      handler ? -0.068 : 0,
    );
    head.rotation.set(
      -chest.rotation.x - (shooting ? 0.27 : 0.067),
      -0.71 * chest.rotation.y,
      -chest.rotation.z,
    );
    if (p.dunk) socket.set(0.293, hips.position.y + 1.39, 0.388);
    else if (shooting)
      socket.set(
        0.118,
        hips.position.y + 0.96 + 0.269 * release,
        0.496 - 0.113 * release,
      );
    else
      socket.set(
        0.532 + 0.086 * spin,
        0.274 + 0.862 * bounce,
        0.414 + 0.07 * running,
      );
    for (const move of limbs)
      move(p, running, air, handler, shooting, release, defending);
    return socket;
  };
}
