import * as T from "three";

// All distances are measured on the same longitudinal coordinate as the race.
// Build static geometry once. Group instances by segment so neither split view
// has to draw an entire mountain range.
export function scenery({
  scene,
  game,
  cx,
  cy,
  pitch,
  yaw,
  finish,
  width,
  rand,
  propMaterial,
}) {
  const timber = game === "timber",
    orchard = game === "rally",
    pass = game === "pass",
    pier = game === "terrace";
  const box = new T.BoxGeometry(),
    rock = new T.DodecahedronGeometry(0.5),
    leaf = new T.IcosahedronGeometry(0.5, 1),
    pole = new T.CylinderGeometry(0.36, 0.5, 1, 8),
    light = new T.SphereGeometry(0.5, 8, 6),
    banner = new T.ConeGeometry(0.5, 1, 4);
  const palette = (colors) => colors[Math.floor(rand() * colors.length)];
  const batch = new Map(),
    frame = new T.Object3D();
  const wood = 0x674237,
    iron = 0x273048,
    amber = 0xffbc4a,
    cream = 0xffefce;
  function place(g, c, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, lit = false) {
    const key = g.id + ":" + Math.floor(-z / 64) + ":" + lit;
    if (!batch.has(key)) batch.set(key, { g, lit, records: [] });
    frame.position.set(x, y, z);
    frame.scale.set(w, h, d);
    frame.rotation.set(rx, ry, rz, "YXZ");
    frame.updateMatrix();
    batch.get(key).records.push([frame.matrix.clone(), c]);
  }
  function post(c, x, y, z, w, h, d, rx, ry, rz, lit) {
    place(box, c, x, y, z, w, h, d, rx, ry, rz, lit);
  }
  const cool = [0x283d49, 0x325741, 0x3c6851, 0x507651];
  const citrus = [0x467039, 0x7ba42f, 0x87ab3e, 0xb9c944];
  function canopy(x, y, z, h, conifer) {
    place(pole, wood, x, y + h * 0.39, z, h * 0.065, h * 0.88, h * 0.065);
    if (conifer) {
      const c = palette(cool);
      for (let n = 0; n < 5; n++) {
        const r = h * (0.53 - 0.072 * n) * (0.89 + rand() * 0.22);
        place(
          fir,
          c,
          x,
          y + h * (0.38 + n * 0.146),
          z,
          r,
          h * 0.38,
          r,
          0,
          n * 1.34 + rand(),
        );
        if (h > 9 && n < 4) {
          const angle = n * 2.41 + rand();
          place(
            rock,
            n % 2 ? c : 0x2e5546,
            x + r * 0.19 * Math.cos(angle),
            y + h * (0.35 + n * 0.146),
            z - r * 0.19 * Math.sin(angle),
            r * 0.56,
            h * 0.105,
            r * 0.26,
            0.08,
            angle,
            -0.33,
          );
        }
      }
    } else {
      for (let n = 0; n < 6; n++) {
        const a = n * 2.4,
          dx = Math.cos(a) * h * 0.21,
          dz = Math.sin(a) * h * 0.21;
        const y0 = y + h * (0.65 + n * 0.055);
        place(
          leaf,
          palette(orchard ? citrus : [0xff9b88, 0xee7696, 0xfdc394]),
          x + dx,
          y0,
          z + dz,
          h * 0.63,
          h * 0.48,
          h * 0.52,
          0.17,
          a,
        );
        if (orchard)
          place(
            rock,
            0xff8811,
            x + dx * 1.65,
            y0 - h * 0.19,
            z + dz * 1.65,
            0.56,
            0.56,
            0.56,
          );
      }
    }
  }
  // A serrated branch skirt gives trees an irregular silhouette at ride speed.
  const fir = new T.ConeGeometry(0.5, 1, 18, 2, true);
  const pos = fir.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const r = i % 2 ? 1 : 0.68;
    pos.setXYZ(
      i,
      pos.getX(i) * r,
      pos.getY(i) + (i % 2 ? 0 : 0.22),
      pos.getZ(i) * r,
    );
  }
  fir.computeVertexNormals();
  // Height fields keep the skyline continuous between the near and far ridges.
  if (!pier) {
    for (const f of [-1, 1])
      for (let layer = 0; layer < 2; layer++) {
        const rows = 13,
          points = [],
          colors = [],
          indices = [];
        for (let s = -90, j = 0; s < finish + 280; s += 5, j++) {
          for (let i = 0; i < rows; i++) {
            const t = i / (rows - 1),
              dist = width + 2 + layer * 34 + t * 65;
            const high = pass ? 71 : timber ? 50 : 27;
            const peak =
              0.52 +
              0.24 * Math.sin(s * 0.037 + layer * 4 + f) +
              0.12 * Math.sin(s * 0.094 + t * 4) +
              0.085 * Math.sin(s * 0.22) +
              rand() * 0.06;
            const h = high * peak * (1 + layer * 0.55) * Math.sin(t * 2.61);
            const base = pass ? -32 : layer ? 0 : -3;
            const x = cx(s) * (1 - t) + f * (dist + (pass ? 6 : 0));
            points.push(x, cy(s) + h + base, -s);
            const c = new T.Color(
              orchard ? 0x739944 : pass ? 0x658398 : 0x365957,
            );
            if (h > high * 0.73 + rand() * 2 && !orchard) c.set(0xdce5db);
            c.multiplyScalar((pass ? 0.78 : 0.53) + t * 0.48 + rand() * 0.12);
            colors.push(...c.toArray());
            if (j && i) {
              const b = j * rows + i;
              indices.push(b - rows - 1, b - rows, b, b, b - 1, b - rows - 1);
            }
          }
        }
        const geo = new T.BufferGeometry();
        geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
        geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        const mountain = new T.Mesh(
          geo,
          new T.MeshLambertMaterial({
            vertexColors: true,
            side: T.DoubleSide,
            flatShading: true,
          }),
        );
        mountain.receiveShadow = true;
        scene.add(mountain);
      }
  }
  for (let s = -18; s < finish + 144; s += 3) {
    const z = -s,
      y = cy(s),
      x = cx(s);
    for (const f of [-1, 1]) {
      const edge = x + f * (width + 0.35);
      if (orchard || timber) {
        const clearing = timber
          ? Math.sin(s * 0.029 + f) > 0.66
          : Math.sin(s * 0.021 + f) > 0.37;
        for (let i = 0; i < (timber ? 2 : 1); i++) {
          const offset = width + 2 + rand() * (orchard ? 10 : 18);
          if (!clearing || i)
            canopy(
              x + f * offset,
              y - 0.75,
              z + rand() * 2,
              orchard ? 4 + rand() * 3 : 6 + rand() * 11,
              timber,
            );
        }
        if (timber) {
          const size = rand() * 2 + 0.4;
          place(
            rock,
            palette([0x8c7161, 0x644a3d, 0x50484a]),
            edge + f * (1 + rand() * 3),
            y + size * 0.12,
            z,
            size * 1.5,
            size,
            size,
            rand(),
            rand(),
          );
          if (s % 12 === 0) {
            post(wood, edge, y + 0.6, z, 0.16, 1.6, 0.18, 0, 0.3, -f * 0.06);
            post(amber, edge, y + 1.23, z, 0.19, 0.26, 0.19, 0, 0.3, 0, true);
          }
          if (clearing && s % 6 === 0)
            post(
              wood,
              edge + f * 0.8,
              y + 0.63,
              z,
              0.16,
              0.16,
              6.5,
              pitch(s),
              yaw(s),
            );
        } else {
          post(
            s % 6 === 0 ? 0xf54827 : cream,
            edge,
            y + 0.34,
            z,
            0.64,
            0.75,
            3.6,
            pitch(s),
            yaw(s),
          );
          post(iron, edge, y + 0.77, z, 0.5, 0.08, 3.6, pitch(s), yaw(s));
          if (s % 36 === 0) {
            const c = palette([0xee4337, 0x31978e, 0xffad18]);
            post(iron, edge, y + 2.45, z, 0.084, 4.9, 0.084);
            post(c, edge + f * 0.54, y + 3.53, z, 1.1, 2.72, 0.09);
            for (let n = 0; n < 3; n++)
              post(
                cream,
                edge + f * 0.54,
                y + 3 + n * 0.55,
                z + 0.05,
                1.02,
                0.18,
                0.03,
                0,
                0,
                0.28,
              );
          }
          if (s % 132 === 0 && f > 0) {
            place(pole, 0xf8e1a1, edge + 8, y + 5, z, 5, 12, 5);
            place(leaf, 0xff8800, edge + 8, y + 13, z, 10, 10, 10);
            place(leaf, 0x76a23b, edge + 9, y + 18, z, 6, 1.8, 3, 0, 0.2, 0.4);
          }
        }
        for (let j = 0; j < 5; j++) {
          const p = s + rand() * 3;
          const xx = cx(p) + f * (width + 0.22 + rand() * 3.2);
          const size = 0.42 + rand() * 0.87;
          place(
            rock,
            palette(timber ? cool : citrus),
            xx,
            cy(p) + 0.12,
            -p,
            size * 1.35,
            size,
            size * 1.26,
            0,
            j,
          );
          if (j % 2 === 0)
            place(
              rock,
              palette([0xffb51f, 0xffe7a2, 0xf55c37]),
              xx,
              cy(p) + size * 0.53,
              -p,
              0.29,
              0.25,
              0.29,
            );
        }
      } else if (pass) {
        const slate = 0x4a4246;
        post(0x916f58, edge, y + 0.25, z, 0.8, 0.86, 3.45, pitch(s), yaw(s));
        post(0xb99b76, edge, y + 0.68, z, 0.94, 0.19, 3.5, pitch(s), yaw(s));
        post(0x71544c, edge, y + 0.99, z, 0.78, 0.7, 1.43, pitch(s), yaw(s));
        post(0xd8b486, edge, y + 1.41, z, 0.96, 0.21, 1.61, pitch(s), yaw(s));
        if (s % 21 === 0) {
          post(wood, edge, y + 2.95, z, 0.11, 4, 0.11);
          post(
            0xe03728,
            edge + f * 0.48,
            y + 3.62,
            z,
            0.97,
            2.04,
            0.066,
            0,
            0.24,
            -0.07 * f,
          );
          post(
            amber,
            edge + f * 0.48,
            y + 3.64,
            z + 0.06,
            0.48,
            0.48,
            0.06,
            0,
            0,
            0.76,
          );
          place(
            light,
            0xffad45,
            edge,
            y + 5,
            z,
            0.22,
            0.22,
            0.22,
            0,
            0,
            0,
            true,
          );
        }
        if (s % 66 === 0) {
          const X = edge + f * 6.8;
          post(slate, X, y - 5, z, 6.55, 23, 6.5);
          for (let tier = 0; tier < 2; tier++) {
            const Y = y + tier * 3.15;
            post(0xbf6940, X, Y + 6.86, z, 5.2 - tier, 2.62, 5.2 - tier);
            for (let v = -1; v <= 1; v++) {
              post(
                iron,
                X + v * 1.43,
                Y + 6.87,
                z + 2.63 - tier * 0.5,
                0.92,
                1.59,
                0.1,
              );
              post(
                0xffbc6b,
                X + v * 1.43,
                Y + 6.87,
                z + 2.7 - tier * 0.5,
                0.67,
                1.21,
                0.07,
                0,
                0,
                0,
                true,
              );
            }
            for (let j = 0; j < 3; j++) {
              const w = 9 - tier - j * 1.2;
              place(
                banner,
                0x24404b,
                X,
                Y + 8.36 + j * 0.42,
                z,
                w * 1.32,
                1.85,
                w * 1.32,
                0,
                Math.PI / 4,
              );
            }
            post(amber, X, Y + 7.84, z, 8.1 - tier, 0.13, 8.1 - tier);
          }
        }
        if (s % 9 === 0)
          canopy(
            edge + f * (7 + rand() * 21),
            y - 14,
            z,
            6 + rand() * 10,
            true,
          );
      } else if (f < 0) {
        if (s % 9 === 0) {
          const X = x - width - 7.6,
            h = 6 + Math.floor(rand() * 4) * 3;
          post(
            palette([0x9f5560, 0xa38478, 0x635477, 0x4c5f85]),
            X,
            y + h / 2 - 1,
            z,
            8,
            h + 2,
            8.9,
          );
          post(iron, X, y + h, z, 8.4, 0.5, 9);
          post(0x594453, X, y + h + 0.72, z, 3, 1.3, 4);
          for (let n = 0; n < h - 2; n += 3)
            for (const a of [-2.8, 0, 2.8]) {
              const c = palette([0xffb278, 0x282847, 0x485678, 0xffda94]);
              post(iron, X + 4.04, y + n + 1.63, z + a, 0.23, 2.21, 2.44);
              post(
                c,
                X + 4.17,
                y + n + 1.63,
                z + a,
                0.08,
                1.86,
                2.04,
                0,
                0,
                0,
                true,
              );
              post(iron, X + 4.23, y + n + 1.63, z + a, 0.07, 1.94, 0.09);
              post(
                c,
                X + a,
                y + n + 1.63,
                z + 4.49,
                1.93,
                1.8,
                0.12,
                0,
                0,
                0,
                true,
              );
            }
          const tint = palette([0xfb5550, 0x12a296, 0xffab41]);
          for (let j = 0; j < 9; j++)
            post(
              j % 2 ? tint : cream,
              X + 4.87,
              y + 3,
              z + j - 4,
              1.84,
              0.18,
              1,
              0.0,
              0,
              -0.22,
            );
          post(iron, X + 4.47, y + 4.5, z, 1.36, 2.6, 0.27);
          for (let j = -1; j <= 1; j++)
            post(
              0xff92ad,
              X + 4.47,
              y + 4.5 + j * 0.74,
              z + 0.17,
              0.55,
              0.55,
              0.09,
              0,
              0,
              0.78,
              true,
            );
        }
        if (s % 15 === 0) canopy(edge - 1.58, y, z, 5 + rand() * 2, false);
      } else {
        post(iron, edge, y + 0.68, z, 0.083, 1.43, 0.083);
        for (const v of [0.41, 0.88, 1.35])
          post(iron, edge, y + v, z, 0.085, 0.074, 3.36, pitch(s), yaw(s));
        if (s % 12 === 0) {
          post(iron, edge, y + 2.42, z, 0.135, 4.9, 0.135);
          post(iron, edge - 0.51, y + 4.82, z, 1.17, 0.13, 0.13);
          post(
            0xffdeb6,
            edge - 0.98,
            y + 4.67,
            z,
            0.72,
            0.19,
            0.49,
            0,
            0,
            0,
            true,
          );
          place(
            light,
            0xffcd83,
            edge - 0.98,
            y + 4.54,
            z,
            0.34,
            0.3,
            0.32,
            0,
            0,
            0,
            true,
          );
        }
        if (s % 9 === 0) {
          const X = x + 44 + rand() * 12,
            h = 6 + rand() * 22;
          post(iron, x + 52, y - 1, z, 37, 2.54, 11);
          post(0x575276, X, y + h / 2 - 1, z, 8, h, 7);
          for (let i = 0; i < h - 4; i += 2.2)
            post(i % 2 < 1 ? 0xeb9e8e : iron, X - 4.04, y + i, z, 0.1, 0.5, 6);
        }
        if (s % 54 === 0) {
          const X = edge + 10;
          post(iron, X, y - 1, z, 3, 1.5, 7);
          post(cream, X, y - 0.27, z, 3, 0.22, 7);
          post(wood, X, y + 3, z, 0.14, 7, 0.14);
          place(banner, 0xffc5a5, X + 1.1, y + 3, z, 2.7, 6, 0.24);
        }
      }
    }
    // Alternate open groves with a covered market and a hillside mill.
    const segment = s % 792;
    if (orchard && segment >= 255 && segment <= 345 && s % 9 === 0) {
      for (const f of [-1, 1]) {
        const side = x + f * (width + 0.75);
        post(wood, side, y + 3.8, z, 0.42, 7.6, 0.44);
        post(amber, side, y + 5, z, 0.6, 0.4, 0.6);
        post(wood, x + f * 6.5, y + 6.15, z, 0.38, 3.6, 0.42, 0, 0, f * 0.78);
      }
      post(wood, x, y + 7.42, z, 16.3, 0.48, 0.64);
      const hue = s % 18 ? 0xfb5945 : 0xffce55;
      for (let k = -4; k <= 4; k++) {
        place(
          light,
          k % 2 ? hue : cream,
          x + k * 1.45,
          y + 6.86,
          z,
          0.54,
          0.68,
          0.54,
          0,
          0,
          0,
          true,
        );
        post(iron, x + k * 1.45, y + 7.18, z, 0.08, 0.48, 0.08);
      }
    }
    if (orchard && (segment === 87 || segment === 525 || segment === 633)) {
      const mx = x + (segment === 525 ? -15 : 16);
      place(pole, cream, mx, y + 5, z, 7, 11, 7);
      place(banner, 0xd4482c, mx, y + 12, z, 7, 4, 7);
      for (let i = 0; i < 4; i++) {
        const angle = i * Math.PI * 0.5 + 0.42;
        post(
          wood,
          mx - 3 * Math.sin(angle),
          y + 9 + 3 * Math.cos(angle),
          z + 3,
          0.4,
          6,
          0.28,
          0,
          0,
          angle,
        );
        post(
          cream,
          mx - 4 * Math.sin(angle),
          y + 9 + 4 * Math.cos(angle),
          z + 3.2,
          1.25,
          3.8,
          0.1,
          0,
          0,
          angle,
        );
      }
      place(leaf, amber, mx, y + 9, z + 3.4, 1.6, 1.6, 1.6);
    }
    if (orchard && s % 66 === 0 && s > 0) {
      const f = s % 132 === 0 ? -1 : 1;
      const bx = x + f * 16,
        by = y + 13 + 5 * Math.sin(s * 0.08);
      const paint = f === 1 ? 0xf45032 : 0x1f98ad;
      place(leaf, paint, bx, by, z, 7, 8, 7);
      place(leaf, cream, bx, by, z, 7.22, 4, 7.22);
      place(leaf, amber, bx, by, z, 7.3, 1.7, 7.3);
      place(pole, wood, bx, by - 5, z, 1.8, 1.3, 1.8);
      for (const side of [-1, 1])
        post(iron, bx + side * 0.65, by - 4, z, 0.09, 1.7, 0.09);
    }
    if (
      orchard &&
      s % 24 === 0 &&
      s > 0 &&
      Math.abs(yaw(s + 10) - yaw(s)) > 0.13
    ) {
      const f = Math.sign(yaw(s + 10) - yaw(s)) || 1;
      const edge = x + f * (width + 2.2);
      post(iron, edge, y + 1.4, z, 0.17, 2.8, 0.2);
      post(iron, edge, y + 2.5, z, 3.4, 1.6, 0.19);
      for (const shift of [-0.95, 0, 0.95])
        for (const side of [-1, 1])
          post(
            0xffd32b,
            edge + shift,
            y + 2.5 + side * 0.31,
            z + 0.13,
            0.32,
            0.92,
            0.08,
            0,
            0,
            -side * f * 0.77,
            true,
          );
    }
    if (orchard && s % 9 === 0)
      post(cream, x, y + 0.024, z, 0.13, 0.032, 3, pitch(s), yaw(s));
    if (orchard && s % 132 === 24) {
      for (const f of [-1, 1]) {
        post(iron, x + f * width, y + 3, z, 0.26, 6, 0.28);
        for (let j = 0; j < 7; j++)
          place(
            banner,
            j % 2 ? 0xf04324 : amber,
            x + f * (j + 0.5),
            y + 5.5 + j * j * 0.018,
            z,
            0.91,
            0.98,
            0.07,
            Math.PI,
          );
      }
      post(iron, x, y + 6.4, z, 14.6, 0.093, 0.11);
    }
  }
  const chunks = [];
  const standard = propMaterial(game, 0xffffff),
    litMaterial = new T.MeshBasicMaterial();
  for (const { g, records, lit } of batch.values()) {
    const obj = new T.InstancedMesh(
      g,
      lit ? litMaterial : standard,
      records.length,
    );
    const c = new T.Color();
    records.forEach(([m, color], i) => {
      obj.setMatrixAt(i, m);
      obj.setColorAt(i, c.set(color));
    });
    obj.castShadow = !lit;
    obj.receiveShadow = !lit;
    obj.computeBoundingSphere();
    chunks.push(obj);
    scene.add(obj);
  }
  return (s) => {
    for (const m of chunks) {
      const { center, radius } = m.boundingSphere;
      const depth = -center.z - s;
      m.visible = depth + radius > -25 && depth - radius < (pass ? 235 : 168);
    }
  };
}
