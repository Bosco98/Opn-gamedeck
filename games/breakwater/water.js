import * as T from "three";
import { box, ball, rod, ring, group, clamp, label } from "./kit.js";
import { athlete, palm, pine } from "./meshes.js";

const red = 0xff4727,
  white = 0xfff6da,
  navy = 0x0b2546,
  lime = 0xd6fc34,
  aqua = 0x0cbdc4;
const { sin, cos, abs, PI } = Math;
const sides = [-1, 1];

export const tips = {
  canoe:
    "Tilt left or right. Dip the top, pull toward you and lift. Alternate sides for speed. Repeat a side to turn. With buttons, alternate A and B.",
  wakeboard:
    "Roll to carve. Dip, then lift at the wake. Twist in the air and level to land. With buttons, cross the wake and tap A to spin.",
  powerboat:
    "Tip forward for speed. Roll to steer. Pull back to brake or lift over waves. Level to land. With buttons, hold A for speed and B to brake.",
};

// Combine rigid details into a single colored mesh per moving assembly.
function batch(root) {
  const pos = [],
    rgb = [],
    index = [];
  const point = new T.Vector3();
  root.updateWorldMatrix(true, true);
  const inv = root.matrixWorld.clone().invert();
  root.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const matrix = new T.Matrix4().multiplyMatrices(inv, mesh.matrixWorld);
    const { attributes, index: ids } = mesh.geometry;
    const start = pos.length / 3;
    for (let i = 0; i < attributes.position.count; i++) {
      point.fromBufferAttribute(attributes.position, i).applyMatrix4(matrix);
      pos.push(point.x, point.y, point.z);
      const c = mesh.material.color;
      if (attributes.color)
        rgb.push(attributes.color.getX(i), attributes.color.getY(i), attributes.color.getZ(i));
      else rgb.push(c.r, c.g, c.b);
      if (!ids) index.push(start + i);
    }
    if (ids) for (const id of ids.array) index.push(start + id);
  });
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new T.Mesh(
    geometry,
    new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.49 }),
  );
  mesh.castShadow = mesh.receiveShadow = true;
  root.clear().add(mesh);
  return root;
}

// Stitched bands around a flared bow, a recessed deck and a narrow keel.
function hull(parent, color, canoe = false) {
  const shell = group(parent);
  const profile = canoe
    ? [
        [-2.3, 0.018, 0.16],
        [-1.5, 0.25, 0.05],
        [-0.65, 0.39, 0],
        [0.64, 0.4, 0],
        [1.42, 0.28, 0.06],
        [2.2, 0.03, 0.15],
      ]
    : [
        [-2.83, 0.06, 0.23],
        [-2.15, 0.66, 0.15],
        [-1.45, 1, 0.07],
        [-0.3, 1.11, 0],
        [1.35, 1.05, 0],
        [2.14, 0.94, 0],
      ];
  const layers = [
    [0, -0.45],
    [0.87, -0.1],
    [1, 0.2],
    [1, 0.26],
    [0.95, 0.33],
    [0.78, 0.33],
    [0.74, 0.21],
    [0, 0.21],
  ];
  const paints = [navy, color, white, color, white, navy, navy];
  for (const side of sides) {
    for (let j = 0; j < paints.length; j++) {
      const points = [];
      for (const [z, width, rise] of profile) {
        for (const [w, h] of layers.slice(j, j + 2))
          points.push(side * w * width, h * (canoe ? 0.76 : 1.65) + rise, z);
      }
      const geometry = new T.BufferGeometry();
      geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
      const indices = [];
      for (let k = 2; k < points.length / 3; k += 2) indices.push(k - 2, k - 1, k, k - 1, k + 1, k);
      geometry.setIndex(indices);
      shell.add(new T.Mesh(geometry, new T.MeshStandardMaterial({ color: paints[j] })));
    }
  }
  if (canoe) {
    for (const z of [-1.2, 0.5, 1.15]) box(shell, 0xc57e48, 0.54, 0.055, 0.18, 0, 0.205, z);
    for (const s of sides) rod(shell, lime, 0.023, [s * 0.23, 0.28, 1.14], [s * 0.015, 0.4, 2.16]);
    box(shell, red, 0.28, 0.16, 0.42, 0, 0.29, 1.03);
    box(shell, navy, 0.31, 0.18, 0.07, 0, 0.29, 1.07);
  } else {
    box(shell, color, 1.36, 0.26, 1.05, 0, 0.53, -1.25);
    box(shell, white, 0.28, 0.019, 1.05, 0, 0.67, -1.25);
    box(shell, 0x21486c, 1.63, 0.45, 0.09, 0, 0.84, -0.74).rotation.x = 0.45;
    rod(shell, white, 0.035, [-0.85, 1.04, -0.64], [0.85, 1.04, -0.64]);
    for (const s of sides) {
      box(shell, white, 0.58, 0.48, 0.23, s * 0.4, 0.73, 0.55).rotation.x = 0.14;
      box(shell, color, 0.38, 0.39, 0.24, s * 0.4, 0.75, 0.56);
      box(shell, white, 0.2, 0.17, 2.92, s * 0.89, 0.57, 0.42);
      box(shell, color, 0.48, 0.46, 0.58, s * 0.45, 0.38, 2.22);
      box(shell, navy, 0.5, 0.32, 0.61, s * 0.45, 0.11, 2.22);
      ring(shell, white, 0.12, 0.028, s * 0.45, 0.13, 2.54);
      for (let i = 0; i < 4; i++) box(shell, navy, 0.3, 0.035, 0.63, s * 0.45, 0.33 + i * 0.065, 2.22);
    }
    box(shell, color, 1.59, 0.25, 1.24, 0, 0.54, 1.44);
    box(shell, white, 0.47, 0.03, 1.24, 0, 0.67, 1.44);
    for (let i = 0; i < 3; i++) box(shell, navy, 0.34, 0.025, 0.076, 0, 0.695, 1.5 + i * 0.15);
    const pilot = athlete(lime);
    pilot.userData.pose("paddle", 0.07);
    pilot.position.set(-0.4, 0.42, 0.21);
    shell.add(pilot);
  }
  return batch(shell);
}

