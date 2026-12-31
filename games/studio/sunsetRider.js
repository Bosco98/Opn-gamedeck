import * as T from "three";
import { workshop } from "./models.js";
import { kartMaterial } from "./kart.js";

const V = (x, y, z) => new T.Vector3(x, y, z);
const up = V(0, 1, 0),
  pi = Math.PI,
  { sin, cos, min, max } = Math;
const ink = 0x171530,
  denim = 0x303257,
  cuff = 0x505685,
  white = 0xfff6de,
  gold = 0xffc438;
const palettes = [
  [0xff4829, 0xb92343, 0x32eeeb, 0x1968ac, 0xbd4762, 0xf3a673],
  [0x27e7cc, 0x047d95, 0xff7151, 0xab203f, 0x5e79ba, 0x9f543f],
  [0xffcb21, 0xe35521, 0xf47bff, 0x713495, 0xff984d, 0xf4b682],
  [0xad76ff, 0x7135bd, 0xcaf949, 0x389789, 0x788bbd, 0xba6a44],
];
function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

// Aim each half of a limb at a joint in the bend plane defined by pole.
const across = V(1, 0, 0),
  axis = V(),
  joint = V(),
  ray = V();
function bone(node, a, b) {
  node.position.copy(a);
  ray.subVectors(b, a);
  node.scale.y = ray.length();
  node.quaternion.setFromUnitVectors(up, ray.normalize());
}
function bend(upper, lower, a, b, pole, length) {
  axis.subVectors(b, a);
  const d = axis.length() * 0.5;
  axis.normalize();
  pole.addScaledVector(axis, -pole.dot(axis)).normalize();
  joint
    .lerpVectors(a, b, 0.5)
    .addScaledVector(pole, Math.sqrt(max(0.001, length * length - d * d)));
  bone(upper, a, joint);
  bone(lower, joint, b);
}

