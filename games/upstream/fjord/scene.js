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
  scene.fog = new T.FogExp2(0xc7e5ff, 0.0068);
  scene.add(new T.HemisphereLight(0xfffaff, 0xa5bdff, 1.7));
  const sun = new T.DirectionalLight(0xffedcc, 2.1);
  sun.position.set(100, 150, -30);
  scene.add(sun);
  const cube = new T.BoxGeometry(),
    ball = new T.SphereGeometry(1, 16, 12),
    cone = new T.ConeGeometry(1, 1, 7);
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
    mint = 0x11ef98;
  const boxes = [],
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
    scene.add(m);
  }
  // Two-unit longitudinal samples, with extra vertices along the race line.
  const positions = [],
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
          ? 0x96dcff
          : dist === 6
            ? 0x64bde9
            : dist > 64
              ? 0xaec3df
              : 0xf6faff,
      );
      c.multiplyScalar(0.95 + 0.045 * Math.sin(x * 0.9 + s * 0.6));
      positions.push(x, y, -s);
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
  ground.setIndex(indices);
  ground.computeVertexNormals();
  scene.add(
    new T.Mesh(ground, new T.MeshLambertMaterial({ vertexColors: true })),
  );
  function pine(x, s, h) {
    const y = course.height(x, s);
    staticShape(boxes, 0x463947, x, y, -s, 0.08 * h, 0.88 * h, 0.08 * h);
    for (let i = 0; i < 3; i++) {
      const w = h * (0.26 - i * 0.05),
        at = y + h * (0.39 + 0.205 * i);
      staticShape(trees, 0x125264, x, at, -s, w, h * 0.53, w);
      staticShape(
        trees,
        0xe4f6ff,
        x,
        at + h * 0.065,
        -s,
        w * 0.89,
        h * 0.48,
        w * 0.89,
      );
    }
  }
  for (let i = 0; i < 380; i++) {
    const s = (i * 37) % 1050,
      x = (i % 2 ? -1 : 1) * (64 + Math.sin(i * 7) * 10);
    pine(x, s, 10 + Math.cos(i) * 5);
  }
  for (const { type, x, s, r, h } of course.obstacles) {
    const y = course.height(x, s);
    if (type === "pine") pine(x, s, h);
    else if (type === "cabin") {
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
  mesh(scene, cube, 0x198eb6, 0, -1, -1250, 650, 2, 440);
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
  function skier(color) {
    const root = new T.Group();
    scene.add(root);
    const jacket = mesh(root, ball, color, 0, 0.95, 0, 0.47, 0.59, 0.44);
    mesh(root, ball, blue, 0, 1.63, -0.18, 0.52, 0.51, 0.52);
    mesh(root, ball, color, 0, 1.83, -0.18, 0.55, 0.44, 0.55);
    mesh(root, ball, white, 0, 2.28, -0.18, 0.17, 0.17, 0.17);
    mesh(root, ball, white, 0, 1.18, 0, 0.49, 0.13, 0.46);
    mesh(root, cube, 0xffdc56, 0.11, 1.16, 0.58, 0.24, 0.12, 0.73).rotation.y =
      0.3;
    for (const i of [-1, 1]) {
      mesh(root, cube, blue, i * 0.225, 0.34, 0, 0.265, 0.55, 0.33).rotation.x =
        0.32;
      mesh(root, cube, color, i * 0.235, 0.08, 0.08, 0.228, 0.13, 2.5);
      mesh(root, cube, blue, i * 0.235, 0.148, 1.12, 0.23, 0.04, 0.19);
      mesh(
        root,
        ball,
        color,
        i * 0.5,
        0.91,
        0.18,
        0.17,
        0.41,
        0.18,
      ).rotation.x = -0.83;
      mesh(root, ball, blue, i * 0.51, 0.68, 0.47, 0.17, 0.18, 0.17);
      mesh(
        root,
        cube,
        blue,
        i * 0.51,
        0.51,
        0.82,
        0.043,
        0.055,
        1.32,
      ).rotation.x = 0.36;
    }
    const shadow = mesh(scene, ball, 0x7199bc, 0, 0, 0, 0.66, 0.035, 1.34);
    return { root, jacket, shadow };
  }
  const models = [skier(0xff4b29), skier(0x05ceac)];
  const resize = () => renderer.setSize(innerWidth, innerHeight);
  resize();
  addEventListener("resize", resize);
  return (race, title) => {
    update.forEach((f) => f(race.time));
    fruit.forEach((m, i) => {
      const f = race.fruit?.[i];
      m.visible = !!f;
      if (f) m.position.set(f.x, f.y, -f.s);
    });
    models.forEach(({ root, shadow, jacket }, i) => {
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
      jacket.rotation.x = -0.22;
      shadow.visible = r.s < course.length;
      shadow.position.set(r.x, course.height(r.x, r.s) + 0.04, -r.s);
      shadow.rotation.x = Math.atan(
        course.height(r.x, r.s + 1) - course.height(r.x, r.s),
      );
    });
    const width = innerWidth / race.riders.length;
    camera.aspect = width / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setScissorTest(true);
    race.riders.forEach((r, i) => {
      const s = Math.min(course.length - 10, r.s),
        grade = (course.height(r.x, s + 9) - course.height(r.x, s)) / 9;
      const back = title ? 4 : 7;
      camera.position.set(
        r.x - (title ? 3 : 0),
        r.y + (title ? 3.55 : 5.5) - grade * back,
        -r.s + back,
      );
      camera.lookAt(
        r.x - (title ? 1.4 : 0),
        r.y + (title ? 1.6 : 3.15) + grade * 4,
        -r.s - 4,
      );
      renderer.setViewport(i * width, 0, width, innerHeight);
      renderer.setScissor(i * width, 0, width, innerHeight);
      renderer.render(scene, camera);
    });
  };
}