// A pair of foam ribbons. Sample past hull positions so turns bend the trail.
function wake(scene, radius, length, spread) {
  const n = 48,
    trail = [],
    indices = [];
  const geometry = new T.BufferGeometry();
  const position = new T.BufferAttribute(new Float32Array((n + 1) * 12), 3);
  geometry.setAttribute("position", position);
  const colors = [];
  for (let i = 0; i <= n; i++) {
    for (let j = 0; j < 4; j++) {
      const k = 4 * i + j;
      if (i && j % 2 === 0) indices.push(k - 4, k - 3, k, k, k - 3, k + 1);
      colors.push(0.79, 0.98, 1, (1 - i / n) * (0.57 + 0.23 * sin(i * 5)));
    }
  }
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 4));
  geometry.setIndex(indices);
  const foam = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  foam.frustumCulled = false;
  scene.add(foam);
  return (x, z, time, intensity = 1) => {
    foam.material.opacity = intensity;
    if (!trail.length || trail[0].z - z >= length / n) {
      trail.unshift({ x, z });
      if (trail.length > n + 1) trail.pop();
    }
    for (let i = 0; i <= n; i++) {
      const f = i / n,
        anchor = trail[i] || trail.at(-1);
      for (let j = 0; j < 4; j++) {
        const side = j < 2 ? -1 : 1;
        const width = (0.13 + spread * 0.1 * f) * (0.9 + 0.26 * sin(79 * f + time * 9 + side));
        const offset = radius + f * spread + (j % 2 ? width : -width);
        position.setXYZ(
          i * 4 + j,
          anchor.x + side * offset,
          -0.013 + 0.016 * sin(i + time * 7),
          anchor.z + (Math.max(0, i - trail.length + 1) * length) / n,
        );
      }
    }
    position.needsUpdate = true;
  };
}

function marker(scene, x, z, side, size) {
  const g = group(scene, x, 0, z);
  const color = side < 0 ? red : lime;
  rod(g, navy, 0.42, [0, -0.27, 0], [0, 0.13, 0]);
  rod(g, color, 0.36, [0, 0.13, 0], [0, 0.54, 0]);
  rod(g, white, 0.367, [0, 0.24, 0], [0, 0.36, 0]);
  rod(g, navy, 0.05, [0, 0.48, 0], [0, 2.28, 0]);
  box(g, color, 0.82, 0.57, 0.035, -side * 0.42, 1.93, 0);
  for (const s of sides)
    box(g, navy, 0.34, 0.08, 0.06, -side * 0.43, 1.93 + s * 0.09, 0).rotation.z = s * side * 0.64;
  batch(g).scale.setScalar(size);
  return g;
}

