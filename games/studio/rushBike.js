import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { workshop } from "./models.js";

const models = new Map();
const urls = import.meta.glob("./rushArt/bike/*.glb", {
  query: "?url",
  import: "default",
  eager: true,
});
let pending;
export async function loadRushBike() {
  const loader = new GLTFLoader();
  return (pending ??= Promise.all(
    Object.entries(urls).map(async ([key, url]) => {
      const { scene } = await loader.loadAsync(url);
      scene.updateMatrixWorld(true);
      models.set(key.split("/").pop().slice(0, -4), scene);
    }),
  ));
}
const V = (x, y, z) => new T.Vector3(x, y, z),
  up = V(0, 1, 0);
const { sin, cos, PI } = Math,
  sides = [-1, 1];
function mount(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  parent.add(g);
  g.position.set(x, y, z);
  return g;
}
const direction = V(),
  joint = V();
function bone(node, a, b) {
  node.position.copy(a);
  node.scale.y = direction.subVectors(b, a).length();
  node.quaternion.setFromUnitVectors(up, direction.normalize());
}
function bend(first, last, a, b, normal, len) {
  const half = direction.subVectors(b, a).length() / 2;
  direction.normalize();
  normal.addScaledVector(direction, -normal.dot(direction)).normalize();
  joint
    .lerpVectors(a, b, 0.5)
    .addScaledVector(
      normal,
      Math.sqrt(Math.max(0.0005, len * len - half * half)),
    );
  bone(first, a, joint);
  bone(last, joint, b);
}

