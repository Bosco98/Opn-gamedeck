import * as T from "three";
export const { sin, cos, PI } = Math;
export const dark = 0x152039,
  cream = 0xfff1cf;
const shapes = {
  box: new T.BoxGeometry(),
  ball: new T.IcosahedronGeometry(0.5, 1),
  cone: new T.ConeGeometry(0.5, 1, 7),
  drum: new T.CylinderGeometry(0.5, 0.5, 1, 12),
  ring: new T.TorusGeometry(0.43, 0.07, 6, 24),
};
const solid = new T.MeshStandardMaterial({ flatShading: true, roughness: 0.64 }),
  lit = new T.MeshBasicMaterial();
export function group(root, x = 0, y = 0, z = 0) {
  const node = new T.Group();
  root.add(node);
  node.position.set(x, y, z);
  return node;
}
// Batch repeated geometry by material and shape. A forest or a city block
// costs the same number of draw calls as one tree or tower.
export function kit(root) {
  const batches = new Map(),
    tmp = new T.Object3D();
  function part(shape, c, x, y, z, w, h = w, d = w, rx = 0, ry = 0, rz = 0, glow = false) {
    const key = shape + (glow ? "+" : "");
    if (!batches.has(key)) batches.set(key, { shape, glow, instances: [] });
    tmp.position.set(x, y, z);
    tmp.scale.set(w, h, d);
    tmp.rotation.set(rx, ry, rz, "YXZ");
    tmp.updateMatrix();
    batches.get(key).instances.push([tmp.matrix.clone(), new T.Color(c)]);
  }
  const make =
    (s) =>
    (...args) =>
      part(s, ...args);
  const box = make("box"),
    ball = make("ball"),
    cone = make("cone"),
    drum = make("drum"),
    ring = make("ring");
  function bake() {
    for (const { shape, glow, instances } of batches.values()) {
      const m = new T.InstancedMesh(shapes[shape], glow ? lit : solid, instances.length);
      instances.forEach(([matrix, color], i) => {
        m.setMatrixAt(i, matrix);
        m.setColorAt(i, color);
      });
      root.add(m);
    }
    batches.clear();
  }
  return { box, ball, cone, drum, ring, bake };
}
function person(root, c, id) {
  const body = group(root),
    { box, ball, drum, bake } = kit(body);
  const court = id === "court",
    rider = ["bike", "wall", "ski", "deck"].includes(id);
  const skin = court ? (c === 0x31e5ef ? 0xb66843 : 0x8e482f) : 0xecaa78;
  drum(c, 0, 1.17, 0, 0.73, 0.79, 0.51);
  drum(cream, 0, 0.87, 0, 0.76, 0.09, 0.54);
  ball(skin, 0, 1.79, 0, 0.6, 0.68, 0.57);
  if (id === "ink") {
    drum(dark, 0, 1.12, 0.46, 0.58, 1, 0.6);
    drum(c, 0, 1.12, 0.46, 0.62, 0.7, 0.64);
    drum(c, 0.44, 0.91, -0.65, 0.4, 0.78, 0.4, PI / 2);
  }
  if (!court) {
    ball(c, 0, 1.94, 0.03, 0.74, 0.67, 0.73);
    box(dark, 0, 1.81, -0.22, 0.63, 0.25, 0.25);
    box(0xadffff, 0, 1.85, -0.36, 0.48, 0.05, 0.04, 0, 0, 0, true);
    box(cream, 0, 2.19, 0, 0.13, 0.08, 0.51);
  } else {
    ball(dark, 0, 2, 0, 0.68, 0.42, 0.64);
    drum(c, 0, 1.96, 0, 0.64, 0.105, 0.62);
    box(cream, 0, 1.18, 0.26, 0.16, 0.39, 0.04);
  }
  for (const side of [-1, 1]) {
    ball(c, side * 0.38, 1.4, 0, 0.32, 0.36, 0.35);
    ball(
      skin,
      side * 0.44,
      rider ? 1.26 : 1.1,
      rider ? -0.36 : -0.15,
      0.23,
      0.72,
      0.23,
      rider ? 1.29 : 0.5,
    );
    ball(dark, side * 0.45, rider ? 1.2 : 0.81, rider ? -0.71 : -0.32, 0.31, 0.3, 0.32);
  }
  bake();
  const legs = [-1, 1].map((side) => {
    const leg = group(body, side * 0.18, 0.86, 0),
      l = kit(leg);
    l.drum(dark, 0, -0.25, -0.09, 0.3, 0.52, 0.3, 0.41);
    l.drum(court ? skin : dark, 0, -0.64, -0.09, 0.23, 0.45, 0.23, -0.45);
    l.box(cream, 0, -0.81, -0.09, 0.31, 0.16, 0.52);
    l.bake();
    return leg;
  });
  return { body, legs };
}
export function model(scene, id, c) {
  const root = group(scene),
    node = group(root),
    k = kit(node),
    { box, ball, drum, cone, ring } = k;
  const wheels = [];
  let pilot, board;
  if (id === "gt" || id === "kart") {
    const kart = id === "kart",
      length = kart ? 2.4 : 4.1;
    box(dark, 0, 0.36, 0, 2, 0.26, length);
    box(c, 0, 0.63, 0, 2.07, 0.49, length * 0.96);
    box(c, 0, 0.81, -length * 0.34, 2, 0.25, length * 0.34, -0.14);
    if (kart) {
      ball(0xffb075, 0, 1.27, 0, 1.05, 1.08, 1);
      for (const x of [-0.32, 0.32]) cone(0xf78e30, x, 1.83, 0, 0.38, 0.63, 0.35, 0, 0, -x * 0.7);
      box(c, 0, 1.3, -0.36, 1.06, 0.21, 0.36);
    } else {
      box(0x223757, 0, 1.02, 0.19, 1.7, 0.52, 1.98);
      box(c, 0, 1.31, 0.22, 1.68, 0.11, 1.46);
      box(0x263955, 0, 1.04, 0.99, 1.7, 0.09, 0.94, 0.58);
      for (const x of [-0.32, 0.32]) box(cream, x, 1.37, 0.21, 0.17, 0.025, 1.47);
    }
    box(dark, 0, 1.15, length * 0.4, 2.28, 0.1, 0.38, 0.13);
    box(cream, 0, 0.53, length * 0.49, 0.49, 0.19, 0.06);
    for (const a of [-1, 1]) {
      box(dark, 0.65 * a, 0.96, length * 0.4, 0.1, 0.4, 0.18);
      box(0xff2222, a * 0.72, 0.72, length * 0.486, 0.54, 0.17, 0.08, 0, 0, 0, true);
      box(0xeaffff, a * 0.71, 0.73, -length * 0.49, 0.5, 0.18, 0.1, 0, 0, 0, true);
      box(0x111322, a * 0.68, 0.34, length * 0.504, 0.32, 0.14, 0.08);
      box(cream, 1.044 * a, 0.53, 0, 0.03, 0.11, length * 0.88);
      for (const d of [-1, 1]) {
        drum(dark, a * 0.99, 0.39, d * length * 0.3, 0.81, 0.38, 0.81, 0, 0, PI / 2);
        drum(0x8c99a8, a * 1.19, 0.39, d * length * 0.3, 0.49, 0.04, 0.49, 0, 0, PI / 2);
      }
    }
  } else if (id === "jet") {
    cone(c, 0, 0.71, -0.25, 1.4, 5, 1.6, -PI / 2);
    ball(dark, 0, 1.1, -0.25, 0.98, 0.88, 2.3);
    for (const a of [-1, 1]) {
      box(c, a, 1, 0.8, 0.86, 0.31, 2.9, 0, a * 0.34, a * 0.25);
      box(cream, a * 1.4, 1.33, 1.43, 0.1, 1.03, 1, -0.48, 0, -a * 0.32);
      drum(dark, a * 1.28, 1, 1.71, 0.67, 0.85, 0.67, PI / 2);
      drum(0x7dffff, a * 1.28, 1, 2.15, 0.52, 0.06, 0.52, PI / 2, 0, 0, true);
    }
  } else {
    pilot = person(node, c, id);
    if (id === "bike" || id === "wall") {
      pilot.body.position.set(0, 0.59, 0.04);
      for (const a of [-1, 1]) {
        const wheel = group(node, 0, 0.58, 0.92 * a),
          w = kit(wheel);
        w.ring(dark, 0, 0, 0, 1.19, 1.19, 1.19, 0, PI / 2);
        for (let j = 0; j < 6; j++) w.box(0x697280, 0, 0, 0, 0.035, 0.94, 0.035, (j * PI) / 6);
        w.bake();
        wheels.push(wheel);
        box(c, 0, 0.86, a * 0.46, 0.16, 0.16, 1.19, a * 0.59);
      }
      box(dark, 0, 1.04, -0.83, 0.16, 1.15, 0.16, 0.16);
      box(cream, 0, 1.53, -0.73, 1.28, 0.1, 0.13);
    }
    if (id === "ski" || id === "deck") {
      pilot.body.position.y = 0.14;
      if (id === "ski") for (const a of [-1, 1]) box(c, a * 0.2, 0.1, 0, 0.24, 0.14, 2.55);
      else {
        board = group(node, 0, 0.14, 0);
        const skate = kit(board);
        skate.box(0xffb227, 0, 0, 0, 0.69, 0.1, 1.95);
        for (const a of [-1, 1]) skate.drum(dark, 0, -0.06, 0.65 * a, 0.18, 0.72, 0.18, 0, 0, PI / 2);
        skate.bake();
      }
    }
  }
  k.bake();
  const shadow = new T.Mesh(
    new T.CircleGeometry(1, 20),
    new T.MeshBasicMaterial({ color: 0x111021, transparent: true, opacity: 0.45, depthWrite: false }),
  );
  shadow.rotation.x = -PI / 2;
  shadow.scale.set(pilot ? 0.59 : 1.28, pilot ? 0.65 : 2.25, 1);
  root.add(shadow);
  return {
    root,
    node,
    shadow,
    pose(p, t) {
      if (pilot) {
        const cycling = wheels.length > 0;
        if (board) {
          board.rotation.z = p.angle;
          pilot.body.rotation.y = 1.15;
        }
        pilot.body.rotation.x = cycling ? -0.32 : id === "ski" ? -0.4 : -0.06;
        pilot.legs.forEach(
          (leg, i) =>
            (leg.rotation.x =
              (i ? 1 : -1) *
              sin(t * 11) *
              (cycling
                ? 0.55
                : board || id === "ski"
                  ? 0
                  : Math.min(0.58, Math.hypot(p.dx, p.dz) * 0.08))),
        );
        pilot.body.rotation.z = -p.dx * 0.019;
        pilot.body.position.y =
          (cycling ? 0.59 : id === "deck" || id === "ski" ? 0.14 : 0) +
          (p.flipped ? 0.28 : 0) +
          0.039 * Math.abs(sin(t * 11));
        wheels.forEach((w) => (w.rotation.x = -p.s / 0.59));
      }
    },
  };
}