function course(scene, points, width, size) {
  const gates = points.map(([x, d], i) => {
    const pair = sides.map((s) => marker(scene, x + s * width, -d, s, size));
    const race = size > 1;
    const sign = label(
      scene,
      i === points.length - 1 ? "FINISH" : String(i + 1),
      x,
      2.7 * size,
      -d,
      (race ? 1.24 : 0.69) * size,
      "#e4ff4f",
    );
    const guide =
      race &&
      rod(
        scene,
        new T.MeshBasicMaterial({ color: lime }),
        0.11,
        [x - width, 0.12, -d],
        [x + width, 0.12, -d],
      );
    if (guide) guide.castShadow = false;
    return { pair, sign, guide };
  });
  return (d, time, next) => {
    gates.forEach(({ pair, sign, guide }, i) => {
      const delta = points[i][1] - d;
      sign.visible = i === next;
      if (guide) guide.visible = i === next;
      sign.material.opacity = clamp(delta / 5, 0, 1);
      pair.forEach((g, j) => {
        g.visible = delta > -1 && delta < 125;
        g.position.y = 0.055 * sin(3 * time + i + j);
        g.rotation.z = 0.04 * cos(2 * time + i + j);
      });
    });
  };
}

function scenery(scene, kind) {
  const items = [];
  for (let i = 0; i < 6; i++) {
    const s = i % 2 ? 1 : -1;
    const g = group(scene, s * (kind === "race" ? 26 : 14), 0, 0);
    if (kind === "inlet") {
      ball(g, 0xddaa75, 1, 0, -0.6, 0).scale.set(5, 1.47, 8);
      for (let j = 0; j < 3; j++) {
        const tree = pine(i * 4 + j);
        tree.position.set(s * j, 0.49, 4 * j - 4);
        g.add(tree);
      }
      for (let j = 0; j < 5; j++)
        ball(g, 0x86726c, 1, -3.8 * s, -0.07, 2 * j - 4).scale.set(1, 0.4 + 0.2 * sin(j * 3 + i), 1.4);
    } else if (kind === "race") {
      box(g, 0xad704c, 7, 0.51, 11, 0, 0.35, 0);
      for (const side of sides)
        for (const z of [-5, 0, 5]) {
          rod(g, navy, 0.19, [side * 3.3, -0.6, z], [side * 3.3, 1.13, z]);
          ring(g, red, 0.38, 0.11, side * 3.55, 0.51, z).rotation.y = PI / 2;
        }
      for (let j = 0; j < 8; j++) box(g, j % 2 ? red : white, 5, 0.2, 1, 0, 3.25, j - 3.5);
      for (const side of sides)
        for (const z of [-3, 3]) rod(g, white, 0.064, [side * 2, 0.5, z], [side * 2, 3.2, z]);
      const tree = palm(i + 4);
      tree.position.set(s * 2.8, 0.5, 4);
      g.add(tree);
    } else {
      hull(g, i % 2 ? red : aqua, true).scale.set(1.8, 1.8, 1.8);
      rod(g, white, 0.055, [0, 0, 0], [0, 6, 0]);
      for (const side of sides) {
        const geo = new T.BufferGeometry().setFromPoints([
          new T.Vector3(0, 0.83, side * 0.1),
          new T.Vector3(0, 5.9, side * 0.1),
          new T.Vector3(0, 0.83, side * 3.55),
        ]);
        g.add(
          new T.Mesh(geo, new T.MeshBasicMaterial({ color: side === s ? white : i % 3 ? red : lime })),
        );
      }
      g.rotation.y = s * 0.73;
    }
    batch(g);
    g.children[0].castShadow = false;
    items.push(g);
  }
  return (d) => {
    items.forEach((g, i) => {
      const interval = kind === "race" ? 41 : 22;
      const start = interval * (0.55 + i);
      g.position.z =
        -start -
        Math.max(0, Math.ceil((d - start - 14) / (interval * items.length))) * interval * items.length;
      g.visible = -g.position.z - d < 135;
    });
  };
}

function follow(camera, x, d, height, back, aim) {
  camera.position.set(x, height, back - d);
  camera.lookAt(x, aim, -d - 6);
}