export function rushBike(index = 0, palette) {
  const ink = 0x141827,
    navy = 0x354564,
    white = 0xfff4d6,
    steel = 0x99afc2,
    rubber = 0x161522;
  const [paint, gold, mirror] =
    palette ??
    (index % 2
      ? [0x00dec9, 0xc1ff56, 0xff4574]
      : [0xff4c0d, 0xffbf16, 0x27cafb]);
  const colors = { ink, navy, white, paint, gold, mirror };
  const { add, bar, oval, block, ring, finish } = workshop();
  function part(parent, key) {
    models.get(key).traverse((m) => {
      if (m.isMesh)
        add(
          parent,
          m.geometry.clone().applyMatrix4(m.matrixWorld),
          colors[m.material.name] ?? m.material.color,
          0,
          0,
          0,
        );
    });
  }
  const root = new T.Group(),
    frame = mount(root),
    fork = mount(frame, 0, 0, -0.6);
  const body = mount(root),
    head = mount(body, 0, 0.657, -0.06),
    crank = mount(frame, 0, 0.354, 0.125);
  part(frame, "alloy");
  part(body, "jersey");
  part(head, "summit");
  oval(body, ink, 0, 0.534, 0, 0.176, 0.215, 0.171);
  oval(body, ink, 0, 0, 0, 0.363, 0.223, 0.273);
  // Team chevrons on the pack and helmet.
  for (const s of sides) {
    for (let i = 0; i < 2; i++)
      block(
        body,
        i ? gold : white,
        s * 0.04,
        0.311 - 0.058 * i,
        0.257,
        0.099,
        0.034,
        0.014,
        0,
        0,
        0,
        -s * 0.54,
      );
    block(
      head,
      white,
      s * 0.086,
      0.065,
      0.164,
      0.08,
      0.027,
      0.014,
      0,
      -0.19,
      s * 0.49,
      s * 0.39,
    );
  }
  // Lower fork slides over the stanchions. The rear axle travels on
  // a short arc about a pivot just above the crank.
  const slider = mount(fork),
    swing = mount(frame, 0, 0.37, 0.125);
  const wheels = [];
  for (const s of sides) {
    const wheel = mount(
      s < 0 ? slider : swing,
      0,
      s < 0 ? 0.37 : 0,
      s < 0 ? 0 : 0.475,
    );
    wheels.push(wheel);
    add(
      wheel,
      new T.TorusGeometry(0.325, 0.04, 9, 44),
      rubber,
      0,
      0,
      0,
      0,
      PI / 2,
    );
    ring(wheel, navy, 0, 0, 0, 0.288, 0.016, 0, PI / 2);
    for (const k of sides)
      ring(wheel, gold, k * 0.029, 0, 0, 0.307, 0.006, 0, PI / 2);
    for (let i = 0; i < 40; i++) {
      const a = (i * PI) / 20,
        k = i % 2 ? 1 : -1;
      block(
        wheel,
        0x262635,
        k * 0.008,
        0.361 * cos(a),
        0.361 * sin(a),
        0.065,
        0.018,
        0.029,
        0,
        a,
        0,
        k * 0.16,
      );
      if (i % 2 === 0)
        bar(
          wheel,
          steel,
          V(i % 4 ? 0.032 : -0.032, 0, 0),
          V(0, 0.286 * cos(a), 0.286 * sin(a)),
          0.003,
        );
    }
    bar(wheel, paint, V(-0.06, 0, 0), V(0.06, 0, 0), 0.033);
    ring(wheel, steel, -0.048, 0, 0, 0.093, 0.009, 0, PI / 2);
    for (let i = 0; i < 3; i++)
      block(wheel, steel, -0.048, 0, 0, 0.006, 0.18, 0.018, 0, (i * PI) / 3);
    const axle = V(s * 0.068, 0.37, 0);
    bar(slider, ink, axle, V(s * 0.068, 0.646, 0.104), 0.029);
    bar(
      fork,
      0xfab140,
      V(s * 0.068, 0.636, 0.1),
      V(s * 0.068, 0.86, 0.185),
      0.022,
    );
    bar(
      slider,
      paint,
      V(s * 0.068, 0.59, 0.082),
      V(s * 0.068, 0.643, 0.105),
      0.031,
    );
    bar(fork, ink, V(0, 0.929, 0.22), V(s * 0.4, 1, 0.257), 0.016);
    bar(fork, ink, V(s * 0.29, 0.98, 0.248), V(s * 0.4, 1, 0.257), 0.024);
    const rear = V(s * 0.068, 0, 0.475);
    bar(swing, ink, rear, V(s * 0.044, -0.018, 0), 0.021, 0.034);
    bar(swing, paint, rear, V(s * 0.044, 0.209, 0.087), 0.015, 0.026);
    bar(crank, ink, V(s * 0.071, 0, 0), V(s * 0.089, 0, -s * 0.168), 0.02);
    bar(
      crank,
      steel,
      V(s * 0.089, 0, -s * 0.168),
      V(s * 0.146, 0, -s * 0.168),
      0.011,
    );
    bar(
      swing,
      ink,
      V(0.066, s * 0.041, 0.475),
      V(0.066, -0.016 + s * 0.085, 0),
      0.005,
    );
  }
  ring(crank, steel, 0.064, 0, 0, 0.085, 0.009, 0, PI / 2);
  bar(fork, ink, V(0, 0.76, 0.15), V(0, 0.935, 0.22), 0.04);
  for (const h of [0.764, 0.85])
    block(fork, ink, 0, h, 0.15 + (h - 0.764) * 0.4, 0.19, 0.041, 0.066);
  bar(frame, ink, V(0, 0.64, 0.235), V(0, 0.809, 0.288), 0.021);
  oval(frame, ink, 0, 0.814, 0.269, 0.158, 0.076, 0.292);
  bar(frame, ink, V(0, 0.537, 0.03), V(0, 0.46, 0.03), 0.025, 0.038);
  bar(frame, ink, V(0, 0.577, 0.224), V(0, 0.537, 0.03), 0.025);
  for (let i = 0; i < 6; i++)
    ring(
      frame,
      gold,
      0,
      0.55 + i * 0.005,
      0.066 + i * 0.022,
      0.036,
      0.007,
      -0.2,
    );
  const limbs = sides.map((s) => {
    const thigh = mount(root),
      shin = mount(root),
      arm = mount(root),
      fore = mount(root),
      shoe = mount(root),
      glove = mount(root),
      platform = mount(crank, s * 0.14, 0, -s * 0.168);
    function segment(node, c, from, to, r1, r2 = r1) {
      bar(node, c, V(0, from, 0), V(0, to, 0), r1, r2);
    }
    segment(thigh, navy, 0, 0.81, 0.102, 0.082);
    segment(thigh, paint, 0.63, 0.73, 0.093);
    segment(thigh, ink, 0.78, 1, 0.079, 0.068);
    oval(shin, ink, 0, 0.058, 0, 0.169, 0.55, 0.165);
    segment(shin, navy, 0.21, 0.77, 0.073, 0.046);
    segment(shin, gold, 0.29, 0.36, 0.075);
    segment(shin, ink, 0.73, 1, 0.052);
    oval(arm, gold, 0, 0, 0, 0.19, 0.58, 0.19);
    segment(arm, paint, 0.12, 0.88, 0.091, 0.061);
    segment(arm, white, 0.59, 0.71, 0.075);
    oval(fore, ink, 0, 0.047, 0, 0.143, 0.54, 0.143);
    segment(fore, navy, 0.19, 1, 0.067, 0.04);
    segment(fore, gold, 0.73, 0.9, 0.051);
    oval(glove, ink, 0, 0, 0, 0.135, 0.109, 0.117);
    block(glove, paint, 0, 0.035, 0.016, 0.082, 0.049, 0.079, 0.017);
    block(platform, ink, 0, 0, 0, 0.132, 0.026, 0.106);
    block(shoe, white, 0, -0.047, -0.039, 0.127, 0.036, 0.244, 0.013);
    for (const z of [-0.128, -0.094, -0.06, 0.012, 0.047])
      block(shoe, ink, 0, -0.066, z, 0.099, 0.007, 0.017);
    block(shoe, ink, 0, -0.004, -0.039, 0.124, 0.094, 0.239, 0.032);
    block(shoe, paint, 0, 0.004, 0.071, 0.104, 0.048, 0.03, 0.01);
    return { s, thigh, shin, arm, fore, shoe, glove, platform };
  });
  finish();
  root.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  const hip = V(),
    hand = V(),
    shoulder = V(),
    pole = V(),
    target = V(),
    pivot = V(0, 0.85, 0);
  let last = 0,
    angle = 0,
    travel = 0;
  function pose(p, t) {
    const dt = T.MathUtils.clamp(t - last, 0, 0.075);
    last = t;
    travel += p.v * dt;
    const pedal = p.gas && !p.air && !p.brake && !p.crash;
    if (pedal) angle -= dt * Math.min(12, 4 + p.v * 0.55);
    else angle += sin(-angle * 2) * dt * 6;
    crank.rotation.x = angle;
    for (const wheel of wheels) wheel.rotation.x = -travel / 0.37;
    const reach = T.MathUtils.smoothstep(p.extension ?? 0, 0, 1);
    const spread = p.style === "Spread" ? reach : 0;
    const fly = p.style === "Superman" ? reach : 0;
    const table = p.style === "Tabletop" ? reach : 0;
    fork.rotation.y = -p.turn * 0.19 + 0.29 * table;
    const preload = !p.air && p.ramp ? p.load : 0;
    const tuck = Math.min(
      1,
      preload * 0.84 + p.air * 3 + p.landing * 4 + p.crash * 3,
    );
    const compression =
      0.035 * preload +
      0.051 * Math.min(1, p.landing * 5) +
      0.008 * (p.brake ? 1 : 0);
    // Tip the bike around the saddle while keeping contact points in
    // the same space as the rider's IK targets.
    frame.rotation.set(
      0.12 * spread - 0.16 * fly,
      0.34 * table,
      1.24 * table,
      "YXZ",
    );
    frame.position
      .copy(pivot)
      .applyQuaternion(frame.quaternion)
      .negate()
      .add(pivot);
    frame.position.y -= compression;
    slider.position.set(0, compression, 0.38 * compression);
    swing.rotation.x = -Math.asin(compression / 0.475);
    const sway = 0.065 * p.turn + 0.023 * sin(angle) * (pedal ? 1 : 0);
    body.position.set(
      sway + 0.105 * table,
      0.982 +
        0.345 * fly +
        0.142 * spread +
        0.076 * table -
        compression -
        tuck * 0.091 +
        0.015 * sin(2 * angle) +
        0.006 * sin(t * 4),
      0.219 + 0.241 * fly + 0.04 * tuck + (p.brake ? 0.09 : 0),
    );
    body.rotation.set(
      -0.84 +
        0.675 * spread -
        0.438 * fly -
        0.19 * tuck +
        0.025 * cos(2 * angle),
      -0.37 * table - 0.11 * p.turn,
      0.36 * table - 0.13 * p.turn,
      "ZXY",
    );
    head.rotation.set(-body.rotation.x - 0.21, -p.turn * 0.32, 0.08 * p.turn);
    for (const { s, thigh, shin, arm, fore, shoe, glove, platform } of limbs) {
      platform.rotation.x = -angle;
      hip
        .set(s * 0.093, 0, 0)
        .applyQuaternion(body.quaternion)
        .add(body.position);
      shoe.position.set(
        s * 0.14,
        0.431 + s * 0.168 * sin(angle),
        0.167 - s * 0.168 * cos(angle),
      );
      shoe.position.applyQuaternion(frame.quaternion).add(frame.position);
      // Clear the back tyre before kicking both legs out behind.
      shoe.position.lerp(
        target.set(s * 0.28, hip.y + 0.15 + s * 0.058, hip.z + 0.745),
        fly,
      );
      shoe.position.x += s * 0.19 * sin(fly * PI);
      shoe.rotation.set(
        0.11 * s * sin(angle) - 1.22 * fly,
        frame.rotation.y,
        frame.rotation.z,
        "YXZ",
      );
      pole.set(s * 0.18, -fly, -1).applyQuaternion(frame.quaternion);
      bend(thigh, shin, hip, shoe.position, pole, 0.401);
      shoulder
        .set(s * 0.198, 0.42, 0)
        .applyQuaternion(body.quaternion)
        .add(body.position);
      hand
        .set(s * 0.334, 0.992, 0.252)
        .applyQuaternion(fork.quaternion)
        .add(fork.position)
        .applyQuaternion(frame.quaternion)
        .add(frame.position);
      hand.lerp(
        target.set(s * 0.741, shoulder.y + 0.196, shoulder.z + 0.053),
        spread,
      );
      glove.position.copy(hand);
      glove.rotation.set(
        0,
        fork.rotation.y + frame.rotation.y,
        frame.rotation.z - s * spread,
      );
      bend(arm, fore, shoulder, hand, pole.set(s * 0.82, -0.55, 1), 0.293);
    }
  }
  return { root, pose };
}
