import { snow, alpine } from "./light.ts";
import { skier } from "./skier.ts";
import { powder } from "./powder.ts";
import { ridge } from "./ridge.ts";
import { gold } from "./crown.ts";
import * as T from "three";
import { armAngle, buoyOffset } from "./src/rush/sections.js";
import { PICNIC_FRUIT_RADIUS } from "./src/diorama-scale.js";

export function makeScene(course) {
  const renderer = new T.WebGLRenderer({
    canvas: document.querySelector("canvas"),
    alpha: true,
    antialias: true,
  });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(65, 1, 0.1, 650);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const gates = course.sections.filter((o) => o.kind === "gate");
  const nearest = (s) => gates.find((g) => Math.abs(g.s - s) <= 10);
  const horizon = ridge(scene),
    spray = powder(scene);
  const targets = [];
  const cube = new T.BoxGeometry(),
    ball = new T.SphereGeometry(1, 16, 12),
    cone = new T.ConeGeometry(1, 1, 22, 2);
  const tip = cone.attributes.position;
  for (let j = 0; j < tip.count; j++) {
    const t = Math.atan2(tip.getZ(j), tip.getX(j));
    const scale = 0.84 + 0.16 * Math.cos(t * 11) + 0.11 * Math.sin(t * 5);
    tip.setXYZ(
      j,
      tip.getX(j) * scale,
      tip.getY(j) + (0.5 - tip.getY(j)) * 0.1 * Math.cos(t * 11),
      tip.getZ(j) * scale,
    );
  }
  cone.computeVertexNormals();
  const materials = new Map();
  function mesh(parent, geometry, color, x, y, z, w, h, d) {
    if (!materials.has(color))
      materials.set(
        color,
        new T.MeshLambertMaterial({ color, flatShading: true }),
      );
    const m = new T.Mesh(geometry, materials.get(color));
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  const blue = 0x14284c,
    white = 0xffffff,
    red = 0xf84334,
    mint = 0x16dbb7;
  const boulders = [],
    boxes = [],
    trees = [];
  function staticShape(list, color, x, y, z, w, h, d, tilt = 0) {
    const m = new T.Object3D();
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    m.rotation.x = tilt;
    m.updateMatrix();
    list.push([m.matrix, color]);
  }
  function batch(list, geometry) {
    const m = new T.InstancedMesh(
      geometry,
      new T.MeshLambertMaterial({ flatShading: true }),
      list.length,
    );
    list.forEach(([matrix, color], i) => {
      m.setMatrixAt(i, matrix);
      m.setColorAt(i, new T.Color(color));
    });
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
  }
  // Two-unit longitudinal samples, with extra vertices along the race line.
  const uv = [],
    gateUV = [],
    positions = [],
    colors = [],
    indices = [];
  const xs = [
    -110,
    -95,
    -80,
    -70,
    ...Array.from({ length: 61 }, (_, i) => (i - 30) * 2),
    70,
    80,
    95,
    110,
  ];
  const n = xs.length;
  for (let s = -16; s <= 1050; s += 2) {
    const center = course.line(s);
    for (let i = 0; i < n; i++) {
      const x = xs[i] + center,
        y = course.height(x, s),
        k = positions.length / 3;
      const dist = Math.abs(xs[i]);
      const c = new T.Color(
        dist < 6
          ? 0xace1fb
          : dist === 6
            ? 0x3c97d6
            : dist > 64
              ? 0xaec3df
              : 0xf6faff,
      );
      c.multiplyScalar(0.95 + 0.045 * Math.sin(x * 0.9 + s * 0.6));
      positions.push(x, y, -s);
      uv.push(xs[i] / 12, s / 12);
      const g = nearest(s);
      gateUV.push(
        g ? T.MathUtils.clamp(0.5 + (x - g.x) / (g.width * 2.8), 0, 1) : 0.5,
        g ? 0.5 + (s - g.s) / 20 : 0,
      );

      colors.push(c.r, c.g, c.b);
      if (i && k >= n) indices.push(k - n - 1, k - n, k, k - n - 1, k, k - 1);
    }
    if (s % 12 === 0 && s > 0) {
      for (const side of [-1, 1]) {
        const x = center + side * 6;
        staticShape(
          boxes,
          0x288cd2,
          x,
          course.height(x, s) + 0.05,
          -s,
          0.23,
          0.12,
          2.8,
          Math.atan(course.height(x, s + 1) - course.height(x, s)),
        );
      }
    }
  }
  const ground = new T.BufferGeometry();
  ground.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  ground.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  ground.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  ground.setAttribute("gateUV", new T.Float32BufferAttribute(gateUV, 2));
  ground.setIndex(indices);
  ground.computeVertexNormals();
  const snowfield = new T.Mesh(ground, snow());
  snowfield.receiveShadow = true;
  scene.add(snowfield);
  function pine(x, s, h) {
    const y = course.height(x, s);
    staticShape(boxes, 0x463947, x, y, -s, 0.08 * h, 0.88 * h, 0.08 * h);
    for (let i = 0; i < 3; i++) {
      const w = h * (0.28 - i * 0.055),
        at = y + h * (0.39 + 0.205 * i);
      staticShape(trees, 0x143d50, x, at, -s, w, h * 0.53, w);
      staticShape(
        trees,
        0xe4f6ff,
        x,
        at + h * 0.065,
        -s,
        w * 0.82,
        h * 0.43,
        w * 0.82,
      );
    }
  }
  for (let i = 0; i < 488; i++) {
    const s = (i * 37) % 1050,
      x = (i % 2 ? -1 : 1) * (44 + Math.sin(i * 7) * 17);
    pine(x, s, 13 + Math.cos(i) * 7);
  }
  for (const { type, x, s, r, h } of course.obstacles) {
    const y = course.height(x, s);
    if (type === "pine") pine(x, s, h);
    else if (type === "flask" || type === "mug") {
      const tall = type === "flask",
        c = tall ? 0xe74628 : 0x21335f;
      mesh(
        scene,
        new T.CylinderGeometry(r * 0.87, r, h * 1.3, 18),
        c,
        x,
        y + h * 0.22,
        -s,
        1,
        1,
        1,
      );
      mesh(
        scene,
        new T.CylinderGeometry(r * 0.92, r * 0.92, h * 0.16, 18),
        white,
        x,
        y + h * 0.91,
        -s,
        1,
        1,
        1,
      );
      if (tall)
        mesh(
          scene,
          new T.CylinderGeometry(r * 0.61, r * 0.61, h * 0.13, 18),
          blue,
          x,
          y + h,
          -s,
          1,
          1,
          1,
        );
      else
        mesh(
          scene,
          new T.TorusGeometry(0.56, 0.12, 7, 16),
          c,
          x + r,
          y + h * 0.53,
          -s,
          1,
          1,
          1,
        );
    } else if (type === "rock") {
      staticShape(boulders, 0x64749b, x, y, -s, r, h, r);
      staticShape(
        boulders,
        0xe3f5ff,
        x,
        y + 0.32 * h,
        -s,
        0.85 * r,
        0.76 * h,
        0.85 * r,
      );
    } else if (type === "cabin") {
      for (const side of [-1, 1]) {
        staticShape(
          boxes,
          0x46283a,
          x,
          y + h * 0.91,
          -s + side * r * 0.6,
          2.47 * r,
          0.6,
          r * 1.53,
          side * 0.49,
        );
        staticShape(
          boxes,
          white,
          x,
          y + h * 0.91 + 0.41,
          -s + side * r * 0.6,
          2.51 * r,
          0.39,
          r * 1.55,
          side * 0.49,
        );
      }
      staticShape(boxes, 0x541c2a, x - r * 0.59, y + h, -s, 0.8, 3, 0.8);

      staticShape(boxes, 0xa93934, x, y, -s, r * 2, h * 1.65, r * 2);
      staticShape(
        boxes,
        white,
        x,
        y + h * 0.85,
        -s,
        r * 2.2,
        h * 0.22,
        r * 2.2,
      );
      for (const side of [-1, 1])
        staticShape(
          boxes,
          0xffca55,
          x + side * r * 0.55,
          y + h * 0.43,
          -s + r,
          1.4,
          1.5,
          0.2,
        );
    } else
      staticShape(
        boxes,
        type === "rock" ? 0x657192 : 0xc45732,
        x,
        y,
        -s,
        r * 2,
        h * 2,
        r * 2,
      );
  }
  for (const deck of course.decks) {
    for (const o of [deck, deck.ramp].filter(Boolean)) {
      for (let i = 0; i < o.length; i++) {
        const diff = o.levels[i + 1] - o.levels[i];
        staticShape(
          boxes,
          o.rail ? 0xffae2b : 0x995e46,
          o.x,
          o.levels[i] + diff / 2 - 0.14,
          -o.s - i - 0.5,
          o.width,
          0.28,
          Math.hypot(1, diff),
          Math.atan(diff),
        );
      }
    }
  }
  const update = [];
  for (const o of course.sections) {
    const { kind, x, s, width } = o,
      y = course.height(x, s);
    if (kind === "gate") {
      const tx = gold(o, gates.indexOf(o));
      const target = new T.Group();
      scene.add(target);
      targets.push(target);
      target.position.set(tx, course.height(tx, s) + 2, -s + 0.65);
      const ring = new T.Mesh(
        new T.TorusGeometry(1.5, 0.137, 8, 48),
        new T.MeshBasicMaterial({ color: 0xffb316 }),
      );
      target.add(ring);
      for (const sign of [-1, 1]) {
        mesh(
          target,
          cube,
          0xffbf10,
          sign * 0.31,
          0,
          0,
          0.72,
          0.22,
          0.17,
        ).rotation.z = -sign * 0.67;
        staticShape(
          boxes,
          blue,
          x + sign * (width + 0.96),
          y + 1.45,
          -s,
          1.55,
          3,
          1,
        );
        for (let i = 0; i < 3; i++)
          staticShape(
            boxes,
            white,
            x + sign * (width + 0.96),
            y + 0.65 + i * 0.73,
            -s + 0.53,
            1.1,
            0.21,
            0.04,
          );
      }

      for (const side of [-1, 1]) {
        staticShape(boxes, blue, x + side * width, y + 1, -s, 0.3, 9, 0.32);
        staticShape(
          boxes,
          mint,
          x + side * width,
          y + 3.8,
          -s,
          0.52,
          3.5,
          0.52,
        );
      }
      staticShape(boxes, mint, x, y + 5.3, -s, width * 2 + 1, 0.88, 0.58);
      for (let i = -1; i <= 1; i++)
        for (let side of [-1, 1])
          mesh(
            scene,
            cube,
            blue,
            x + i * 1.5 + 0.21 * side,
            y + 5.3,
            -s + 0.32,
            0.6,
            0.19,
            0.08,
          ).rotation.z = -side * 0.6;
    } else if (kind === "spinner") {
      staticShape(boxes, red, x, y, -s, 2, 5, 2);
      const bar = mesh(
        scene,
        cube,
        0xff7427,
        x,
        y + 0.8,
        -s,
        width * 2,
        0.8,
        0.9,
      );
      update.push((t) => {
        const a = armAngle(o, t);
        bar.rotation.set(Math.atan(course.height(x, s + 1) - y), a, 0);
      });
    } else {
      for (const side of [-1, 1]) {
        const buoy = mesh(scene, ball, red, x, y, -s, 1.32, 2, 1.32);
        update.push((t) => {
          const at = x + side * width + buoyOffset(o, t);
          buoy.position.set(at, course.height(at, s) + 1, -s);
        });
      }
    }
  }
  batch(trees, cone);
  batch(boulders, new T.DodecahedronGeometry(1));

  for (let x = -90; x <= 90; x++) {
    const end = course.iceEdge(x);
    staticShape(
      boxes,
      0x70d0ed,
      x,
      -0.4,
      -(1050 + end) / 2,
      1.01,
      1.18,
      end - 1050,
    );
  }
  batch(boxes, cube);
  const fruit = Array.from({ length: 14 }, () =>
    mesh(scene, ball, 0xff8024, 0, 0, 0, ...Array(3).fill(PICNIC_FRUIT_RADIUS)),
  );
  const models = [skier(scene, 0xff4321), skier(scene, 0x00d6aa)];
  const lighting = alpine(
    scene,
    models.map((m) => m.root),
  );
  const resize = () => {
    renderer.setPixelRatio(
      Math.min(
        devicePixelRatio,
        1.5,
        Math.sqrt(2304000 / (innerWidth * innerHeight)),
      ),
    );
    renderer.setSize(innerWidth, innerHeight);
  };
  resize();
  addEventListener("resize", resize);
  let lastTime = 0;
  const follow = [0, 0];
  const draw = (race, title, crown = false) => {
    const dt = race.time - lastTime;
    lastTime = race.time;

    targets.forEach((t) => (t.visible = crown));
    spray(race.time, race.riders);
    update.forEach((f) => f(race.time));
    fruit.forEach((m, i) => {
      const f = race.fruit?.[i];
      m.visible = !!f;
      if (f) m.position.set(f.x, f.y, -f.s);
    });
    models.forEach(({ root, shadow, pose }, i) => {
      const r = race.riders[i];
      root.visible = shadow.visible = !!r;
      if (!r) return;
      root.position.set(r.x, r.y + (r.fall ? 0.75 : 0), -r.s);
      root.rotation.set(
        r.fall ? (r.spin * Math.PI) / 180 : r.tilt,
        -r.yaw,
        r.roll - r.lean * 0.23,
        "YXZ",
      );
      pose(r.lean, r.air, r.v, r.load);
      const g = nearest(r.s);
      lighting.origins[i].set(
        (g ? g.x : r.x) - 6,
        course.height(r.x, r.s) + 0.25,
        g ? -g.s - 10 : -r.s,
      );

      shadow.visible = r.s < course.length;
      shadow.position.set(r.x, course.height(r.x, r.s) + 0.04, -r.s);
      shadow.rotation.x =
        -Math.PI / 2 +
        Math.atan(course.height(r.x, r.s + 1) - course.height(r.x, r.s));
    });
    const width = innerWidth / race.riders.length;
    camera.aspect = width / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setScissorTest(true);
    race.riders.forEach((r, i) => {
      const s = Math.min(course.length - 10, r.s),
        grade = (course.height(r.x, s + 9) - course.height(r.x, s)) / 9;
      const back = title ? 3.55 : 6.3;
      const goal = Math.atan(grade);
      follow[i] =
        dt <= 0 || dt > 0.3 ? goal : T.MathUtils.damp(follow[i], goal, 5, dt);
      const slope = Math.tan(follow[i]);
      const focusY = r.y - Math.min(2, r.air * 0.47);
      horizon(r.x, r.y, r.s, race.time);
      lighting.view(r.x, r.y, r.s);

      camera.position.set(
        r.x - (title ? 3 : 0),
        focusY + (title ? 2.58 : 3.99) - slope * back,
        -r.s + back,
      );
      camera.lookAt(
        r.x - (title ? 2.96 : 0),
        focusY + (title ? 1.79 : 2.46) + slope * 4,
        -r.s - 4,
      );
      renderer.setViewport(i * width, 0, width, innerHeight);
      renderer.setScissor(i * width, 0, width, innerHeight);
      renderer.render(scene, camera);
    });
  };
  draw.loading = lighting.loading;
  return draw;
}