export function canoe({ scene, camera, note, finish, fx }) {
  const boat = group(scene);
  hull(boat, aqua, true);
  const rider = athlete(red);
  boat.add(rider);
  rider.position.y = 0.15;
  const paddle = group(boat);
  rod(paddle, navy, 0.023, [-1.27, 0, 0], [1.27, 0, 0]);
  for (const s of sides) {
    ball(paddle, lime, 1, s * 1.09, 0, 0).scale.set(0.29, 0.106, 0.026);
    box(paddle, white, 0.04, 0.094, 0.05, s * 0.92, 0, 0);
  }
  batch(paddle);
  const route = [-1, 2.8, -2.8, -4, 1.8, 4, -2.4, 1.3, 0].map((x, i) => [x, 14 + 19 * i]);
  const gates = course(scene, route, 1.91, 1);
  const banks = scenery(scene, "inlet");
  const foam = wake(scene, 0.32, 6, 1.53);
  let t = 0,
    x = 0,
    vx = 0,
    d = 0,
    speed = 0,
    next = 0,
    hits = 0,
    score = 0,
    last = -1,
    age = 1,
    chain = 0;
  const a = new T.Vector3(),
    b = new T.Vector3(),
    axis = new T.Vector3(1, 0, 0),
    dir = new T.Vector3();
  // A stroke has a catch, a pull and a recovery. Count distinct sensor
  // packets only, even if the game advances several ticks per frame.
  let seq,
    sampled = 0,
    blade = 0,
    caught = 0,
    recovering = false,
    pulling = false;
  let turn = 0,
    pullSamples = 0;
  return (dt, u) => {
    t += dt;
    age += dt;
    const p = u.pose;
    let stroke = u.press ? -1 : u.alt ? 1 : 0;
    let drill;
    if (!p || stroke || u.cancel) {
      blade = pullSamples = 0;
      recovering = pulling = false;
      seq = undefined;
      if (!p && !stroke && u.swing > 0.25) stroke = -last;
    } else if (p.seq !== seq) {
      if (seq !== undefined && t - sampled > 0.16) {
        blade = pullSamples = 0;
        recovering = true;
      }
      sampled = t;
      seq = p.seq;
      const tilt = abs(p.roll) >= 7 ? p.roll : p.yaw;
      const side = abs(tilt) >= 7 ? Math.sign(tilt) : 0;
      if (recovering && p.pitch < 4 && p.up > -0.6) recovering = pulling = false;
      if (blade && (t - caught > 0.85 || side === -blade || p.pitch < -4)) {
        blade = pullSamples = 0;
        recovering = true;
      }
      if (!recovering && !blade && side && (p.pitch >= 9 || p.up < -1.35)) {
        blade = side;
        caught = t;
      }
      if (blade) {
        pullSamples = p.forward < -1.05 ? pullSamples + 1 : 0;
        if (age > 0.25 && pullSamples >= 2 && t - caught >= 0.025) {
          stroke = blade;
          blade = pullSamples = 0;
          recovering = pulling = true;
        }
      }
      if (pulling && p.forward >= -0.35) pulling = false;
    }
    if (stroke && age > 0.22) {
      drill = stroke < 0 ? "left" : "right";
      const clean = last !== stroke || age > 1.2;
      chain = clean && age < 0.82 ? chain + 1 : 0;
      speed = Math.min(5.35, speed + (clean ? 0.94 : 0.33) + Math.min(chain, 6) * 0.065);
      // Alternating blades cancel yaw. Repeated strokes turn the bow.
      if (p) turn = clamp(turn * 0.62 - stroke * (clean ? 1.65 : 2.95), -4, 4);
      vx -= stroke * 0.47;
      if (chain > 0 && chain % 6 === 0) note("In rhythm", "bell");
      age = 0;
      last = stroke;
      fx("spray", x + stroke * 0.77, 0, -d, 0.5);
    }
    if (pulling && t - sampled < 0.08 && age < 0.24) {
      speed = Math.min(5.35, speed + dt * clamp(-p.forward, 0, 4));
    }
    turn *= Math.exp(-dt * 1.35);
    speed *= 1 - dt * 0.57;
    const flow = sin(0.125 * d + 0.4 * t);
    vx += ((p ? turn : 3.37 * u.x) + flow - vx) * dt * 4.2;
    x = clamp(x + vx * dt, -7, 7);
    d += speed * dt;
    if (next < route.length && d >= route[next][1]) {
      const error = abs(x - route[next++][0]);
      if (error < 1.91) {
        hits++;
        const points = error < 0.75 ? 150 : 100;
        score += points;
        note(points === 150 ? "Dead center +150" : "Gate +100", "bell");
      } else {
        speed *= 0.72;
        note("Outside the flags", "miss");
      }
    }
    if (next === route.length || t >= 75) {
      score += Math.round(Math.max(0, 75 - t) * hits);
      finish(score, hits + " of 9 gates · " + t.toFixed(1) + " s");
    }
    boat.position.set(x, 0.029 * sin(4 * t + d), -d);
    boat.rotation.set(0.017 * sin(t * 3), -0.15 * vx, -0.034 * vx);
    const side = blade || last;
    rider.userData.pose("paddle", (side < 0 ? 0 : 0.5) + (blade ? 0 : 0.5 * clamp(age / 0.47, 0, 1)));
    // Open both shoulders for a wide two-handed grip on the shaft.
    rider.userData.rightHand.parent.parent.rotation.y = 0.21;
    rider.userData.leftHand.parent.parent.rotation.y = -0.21;
    rider.userData.rightHand.getWorldPosition(a);
    rider.userData.leftHand.getWorldPosition(b);
    boat.worldToLocal(a);
    boat.worldToLocal(b);
    paddle.position.lerpVectors(a, b, 0.5);
    paddle.quaternion.setFromUnitVectors(axis, dir.subVectors(b, a).normalize());
    gates(d, t, next);
    banks(d);
    foam(x, 1 - d, t, speed / 5);
    follow(camera, x, d, 2.53, 6.5, 0.43);
    const hint = p
      ? blade
        ? (blade < 0 ? "Left" : "Right") + " blade · Pull toward you"
        : recovering
          ? "Lift to reset"
          : "Tilt and dip  ·  Current " + (flow > 0 ? "→" : "←")
      : d < 2
        ? "Alternate A / B"
        : (last < 0 ? "B" : "A") + " stroke  ·  Current " + (flow > 0 ? "→" : "←");
    return {
      drill,
      score,
      stat: hits + " / 9  ·  " + Math.max(0, Math.ceil(75 - t)) + " s",
      hint,
      meter: speed / 5.35,
    };
  };
}

