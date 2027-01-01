import * as T from "three";
import { cx, cy, local, distance, gates, galleries } from "./ride.ts";
import { lighting, paving, surface } from "./light.ts";
const ivory = 0xf2cf95,
  ink = 0x233346,
  brass = 0xe79a38,
  jade = 0x22dfc8,
  red = 0xff4c20;
const up = new T.Vector3(0, 1, 0);
function at(s: number, x: number, h = 0) {
  return new T.Vector3(cx(s) + x, cy(s) + h, -s);
}
function clouds() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  for (let i = 0; i < 65; i++) {
    const x = 110 + ((i * 133) % 296),
      y = 142 + Math.sin(i * 13) * 32,
      r = 52 + 34 * Math.cos(i * 7);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "#fffcf3ce");
    g.addColorStop(0.45, "#fff5e48c");
    g.addColorStop(1, "#f4dfdf00");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return new T.SpriteMaterial({ map: tex, depthWrite: false, opacity: 0.88 });
}
export function world(scene: T.Scene) {
  const light = lighting(scene);
  let seed = 1586;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const cloud = clouds();
  const road = paving(),
    rock = surface(3);
  const paint = new T.MeshStandardMaterial({ roughness: 0.68 });
  const trim = new T.MeshBasicMaterial();
  const block = new T.BoxGeometry(),
    pillar = new T.CylinderGeometry(0.43, 0.5, 1, 10);
  const crag = new T.IcosahedronGeometry(1, 2);
  const v = crag.getAttribute("position");
  for (let i = 0; i < v.count; i++) {
    const x = v.getX(i),
      y = v.getY(i),
      z = v.getZ(i);
    const r =
      0.93 +
      0.1 * Math.sin(10 * x + z * 12 + y * 3) +
      0.07 * Math.cos(7 * z - y * 4);
    v.setXYZ(i, x * r * (1 - y * 0.29), y + 0.035 * Math.sin(x * 5), z * r);
  }
  crag.computeVertexNormals();
  const groups: { root: T.Group; start: number }[] = [];
  const helper = new T.Object3D();
  for (let start = -64; start < distance + 200; start += 64) {
    const root = new T.Group();
    groups.push({ start, root });
    scene.add(root);
    const batch = new Map<
      T.BufferGeometry,
      { matrix: T.Matrix4; tint: number }[]
    >();
    const litBlock = block.clone();
    function place(
      shape: T.BufferGeometry,
      pos: T.Vector3,
      w: number,
      h: number,
      d: number,
      tint: number,
      rotation?: T.Quaternion,
    ) {
      helper.position.copy(pos);
      helper.scale.set(w, h, d);
      if (rotation) helper.quaternion.copy(rotation);
      else helper.rotation.set(0, 0, 0);
      helper.updateMatrix();
      if (!batch.has(shape)) batch.set(shape, []);
      batch.get(shape)!.push({ matrix: helper.matrix.clone(), tint });
    }
    const box = (
      s: number,
      x: number,
      y: number,
      w: number,
      h: number,
      d: number,
      color: number,
      lit = false,
    ) => place(lit ? litBlock : block, at(s, x, y), w, h, d, color);
    function beam(
      a: T.Vector3,
      b: T.Vector3,
      r: number,
      color: number,
      lit = false,
    ) {
      const dir = b.clone().sub(a);
      place(
        lit ? litBlock : block,
        a.clone().lerp(b, 0.5),
        r,
        dir.length() + 0.02,
        r,
        color,
        new T.Quaternion().setFromUnitVectors(up, dir.normalize()),
      );
    }
    const belongs = (s: number) => s >= start && s < start + 64;
    const pos: number[] = [],
      uv: number[] = [],
      lightUv: number[] = [],
      idx: number[] = [];
    for (let s = start; s <= start + 64; s++) {
      for (const side of [-1, 1]) {
        const x = 4 * side;
        pos.push(cx(s) + x, cy(s), -s);
        uv.push(x / 3, s / 3);
        lightUv.push(side === 1 ? 1 : 0, local(s) / 32);
      }
      const n = pos.length / 3 - 2;
      if (s > start) idx.push(n - 2, n - 1, n, n, n - 1, n + 1);
    }
    const ground = new T.BufferGeometry();
    ground.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    ground.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    ground.setAttribute("lightCoord", new T.Float32BufferAttribute(lightUv, 2));
    ground.setIndex(idx);
    ground.computeVertexNormals();
    const path = new T.Mesh(ground, road);
    path.receiveShadow = true;
    root.add(path);
    for (let s = start; s < start + 64; s += 2) {
      for (const side of [-1, 1]) {
        const x = 3.92 * side;
        box(
          s + 1,
          x,
          -0.4,
          0.58,
          1.36,
          2.03,
          rand() < 0.5 ? 0x945845 : 0xaa7151,
        );
        box(s + 1, x, 0.34, 0.71, 0.15, 1.985, ivory);
        if (s % 4 === 0) {
          box(s, x, 0.58, 0.76, 0.79, 0.78, 0x85503e);
          box(s, x, 1, 0.86, 0.12, 0.88, ivory);
        }
        if (s % 16 === 0) {
          box(s, x, 1.27, 0.22, 0.42, 0.22, ink);
          box(s, x, 1.37, 0.25, 0.17, 0.25, brass, true);
        }
      }
    }
    for (const origin of galleries) {
      for (let k = 8; k <= 24; k += 4) {
        const s = origin + k;
        if (!belongs(s)) continue;
        for (const side of [-1, 1]) {
          const x = 3.8 * side;
          box(s, x, 2.8, 0.8, 5.6, 0.94, 0xa0452d);
          for (const y of [1.2, 4.6, 5.1])
            box(s, x, y, 0.91, 0.13, 1.02, brass);
          box(s, x, 5.28, 1.65, 0.5, 1.2, ink);
          beam(at(s, x, 3.7), at(s, x * 0.51, 5.25), 0.25, ink);
          place(pillar, at(s, side * 2.75, 4.61), 0.49, 0.65, 0.49, 0xffbc56);
          box(s, side * 2.75, 4.92, 0.45, 0.08, 0.47, ink);
        }
        box(s, 0, 5.36, 8.7, 0.34, 1.16, 0x683129);
        if (k < 24) {
          box(s + 2, 0, 5.78, 9, 0.5, 4.1, ink);
          for (const side of [-1, 1])
            beam(
              at(s, side * 4.5, 5.65),
              at(s + 4, side * 4.5, 5.65),
              0.22,
              brass,
            );
        }
      }
    }
    for (const g of gates) {
      if (!belongs(g.s)) continue;
      const s = g.s;
      for (const side of [-1, 1]) {
        const risky = side === g.side,
          tint = risky ? brass : jade;
        const x = side * 1.92;
        // Two segmented bronze arches, each with an illuminated inner edge.
        for (let i = 0; i < 12; i++) {
          const arc = (k: number, r: number) =>
            at(
              s,
              x + r * Math.cos((k * Math.PI) / 12),
              2.45 + r * Math.sin((k * Math.PI) / 12),
            );
          beam(arc(i, 1.87), arc(i + 1, 1.87), 0.25, ink);
          beam(arc(i, 1.71), arc(i + 1, 1.71), 0.117, tint, true);
        }
        for (const dx of [-1.69, 1.69])
          box(s, x + dx, 1.22, 0.11, 2.48, 0.13, tint, true);
        if (risky) {
          box(s, x, 0.25, 3.32, 0.5, 0.35, red);
          for (let j = -3; j <= 3; j++)
            beam(
              at(s - 0.19, x + j * 0.42 - 0.12, 0.09),
              at(s - 0.19, x + j * 0.42 + 0.12, 0.44),
              0.11,
              ivory,
            );
        }
        for (let k = 0; k < (risky ? 3 : 1); k++)
          box(
            s - 0.16,
            x + (k - (risky ? 1 : 0)) * 0.35,
            3.62,
            0.18,
            0.38,
            0.16,
            tint,
            true,
          );
        for (let j = 0; j < 3; j++) {
          const q = s - 5 - j * 3;
          for (const a of [-1, 1])
            beam(
              at(q, x + a * 0.75, 0.04),
              at(q + 0.55, x, 0.04),
              0.095,
              tint,
              true,
            );
        }
      }
      for (const x of [-3.76, 0, 3.76]) {
        box(s, x, 1.3, 0.31, 2.6, 0.43, ink);
        box(s, x, 2.48, 0.43, 0.19, 0.52, brass);
      }
    }
    if (belongs(distance)) {
      for (let j = 0; j < 2; j++)
        for (let i = 0; i < 16; i++)
          box(
            distance + j * 0.44,
            (i - 7.5) * 0.46,
            0.021,
            0.46,
            0.04,
            0.44,
            (i + j) % 2 ? ink : ivory,
          );
      for (const side of [-1, 1])
        box(distance, side * 3.7, 3, 0.54, 6, 0.54, red);
      box(distance, 0, 5, 8.4, 0.61, 0.73, brass);
    }
    for (const side of [-1, 1]) {
      for (let k = 0; k < 10; k++) {
        const s = start + 64 * rand(),
          off = 32 + rand() * 124;
        const h = 35 + rand() * 85;
        place(
          crag,
          at(s, side * off, -h * 0.6 + rand() * 41),
          Math.min(off * 0.42, 15 + rand() * 27),
          h,
          14 + rand() * 29,
          0x8497ab,
        );
      }
      for (let k = 0; k < 5; k++) {
        const s = start + 64 * rand();
        const puff = new T.Sprite(cloud);
        puff.position.copy(at(s, side * (23 + rand() * 56), -9 - rand() * 22));
        puff.scale.set(105, 43, 1);
        root.add(puff);
      }
    }
    // Sentinel spires with copper roofs above the cloud inversion.
    const side = start % 128 ? 1 : -1;
    const q = start + 29,
      off = side * (17 + rand() * 8),
      h = rand() * 12 + 2;
    place(crag, at(q, off, h - 36), 9, 37, 10, 0xb6a496);
    for (let tier = 0; tier < 3; tier++) {
      const r = 5.2 - tier * 0.71,
        y = h + tier * 2.6;
      box(q, off, y, r, 3.4, r, 0xa03d29);
      for (let j = -1; j <= 1; j++)
        box(q - r / 2, off + j * 0.95, y, 0.53, 1, 0.12, ink);
      for (let j = 0; j < 4; j++)
        box(
          q,
          off,
          y + 1.2 + j * 0.27,
          r + 2 - j * 0.64,
          0.3,
          r + 2 - j * 0.64,
          j ? ink : brass,
        );
    }
    box(q, off, h + 9, 0.22, 3, 0.22, brass);
    for (const [geo, parts] of batch) {
      const mesh = new T.InstancedMesh(
        geo,
        geo === crag ? rock : geo === litBlock ? trim : paint,
        parts.length,
      );
      parts.forEach(({ matrix, tint }, i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, new T.Color(tint));
      });
      mesh.receiveShadow = true;
      mesh.castShadow = geo === block || geo === pillar;
      root.add(mesh);
    }
  }
  return (s: number) => {
    light(s);
    for (const { start, root } of groups)
      root.visible = start + 64 >= s - 28 && start <= s + 330;
  };
}
