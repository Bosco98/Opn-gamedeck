import { piece } from "./sunsetAssets.js";
import * as T from "three";
import { workshop } from "./models.js";

const V = (x, y, z) => new T.Vector3(x, y, z);
const up = V(0, 1, 0),
  pi = Math.PI,
  { sin, cos, min, max } = Math;
const ink = 0x171530,
  white = 0xfff6de,
  gold = 0xffc438;
const palettes = [
  [0xff4829, 0xb92343, 0x32eeeb, 0x1968ac, 0x773638, 0xf3a673],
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
  const { block, oval, bar, add, finish } = workshop(
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.83 }),
  );
  const root = new T.Group(),
    rig = group(root),
    board = group(rig, 0, 0.118),
    body = group(rig);
  const sides = [-1, 1];
  // The bushings let the deck lean while both wheels stay planted.
  // Rotate the entire assembly together only during aerial tricks.
  const trucks = group(rig, 0, 0.118);
  const deck = piece("board");
  board.add(deck);
  for (const name of ["axle", "bearing", "hanger", "hubs", "nut", "treads"]) {
    trucks.add(deck.getObjectByName(name));
  }
  const dye = {
    skin,
    jersey: index ? shell : 0xfff3df,
    rib: index ? shade : 0xdedada,
    coral: index ? white : shell,
    indigo: 0x344976,
    stitch: 0x556998,
    chestnut: 0x32202c,
    russet: lock,
    amber: index ? 0x213447 : gold,
    saffron: index ? 0x385679 : 0xffb529,
    canvas: 0x29203c,
  };
  // Bake each articulated part to one draw, preserving the Sculta normals.
  // Vary the dye along the pleats, with a little occlusion at the seams.
  function dress(parent, name) {
    const part = piece(name);
    part.updateMatrixWorld(true);
    part.traverse((m) => {
      if (!m.isMesh) return;
      const mat = m.material.name;
      const source = m.geometry.clone().applyMatrix4(m.matrixWorld);
      const geo = add(parent, source, dye[mat] ?? m.material.color, 0, 0, 0);
      if (!["jersey", "indigo", "amber", "saffron"].includes(mat)) return;
      const { position: p, color: c } = geo.attributes;
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i),
          a = Math.atan2(p.getZ(i), p.getX(i));
        const seam =
          name === "jacket"
            ? Math.exp(-Math.abs(y - 0.405) * 30)
            : Math.exp(-Math.abs(y - 0.84) * 15);
        const fold = 0.066 * cos(7 * a - 2 * y) + 0.043 * sin(12 * a + 4 * y);
        const value = 0.928 + fold - 0.19 * seam;
        c.setXYZ(
          i,
          c.getX(i) * value,
          c.getY(i) * value,
          c.getZ(i) * (0.21 + 0.79 * value),
        );
      }
    });
  }
  dress(body, "jacket");
  oval(body, 0x344976, 0, -0.009, 0, 0.36, 0.227, 0.292);
  bar(body, skin, V(0, 0.51, 0), V(0, 0.634, 0), 0.061, 0.056);
  // Screen-printed setting sun and wave motif.
  oval(body, shell, 0, 0.359, 0.13, 0.108, 0.103, 0.011);
  for (const s of sides) {
    block(
      body,
      ink,
      s * 0.047,
      0.339,
      0.134,
      0.111,
      0.026,
      0.012,
      0.004,
      0,
      s * 0.21,
      0.31 * s,
    );
    block(
      body,
      ink,
      s * 0.037,
      0.298,
      0.129,
      0.079,
      0.011,
      0.01,
      0.003,
      0,
      s * 0.21,
    );
  }
  block(body, ink, 0, 0.275, 0.125, 0.079, 0.009, 0.011);
  const head = group(body, 0, 0.569),
    tail = group(head, 0, 0.185, 0.102);
  dress(tail, "pony");
  dress(head, "head");
  for (const s of sides) {
    oval(head, skin, 0.093 * s, 0.069, 0.006, 0.024, 0.057, 0.033);
    oval(head, ink, 0.044 * s, 0.087, -0.113, 0.017, 0.03, 0.009);
    oval(head, white, 0.044 * s, 0.092, -0.118, 0.006, 0.009, 0.005);
    bar(
      head,
      ink,
      V(0.029 * s, 0.106, -0.113),
      V(0.067 * s, 0.116, -0.091),
      0.004,
    );
  }
  for (let i = -5; i <= 5; i++) {
    const x = 0.017 * i;
    bar(
      head,
      0x291c28,
      V(x, 0.167, -0.066),
      V(x - 0.018, 0.111 + 0.023 * cos(2 * i), -0.116 + 4 * x * x),
      0.025,
      0.001,
    );
  }
  // Soft wisps behind the ears and two short ribbon streamers.
  for (const s of sides) {
    for (let i = 0; i < 4; i++) {
      bar(
        head,
        i % 2 ? 0x402432 : 0x281b2a,
        V(s * 0.096, 0.125, 0.014 + i * 0.022),
        V(
          s * (0.118 + 0.004 * i),
          -0.059 + 0.017 * cos(i * 5),
          0.05 + i * 0.029,
        ),
        0.022,
        0.001,
      );
    }
    bar(
      tail,
      index ? shell : gold,
      V(0, 0.03, 0.03),
      V(s * 0.116, -0.087, 0.124),
      0.018,
      0.005,
    );
  }
  bar(head, 0x9f594b, V(-0.02, 0.026, -0.118), V(0.017, 0.028, -0.119), 0.002);
  const limbs = sides.map((s) => {
    const thigh = group(rig),
      shin = group(rig),
      shoe = group(rig),
      sleeve = group(rig),
      arm = group(rig),
      hand = group(rig);
    dress(thigh, "thigh");
    dress(shin, "calf");
    dress(shoe, "shoe");
    dress(sleeve, "sleeve");
    dress(arm, "forearm");
    oval(hand, skin, 0, -0.029, 0, 0.073, 0.123, 0.048);
    for (let i = -1; i <= 2; i++) {
      const x = (i - 0.5) * 0.015;
      bar(
        hand,
        skin,
        V(x, -0.066, 0),
        V(x * 1.22, -0.142 + 0.012 * Math.abs(i), -0.015),
        0.01,
        0.007,
      );
    }
    bar(
      hand,
      skin,
      V(-s * 0.023, -0.026, 0),
      V(-s * 0.053, -0.081, -0.022),
      0.016,
      0.009,
    );
    return { s, thigh, shin, shoe, sleeve, arm, hand };
  });
  const wings = sides.map((s) => {
    const wing = group(body, 0.108 * s, 0.406, 0.092);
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
    if (o.isMesh) o.castShadow = o.receiveShadow = true;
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
    // First half of the stride drives the planted foot back along
    // the road. The heel lifts only on the return arc.
    const phase = (t * 1.13) % 1,
      stroke = phase * 2 * pi;
    const reach = -cos(stroke) * push,
      lift = max(0, -sin(stroke)) * push;
    const apex = air * Math.max(0, sin((p.air || 0) * 4));
    const weight = p.load || turn;
    const compact = p.tuck || 0;
    const impact = (p.landing || 0) / 0.2;
    const compression = Math.sin(pi * impact ** 2);
    const lean = weight * (0.37 + speed * 0.39 + slide * 0.21),
      tuck =
        0.11 * speed +
        0.155 * compact +
        0.09 * Math.abs(weight) +
        0.211 * slide +
        0.073 * air;
    const crash = min(1, fall * 3, max(0, (0.83 - fall) * 5));
    rig.rotation.set(0, 0, -crash * 1.47 * (turn < 0 ? -1 : 1));
    rig.position.y = 0.19 * crash + (p.chatter || 0) * 0.012;
    board.rotation.set(
      0.42 * air * cos((p.air || 0) * 5) * (1 - wing),
      0,
      flip * 2 * pi - 0.216 * turn,
    );
    trucks.rotation.set(board.rotation.x, 0, flip * 2 * pi);
    body.position.set(
      0.48 * lean - 0.06 * push,
      1.02 -
        tuck -
        0.155 * compression -
        (p.compression || 0) -
        0.018 * (p.chatter || 0) +
        0.005 * sin(4 * t) -
        0.116 * push +
        0.037 * reach +
        0.062 * lift,
      0.034 - 0.15 * Math.abs(weight) + 0.11 * slide + 0.068 * reach,
    );
    body.rotation.set(
      -0.18 -
        (0.41 + 0.13 * speed) * speed -
        0.37 * compact -
        0.13 * compression -
        0.34 * slide -
        0.09 * wing,
      -0.63 + 0.22 * turn + 0.24 * wing + 0.36 * push + 0.21 * reach,
      -lean,
      "ZXY",
    );
    head.rotation.set(
      0.13 + 0.35 * compact + 0.39 * speed + 0.22 * slide,
      0.515 - 0.29 * turn - 0.36 * push - 0.21 * reach,
      0.32 * lean,
      "YXZ",
    );
    tail.rotation.set(
      -0.33 * speed + 0.12 * sin(t * 11),
      0.22 * sin(t * 6) - 0.49 * turn,
      0.07 * sin(t * 4),
    );
    for (const [i, l] of limbs.entries()) {
      const { s, thigh, shin, shoe, sleeve, arm, hand } = l;
      const back = s > 0 ? 1 : 0;
      shoe.position.set(
        0.015 * s + back * (0.284 * push + 0.124 * lift + 0.085 * apex),
        0.224 +
          0.203 * kick +
          back * (0.295 * lift - 0.135 * push + 0.102 * apex),
        s * 0.296 + back * (0.413 * reach - 0.111 * push + 0.036 * apex),
      );
      // Keep the sole against the deck throughout an ollie. A kickflip
      // breaks that contact while the deck spins under the rider.
      shoe.position
        .sub(board.position)
        .applyAxisAngle(across, board.rotation.x)
        .add(board.position);
      shoe.rotation.set(
        board.rotation.x + back * 0.86 * lift + back * 0.24 * apex,
        -1.08 - 0.32 * s + back * 1.22 * push,
        -turn * 0.16,
        "ZXY",
      );
      a.set(0.075 * s, 0, 0.069 * s).add(body.position);
      bend(
        thigh,
        shin,
        a,
        shoe.position,
        pole.set(
          0.82 - 0.13 * turn - 0.64 * push + 0.09 * s,
          0,
          s * 0.49 - 0.763 - 0.59 * push + 0.13 * slide,
        ),
        0.451,
      );
      const spread =
        0.595 + 0.186 * Math.abs(turn) + 0.167 * air + 0.164 * wing;
      hand.position.set(
        s * spread + 0.15 * lean,
        body.position.y +
          0.01 -
          0.51 * s * lean +
          0.315 * air -
          s * (0.14 * air + 0.113 * sin((p.air || 0) * 6) * air) +
          0.17 * wing -
          0.32 * slide +
          0.175 * s * reach,
        0.058 + 0.176 * speed + 0.337 * s - 0.52 * s * reach - 0.31 * wing,
      );
      // Hands fold behind the hips in the aerodynamic tuck.
      hand.position.lerp(
        pole.set(0.14 * s, body.position.y + 0.08, 0.36),
        compact,
      );
      const drag = slide * max(0, s * turn);
      hand.rotation.set(-speed * (1 - drag), 0.4 * s, s * (0.4 + air));
      a.set(0.181 * s, 0.448, 0)
        .applyQuaternion(body.quaternion)
        .add(body.position);
      hand.position.lerp(pole.set(a.x + s * 0.12, 0.161, a.z + 0.08), drag);
      hand.position.sub(a).clampLength(0, 0.651).add(a);
      bend(sleeve, arm, a, hand.position, pole.set(s * 0.45, -1, 0.99), 0.329);
      const w = wings[i];
      w.visible = wing > 0.001;
      w.scale.set(wing, wing, wing);
      w.rotation.set(0.12 + 0.43 * speed, 0, s * (0.153 + 0.08 * sin(t * 5)));
    }
  }
  pose({}, 0);
  return { root, pose };
}