export function wakeboard({ scene, camera, note, finish, fx }) {
  const tow = hull(scene, red);
  const rope = rod(scene, lime, 0.021, [0, 0, 0], [0, 1, 0]);
  const start = new T.Vector3(),
    end = new T.Vector3(),
    up = new T.Vector3(0, 1, 0),
    axis = new T.Vector3();
  const board = group(scene);
  const deck = group(board);
  ball(deck, lime, 1).scale.set(0.34, 0.064, 0.97);
  for (const s of sides) {
    ball(deck, navy, 1, 0, 0.046, s * 0.64).scale.set(0.246, 0.048, 0.29);
    box(deck, red, 0.14, 0.043, 0.44, 0, 0.084, s * 0.63);
    box(deck, navy, 0.34, 0.069, 0.22, 0, 0.07, s * 0.23);
  }
  batch(deck);
  const rider = athlete(aqua);
  board.add(rider);
  rider.position.y = 0.11;
  rider.userData.pose("guard", 0.37);
  const foam = wake(scene, 0.83, 24, 4);
  const wash = wake(scene, 0.25, 6, 1.75);
  const sails = scenery(scene, "sail");
  let d = 0,
    t = 0,
    x = 0,
    vx = 0,
    y = 0,
    vy = 0,
    air = 0,
    roll = 0,
    score = 0,
    landed = 0,
    combo = 0,
    spin = 0,
    delay = 0;
  const ridge = 2.83;
  let dip = 0,
    lift = 0,
    impulse = 0,
    sample,
    armed = true,
    catchTime = 0;
  let trim = 0,
    yaw = 0,
    turn = 1,
    spinTime = 0.69,
    twist = 0;
  return (dt, u) => {
    t += dt;
    d += dt * 10;
    delay -= dt;
    const p = u.pose;
    let drill;
    dip -= dt;
    lift -= dt;
    catchTime -= dt;
    if (!p || u.cancel) {
      dip = lift = catchTime = 0;
      armed = true;
    } else if (p.seq !== sample && y === 0 && delay <= 0) {
      // Require a separate loading movement before the lift. A single
      // acceleration spike or simply crossing a wake cannot trigger a jump.
      if (p.pitch < 5 && abs(p.up) < 0.8) armed = true;
      if (armed && dip > 0 && p.up > (u.practice ? 1 : 1.6)) {
        lift = u.practice ? 0.8 : 0.38;
        impulse = clamp(p.up, 1, 6);
        armed = false;
        dip = 0;
      } else if (armed && (p.pitch >= 9 || p.up < -1.35)) {
        dip = 0.68;
      }
    }
    if (p) sample = p.seq;
    vx += ((delay > 0 ? 0 : u.x * 7.8) - vx) * dt * (y > 0 ? 2 : 4.8);
    const prev = x;
    x = clamp(x + vx * dt, -6.4, 6.4);
    if (abs(x) === 6.4) vx = 0;
    if (y === 0 && delay <= 0 && abs(vx) > (u.practice ? 1 : 3)) {
      if (p && abs(u.x) > 0.2) drill = "carve";
      if (sides.some((s) => (prev - s * ridge) * (x - s * ridge) <= 0 && prev !== x))
        catchTime = p ? 0.21 : dt;
    }
    if (u.practice && p && catchTime > 0 && y === 0) {
      x = Math.sign(x) * ridge;
      catchTime = 0.21;
    }
    if (catchTime > 0 && (!p || lift > 0)) {
      vy = p ? 4 + abs(vx) * 0.24 + impulse * 0.48 : 4.2 + abs(vx) * 0.31;
      if (u.practice) vy = Math.max(vy, 7);
      fx("spray", x, 0, -d, 1.2);
      air = spin = catchTime = lift = dip = twist = 0;
      yaw = p?.yaw ?? 0;
      drill = "jump";
      note("Air!", "splash");
    }
    roll += (u.x * (y > 0 ? 0.94 : 0.41) - roll) * dt * 6;
    trim += ((p && y > 0 ? clamp(-p.pitch / 50, -0.7, 0.7) : 0) - trim) * dt * 9;
    if (y > 0 || vy > 0) {
      air += dt;
      if (p) {
        // Track short turns. Ignore slow changes and compass wraparound.
        twist = twist * Math.exp(-dt * 7) + (((p.yaw - yaw + 540) % 360) - 180);
        yaw = p.yaw;
      }
      if (!spin && (u.press || (!p && u.swing > 0.25) || (p && abs(twist) > 12))) {
        spin = dt;
        turn = p && twist < 0 ? -1 : 1;
        spinTime = p ? clamp(0.89 - abs(twist) * 0.012, 0.48, 0.75) : 0.69;
      } else if (spin) spin += dt;
      vy -= 10.4 * dt;
      y += vy * dt;
      const level =
        Math.max(abs(roll), abs(trim)) < (u.practice ? 0.48 : 0.31) && (!spin || spin >= spinTime);
      // Give a first-time rider time to straighten up before touchdown.
      if (u.practice && !level && vy < 0 && y < 0.38) {
        y = 0.38;
        vy = 0;
      }
      if (y <= 0) {
        y = vy = 0;
        if (level) {
          drill = "land";
          landed++;
          combo = Math.min(5, combo + 1);
          const points = (Math.round(air * 10) * 5 + (spin ? 120 : 0)) * combo;
          score += points;
          note((spin ? "360" : "Smooth") + " ×" + combo + "  +" + points, "bell");
        } else {
          note(spin && spin < spinTime ? "Late spin" : "Board tilted", "miss");
          delay = 1.16;
          combo = 0;
          vx = 0;
        }
        spin = 0;
        fx("spray", x, 0, -d, level ? 1 : 1.8);
      }
    }
    if (!u.practice && t >= 45) finish(score, landed + " clean landings");
    const offset = Math.sqrt(14 * 14 - x * x);
    tow.position.set(0, 0.048 * sin(4 * t), -d - offset);
    tow.rotation.x = 0.055 + 0.014 * sin(5 * t);
    board.position.set(x, y + 0.012 + 0.029 * sin(8 * t), -d);
    board.rotation.set(
      0.093 + vy * 0.05 + trim,
      turn * 2 * PI * T.MathUtils.smoothstep(spin, 0, spinTime) - 0.07 * vx,
      -roll,
    );
    rider.userData.pose("guard", 0.38);
    // Offset front and rear bindings along the board, keep the tow arm extended.
    const hips = rider.children[0];
    hips.position.y = dip > 0 ? 0.735 : 0.816;
    for (const [i, leg] of hips.children.slice(1).entries()) {
      leg.rotation.set(i ? 0.64 : 0.09, 0, 0);
      leg.children[0].rotation.x = -0.73;
      leg.children[0].children[0].rotation.set(0.73 - leg.rotation.x, i ? -0.91 : 0.91, 0);
    }
    rider.userData.rightHand.parent.parent.rotation.set(1.17, 0.16, 0.08);
    rider.userData.rightHand.parent.rotation.x = 0.53;
    rider.userData.leftHand.parent.parent.rotation.z = 0.62 + abs(roll);

    rider.userData.rightHand.getWorldPosition(start);
    end.set(0, 0.73, tow.position.z + 2);
    rope.position.lerpVectors(start, end, 0.5);
    rope.scale.y = axis.subVectors(end, start).length();
    rope.quaternion.setFromUnitVectors(up, axis.normalize());
    foam(0, tow.position.z + 1.7, t);
    wash(x, 0.35 - d, t, y > 0 ? 0 : 1);
    sails(d);
    follow(camera, x * 0.76, d, 3.07 + y * 0.42, 6.32, 1.22 + y * 0.55);
    // Semi-implicit gravity lowers the effective launch speed by half a tick.
    const v = vy - 5.2 * dt;
    const remaining = (v + Math.sqrt(v * v + 20.8 * y)) / 10.4;
    const hint =
      y > 0
        ? remaining >= 0.75 && !spin
          ? p
            ? "Twist to spin · Level to land"
            : "A to spin"
          : "Level to land"
        : delay > 0
          ? "Recovering…"
          : p
            ? lift > 0
              ? "Cross the wake"
              : dip > 0
                ? "Lift at the wake"
                : "Carve · Dip then lift at the wake"
            : "Carve across the white wake";
    return {
      drill,
      score,
      stat: Math.max(0, Math.ceil(45 - t)) + " s  ·  ×" + Math.max(1, combo),
      hint,
      meter: 0.5 + roll * 0.5,
      target: 0.5,
    };
  };
}

