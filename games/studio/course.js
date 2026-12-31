import * as T from "three";
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const tau = Math.PI * 2;
const paint = [
  "#ff5835",
  "#35ddf6",
  "#ffaa21",
  "#ad7aff",
  "#31d899",
  "#fb659c",
];
const dark = 0x1e2236,
  white = 0xfff9dc;
const themes = {
  rally: [0x7bd5f2, 0xfff3be, 0x657187, 0x95c65c, 0xffbd2d],
  timber: [0x78aabb, 0xffdb94, 0xb96a43, 0x818c43, 0xffc03b],
  terrace: [0x817fe9, 0xffbc9b, 0x9f8797, 0x5da3be, 0xff4398],
  pass: [0x69adbc, 0xffe4b3, 0x87776c, 0x56877e, 0xffcb45],
};
export function course({ game, scene, camera, players, inputs, hud, end, fx }) {
  const kart = game === "rally",
    skate = game === "terrace",
    wall = game === "pass",
    bike = game === "timber";
  const [sky, haze, asphalt, grass, gold] = themes[game];
  const width = kart ? 7 : wall ? 3.7 : 5,
    length = kart ? 792 : skate ? 920 : wall ? 1380 : 1200;
  const finish = kart ? length * 2 : length;
  const cx = (s) =>
    kart
      ? 12 * Math.sin((tau * 6 * s) / length) +
        13 * Math.sin((tau * 2 * s) / length)
      : Math.sin(s * 0.043) * (wall ? 9 : 6) + Math.sin(s * 0.017) * 12;
  const cy = (s) =>
    Math.sin(kart ? (tau * 5 * s) / length : s * 0.037) * 1.6 -
    s * (bike ? 0.19 : wall ? 0.1 : skate ? 0.025 : 0);
  const yaw = (s) => -Math.atan((cx(s + 1) - cx(s - 1)) / 2);
  const pitch = (s) => Math.atan((cy(s + 1) - cy(s - 1)) / 2);
  let seed = 1277;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  scene.background = new T.Color(haze);
  scene.fog = new T.FogExp2(haze, wall ? 0.009 : 0.012);
  scene.add(new T.HemisphereLight(0xfff8e9, 0x937599, 1.85));
  const sun = new T.DirectionalLight(0xffdfaf, 2.2);
  sun.position.set(-35, 50, 24);
  scene.add(sun);
  const dome = new T.Mesh(
    new T.SphereGeometry(320, 32, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        top: { value: new T.Color(sky) },
        bottom: { value: new T.Color(haze) },
      },
      vertexShader:
        "varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `uniform vec3 top,bottom;varying vec3 v;void main(){vec3 d=normalize(v);float h=clamp(d.y*2.1,0.,1.);float a=length(d-normalize(vec3(.36,.18,-1.)));gl_FragColor=vec4(mix(bottom,top,h)+vec3(1.,.64,.29)*(.035/max(.025,a)+1.-smoothstep(.06,.062,a)),1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  scene.add(dome);
  const box = new T.BoxGeometry(),
    ball = new T.SphereGeometry(0.5, 10, 8),
    cone = new T.ConeGeometry(0.5, 1, 7),
    tube = new T.CylinderGeometry(0.5, 0.5, 1, 10),
    ring = new T.TorusGeometry(0.42, 0.08, 6, 18);
  const mats = new Map(),
    batches = new Map();
  function mesh(group, g, c, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    if (!mats.has(c))
      mats.set(c, new T.MeshLambertMaterial({ color: c, flatShading: true }));
    const m = new T.Mesh(g, mats.get(c));
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    m.rotation.set(rx, ry, rz);
    if (group) group.add(m);
    else {
      const key = g.id + "-" + c + "-" + Math.floor(-z / 180);
      if (!batches.has(key)) batches.set(key, []);
      m.updateMatrix();
      batches.get(key).push(m);
    }
    return m;
  }
  function beam(gr, c, a, b, r) {
    const dir = b.clone().sub(a),
      v = a.clone().lerp(b, 0.5);
    const m = mesh(gr, tube, c, v.x, v.y, v.z, r, dir.length(), r);
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize());
    return m;
  }
  const V = (...a) => new T.Vector3(...a);
  function band(l, r, y, color, drop = 0) {
    const pts = [],
      ix = [];
    for (let s = -30; s <= finish + 200; s += 1) {
      const i = pts.length / 3;
      pts.push(cx(s) + l, cy(s) + y, -s, cx(s) + r, cy(s) + y - drop, -s);
      if (i) ix.push(i - 2, i - 1, i, i, i - 1, i + 1);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
    g.setIndex(ix);
    g.computeVertexNormals();
    scene.add(
      new T.Mesh(g, new T.MeshLambertMaterial({ color, side: T.DoubleSide })),
    );
  }
  band(-width, width, 0, asphalt);
  for (const sign of [-1, 1]) {
    const a = sign * width;
    band(a, a + sign * 0.26, 0.015, wall ? 0xe4c797 : white);
    band(
      a + sign * 0.25,
      a + sign * (wall ? 0.3 : 50),
      -0.06,
      grass,
      wall ? 16 : skate ? 3 : -2,
    );
    if (kart || skate) band(a * 0.75, a * 0.75 + 0.08, 0.02, white);
  }
  const items = [];
  for (let s = -15; s < finish + 150; s += 3) {
    const x = cx(s),
      y = cy(s),
      z = -s;
    for (const side of [-1, 1]) {
      const edge = x + side * (width + 0.36),
        tree = x + side * (width + 2 + rand() * 16),
        h = 3 + rand() * 8;
      if (wall) {
        mesh(
          null,
          box,
          0x766966,
          edge,
          y + 0.33,
          z,
          0.65,
          0.85,
          3.35,
          pitch(s),
          yaw(s),
        );
        mesh(
          null,
          box,
          0xc9aa85,
          edge,
          y + 0.92,
          z,
          0.75,
          0.45,
          1.45,
          0,
          yaw(s),
        );
        if (s % 99 === 0) {
          const base = edge + side * 2.7;
          mesh(null, box, 0x6b5350, base, y - 1, z, 5, 13, 5);
          mesh(null, box, 0xf4b675, base, y + 6, z, 5.3, 2, 5.3);
          for (let n = -1; n <= 1; n++)
            mesh(
              null,
              box,
              0x412e3b,
              base + n * 1.6,
              y + 6,
              z + 2.68,
              0.78,
              1.45,
              0.1,
            );
          mesh(null, cone, 0x194253, base, y + 8, z, 8.5, 2.6, 8.5, 0, 0.28);
          mesh(null, tube, 0xffb63b, base, y + 9, z, 0.29, 1.6, 0.29);
        }
        if (s % 15 === 0)
          mesh(
            null,
            cone,
            rand() > 0.5 ? 0x346579 : 0x538189,
            tree + side * 35,
            y - 19,
            z,
            57,
            24 + rand() * 59,
            61,
          );
        if (s % 60 === 0) {
          mesh(null, box, 0x654332, edge, y + 2, z, 0.14, 4, 0.14);
          mesh(
            null,
            box,
            0xcc3c28,
            edge + side * 0.6,
            y + 3.5,
            z,
            1.2,
            0.9,
            0.08,
          );
        }
      } else if (skate) {
        if (side < 0) {
          if (s % 9 === 0) {
            mesh(null, box, 0xfec483, tree, y + h * 2, z, 6.8, 0.25, 6);
            mesh(null, box, 0x4c4a69, tree, y + h * 2 + 0.5, z, 2, 1.5, 2);
          }
          const ht = h * 2;
          mesh(
            null,
            box,
            [0x536187, 0x965e83, 0xcd7985][
              s % 9 === 0 ? 1 : s % 6 === 0 ? 2 : 0
            ],
            tree,
            y + ht / 2 - 1,
            z,
            7,
            ht,
            6,
          );
          for (let n = 2; n < ht - 1; n += 3)
            mesh(
              null,
              box,
              n % 2 ? 0xffdb94 : 0x51516e,
              tree + 3.52,
              y + n,
              z,
              0.08,
              1.3,
              4,
            );
        } else {
          mesh(null, box, 0x423553, edge, y + 0.7, z, 0.09, 1.4, 0.09);
          mesh(
            null,
            box,
            0x635982,
            edge,
            y + 1.28,
            z,
            0.13,
            0.14,
            3.4,
            pitch(s),
            yaw(s),
          );
          if (s % 12 === 0) {
            mesh(null, box, 0x5c4f70, edge, y + 2.6, z, 0.14, 5.2, 0.14);
            mesh(null, ball, white, edge, y + 5.1, z, 0.6, 0.6, 0.6);
          }
          if (s % 18 === 0) {
            mesh(null, box, 0x6567a0, tree + 31, y - 2, z, 6, h * 2, 9);
            for (let v = 0; v < h - 2; v += 1.4)
              mesh(null, box, 0xffcc9a, tree + 27.98, y + v, z, 0.1, 0.45, 8);
          }
          mesh(
            null,
            box,
            0x9ee7e2,
            tree + 10,
            y - 0.58,
            z,
            rand() * 8,
            0.06,
            0.18,
          );
          if (s % 54 === 0) {
            mesh(null, box, 0x493d67, tree, y - 0.4, z, 5, 0.86, 1.7);
            mesh(null, box, white, tree, y + 2.4, z, 0.1, 5, 0.1);
            mesh(null, cone, 0xffebbb, tree + 0.6, y + 2.3, z, 2.6, 4, 0.65);
          }
        }
      } else {
        mesh(null, tube, 0x653e38, tree, y + h * 0.35, z, 0.53, h, 0.53);
        if (bike) {
          if (s % 18 === 0)
            mesh(
              null,
              ball,
              0x665756,
              edge + side * 3,
              y + 0.2,
              z,
              3 + rand() * 3,
              3,
              4,
            );
          if (s % 90 === 0)
            mesh(null, box, gold, edge, y + 2, z, 0.22, 4, 0.24);
          for (let n = 0; n < 3; n++)
            mesh(
              null,
              cone,
              [0x183e3a, 0x25614a, 0x40855d][n],
              tree,
              y + h * (0.52 + n * 0.23),
              z,
              h * (0.58 - n * 0.1),
              h * 0.66,
              h * (0.58 - n * 0.1),
            );
          mesh(
            null,
            cone,
            0xe2aa45,
            edge + side * rand() * 2,
            y + 0.3,
            z,
            0.58,
            0.97,
            0.62,
          );
        } else {
          if (s % 147 === 0 && side === 1) {
            mesh(null, tube, white, edge + 7, y + 5, z, 5, 10, 5);
            mesh(null, ball, gold, edge + 7, y + 12, z, 10, 10, 10);
            mesh(
              null,
              ball,
              0x27843d,
              edge + 8,
              y + 17,
              z,
              5,
              0.9,
              2,
              0,
              0,
              0.38,
            );
          }
          mesh(null, ball, 0x60a748, tree, y + h * 0.66, z, 5, 5, 5);
          for (let j = 0; j < 3; j++)
            mesh(
              null,
              ball,
              0xff8822,
              tree - side * 2,
              y + h * 0.65 + rand(),
              z + rand() * 1.5,
              0.69,
              0.69,
              0.69,
            );
          mesh(
            null,
            box,
            s % 6 ? 0xff4237 : white,
            edge,
            y + 0.39,
            z,
            0.68,
            0.76,
            3.55,
            pitch(s),
            yaw(s),
          );
        }
      }
    }
    if (kart && s % 9 === 0)
      mesh(null, box, white, x, y + 0.025, z, 0.15, 0.035, 3, pitch(s), yaw(s));
    if (bike || wall)
      for (let j = 0; j < 5; j++)
        mesh(
          null,
          box,
          j % 2 ? 0x966143 : 0xd4a079,
          x + (rand() - 0.5) * width * 1.8,
          y + 0.013,
          z - rand(),
          rand() * 0.18,
          0.025,
          rand() * 0.56,
          pitch(s),
          yaw(s),
        );
  }
  function add(kind, s, x) {
    const g = new T.Group();
    scene.add(g);
    g.position.set(cx(s) + x, cy(s), -s);
    const item = { kind, s, x, g };
    items.push(item);
    if (kind === "gate") {
      for (const sign of [-1, 1])
        mesh(g, box, gold, sign * 1.56, 1.82, 0, 0.24, 3.8, 0.24);
      mesh(g, box, gold, 0, 3.72, 0, 3.4, 0.28, 0.28);
      mesh(g, box, dark, 0, 3.72, 0.16, 1.8, 0.58, 0.12);
      for (const f of [-1, 1]) {
        mesh(
          g,
          box,
          white,
          f * 0.19,
          3.72,
          0.24,
          0.48,
          0.13,
          0.08,
          0,
          0,
          0.5 * f,
        );
        for (let j = 0; j < 4; j++)
          mesh(g, box, dark, f * 1.56, 0.4 + j * 0.85, 0, 0.26, 0.36, 0.26);
      }
    } else if (kind === "rail") {
      for (let j = 1; j < 5; j++)
        mesh(
          g,
          box,
          gold,
          cx(s - j) - cx(s),
          cy(s - j) - cy(s) + 0.06,
          j,
          0.55,
          0.05,
          0.35,
          pitch(s - j),
          yaw(s - j),
        );
      for (let j = 0; j < 12; j++) {
        const p = s + j;
        mesh(
          g,
          box,
          gold,
          cx(p) - cx(s),
          cy(p) - cy(s) + 0.72,
          -j,
          0.22,
          0.19,
          1.24,
          pitch(p),
          yaw(p),
        );
        if (j % 3 === 0)
          mesh(
            g,
            box,
            dark,
            cx(p) - cx(s),
            cy(p) - cy(s) + 0.35,
            -j,
            0.13,
            0.7,
            0.13,
          );
      }
    } else if (kind === "ramp") {
      mesh(g, box, 0xc38146, 0, 0.39, 1, 3.2, 0.25, 3.3, 0.35);
      for (const f of [-1, 1])
        mesh(
          g,
          box,
          0xffea62,
          0.64 * f,
          0.63,
          1,
          1.42,
          0.1,
          0.42,
          0.34,
          -f * 0.45,
        );
      mesh(g, box, white, 0, 0.94, -0.45, 3.2, 0.16, 0.19);
    } else if (kind === "log") {
      mesh(g, tube, 0x813d29, 0, 0.32, 0, 0.67, 4, 0.67, 0, 0, Math.PI / 2);
      for (const f of [-1, 1]) {
        mesh(g, box, 0xff4b28, f * 1.93, 0.77, 0, 0.16, 1.52, 0.18);
        mesh(g, box, white, f * 1.76, 1.4, 0, 0.47, 0.23, 0.13);
      }
    } else {
      mesh(g, box, 0x00ebe7, 0, 1, 0, 1.08, 1.08, 1.08, 0.5, 0.6, 0.48);
      mesh(g, ring, white, 0, 1, 0, 1.9, 1.9, 1.9);
    }
  }
  for (
    let s = 30, j = 0;
    s < finish - 12;
    s += kart ? 44 : skate ? 30 : bike ? 39 : 36, j++
  ) {
    const lane = ((j % 3) - 1) * (wall ? 1.9 : 2.6);
    if (kart) add("pod", s, lane);
    if (skate) add(j % 2 ? "ramp" : "rail", s, lane);
    if (bike) add(j % 3 === 2 ? "log" : "ramp", s, lane);
    if (wall) add(j % 4 === 3 ? "log" : "gate", s, lane);
  }
  for (const s of kart ? [length, finish] : [finish]) {
    for (const sign of [-1, 1])
      mesh(null, box, dark, cx(s) + sign * width, cy(s) + 3, -s, 0.35, 6, 0.35);
    for (let j = 0; j < width * 2; j++)
      for (let k = 0; k < 2; k++)
        mesh(
          null,
          box,
          (j + k) % 2 ? dark : white,
          cx(s) - width + j + 0.5,
          cy(s) + 5 + k,
          -s,
          1,
          1,
          0.3,
        );
  }
  for (const batch of batches.values()) {
    const m = new T.InstancedMesh(
      batch[0].geometry,
      batch[0].material,
      batch.length,
    );
    batch.forEach((o, i) => m.setMatrixAt(i, o.matrix));
    scene.add(m);
  }
  batches.clear();
  const all = [];
  function model(index) {
    const c = paint[index],
      root = new T.Group(),
      rig = new T.Group(),
      body = new T.Group(),
      wheels = [];
    root.add(rig);
    scene.add(root);
    rig.add(body);
    const shadow = mesh(
      root,
      ball,
      0x403645,
      0,
      0.045,
      0,
      kart ? 1.9 : 0.93,
      0.045,
      2.1,
    );
    const wheel = (x, y, z, size) => {
      const m = mesh(
        rig,
        ring,
        dark,
        x,
        y,
        z,
        size,
        size,
        size,
        0,
        Math.PI / 2,
      );
      wheels.push(m);
      for (let j = 0; j < 4; j++)
        mesh(m, box, white, 0, 0, 0, 0.035, 0.8, 0.03, 0, 0, j * 0.79);
      mesh(m, tube, c, 0, 0, 0, 0.23, 0.24, 0.23, Math.PI / 2);
    };
    if (kart) {
      for (const side of [-1, 1])
        for (const end of [-1, 1]) wheel(side * 0.79, 0.36, end * 0.79, 0.72);
      mesh(rig, box, c, 0, 0.51, 0, 1.54, 0.55, 2.22);
      mesh(rig, box, white, 0, 0.42, 1.08, 1.64, 0.17, 0.16);
      mesh(rig, box, dark, 0, 0.81, 0.75, 0.82, 0.66, 0.3);
      mesh(rig, box, c, 0, 1.18, 0.87, 1.95, 0.14, 0.48);
      for (const side of [-1, 1]) {
        mesh(rig, box, 0xff4923, side * 0.58, 0.64, 1.12, 0.32, 0.16, 0.09);
        mesh(
          rig,
          tube,
          dark,
          side * 0.31,
          0.35,
          1.2,
          0.27,
          0.49,
          0.27,
          Math.PI / 2,
        );
      }
      body.position.y = 0.63;
    } else if (skate) {
      mesh(rig, box, c, 0, 0.16, 0, 0.51, 0.13, 1.63);
      for (const x of [-0.23, 0.23])
        for (const z of [-0.54, 0.54]) wheel(x, 0.09, z, 0.2);
      body.position.y = 0.21;
    } else {
      for (const z of [-0.76, 0.76]) wheel(0, 0.46, z, 0.94);
      const chain = [
        V(0, 0.46, 0.76),
        V(0, 1.13, 0.26),
        V(0, 0.53, 0),
        V(0, 0.46, 0.76),
        V(0, 1.13, 0.26),
        V(0, 1.17, -0.51),
        V(0, 0.53, 0),
      ];
      for (let j = 1; j < chain.length; j++)
        beam(rig, c, chain[j - 1], chain[j], 0.115);
      beam(rig, dark, V(0, 0.46, -0.76), V(0, 1.48, -0.44), 0.115);
      beam(rig, dark, V(-0.52, 1.49, -0.44), V(0.52, 1.49, -0.44), 0.08);
      body.position.set(0, 0.35, 0.18);
    }
    const hip = kart ? 0.2 : 0.91;
    if (skate) {
      body.rotation.y = 0.95;
      mesh(body, box, 0x45334c, 0, hip + 0.33, 0.31, 0.62, 0.65, 0.24);
      mesh(body, box, 0xff95cb, 0, hip + 0.35, 0.45, 0.42, 0.15, 0.05);
    }
    mesh(body, ball, c, 0, hip + 0.35, 0, 0.78, 0.92, 0.59);
    mesh(body, box, white, 0, hip + 0.36, 0.275, 0.35, 0.095, 0.064);
    mesh(body, ball, 0xb56f51, 0, hip + 0.93, -0.14, 0.57, 0.62, 0.54);
    mesh(
      body,
      ball,
      kart ? 0xffac31 : white,
      0,
      hip + 1.06,
      -0.12,
      0.67,
      0.51,
      0.71,
    );
    mesh(body, box, c, 0, hip + 1.22, -0.11, 0.19, 0.2, 0.56);
    const legs = [];
    for (const f of [-1, 1]) {
      const elbow = V(f * 0.49, hip + 0.28, 0.04),
        hand = V(f * 0.4, hip + 0.18, skate ? 0.39 : -0.61);
      beam(body, c, V(f * 0.27, hip + 0.57, 0), elbow, 0.24);
      beam(body, 0xbb7353, elbow, hand, 0.17);
      mesh(body, ball, dark, hand.x, hand.y, hand.z, 0.21, 0.21, 0.21);
      if (kart) {
        mesh(
          body,
          cone,
          0xffaa35,
          f * 0.24,
          hip + 1.32,
          -0.07,
          0.31,
          0.45,
          0.31,
          0,
          0,
          -f * 0.3,
        );
        continue;
      }
      const leg = new T.Group();
      body.add(leg);
      legs.push(leg);
      leg.position.set(f * 0.14, hip, 0);
      const knee = V(f * 0.07, -0.38, -0.23),
        foot = V(f * (skate ? 0.19 : 0.06), -0.78, skate ? -f * 0.23 : 0);
      beam(leg, dark, V(0, 0, 0), knee, 0.255);
      beam(leg, dark, knee, foot, 0.199);
      mesh(leg, box, white, foot.x, foot.y - 0.05, foot.z, 0.22, 0.16, 0.4);
    }
    const jets = [-1, 1].map((f) =>
      mesh(
        rig,
        cone,
        0x65ffff,
        f * 0.25,
        0.48,
        1.63,
        0.24,
        1.35,
        0.22,
        -Math.PI / 2,
      ),
    );
    return { root, rig, body, shadow, wheels, legs, jets };
  }
  for (let i = 0; i < (kart ? 6 : bike ? 3 : players); i++) {
    all.push({
      ...model(i),
      s: -Math.floor(i / 2) * 3,
      x: (i % 2 ? 1 : -1) * (players === 1 && i === 0 ? 0 : 1.3),
      v: 0,
      h: 0,
      vy: 0,
      boost: 0,
      spin: 0,
      charge: 0,
      points: 0,
      pending: 0,
      combo: 0,
      chain: 0,
      grind: 0,
      stun: 0,
      gadget: "",
      msg: "",
      ttl: 0,
    });
  }
  let closing = false,
    time = 0,
    remaining = wall ? 48 : skate ? 75 : 120;
  function tell(p, msg, tone) {
    p.msg = msg;
    p.ttl = 1.4;
    if (all.indexOf(p) < players) fx(tone, 0.14);
  }
  function update(p, i, dt) {
    const human = i < players,
      pad = inputs[i],
      old = p.s;
    const bend = (yaw(p.s + 6) - yaw(p.s)) / 6;
    const steer = human
      ? pad.x
      : clamp(
          ((i % 2 ? 1 : -1) *
            width *
            (0.45 + Math.sin(i * 3 + p.s * 0.037) * 0.22) -
            p.x) *
            0.95,
          -1,
          1,
        );
    const gas = !human || pad.a || pad.y < -0.35,
      brake = human && !skate && (pad.yBtn || pad.y > 0.6);
    const drift = kart && human && pad.b && Math.abs(steer) > 0.22 && p.v > 8;
    p.ttl -= dt;
    p.boost -= dt;
    p.stun -= dt;
    if (drift) p.charge = Math.min(2, p.charge + dt);
    else if (p.charge && !pad?.b) {
      if (p.charge > 0.34) {
        p.boost = p.charge + 0.44;
        tell(p, "Drift boost", 640);
      }
      p.charge = 0;
    }
    if (kart && human && pad.press.x && p.gadget) {
      if (p.gadget === "Pulse") {
        for (const rival of all)
          if (rival !== p && Math.abs(rival.s - p.s) < 30) rival.stun = 1.45;
      } else p.boost = 2.3;
      tell(p, p.gadget, 720);
      p.gadget = "";
    }
    const tuck = wall && human && pad.xBtn;
    const cap =
      (kart ? 31 : skate ? 16 : bike ? 25 : 23) *
        (human ? 1 : (bike ? 0.96 : 0.83) + i * 0.027) +
      (p.boost > 0 ? 10 : 0) +
      (tuck ? 8 : 0);
    const target =
      p.stun > 0 ? 7 : brake ? 5 : gas ? cap : skate ? 7 : kart ? 0 : 12;
    p.v +=
      (target - p.v) * (1 - Math.exp(-dt * (brake ? 3 : gas ? 1.3 : 0.79)));
    const force = bend * p.v * p.v * (kart ? 0.22 : wall ? 0.134 : 0.085);
    p.x +=
      dt * (steer * (tuck ? 4.8 : kart ? 10 : 7) * (drift ? 1.3 : 1) + force);
    const edge = width - (kart ? 0.91 : 0.42);
    if (Math.abs(p.x) > edge) {
      p.x = clamp(p.x, -edge, edge);
      p.v *= Math.exp(-dt * 1.6);
      p.combo = 0;
      p.pending = 0;
    }
    p.s += dt * p.v;
    const jump = () => {
      p.vy = 7.6;
      p.h = 0.06;
    };
    if (!closing && !kart && human && pad.press.b && p.h === 0) {
      jump();
      fx(270);
    }
    let riding = false;
    for (const item of items) {
      const { kind, s, x } = item;
      if (s < old - 13 || s > p.s + 10) continue;
      const dx = Math.abs(x - p.x);
      if (
        !closing &&
        kind === "rail" &&
        p.s >= s &&
        p.s <= s + 12 &&
        human &&
        pad.yBtn &&
        dx < 0.85 &&
        (p.h > 0.38 || p.grind) &&
        p.h < 1.6
      ) {
        p.x = x;
        p.h = 0.77;
        p.vy = 0;
        p.grind += dt;
        riding = true;
        p.pending += dt * 195;
        p.chain = 2.2;
        p.msg = "Grinding";
        p.ttl = 0.3;
      }
      if (
        kind === "log" &&
        bike &&
        !human &&
        dx < 2.3 &&
        s > old &&
        s - p.s < 9 &&
        !p.h &&
        (i + Math.floor(s / 39)) % 4 !== 0
      ) {
        p.h = 0.06;
        p.vy = 7.6;
      }
      if (old >= s || p.s < s) continue;
      if (kind === "pod" && dx < 1.75) {
        p.gadget = Math.floor(s / 44) % 2 ? "Pulse" : "Turbo";
        tell(p, p.gadget + " ready", 870);
      }
      if (kind === "gate" && dx < 1.6) {
        p.points++;
        remaining += 1.5;
        tell(p, "Gate +1.5 s", 810);
      }
      if (!closing && kind === "ramp" && dx < 1.9 && p.h < 0.44) {
        jump();
        p.vy += 2.4;
        tell(p, "Big air", 455);
      }
      if (kind === "log" && dx < 2.28 && p.h < 0.68) {
        p.v *= 0.43;
        p.stun = 0.55;
        tell(p, "Clipped beam", 109);
      }
    }
    if (!riding && p.grind) {
      p.grind = 0;
      p.combo++;
      jump();
      tell(p, "Rail exit", 720);
    }
    if (
      (skate || bike) &&
      p.h > 0 &&
      !p.spin &&
      human &&
      !closing &&
      pad.press.x
    ) {
      p.spin = 0.001;
      fx(510);
    }
    if (p.spin) p.spin = Math.min(tau, p.spin + dt * 10.2);
    if (!riding && p.h > 0) {
      p.vy -= dt * 16;
      p.h = Math.max(0, p.h + p.vy * dt);
      if (!p.h && p.spin) {
        if (p.spin >= tau) {
          p.boost = 1.4;
          p.combo++;
          p.pending += 150 * p.combo;
          p.chain = 2.45;
          tell(p, (skate ? "Flip" : "Rotation") + " ×" + p.combo, 950);
        } else {
          p.v *= 0.55;
          p.combo = 0;
          p.pending = 0;
          tell(p, "Late landing", 120);
        }
        p.spin = 0;
      }
    }
    p.chain -= dt;
    if (p.chain < 0 && !p.h) {
      if (skate && p.pending > 0) {
        tell(p, "Banked +" + Math.floor(p.pending), 720);
        p.points += Math.floor(p.pending);
      }
      p.pending = 0;
      p.combo = 0;
    }
    if (kart || bike) {
      for (const q of all.slice(0, i)) {
        const gap = p.x - q.x,
          space = kart ? 1.88 : 1.06;
        if (Math.abs(p.s - q.s) < 1.94 && Math.abs(gap) < space) {
          const nudge =
            (gap < 0 ? -1 : 1) *
            Math.min(dt * 5, (space - Math.abs(gap)) * 0.5);
          p.x = clamp(p.x + nudge, -edge, edge);
          q.x = clamp(q.x - nudge, -edge, edge);
        }
      }
    }
    p.root.visible = true;
    p.root.position.set(cx(p.s) + p.x, cy(p.s) + 0.04, -p.s);
    p.root.rotation.set(
      pitch(p.s),
      yaw(p.s) - steer * (drift ? 0.45 : 0.12),
      0,
      "YXZ",
    );
    p.rig.position.y = p.h;
    p.rig.rotation.set(
      tuck ? -0.12 : 0,
      bike ? p.spin : 0,
      (skate ? p.spin : 0) - steer * (kart ? 0.035 : 0.19),
    );
    p.body.rotation.x = kart ? 0 : skate ? -0.1 : tuck ? -0.77 : -0.37;
    p.wheels.forEach((w) => (w.rotation.z -= dt * p.v * 2));
    p.legs.forEach(
      (l, j) =>
        (l.rotation.x =
          skate || !gas ? 0 : Math.sin(p.s * 1.2 + j * Math.PI) * 0.52),
    );
    p.jets.forEach((m) => (m.visible = p.boost > 0 || drift));
  }
  function view(i) {
    const p = all[i],
      s = p.s,
      d = (kart ? 6.9 : 5.6) + (players === 2 ? 1.1 : 0);
    const dir = yaw(s + 1);
    for (const other of all)
      other.root.visible = other === p || other.s >= s - 1.2;
    for (const item of items)
      item.g.visible = item.s > s - 24 && item.s < s + 140;
    camera.position.set(
      cx(s) + p.x * 0.77 + Math.sin(dir) * d,
      cy(s) + 3.87 + (kart ? 0.85 : 0) + (players === 2 ? 1.1 : 0) + p.h * 0.48,
      -s + Math.cos(dir) * d,
    );
    camera.lookAt(
      cx(s + 6) + p.x * 0.64,
      cy(s + 6) + 1.14 + p.h * 0.36,
      -s - 6,
    );
    camera.fov = 60 + p.v * 0.36;
    camera.updateProjectionMatrix();
    dome.position.copy(camera.position);
  }
  function step(dt) {
    time += dt;
    remaining -= dt;
    all.forEach((p, i) => update(p, i, dt));
    const rank = (p) => 1 + all.filter((q) => q.s > p.s).length;
    const stats = (p) =>
      [
        players === 2
          ? "P" +
            (all.indexOf(p) + 1) +
            (kart ? " L" + (p.s >= length ? 2 : 1) : "")
          : "",
        skate
          ? Math.floor(p.points) + " pts"
          : wall
            ? p.points + " gates"
            : "#" + rank(p) + " / " + all.length,
        Math.round(p.v * 3.6) + " km/h",
        p.charge > 0
          ? "Drift " + Math.floor(p.charge * 50) + "%"
          : p.spin >= tau
            ? "Ready to land"
            : skate && p.pending > 0
              ? "+" + Math.floor(p.pending) + " chain"
              : p.ttl > 0
                ? p.msg
                : p.gadget,
      ]
        .filter(Boolean)
        .join("  ·  ");
    const lead = all[0];
    const center =
      wall || skate
        ? (wall && players === 2 ? "Team " : "") +
          Math.max(0, Math.ceil(remaining)) +
          " s"
        : kart
          ? "Lap " + (lead.s >= length ? 2 : 1) + " / 2"
          : Math.ceil(finish - lead.s) + " m";
    hud(
      stats(lead),
      center,
      players === 2 ? stats(all[1]) : Math.round((100 * lead.s) / finish) + "%",
    );
    view(0);
    // Give skaters already in the air one landing to finish the line.
    if (skate && (remaining <= 0 || all.some((p) => p.s >= finish))) {
      closing = true;
      if (all.some((p) => p.h > 0)) return;
    }
    if (all.some((p) => p.s >= finish) || remaining <= 0) {
      if (skate)
        for (const p of all) {
          if (!p.h) p.points += Math.floor(p.pending);
          p.pending = 0;
        }
      const metric = (p) => (skate ? p.points : p.s);
      const best = [...all].sort((a, b) => metric(b) - metric(a))[0];
      const win =
        wall && remaining <= 0
          ? "Time up"
          : players === 2
            ? skate && all[0].points === all[1].points
              ? "Draw"
              : "Player " + (all.indexOf(best) + 1) + " wins"
            : skate
              ? lead.points >= 3000
                ? "Goal reached"
                : "Session over"
              : wall
                ? remaining > 0
                  ? "Clear sky"
                  : "Time up"
                : best === lead
                  ? "Victory"
                  : "Finish";
      end(
        all.indexOf(best) >= players ? "Rival wins" : win,
        stats(lead) +
          "  ·  " +
          time.toFixed(1) +
          " seconds" +
          (players === 2 ? "   /   " + stats(all[1]) : ""),
      );
    }
  }
  step.view = view;
  return step;
}