export function rider(index = 0) {
  const [shell, shade, light, pack, lock, skin] =
    palettes[index % palettes.length];
  const { block, oval, bar, ring, add, finish } = workshop(kartMaterial());
  const root = new T.Group(),
    rig = group(root),
    board = group(rig, 0, 0.118),
    body = group(rig);
  const sides = [-1, 1];
  // Laminated deck with raised tails, exposed trucks and bright urethane.
  for (const [y, c] of [
    [-0.014, light],
    [0, gold],
    [0.012, ink],
  ]) {
    block(board, c, 0, y, 0, 0.277, 0.015, 0.95, 0.007);
    for (const s of sides)
      oval(board, c, 0, y + 0.014, s * 0.457, 0.279, 0.018, 0.32, -s * 0.2);
  }
  for (const s of sides) {
    const z = s * 0.384;
    block(board, denim, 0, -0.038, z, 0.09, 0.06, 0.08, 0.012);
    bar(board, white, V(-0.16, -0.066, z), V(0.16, -0.066, z), 0.016);
    // The painted rail stripes wrap onto the grip tape.
    block(board, light, 0, 0.021, z, 0.276, 0.004, 0.021, 0, 0, 0.15);
    for (const k of sides) {
      const tire = group(board, k * 0.137, -0.066, z);
      for (const [r, w, c] of [
        [0.052, 0.064, shell],
        [0.035, 0.067, ink],
        [0.019, 0.07, white],
      ])
        add(
          tire,
          new T.CylinderGeometry(r, r, w, 14),
          c,
          0,
          0,
          0,
          0,
          0,
          pi / 2,
        );
      oval(board, white, k * 0.05, 0.022, z, 0.012, 0.005, 0.012);
    }
  }
  block(board, pack, 0, -0.024, 0, 0.195, 0.01, 0.55, 0.005);
  block(board, white, 0, -0.031, 0, 0.12, 0.006, 0.12, 0, 0, 0.785);

  // Windbreaker, gathered waist, hood and a hard-shell day pack.
  oval(body, denim, 0, 0, 0, 0.388, 0.27, 0.31);
  block(body, white, 0, 0.072, 0, 0.395, 0.09, 0.304, 0.043);
  block(body, shade, 0, 0.13, 0, 0.426, 0.1, 0.34, 0.043);
  block(body, shell, 0, 0.315, 0, 0.45, 0.41, 0.351, 0.116);
  oval(body, shell, 0, 0.455, 0, 0.56, 0.248, 0.38);
  oval(body, shade, 0, 0.514, 0.088, 0.507, 0.22, 0.414);
  oval(body, shell, 0, 0.557, 0.088, 0.49, 0.174, 0.397);
  bar(body, skin, V(0, 0.52, 0), V(0, 0.677, 0), 0.102);
  for (const s of sides) {
    block(body, ink, 0.147 * s, 0.395, 0, 0.066, 0.37, 0.406, 0.032);
    block(body, pack, 0.147 * s, 0.41, -0.205, 0.058, 0.088, 0.015, 0.006);
    block(body, white, s * 0.073, 0.267, -0.188, 0.014, 0.295, 0.015, 0.004);
  }
  block(body, ink, 0, 0.315, 0.226, 0.341, 0.425, 0.195, 0.074);
  block(body, pack, 0, 0.308, 0.25, 0.32, 0.411, 0.196, 0.072);
  block(body, light, 0, 0.235, 0.338, 0.274, 0.184, 0.084, 0.037);
  block(body, ink, 0, 0.283, 0.381, 0.217, 0.012, 0.01);
  block(body, gold, 0.075, 0.267, 0.391, 0.018, 0.044, 0.009);
  for (const s of sides)
    block(
      body,
      white,
      s * 0.045,
      0.409,
      0.35,
      0.121,
      0.043,
      0.019,
      0.009,
      0,
      0,
      0.53 * s,
    );
  block(body, gold, 0, 0.354, 0.354, 0.046, 0.046, 0.014, 0, 0, 0, 0.785);

  const head = group(body, 0, 0.589),
    tail = group(head, 0, 0.279, 0.144);
  oval(head, skin, 0, 0.144, -0.03, 0.343, 0.372, 0.337);
  oval(head, ink, 0, 0.205, 0.022, 0.413, 0.401, 0.406);
  for (const s of sides) {
    oval(head, ink, s * 0.074, 0.138, -0.183, 0.034, 0.061, 0.018);
    oval(head, white, s * 0.073, 0.149, -0.193, 0.011, 0.017, 0.008);
    bar(
      head,
      ink,
      V(0.143 * s, 0.291, -0.078),
      V(0.16 * s, 0.014, -0.106),
      0.069,
      0.008,
    );
    oval(head, pack, 0.194 * s, 0.142, 0, 0.094, 0.184, 0.163);
    oval(head, light, 0.227 * s, 0.142, 0, 0.047, 0.13, 0.123);
    oval(head, white, 0.248 * s, 0.142, 0, 0.015, 0.076, 0.075);
  }
  ring(head, light, 0, 0.192, 0, 0.201, 0.017);
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.042;
    bar(
      head,
      ink,
      V(x, 0.318, -0.065),
      V(x - 0.042, 0.19 + 0.015 * cos(i * 4), -0.177 + 0.04 * Math.abs(i / 3)),
      0.051,
      0.004,
    );
    bar(
      head,
      ink,
      V(x, 0.24, 0.126),
      V(x - 0.02, 0.015 + 0.039 * cos(i * 3), 0.15),
      0.072,
      0.004,
    );
  }
  oval(head, gold, 0, 0.296, 0.177, 0.171, 0.155, 0.166);
  oval(tail, ink, 0, 0.089, 0.132, 0.238, 0.212, 0.289);
  for (let i = -3; i <= 3; i++) {
    const x = 0.026 * i;
    bar(
      tail,
      ink,
      V(x, 0.105, 0.148),
      V(1.65 * x, -0.133 + 0.067 * cos(i * 2), 0.446 + 0.08 * cos(i)),
      0.073,
      0.003,
    );
    bar(
      tail,
      lock,
      V(x, 0.157, 0.155),
      V(1.58 * x, -0.082 + 0.061 * cos(i * 2), 0.434 + 0.08 * cos(i)),
      0.027,
      0.002,
    );
  }
  bar(
    tail,
    lock,
    V(0.012, 0.169, 0.165),
    V(-0.045, 0.018, 0.481),
    0.045,
    0.001,
  );
  oval(tail, lock, 0, 0.182, 0.156, 0.102, 0.048, 0.161);
  const limbs = sides.map((s) => {
    const thigh = group(rig),
      shin = group(rig),
      shoe = group(rig);
    const sleeve = group(rig),
      arm = group(rig),
      hand = group(rig);
    const taper = (node, c, y1, y2, r1, r2 = r1) =>
      bar(node, c, V(0, y1, 0), V(0, y2, 0), r1, r2);
    taper(thigh, denim, -0.045, 1.04, 0.121, 0.102);
    taper(thigh, cuff, 0.74, 0.805, 0.114);
    oval(shin, denim, 0, 0, 0, 0.214, 0.451, 0.214);
    taper(shin, denim, 0, 0.82, 0.106, 0.081);
    taper(shin, ink, 0.77, 0.87, 0.083);
    taper(shin, white, 0.87, 1, 0.067);
    taper(shin, shell, 0.91, 0.953, 0.069);
    block(shoe, white, 0, -0.062, -0.044, 0.149, 0.052, 0.317, 0.024);
    block(shoe, ink, 0, -0.014, -0.045, 0.148, 0.087, 0.305, 0.042);
    block(shoe, shell, 0, 0.018, 0.025, 0.148, 0.099, 0.17, 0.041);
    block(shoe, white, 0, -0.01, -0.159, 0.142, 0.053, 0.087, 0.025);
    for (const k of sides)
      block(shoe, light, 0.074 * k, -0.013, -0.04, 0.008, 0.03, 0.13, 0, -0.29);
    oval(sleeve, shell, 0, 0.043, 0, 0.229, 0.664, 0.23);
    taper(sleeve, shell, 0, 1, 0.114, 0.09);
    taper(sleeve, white, 0.44, 0.625, 0.108);
    taper(sleeve, shade, 0.64, 0.71, 0.104);
    oval(arm, shade, 0, 0, 0, 0.197, 0.584, 0.197);
    taper(arm, shell, 0.02, 0.86, 0.1, 0.076);
    taper(arm, shade, 0.79, 0.91, 0.079);
    taper(arm, ink, 0.91, 1, 0.063);
    block(hand, ink, 0, -0.046, 0, 0.126, 0.174, 0.102, 0.047);
    block(hand, light, 0, -0.016, 0.041, 0.097, 0.047, 0.034, 0.015);
    oval(hand, skin, 0, -0.114, -0.012, 0.11, 0.077, 0.085);
    return { s, thigh, shin, shoe, sleeve, arm, hand };
  });
  const wings = sides.map((s) => {
    const wing = group(body, 0.138 * s, 0.406, 0.22);
    const panel = (points, c, y) => {
      const shape = new T.Shape(
        points.map(([x, z]) => new T.Vector2(x * s, z)),
      );
      add(
        wing,
        new T.ExtrudeGeometry(shape, { depth: 0.018, bevelEnabled: false }),
        c,
        0,
        y,
        0,
        pi / 2,
      );
    };
    panel(
      [
        [0, -0.106],
        [1.79, 0.65],
        [0.37, 0.56],
        [0.02, 0.31],
      ],
      pack,
      0,
    );
    panel(
      [
        [0, -0.11],
        [1.845, 0.667],
        [1.14, 0.504],
        [0, 0.112],
      ],
      light,
      0.019,
    );
    panel(
      [
        [0.49, 0.1],
        [0.72, 0.194],
        [1.01, 0.6],
        [0.734, 0.58],
      ],
      white,
      0.04,
    );
    bar(
      wing,
      shell,
      V(0, 0.015, -0.11),
      V(1.827 * s, 0.015, 0.657),
      0.042,
      0.014,
    );
    return wing;
  });
  finish();
  root.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  const pole = V(),
    a = V();
  let lastTime,
    push = 0;
  function pose(p, t) {
    const {
      turn = 0,
      slide = 0,
      h = 0,
      v = 0,
      flip = 0,
      wing = 0,
      fall = 0,
    } = p;
    const speed = min(1, v / 32),
      air = min(1, max(0, h * 2.4)),
      kick = sin(pi * flip);
    const dt = lastTime == null ? 0 : max(0, t - lastTime);
    lastTime = t;
    const pedal = p.gas
      ? min(1, max(0, (17 - v) / 8)) * (1 - air) * (1 - slide)
      : 0;
    push += (pedal - push) * (1 - Math.exp(-12 * dt));
    const cycle = t * 7.7,
      reach = sin(cycle) * push,
      lift = max(0, -cos(cycle)) * push;
    const lean = turn * (0.23 + speed * 0.26 + slide * 0.33),
      tuck = 0.13 * speed + 0.205 * slide + 0.073 * air;
    const crash = min(1, fall * 3, max(0, (0.83 - fall) * 5));
    rig.rotation.set(0, 0, -crash * 1.47 * (turn < 0 ? -1 : 1));
    rig.position.y = 0.19 * crash;
    board.rotation.set(
      0.42 * air * cos((p.air || 0) * 5) * (1 - wing),
      0,
      flip * 2 * pi - 0.123 * turn,
    );
    body.position.set(
      0.36 * lean,
      0.966 -
        tuck -
        0.095 * sin((pi * (p.landing || 0)) / 0.2) +
        0.017 * sin(4 * t) -
        0.076 * push +
        0.062 * lift,
      0.04 + 0.11 * slide,
    );
    body.rotation.set(
      -0.18 - 0.48 * speed - 0.34 * slide - 0.09 * wing,
      -0.52 + 0.22 * turn + 0.24 * wing,
      -lean,
      "ZXY",
    );
    head.rotation.set(
      0.13 + 0.39 * speed + 0.22 * slide,
      0.418 - 0.29 * turn,
      0.32 * lean,
      "YXZ",
    );
    tail.rotation.set(
      0.47 * speed + 0.101 * sin(t * 13),
      0.18 * sin(t * 6) - 0.6 * turn,
      0.07 * sin(t * 4),
    );
    for (const [i, l] of limbs.entries()) {
      const { s, thigh, shin, shoe, sleeve, arm, hand } = l;
      const back = s > 0 ? 1 : 0;
      shoe.position.set(
        0.03 * s + back * 0.287 * push,
        0.228 + 0.238 * kick + back * (0.294 * lift - 0.139 * push),
        s * 0.284 + back * (0.354 * reach - 0.127 * push),
      );
      // Keep the sole against the deck throughout an ollie. A kickflip
      // breaks that contact while the deck spins under the rider.
      shoe.position
        .sub(board.position)
        .applyAxisAngle(across, board.rotation.x)
        .add(board.position);
      shoe.rotation.set(
        board.rotation.x + back * 0.61 * lift,
        -1.08 - 0.32 * s + back * 1.22 * push,
        -turn * 0.1,
        "ZXY",
      );
      a.set(0.082 * s, 0, 0.113 * s).add(body.position);
      bend(
        thigh,
        shin,
        a,
        shoe.position,
        pole.set(0.83 - 0.22 * turn, 0, s * 0.72 - 0.48),
        0.432,
      );
      const spread = 0.53 + 0.186 * Math.abs(turn) + 0.167 * air + 0.164 * wing;
      hand.position.set(
        s * spread + 0.15 * lean,
        body.position.y +
          0.01 +
          -0.173 * s * lean +
          0.34 * air +
          0.17 * wing -
          0.32 * slide +
          0.106 * s * reach,
        0.148 + 0.325 * speed + 0.263 * s + 0.26 * s * reach - 0.31 * wing,
      );
      const drag = slide * max(0, s * turn);
      hand.rotation.set(-speed * (1 - drag), 0.4 * s, s * (0.4 + air));
      a.set(0.22 * s, 0.465, 0)
        .applyQuaternion(body.quaternion)
        .add(body.position);
      hand.position.lerp(pole.set(a.x + s * 0.12, 0.161, a.z + 0.08), drag);
      hand.position.sub(a).clampLength(0, 0.651).add(a);
      bend(sleeve, arm, a, hand.position, pole.set(s * 0.45, -1, 0.99), 0.337);
      const w = wings[i];
      w.visible = wing > 0.001;
      w.scale.set(wing, wing, wing);
      w.rotation.set(0.12 + 0.43 * speed, 0, s * (0.153 + 0.08 * sin(t * 5)));
    }
  }
  pose({}, 0);
  return { root, pose };
}