export function powerboat({ scene, camera, note, finish, fx }) {
  const boat = hull(scene, aqua);
  const route = [0, 9, -5, -12, 6, 12, -6, 3, 15, -5, -14, 6, 13, -7, 3, 0].map((x, i) => [
    x,
    31 + 44 * i,
  ]);
  const gates = course(scene, route, 4.3, 1.7);
  const docks = scenery(scene, "race");
  const wash = wake(scene, 1, 17, 3.77);
  const spray = wake(scene, 0.32, 11, 1.21);
  // One moving strip of breaking foam marks each wave between the gates.
  const crest = group(scene);
  for (let i = -20; i <= 20; i++) {
    ball(crest, aqua, 1, i, -0.29, 0).scale.set(1.3, 0.62, 1.25);
    ball(crest, white, 1, i, 0.26, 0.24 * sin(i)).scale.set(0.83, 0.13 + 0.04 * sin(i * 4), 0.5);
  }
  batch(crest);
  let wave = 53,
    pull = 0,
    pulling = false,
    height = 0,
    rise = 0,
    move,
    held = 0;
  let d = 0,
    x = 0,
    vx = 0,
    t = 0,
    speed = 0,
    next = 0,
    score = 0,
    hits = 0,
    burst = 0,
    throttle = 0;
  return (dt, u) => {
    t += dt;
    burst -= dt;
    if (u.swing > 0.25) throttle = 1.28;
    throttle -= dt;
    const pitch = u.pose?.pitch ?? 0;
    const back = pitch < -6;
    const gas = u.a || throttle > 0 || (!u.pose && u.y < -0.48) ? 1 : clamp((pitch - 2) / 13, 0, 1);
    const action = !u.pose
      ? undefined
      : back
        ? "brake"
        : abs(u.x) > 0.22
          ? "turn"
          : gas > 0.2
            ? "gas"
            : undefined;
    held = action === move ? held + dt : 0;
    move = action;
    if (back && !pulling && wave - d < speed * 0.68 && speed > 9) pull = 0.93;
    pulling = back;
    pull = Math.max(0, pull - dt);
    const braking = u.b || (u.pose ? back && !pull : u.y > 0.65);
    const drive = braking ? 0 : gas;
    // At speed the stern keeps sliding after the wheel straightens. A
    // raised hull carries momentum until its propeller meets water again.
    if (!height) speed += dt * (drive * 21 - speed) * (braking ? 2.3 : drive ? 0.92 : 0.47);
    const grip = clamp((23 - speed) / 11, 0.41, 1);
    if (!height) vx += (u.x * 10 * grip - vx) * dt * (1.1 + grip * 3.6);
    x = clamp(x + vx * dt, -19, 19);
    d += speed * dt;
    crest.visible = !!u.pose && wave - d < 115;
    crest.position.set(0, 0.062 * sin(5 * t), -wave);
    if (d >= wave) {
      wave += 132;
      if (u.pose) {
        rise = pull > 0 && !u.b ? 4.2 : 1.6;
        pull = 0;
        fx("spray", x, 0, -d, 1.4);
      }
    }
    if (rise || height) {
      height += rise * dt;
      rise -= 9.81 * dt;
      if (height <= 0) {
        const jump = rise < -3;
        height = rise = 0;
        fx("spray", x, 0, -d, 1.8);
        if (jump && abs(u.x) < 0.34 && abs(pitch) < 7) {
          score += 75;
          note("Soft landing +75", "bell");
        } else if (jump) {
          speed *= 0.67;
          note("Rough landing", "miss");
        }
      }
    }
    if (next < route.length && d >= route[next][1]) {
      const error = abs(x - route[next++][0]);
      if (error < 4.3) {
        hits++;
        const points = 100 + Math.round(speed * 3) + (error < 1.6 ? 50 : 0);
        score += points;
        note("Gate +" + points, "bell");
      } else {
        note("Missed gate", "miss");
        speed *= 0.61;
        fx("spray", x, 0, -d, 1.7);
      }
    }
    if (next === route.length || t >= 55) {
      score += Math.round(Math.max(0, 55 - t) * 20);
      finish(score, hits + " of 16 gates · " + t.toFixed(1) + " s");
    }
    boat.position.set(x, height + 0.04 * sin(0.69 * d), -d);
    boat.rotation.set(
      rise * 0.068 + speed * 0.004 + 0.024 * sin(0.58 * d),
      -Math.atan2(vx, Math.max(5, speed)) * 0.67,
      height ? -0.5 * u.x : -0.038 * vx,
    );
    if (!height && burst <= 0 && dt && speed > 9) {
      burst = 0.135;
      for (const s of sides) fx("spray", x + s - 0.1 * vx, 0.04, 1.48 - d, 0.66);
    }
    wash(x, 1.17 - d, t, speed / 21);
    spray(x, 1.89 - d, t, speed / 21);
    gates(d, t, next);
    docks(d);
    follow(camera, x, d, 4.34, 9.67, 0.97);
    const delta = (route[next]?.[0] ?? 0) - x;
    const distance = (route[next]?.[1] ?? d) - d;
    const turn = (route[next + 1]?.[0] ?? x) - x;
    // Give the driver a corner warning while still lined up for the preceding gate.
    const ahead = abs(delta) < 3 && abs(turn) > 9 && distance < speed * 0.75;
    const direction = (ahead ? turn : delta) < 0 ? "←" : "→";
    const tight =
      abs(delta) > 3 && (abs(delta) - 2) / (10 * grip) + 0.55 > distance / Math.max(1, speed);
    const slow = u.pose ? "Pull back to brake" : "Release A or brake B";
    let hint = u.pose ? "Tip forward for speed · Roll to steer" : "A  •  Full throttle";
    if (ahead && speed > 12) hint = slow + "  ·  Next " + direction;
    else if (abs(delta) >= 3)
      hint = direction + (speed > 14 || (speed > 10 && tight) ? "  " + slow : "  Steer through gate");
    if (height > 0.15) hint = "Level the phone to land";
    else if (u.pose && wave - d < speed * 0.68 && speed > 9)
      hint = pull ? "Bow up" : "Pull back to lift the bow";
    return {
      drill: held >= 0.1 ? action : undefined,
      score,
      stat: Math.round(speed * 3.6) + " km/h  ·  " + Math.max(0, Math.ceil(55 - t)) + " s",
      hint,
      meter: speed / 21,
    };
  };
}
