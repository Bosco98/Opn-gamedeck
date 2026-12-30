import * as T from "three";
import { model, sin, cos, PI } from "./models.js";
import { build } from "./world.js";
import { path, hill, tiles, colors, floor } from "./rules.js";
export function view(g) {
  const renderer = new T.WebGLRenderer({
    canvas: document.querySelector("canvas"),
    antialias: true,
    alpha: false,
  });
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(55, 1, 0.1, 245);
  const id = g.id,
    show = build(scene, g);
  const models = g.riders.map((p) => model(scene, id, colors[p.i]));
  const marble = new T.SphereGeometry(0.28, 12, 8);
  const orbs = Array.from({ length: id === "ink" ? 20 : id === "isle" ? 5 : 1 }, (_, i) => {
    const m = new T.Mesh(
      id === "isle" ? new T.OctahedronGeometry(0.62) : marble,
      new T.MeshBasicMaterial({ color: id === "isle" ? 0xffed65 : 0xff8323 }),
    );
    scene.add(m);
    return m;
  });
  const surface = new T.InstancedMesh(
    new T.BoxGeometry(0.99, 0.12, 0.99),
    new T.MeshStandardMaterial(),
    tiles.length,
  );
  if (id === "ink") {
    scene.add(surface);
    tiles.forEach(({ x, z }, i) => surface.setMatrixAt(i, new T.Matrix4().makeTranslation(x, 0, z)));
  }
  const marks = g.riders.map((p) => {
    const m = new T.Mesh(
      new T.RingGeometry(0.76, 0.84, 28),
      new T.MeshBasicMaterial({ color: colors[p.i], side: T.DoubleSide }),
    );
    m.rotation.x = PI / 2;
    scene.add(m);
    return m;
  });
  const trail = new T.InstancedMesh(new T.IcosahedronGeometry(0.12), new T.MeshBasicMaterial(), 120);
  scene.add(trail);
  const flecks = [];
  let width, height;
  function draw(g, menu, hero = false) {
    const W = innerWidth,
      H = innerHeight,
      t = g.t;
    if (W !== width || H !== height) {
      renderer.setPixelRatio(Math.min(1.6, devicePixelRatio, 1550 / W));
      renderer.setSize(W, H, false);
      width = W;
      height = H;
    }
    models.forEach(({ root }, i) => {
      root.visible = i < g.riders.length;
      marks[i].visible = false;
    });
    g.riders.forEach((p, i) => {
      const { root, node, shadow, pose } = models[i],
        s = p.s;
      root.position.set(g.road ? path(s, id) + p.x : p.x, g.road ? hill(s, id) : 0, g.road ? -s : p.z);
      root.rotation.y = g.road ? -Math.atan((path(s + 2, id) - path(s - 2, id)) / 4) : p.face;
      node.position.y = p.y + (id === "jet" ? 0.45 + sin(t * 3) * 0.11 : 0);
      node.rotation.y = g.road ? -p.dx * (id === "kart" && p.charge ? 0.046 : 0.018) : 0;
      node.rotation.x = g.road
        ? Math.atan((hill(s + 2, id) - hill(s - 2, id)) / 4) + (id === "bike" ? p.angle : p.vy * 0.017)
        : 0;
      node.rotation.z = -p.dx * (id === "jet" ? 0.04 : 0.005);
      if (p.stun) node.rotation.z += 0.13 * sin(t * 31);
      pose(p, t);
      shadow.position.y = id === "isle" ? floor(p) + 0.06 : 0.13;
      marks[i].visible = !g.road || !!p.shield;
      marks[i].position.copy(root.position);
      marks[i].position.y = root.position.y + p.y + 0.14;
      if (p.speed > 10 && !p.y && !p.bot)
        flecks.push({
          x: root.position.x + (Math.random() - 0.5) * 1.24,
          y: root.position.y + 0.32,
          z: -s + 1.3,
          t,
          color: p.boost ? 0x4dfaff : id === "bike" ? 0xe3b491 : 0xffebdf,
        });
    });
    if (id === "ink") {
      g.paint.forEach((c, i) =>
        surface.setColorAt(
          i,
          new T.Color(colors[menu ? (sin(i * 0.4) + sin(i * 0.12) > 0.3 ? 1 : 0) : c] ?? 0x374167),
        ),
      );
      surface.instanceColor.needsUpdate = true;
    }
    orbs.forEach((m, i) => {
      m.visible = true;
      if (id === "ink") {
        const s = g.shots[i];
        m.visible = !!s;
        if (s) {
          m.position.set(s.x, 0.87, s.z);
          m.material.color.set(colors[s.i]);
        }
      } else if (id === "court") {
        const b = g.ball;
        if (b.owner < 0) m.position.set(b.x, 1.4 + 1.44 * b.u + 2.25 * sin(PI * b.u), b.z);
        else {
          const p = g.riders[b.owner];
          m.position.set(p.x + 0.59, p.held ? 2.22 : 0.39 + Math.abs(sin(t * 9)), p.z);
        }
      } else if (id === "isle") {
        const a = g.seeds[i];
        m.visible = !a.found || !!g.winner;
        if (g.winner) {
          m.position.set(2.5 * cos(i * 1.26), 4.7, 2.5 * sin(i * 1.26) - 1);
          return;
        }
        m.position.set(a.x, a.y + 1.37 + 0.25 * sin(t * 3 + i), a.z);
        m.rotation.y = t * 2;
      } else m.visible = false;
    });
    if (g.until > g.t && g.until - t > 1 && g.message !== draw.prev) {
      draw.prev = g.message;
      const v = models[g.actor].root.position;
      for (let i = 0; i < 16; i++)
        flecks.push({ x: v.x + sin(i) * 1.4, y: v.y + 1 + cos(i), z: v.z, t, color: 0xffb73c });
    }
    while (flecks.length && (t - flecks[0].t > 0.47 || flecks.length > 120 || flecks[0].t > t))
      flecks.shift();
    trail.count = flecks.length;
    flecks.forEach((f, i) => {
      const age = (t - f.t) * 2,
        scale = 1 - age;
      trail.setMatrixAt(
        i,
        new T.Matrix4().makeScale(scale, scale, scale).setPosition(f.x + sin(i) * age, f.y + age, f.z),
      );
      trail.setColorAt(i, new T.Color(f.color));
    });
    if (trail.count) {
      trail.instanceMatrix.needsUpdate = true;
      trail.instanceColor.needsUpdate = true;
    }
    const split = g.road && !menu && g.count === 2;
    renderer.setScissorTest(true);
    for (let i = 0; i < (split ? 2 : 1); i++) {
      const w = split ? W / 2 : W,
        p = g.riders[i],
        s = p.s,
        x = path(s, id),
        y = hill(s, id);
      renderer.setViewport(i * w, 0, w, H);
      renderer.setScissor(i * w, 0, w, H);
      cam.aspect = w / H;
      cam.fov = split ? 65 : 54;
      if (g.road) {
        show(s, x, y);
        // Keep an overtaken rival out of this camera's near plane.
        g.riders.forEach((q, j) => {
          const behind = s - q.s;
          models[j].root.visible = menu
            ? behind <= 0
            : behind < 2.5 || (Math.abs(q.x - p.x) > 3.5 && behind < 5);
        });
        if (menu) {
          const z = id === "jet" ? 7 : hero ? 4.8 : 5.3;
          cam.position.set(x + p.x + 2.4, y + 2.24, -s + z);
          cam.lookAt(x + p.x - 2.38, y + 1.04, -s - 0.18);
        } else {
          const a = Math.atan((path(s + 4, id) - path(s - 4, id)) / 8);
          cam.position.set(
            x + p.x * 0.82 - sin(a) * 7,
            hill(s - 7 * cos(a), id) + 4.85 + p.y * 0.46,
            -s + 7 * cos(a),
          );
          cam.lookAt(
            x + p.x * 0.64 + sin(a) * 8,
            hill(s + 8 * cos(a), id) + 0.72 + p.y * 0.3,
            -s - 8 * cos(a),
          );
          if (p.boost || p.turbo > t) cam.fov += 5;
        }
      } else if (id === "isle") {
        show(0, 0, 0);
        const q = g.riders[g.count - 1],
          cx = (p.x + q.x) / 2,
          cz = (p.z + q.z) / 2;
        const size = menu
          ? 14
          : Math.max(
              17,
              18 / cam.aspect,
              Math.hypot(q.x - p.x, q.z - p.z) * 0.94 + 7,
              (Math.abs(p.x - q.x) + 8) / cam.aspect,
            );
        cam.position.set(cx, size, cz + size * 0.69);
        cam.lookAt(cx - (menu ? 3 : 0), 0, cz);
      } else {
        show(0, 0, 0);
        if (menu) {
          cam.position.set(1, 3.2, 5);
          cam.lookAt(-7, 1.37, 0);
        } else {
          const size = Math.max(17, 25 / cam.aspect);
          cam.position.set(0, size * 0.82, size * 0.59);
          cam.lookAt(0, 0, 0.3);
        }
      }
      cam.updateProjectionMatrix();
      renderer.render(scene, cam);
    }
  }
  return draw;
}
