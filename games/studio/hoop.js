import { footballer } from "./kits.js";
import { runFoot } from "./stride.js";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { inkAthlete } from "./jersey.js";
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
function sculpt(node, rows, paint, roundness = 1, fold = 0) {
  const vertices = [],
    faces = [],
    colors = [],
    n = 24;
  const curve = (t) => Math.sign(t) * abs(t) ** roundness;
  const color = new T.Color();
  rows.forEach(([y, w, d, z = 0], row) => {
    for (let i = 0; i < n; i++) {
      const angle = (i * 2 * PI) / n;
      // Gather the cloth at the waist, with diagonal tension across the ribs.
      const wrinkle = fold * sin((PI * row) / (rows.length - 1));
      const ridge =
        wrinkle * (sin(5 * angle + row * 0.74) + 0.45 * cos(9 * angle - row));
      vertices.push(
        (w + ridge) * curve(sin(angle)),
        y +
          wrinkle * (1.4 * sin(angle * 2 - row * 0.62) + 0.54 * cos(angle * 3)),
        z + (d + ridge) * curve(cos(angle)),
      );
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
export function athlete(body, index, jersey, trim, label, soccer = false) {
  const tools = workshop();
  const { oval, bar, block, finish } = tools;
  const kit = soccer ? footballer(index, tools, sculpt) : null;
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
  const build = [0.95, 1.02, 1.15, 0.89, 0.96, 1.21][index];
  // Match the signature poses to the profile order in street.js.
  const jet = index === 0,
    lux = index === 1,
    brick = index === 2,
    vex = index === 3,
    ash = index === 4,
    onyx = index === 5;
  const standing = [1.14, 1.24, 1.289, 1.115, 1.218, 1.3][index];
  const breadth = 0.865 * build;
  const piping = lux || ash ? white : accent;
  const shorts = lux || vex ? jersey : onyx ? ink : trim;
  const bib = brick || onyx ? ink : trim;
  const torso = 1.09 + (standing - 1.14) * 0.65;
  const hips = pivot(body),
    chest = pivot(hips),
    head = pivot(chest, 0, 0.828, 0.057);
  chest.scale.set(breadth, torso, 0.84);
  head.scale.set(0.646 / breadth, 0.675 / torso, 0.708 / 0.84);
  const band = (node, c, a, b, r, end = r) =>
    bar(node, c, vec(0, a, 0), vec(0, b, 0), r, end);
  if (kit) kit.body({ hips, chest, head, breadth, label });
  else {
    block(hips, shorts, 0, 0, 0, 0.495 * breadth, 0.211, 0.33, 0.089);
    sculpt(
      chest,
      [
        [0.013, 0, 0],
        [0.018, 0.278, 0.195],
        [0.064, 0.278, 0.197],
        [0.084, 0.258, 0.184],
        [0.123, 0.264, 0.18],
        [0.146, 0.241, 0.176],
        [0.16, 0.256, 0.181],
        [0.177, 0.235, 0.168],
        [0.213, 0.227, 0.17],
        [0.228, 0.238, 0.18],
        [0.244, 0.225, 0.165],
        [0.273, 0.241, 0.19],
        [0.34, 0.261, 0.2],
        [0.459, 0.298, 0.201],
        [0.546, 0.297, 0.172],
        [0.608, 0.213, 0.137],
        [0.629, 0.128, 0.121],
        [0.627, 0, 0],
      ],
      (row, i) => {
        const panel = i % 12;
        const seam = abs(panel - 5.5);
        if (row === 1 || row === 15) return bib;
        if (row === 2 || row === 16) return piping;
        if (seam < 1) return row < 7 ? piping : bib;
        if (seam < 2) return row < 10 ? bib : piping;
        if (row === 3 || (row === 14 && (brick || onyx))) return trim;
        if (row < 6 && seam < 3) return piping;
        return jersey;
      },
      0.74,
      0.009,
    );
    band(chest, skin, 0.585, 0.787, 0.114, 0.099);
    for (const s of sides) {
      bar(
        chest,
        trim,
        vec(0, 0.488, 0.19),
        vec(s * 0.139, 0.599, 0.102),
        0.023,
      );
      bar(
        chest,
        accent,
        vec(0, 0.476, 0.195),
        vec(s * 0.133, 0.58, 0.123),
        0.009,
      );
      oval(chest, trim, s * 0.26, 0.509, 0, 0.121, 0.18, 0.342);
      // Contrast binding at the armholes and tapered side seams.
      for (const z of sides) {
        bar(
          chest,
          piping,
          vec(s * 0.198, 0.573, z * 0.127),
          vec(s * 0.25, 0.413, z * 0.146),
          0.012,
          0.008,
        );
        bar(
          chest,
          bib,
          vec(s * 0.246, 0.392, z * 0.137),
          vec(s * 0.192, 0.145, z * 0.137),
          0.011,
          0.026,
        );
      }
      const number = new T.Mesh(new T.PlaneGeometry(0.266, 0.261), label);
      number.position.set(0, 0.341, s * 0.213);
      if (s > 0) {
        // Slanted captain chevron and a stitched stripe on the reverse.
        bar(
          chest,
          white,
          vec(-0.19, 0.472, 0.178),
          vec(-0.134, 0.499, 0.194),
          0.012,
        );
        bar(
          chest,
          accent,
          vec(-0.19, 0.45, 0.18),
          vec(-0.134, 0.477, 0.196),
          0.008,
        );
        block(chest, bib, 0, 0.503, -0.189, 0.248, 0.044, 0.012, 0.005);
        for (let j = -2; j <= 2; j++)
          block(chest, white, 0.041 * j, 0.504, -0.199, 0.027, 0.026, 0.006);
      }
      if (s < 0) number.rotation.y = PI;
      chest.add(number);
    }
    sculpt(
      head,
      [
        [-0.238, 0, 0, 0.087],
        [-0.223, 0.085, 0.088, 0.095],
        [-0.16, 0.168, 0.154, 0.052],
        [-0.067, 0.193, 0.202, 0.015],
        [0.015, 0.195, 0.212],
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
      block(head, hair, 0, 0.197, -0.005, 0.422, 0.207, 0.409, 0.071);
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
        const c = vec(
          i * 0.074,
          -0.128 + 0.014 * i * i,
          -0.316 + 0.011 * i * i,
        );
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
    if (jet || vex) {
      // Cloth tails trail the headband.
      for (const side of sides) {
        const root = vec(0.055, 0.106, -0.219),
          crease = vec(0.058 + side * 0.061, 0.08, -0.355);
        bar(head, trim, root, crease, 0.046, 0.037);
        bar(
          head,
          jersey,
          crease,
          vec(0.05 + side * 0.105, 0.016 + side * 0.069, -0.495),
          0.038,
          0.009,
        );
      }
    }
    if (index !== 4 && !lux) {
      band(head, index === 5 ? trim : jersey, 0.067, 0.135, 0.234, 0.236);
      band(head, index === 5 ? jersey : accent, 0.074, 0.09, 0.236, 0.237);
      block(head, white, 0, 0.106, 0.236, 0.061, 0.026, 0.009, 0, 0, 0, 0.26);
    }
  }
  const limbs = [],
    socket = vec();
  for (const s of sides)
    for (const arm of [false, true]) {
      const upper = pivot(body),
        lower = pivot(body),
        end = pivot(body);
      const sleeve = arm
        ? onyx || s === (vex || lux ? -1 : 1)
        : brick || ash || (!vex && s > 0);
      const fabric = lux ? white : brick ? trim : ash ? 0x331f4a : ink;
      const guard = sleeve ? fabric : skin;
      const shoulder = arm && sleeve && (onyx || lux || vex) ? fabric : skin;
      if (kit) kit.limb({ upper, lower, end, arm, s });
      else if (arm) {
        oval(upper, shoulder, 0, 0, 0, 0.215, 0.537, 0.218);
        sculpt(
          upper,
          [
            [0, 0.107, 0.11],
            [0.21, 0.105, 0.105],
            [0.33, 0.084, 0.09],
            [0.52, 0.094, 0.101, 0.008],
            [0.76, 0.079, 0.083],
            [1, 0.065, 0.071],
          ],
          (row) => (row === 4 ? guard : shoulder),
        );
        if (sleeve) {
          band(lower, trim, 0.235, 0.326, 0.088, 0.084);
          band(lower, piping, 0.326, 0.38, 0.085, 0.081);
        }
        band(upper, sleeve ? fabric : trim, 0.61, 0.75, 0.104, 0.087);
        band(upper, accent, 0.61, 0.65, 0.105, 0.101);
        oval(lower, guard, 0, 0, 0, 0.146, 0.358, 0.146);
        sculpt(
          lower,
          [
            [0, 0.072, 0.073],
            [0.23, 0.082, 0.086],
            [0.67, 0.058, 0.06],
            [1, 0.049, 0.049],
            [1, 0, 0],
          ],
          guard,
        );
        band(lower, sleeve ? jersey : white, 0.73, 0.936, 0.065, 0.059);
        band(lower, trim, 0.79, 0.847, 0.065, 0.063);
        oval(end, skin, 0, 0, 0.018, 0.139, 0.082, 0.178);
        for (let j = -1; j <= 2; j++)
          oval(
            end,
            skin,
            (j - 0.5) * 0.034,
            -0.016,
            0.134 - abs(j - 0.5) * 0.018,
            0.035,
            0.043,
            0.16,
            0.33,
            (j - 0.5) * 0.127,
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
        oval(upper, shorts, 0, 0, 0, 0.282, 0.45, 0.3);
        band(upper, guard, 0.455, 1, 0.134, 0.083);
        sculpt(
          upper,
          [
            [0, 0.132, 0.153],
            [0.19, 0.145, 0.165],
            [0.29, 0.15, 0.159],
            [0.345, 0.144, 0.156],
            [0.56, 0.153, 0.17],
            [0.596, 0.155, 0.172],
            [0.66, 0.157, 0.175],
            [0.663, 0, 0],
          ],
          (row, i) => {
            const panel = abs((i % 12) - 5.5);
            if (row === 5) return lux || vex ? trim : jersey;
            if (row === 4) return piping;
            if (panel < 1) return row === 3 ? bib : piping;
            if (panel < 2) return bib;
            return shorts;
          },
          0.79,
          0.008,
        );
        if (sleeve) {
          band(upper, piping, 0.763, 0.803, 0.111, 0.106);
          band(upper, bib, 0.804, 0.908, 0.109, 0.104);
        }
        if (brick || onyx || vex) {
          band(lower, trim, 0.063, 0.271, 0.1, 0.108);
          band(lower, piping, 0.225, 0.272, 0.109, 0.11);
          oval(lower, ink, 0, 0.12, -0.071, 0.153, 0.32, 0.103);
        }
        oval(lower, guard, 0, 0, 0, 0.182, 0.332, 0.189);
        sculpt(
          lower,
          [
            [0, 0.095, 0.096],
            [0.28, 0.095, 0.107, 0.015],
            [0.441, 0.085, 0.091, 0.011],
            [0.514, 0.079, 0.085],
            [0.57, 0.077, 0.081],
            [0.625, 0.071, 0.076],
            [1, 0.056, 0.063],
          ],
          (row) =>
            row < (ash || brick ? 5 : 2) ? guard : row === 3 ? trim : white,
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
        block(end, accent, 0, 0.079, -0.138, 0.093, 0.128, 0.028, 0.01);
        for (const edge of sides) {
          bar(
            end,
            white,
            vec(edge * 0.111, -0.046, 0.157),
            vec(edge * 0.11, 0.047, 0.015),
            0.014,
            0.023,
          );
          bar(
            end,
            trim,
            vec(edge * 0.111, -0.046, 0.183),
            vec(edge * 0.11, 0.021, 0.086),
            0.014,
          );
        }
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
      if (!arm) end.scale.set(0.835, 0.92, 0.906);
      else end.scale.setScalar(0.946);
      upper.scale.x =
        lower.scale.x =
        upper.scale.z =
        lower.scale.z =
          0.95 * build;
      const foot = {},
        origin = vec(),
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
      limbs.push(
        (
          p,
          running,
          air,
          handler,
          shooting,
          release,
          defending,
          time,
          cut,
          hand,
        ) => {
          const stride = -s * sin(p.phase - 0.24) * running;
          const target = end.position;
          const idle = sin(3 * time + index * 1.7);
          const len = arm ? (0.423 * torso) / 1.11 : (standing - 0.05) * 0.5;
          if (arm) {
            origin
              .set(s * 0.308 * breadth, 0.506 * torso, 0)
              .applyQuaternion(chest.quaternion)
              .add(hips.position);
            end.rotation.set(0.77, s * 0.25, 0);
            pole.set(s * 0.58, -0.45, -1);
            if (p.block > 0 || p.hop > 0) {
              target.set(
                s * (0.47 + 0.18 * (1 - air)),
                origin.y + 0.39 + 0.39 * air - (s < 0 && !onyx ? 0.095 : 0),
                0.233,
              );
              end.rotation.x = -1.32;
            } else if (
              shooting &&
              (s > 0 || (brick && p.dunk) || !(p.dunk || p.layup))
            ) {
              const guide = s < 0;
              target.copy(socket);
              target.x += p.dunk && brick ? s * 0.162 : guide ? -0.183 : 0.041;
              target.y -= guide ? 0.081 : 0.141;
              target.z -= guide ? 0.092 : 0.158;
              if (guide && !p.dunk) {
                target.x -= release * 0.301;
                target.y -= release * 0.319;
              } else {
                // Drive the shooting elbow up, then fold the wrist over the rim.
                target.z += release * 0.19;
                target.y += release * (0.131 + 0.239 * (1 - air));
              }
              end.rotation.set(
                -0.82 + release * (lux ? 2.24 : 1.77),
                guide ? 0.97 : -0.23,
                s * 0.47,
              );
              pole.set(s * 0.37, -1, 0.251);
            } else if (handler && !shooting) {
              target.copy(socket);
              target.y = max(
                hips.position.y - 0.143 - cut * 0.176,
                socket.y + 0.222,
              );
              target.z -= 0.088;
              // Keep both palms in motion through the hand-off at mid-cross.
              const support = T.MathUtils.smoothstep(-s * hand, -0.43, 0.43);
              target.x += (s * (0.416 + cut * 0.25) - target.x) * support;
              target.y +=
                (hips.position.y + 0.16 + 0.19 * max(0, -stride) - target.y) *
                support;
              target.z +=
                (0.314 - 0.23 * cut - 0.242 * stride - target.z) * support;
              pole.set(s * 0.361, -0.56, -1);
              end.rotation.set(
                0.061 + (1.303 - target.y) * 0.946 + 0.42 * support,
                -s * 0.415,
                0,
              );
            } else {
              // Ready hands, shield arm, then a compact elbow drive in the sprint.
              const call =
                !handler && !defending && running < 1
                  ? max(0, sin(time * 2 + index)) ** 8 *
                    (s > 0 ? 1 : 0) *
                    (1 - running)
                  : 0;
              const forward = handler ? 0.277 : 0.398;
              target.set(
                s * (0.416 + cut * 0.25 + air * 0.168 + call * 0.16),
                hips.position.y +
                  0.16 +
                  0.06 * idle +
                  0.255 * max(0, -stride) -
                  0.095 * max(0, stride) +
                  0.68 * call,
                forward -
                  0.116 * running -
                  stride * 0.336 -
                  (shooting ? 0.51 : 0),
              );
              end.rotation.x =
                0.57 - 0.45 * running + stride * 0.59 - call * 1.5;
              end.rotation.z = -s * running * 1.05;
              pole.set(s * 0.26, -0.78, -1);
              if (defending) {
                // Ease from sprinting into the wide defensive stance.
                const guard =
                  1 -
                  (1 - marking) * T.MathUtils.smoothstep(running, 0.24, 0.81);
                axis.set(
                  s * (0.97 + 0.061 * idle - 0.123 * stride),
                  origin.y -
                    0.119 +
                    s * (0.152 * idle + 0.098) +
                    (onyx ? 0.231 : vex ? -0.132 : 0),
                  0.369 + 0.151 * s,
                );
                target.lerp(axis, guard);
                end.rotation.x += (0.28 - end.rotation.x) * guard;
                end.rotation.y += (s * 1.37 - end.rotation.y) * guard;
                end.rotation.z *= 1 - guard;
                pole.lerp(axis.set(s * 0.58, -0.45, -1), guard);
              }
            }
            if (soccer) {
              // Low hands for marking. Open the arms for balance on kicks.
              const rest = p.presentation ? 1 : 1 - running;
              const spread = 0.343 + 0.205 * marking + 0.3 * (p.windup || 0);
              target.lerp(
                axis.set(
                  s * spread,
                  hips.position.y - 0.133 + 0.018 * idle + 0.116 * marking,
                  0.114 + 0.094 * marking,
                ),
                rest,
              );
              end.rotation.x += (1.19 - end.rotation.x) * rest;
              end.rotation.z += (-s * 0.79 - end.rotation.z) * rest;
              if (p.presentation && index % 2 === 1 && s > 0) {
                target.set(0.302, hips.position.y + 0.08, 0.048);
                pole.set(1, -0.4, -0.5);
              }
            }
            if (p.scoop > 0) {
              target.lerp(
                axis.set(socket.x + s * 0.19, socket.y + 0.05, socket.z - 0.06),
                p.scoop,
              );
            }
            if (p.recoil > 0)
              target.lerp(
                axis.set(s * 0.77, origin.y - 0.12, 0.32),
                p.recoil * 0.75,
              );
            if (p.challenge) {
              const c = p.challenge;
              const side = c.sweep || (c.yaw > 0 ? 1 : -1);
              const extension = sin(PI * Math.pow(c.age / c.duration, 0.76));
              if (!soccer && s === side) {
                target.lerp(
                  axis.set(
                    s * 0.12,
                    max(0.555, c.height + 0.084),
                    T.MathUtils.clamp(c.distance - 0.13, 0.31, 1.04),
                  ),
                  extension,
                );
                end.rotation.x += extension * 0.52;
              } else
                target.lerp(
                  axis.set(s * 0.68, origin.y - 0.21, -0.16),
                  extension,
                );
            }
            if (p.cheer) {
              target.lerp(
                axis.set(
                  s * 0.75,
                  origin.y + 0.54 + 0.08 * sin(time * 12),
                  0.19,
                ),
                p.cheer,
              );
              end.rotation.x -= p.cheer * 1.65;
            }
            axis.subVectors(target, origin).clampLength(0, len * 2);
            target.copy(origin).add(axis);
          } else {
            origin.set(s * 0.134 * breadth, 0, 0).add(hips.position);
            const phase = p.phase + (s < 0 ? PI : 0);
            const speed = Math.hypot(p.vx ?? 0, p.vz ?? 0);
            runFoot(phase, speed, foot);
            const weight = (1 - air) * (1 - settle) * (shooting ? 0.09 : 1);
            const pace = running * weight;

            const shuffle = marking * pace;
            const lateral =
              cos(p.yaw ?? 0) * (p.vx || 0) - sin(p.yaw ?? 0) * (p.vz || 0);
            const motion = weight * (1 - 0.872 * marking) * (1 - cut * 0.931);
            const drive = motion * running;
            const lift =
              foot.y * motion + 0.126 * shuffle * max(0, -sin(phase));
            const z = foot.z * motion;
            const kneeDrive = (p.dunk || p.layup) && s < 0;
            const width = soccer
              ? p.presentation
                ? 0.21
                : 0.238 + 0.097 * marking
              : defending
                ? 0.391 + 0.085 * marking
                : handler
                  ? 0.321
                  : 0.261;
            const slide = shuffle * Math.tanh(lateral) * sin(phase) * 0.186;
            target.set(
              s *
                (width * (1 - drive) +
                  0.157 * drive +
                  cut * 0.185 +
                  settle * 0.053) +
                slide,
              0.111 + lift + air * (kneeDrive ? 0.508 : 0.107),
              z +
                s *
                  ((p.presentation ? 0.068 : shooting ? 0.072 : 0.169) *
                    (1 - drive) +
                    cut * 0.22) +
                air *
                  (kneeDrive
                    ? 0.39
                    : shooting && !p.dunk && !p.layup
                      ? 0.069
                      : -0.398),
            );
            end.rotation.set(
              foot.pitch * motion +
                lift * shuffle +
                air * (kneeDrive ? 0.21 : 0.77),
              s * (0.245 - 0.14 * drive + cut * 0.27),
              0,
            );
            if (p.challenge) {
              const t = p.challenge.age / p.challenge.duration;
              const lunge = sin(PI * Math.pow(t, 0.76));
              const lead =
                s ===
                (p.challenge.sweep ||
                  (soccer ? 1 : p.challenge.yaw > 0 ? 1 : -1));
              target.lerp(
                axis.set(
                  s * 0.14,
                  lead ? 0.174 : 0.23,
                  lead
                    ? soccer
                      ? T.MathUtils.clamp(
                          p.challenge.distance - 0.19,
                          0.18,
                          0.844,
                        )
                      : 0.52
                    : -0.55,
                ),
                lunge,
              );
              end.rotation.x += (lead ? -0.22 : 0.45) * lunge;
            } else if (p.trap > 0 && s === p.trapSide) {
              target.lerp(
                axis.set(
                  s * T.MathUtils.clamp(Math.abs(p.trapX), 0.13, 0.45),
                  0.215,
                  T.MathUtils.clamp(p.trapZ - 0.15, -0.28, 0.57),
                ),
                sin((PI * p.trap) / 0.16),
              );
            }
            if (p.windup && s > 0) {
              target.lerp(axis.set(0.16, 0.36, -0.63), p.windup);
              end.rotation.x += 0.81 * p.windup;
            }
            if (p.kick > 0 && s > 0) {
              const swing = sin((PI * p.kick) / 0.32);
              target.lerp(axis.set(0.14, 0.62, 0.76), swing);
              end.rotation.x += 0.38 * swing;
            }
            if (p.cut > 0 && s < 0) {
              const t = p.cut / (p.cutDuration ?? 0.29);
              target.lerp(
                axis.set(0.43 * cos(t * PI), 0.35, 0.59),
                sin(t * PI),
              );
            }
            pole.set(s * (0.421 - 0.26 * drive + cut * 0.249), 0, 1);
          }
          axis.subVectors(target, origin);
          const height = Math.sqrt(
            max(0.0002, len * len - axis.lengthSq() / 4),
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
  // Fold the custom surfaces into each moving part's existing draw call.
  body.traverse((node) => {
    if (!node.userData.sections) return;
    const mesh = node.children.at(-1);
    mesh.geometry = mergeGeometries([mesh.geometry, ...node.userData.sections]);
    delete node.userData.sections;
  });
  inkAthlete(body, soccer ? index >= 3 : index < 3);
  let marking = 0,
    hand = 1,
    changing = false,
    wasAirborne = false,
    landedAt = -Infinity,
    settle = 0,
    load = 0;
  return (p, running, jump, handler, shooting, release, defending, time) => {
    marking = defending ? (p.guardBlend ?? 0) : 0;
    // Compress after contact and keep the soles still through the recovery.
    if (time < landedAt) landedAt = -Infinity;
    if (wasAirborne && jump <= 0) landedAt = time;
    wasAirborne = jump > 0;
    const recovery = T.MathUtils.clamp((time - landedAt) / 0.217, 0, 1);
    settle = 1 - recovery;
    const air = min(1, jump * 2),
      stride = sin(p.phase) * running;
    const u = p.spin > 0 ? 1 - p.spin / 0.36 : 1;
    const cut = sin(PI * u);
    const swap = p.spin > 0 && p.move !== "spin";
    if (p.hand) hand = p.hand;
    else if (swap && !changing) hand = -hand;
    changing = swap;
    const side = swap ? -hand * cos(PI * u) : hand;
    const idle = sin(3 * time + index * 1.7);
    const bounce = abs(sin(time * 10));
    load =
      shooting && !p.follow
        ? T.MathUtils.smoothstep(p.gatherTime ?? 0.3, 0, 0.297) * (1 - air)
        : 0;
    const crouch = p.presentation
      ? 0.018
      : soccer
        ? 0.071 + 0.083 * marking
        : shooting
          ? 0.121 + 0.181 * load
          : defending
            ? 0.166 + 0.075 * marking
            : handler
              ? 0.141
              : 0.091;
    const run = shooting ? 0 : running * (1 - marking) * (1 - air) * (1 - cut);
    hips.position.set(
      0.033 * cos(p.phase) * run +
        0.038 * idle * (1 - run) +
        cut * (side * (jet ? 0.246 : 0.172) + 0.065 * hand),
      standing +
        0.018 * idle * (1 - run) +
        run * (crouch - 0.119 - 0.048 * cos(2 * p.phase)) -
        (jet ? 0.181 : 0.128) * cut -
        crouch * (1 - air) -
        0.134 * sin(PI * recovery),
      (-0.081 +
        0.077 * run -
        0.122 * load -
        0.059 * cut -
        0.082 * sin(PI * recovery)) *
        (1 - air),
    );
    chest.rotation.set(
      shooting
        ? -0.08 + 0.29 * load + 0.159 * (1 - air) - (ash ? 0.19 : 0.04) * air
        : 0.236 +
            0.155 * marking +
            0.063 * running +
            0.303 * cut +
            0.061 * (1 - bounce) * (1 - run),
      shooting
        ? 0.235
        : stride * 0.207 +
            0.137 * idle * (1 - run) +
            (handler ? (-0.31 + 0.15 * run) * side : 0.212 * marking) +
            (p.move === "behind" ? -0.57 : 0.404) * cut,
      handler
        ? -0.154 * side + 0.19 * cut * hand
        : 0.044 * stride - 0.043 * idle,
    );
    if (p.recoil > 0) {
      hips.position.y -= 0.094 * p.recoil;
      chest.rotation.z += 0.18 * p.recoil;
      chest.rotation.x += 0.26 * p.recoil;
    }
    if (p.scoop > 0) {
      hips.position.y -= 0.245 * p.scoop;
      chest.rotation.x += 0.51 * p.scoop;
    }
    if (p.windup || p.kick) {
      chest.rotation.y +=
        (p.windup || 0) * 0.42 - 0.34 * sin((PI * p.kick) / 0.32);
      chest.rotation.z += 0.16 * (p.windup || 0);
    }
    if (p.challenge) {
      const t = p.challenge.age / p.challenge.duration;
      const lunge = sin(PI * Math.pow(t, 0.76));
      hips.position.y -= 0.19 * lunge;
      chest.rotation.x += (soccer ? -0.28 : 0.37) * lunge;
      chest.rotation.y -=
        (p.challenge.sweep || (p.challenge.yaw > 0 ? 1 : -1)) * 0.32 * lunge;
    }
    if (p.presentation) chest.rotation.set(0.054, 0.045 * idle, 0.035 * idle);
    head.rotation.set(
      -chest.rotation.x - (shooting ? 0.291 : 0.078),
      -0.77 * chest.rotation.y,
      -chest.rotation.z,
    );
    if (p.dunk || p.layup)
      socket.set(
        p.dunk && brick ? 0 : 0.272,
        hips.position.y + 0.87 + 0.584 * air,
        0.5 - 0.146 * air,
      );
    else if (shooting)
      socket.set(
        0.121,
        hips.position.y + 0.729 - 0.269 * load + 0.512 * air + 0.141 * release,
        0.552 - 0.176 * air,
      );
    else {
      const behind = p.move === "behind",
        tunnel = p.move === "tunnel";

      socket.set(
        (0.501 + 0.128 * cut) * side,
        0.202 +
          (0.9 + 0.067 * running) *
            ((1 - cut) * bounce + cut * abs(cos(PI * u))),
        0.426 +
          0.112 * running +
          cut * (behind ? -1.05 : tunnel ? -0.47 : 0.272),
      );
    }
    if (handler && p.liveY != null)
      socket.lerp({ x: p.liveX, y: p.liveY, z: p.liveZ }, 1 - p.pickup);
    for (const move of limbs)
      move(
        p,
        running,
        air,
        handler,
        shooting,
        release,
        defending,
        time,
        cut,
        side,
      );
    return socket;
  };
}
