import { lagoon, palmFrond, cascade } from "./orchardCoast.js";
import * as T from "three";

// A stack of rings with a distinct colour on each band. Reuse a single
// fluted silhouette across a whole mesa field or balloon fleet.
function profile(rings, count, paint, flute = 0) {
  const pts = [],
    colors = [],
    uv = [],
    ix = [];
  function point(i, j, c) {
    const [y, r] = rings[j],
      a = (i * 2 * Math.PI) / count;
    const w =
      r *
      (1 +
        flute *
          (Math.sin(a * 5) +
            0.5 * Math.sin(a * 9) +
            0.2 * Math.cos(a * 7 + y * 5)));
    pts.push(
      w * Math.cos(a),
      y + flute * 0.23 * Math.sin(a * 3),
      w * Math.sin(a),
    );
    colors.push(...new T.Color(c).toArray());
    uv.push(i / count, y);
  }
  for (let j = 1; j < rings.length; j++)
    for (let i = 0; i < count; i++) {
      const k = pts.length / 3,
        c = paint(i, j);
      point(i, j - 1, c);
      point(i, j, c);
      point(i + 1, j, c);
      point(i + 1, j - 1, c);
      ix.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
  return geometry(pts, colors, ix, uv);
}
function geometry(points, colors, indices, uv) {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

export function orchardWorld({
  scene,
  circuit,
  cx,
  cy,
  pitch,
  yaw,
  finish,
  width,
  rand,
  propMaterial,
  place,
  post,
  pole,
  rock,
  leaf,
  light,
  palette,
}) {
  const coast = circuit === 1,
    farm = circuit === 2,
    desert = !circuit;
  const cream = 0xfff3d0,
    navy = 0x23203b,
    amber = 0xffba19,
    red = 0xff3433,
    teal = 0x06c4bf,
    wood = 0x803934;
  const stripe = coast ? 0x167ccc : red;
  const frond = coast ? palmFrond() : null;
  const hip = new T.ConeGeometry(0.72, 1, 4);
  const cone = new T.ConeGeometry(0.5, 1, 10);
  const flag = new T.ConeGeometry(0.5, 1, 4);
  const strata = desert
    ? [
        0x8c3e52, 0xd76544, 0xbd4840, 0xff9649, 0xd55734, 0xb54039, 0xed703b,
        0xffb762, 0xffd778,
      ]
    : coast
      ? [
          0x344857, 0x829191, 0xb4b299, 0x73a43b, 0xa4a290, 0xb6ad9a, 0x45844b,
          0x6eaa2c, 0x91ca32,
        ]
      : [
          0x244b69, 0x346161, 0x42735c, 0x6b9244, 0x729348, 0x74a94a, 0x8dbc39,
          0xb2c834, 0xcfe964,
        ];
  const cliff = profile(
    coast || farm
      ? [
          [-0.3, 0.83],
          [0.13, 0.72],
          [0.29, 0.55],
          [0.38, 0.51],
          [0.42, 0.49],
          [0.65, 0.42],
          [0.78, 0.35],
          [0.86, 0.32],
          [0.97, 0.21],
          [1, 0],
        ]
      : [
          [-0.3, 0.83],
          [0.12, 0.65],
          [0.27, 0.45],
          [0.33, 0.4],
          [0.36, 0.4],
          [0.47, 0.33],
          [0.79, 0.31],
          [0.89, 0.33],
          [0.97, 0.33],
          [1, 0],
        ],
    21,
    (i, j) => strata[j - 1],
    coast ? 0.177 : 0.115,
  );
  const balloon = profile(
    [
      [-0.67, 0.11],
      [-0.39, 0.31],
      [-0.2, 0.45],
      [0.08, 0.5],
      [0.28, 0.44],
      [0.43, 0.3],
      [0.49, 0.17],
      [0.51, 0],
    ],
    24,
    (i, j) =>
      j === 1 || j === 7
        ? amber
        : j === 3
          ? i % 2
            ? cream
            : amber
          : i % 4 < 2
            ? cream
            : stripe,
    0.016,
  );
  const length = finish + 230;
  // The shoulders dip below tidal inlets and widen into grassy hills.
  for (const f of [-1, 1]) {
    const pts = [],
      cols = [],
      idx = [],
      uv = [];
    const offsets = [0, 1, 2, 4, 6, 9, 14, 21, 31, 50, 80, 130, 200];
    for (let s = -48; s <= length; s += 2) {
      for (let j = 0; j < offsets.length; j++) {
        const a = offsets[j],
          u = Math.sin(s * 0.035 + f + a * 0.042),
          v = Math.cos(0.126 * s + a * 0.183),
          hill = Math.min(1, a / 22);
        let h = cy(s) - 0.06 + hill * (1.3 + u * 2 + v * 0.6 + rand() * 0.55);
        if (coast)
          h -=
            Math.max(0, a - 4.8 - 1.2 * Math.sin(s * 0.117 + f) - 0.75 * u) *
            (f > 0 ? 1.28 + u * 0.18 : 0.82 + 0.27 * u);
        if (farm) h += hill * hill * (6 + u * 5 + v * 1.5);
        if (desert) h += hill * (1 + u) * 2;
        const i = pts.length / 3,
          r = offsets.length;
        pts.push(cx(s) + f * (width + 0.18 + a), h, -s);
        uv.push(a, s);
        const tint = new T.Color(
          coast
            ? a < 3
              ? 0x78b62c
              : a < 5
                ? 0xa1c936
                : 0xffe399
            : farm
              ? 0xa8cb32
              : 0xf59450,
        ).multiplyScalar(0.86 + 0.13 * v + 0.1 * u + 0.15 * rand());
        cols.push(...tint.toArray());
        if (j && s > -48) idx.push(i - r - 1, i - r, i, i, i - 1, i - r - 1);
      }
    }
    const mat = propMaterial("rally", 0xffffff);
    mat.side = T.DoubleSide;
    mat.vertexColors = true;
    const ground = new T.Mesh(geometry(pts, cols, idx, uv), mat);
    ground.receiveShadow = true;
    scene.add(ground);
    if (coast) lagoon(scene, ground.geometry);
  }
  for (let s = -24; s < length; s += 3) {
    const x = cx(s),
      y = cy(s),
      z = -s,
      t = (s + 792) % 792;
    const rot = yaw(s),
      slope = pitch(s),
      span = 3.04 / Math.cos(rot);
    for (const f of [-1, 1]) {
      const edge = x + f * (width + 0.39);
      // Continuous impact rail with reflective inserts.
      post(navy, edge, y + 0.19, z, 0.51, 0.35, span, slope, rot);
      post(
        s % 6 ? stripe : cream,
        edge,
        y + 0.48,
        z,
        0.54,
        0.33,
        span,
        slope,
        rot,
      );
      post(navy, edge, y + 0.68, z, 0.58, 0.09, span, slope, rot);
      post(
        coast ? 0x72ffff : 0xffdf77,
        edge - (f * 0.294) / Math.cos(rot),
        y + 0.67,
        z,
        0.04,
        0.054,
        span * 0.91,
        slope,
        rot,
        0,
        true,
      );
      post(navy, edge + f * 0.23, y + 0.36, z, 0.21, 0.81, 0.25);
      if (s % 24 === 0) {
        const delta = yaw(s + 10) - rot;
        if (Math.abs(delta) > 0.12 && f === Math.sign(delta)) {
          const X = edge + f * 1.94;
          post(navy, X, y + 1.5, z, 0.17, 3, 0.17);
          post(cream, X, y + 2.42, z, 3.42, 1.69, 0.16);
          post(navy, X, y + 2.42, z + 0.075, 3.32, 1.59, 0.11);
          for (const i of [-1, 0, 1])
            for (const side of [-1, 1])
              post(
                0xffde28,
                X + i * 0.94,
                y + 2.42 + 0.28 * side,
                z + 0.15,
                0.32,
                0.95,
                0.07,
                0,
                0,
                -side * f * 0.77,
                true,
              );
        }
      }
      if (s % 18 === 0) {
        const H = (farm ? 11 : coast ? 15 : 14) + rand() * (coast ? 32 : 26);
        const X = f * (68 + rand() * 32);
        if (!coast || rand() > 0.25) {
          place(
            cliff,
            0xffffff,
            X,
            -5,
            z,
            (coast ? 28 : 22) + rand() * 24,
            H + 9,
            29,
            0,
            rand() * 6,
          );
          if (coast)
            for (let i = 0; i < 11; i++) {
              const a = i * 2.4,
                dx = Math.cos(a),
                dz = Math.sin(a),
                h = (i % 5) * 0.16;
              const P = X + dx * (19 - h * 14),
                Z = z + dz * (14 - h * 10);
              place(
                rock,
                i % 3 ? 0x667366 : 0x8b826e,
                P,
                -3 + H * h,
                Z,
                11,
                8 + (i % 4),
                10,
                0,
                i,
              );
              place(
                rock,
                i % 2 ? 0x57871e : 0x2f803d,
                P,
                1 + H * h,
                Z,
                10,
                3.6,
                9,
                0,
                i,
              );
            }
          for (let i = 0; i < 3; i++)
            place(
              cliff,
              0xffffff,
              X - f * (6 + rand() * 12),
              -5,
              z + rand() * 16,
              5 + rand() * 13,
              H * (0.4 + rand() * 0.7),
              14,
              0,
              rand() * 6,
            );
        }
      }
      if (desert && s % 12 === 0 && Math.sin(t * 0.03 + f) > 0.05) {
        const X = edge + f * (19 + rand() * 7);
        place(
          cliff,
          0xffffff,
          X,
          y - 3,
          z,
          11 + rand() * 9,
          10 + rand() * 15,
          15,
          0,
          rand() * 6,
        );
        place(
          cliff,
          0xffffff,
          X - f * 5,
          y - 2,
          z + 5,
          6,
          5 + rand() * 10,
          6,
          0,
          rand() * 4,
        );
      }
      for (let n = 0; n < 3; n++) {
        const d = rand() * (coast ? 3.25 : 5) + 0.85,
          K = rand() * (coast ? 1.21 : 1.85) + 0.38;
        place(
          rock,
          palette(
            desert
              ? [0x92474b, 0xcc6034, 0xff9955]
              : [0x357258, 0x68a740, 0x96cd26, 0x77747c, 0xc1beb4],
          ),
          cx(s - n * 0.86) + f * (width + d + K * 0.62),
          y + 0.12,
          z + n * 0.86,
          K * 1.5,
          K,
          K,
          rand(),
          rand(),
        );
        if (n === 1 && coast)
          for (let i = 0; i < 5; i++) {
            place(
              rock,
              i % 3 === 0 ? 0xff7b91 : 0xff315f,
              edge + f * (d + K * 0.62) + 0.32 * Math.sin(i * 4),
              y + K * 0.49 + 0.1,
              z + 0.86 + 0.34 * Math.cos(i * 4),
              0.38,
              0.31,
              0.36,
            );
          }
        if (n === 0)
          for (let k = 0; k < 5; k++)
            place(
              rock,
              palette([0x338759, 0x79b133, 0xb8d82f]),
              edge + f * (d + 0.8) + 0.24 * (k - 2),
              y + 0.55,
              z,
              0.29,
              1.26,
              0.4,
              rand() - 0.5,
              k,
              -0.5 * (k - 2),
            );
      }
      if (
        s % 9 === 0 &&
        rand() > (coast ? (t >= 300 && t <= 473 ? 0.86 : 0.65) : 0.22)
      ) {
        const X = edge + f * (coast ? 2.8 : 3 + rand() * 4);
        const H = (farm ? 6 : coast ? 8.9 : 2) + rand() * 3;
        if (desert) {
          const green = 0x51a452;
          place(rock, green, X, y + H * 0.43, z, 0.93, H * 1.32, 0.92);
          for (const sign of [-1, 1]) {
            const Y = y + H * (0.43 + sign * 0.13);
            place(
              rock,
              green,
              X + sign * 0.56,
              Y,
              z,
              0.62,
              1.3,
              0.58,
              0,
              0,
              sign * 1.5,
            );
            place(rock, green, X + sign, Y + 0.4, z, 0.54, 1.47, 0.54);
            place(rock, 0xff4369, X + sign, Y + 1.13, z, 0.39, 0.43, 0.38);
          }
        } else {
          place(
            pole,
            coast ? 0xc98b4b : wood,
            X,
            y + H * 0.39,
            z,
            0.87,
            H,
            0.87,
            0,
            0,
            0.12 * f,
          );
          if (coast)
            for (let j = 0; j < 9; j++) {
              const k = H * j * 0.092,
                w = 0.94 - j * 0.029;
              place(
                pole,
                0x8f5833,
                X + (H * 0.39 - k) * f * 0.12,
                y + k,
                z,
                w,
                0.084,
                w,
                0,
                0,
                0.12 * f,
              );
            }
          for (let i = 0; i < 8; i++) {
            const a = i * 2.4 + (coast ? 0.78 * Math.sin(s * f) : 0),
              b = Math.cos(a),
              c = -Math.sin(a);
            const Y = y + H * 0.8 + (i % 3) * 0.66;
            const green = palette([0x468834, 0x74b521, 0x9cce29, 0xc9cf29]);
            if (coast) {
              const P = X - H * 0.053 * f;
              place(
                frond,
                green,
                P,
                y + H * 0.856,
                z,
                1,
                1,
                1,
                0,
                a,
                (i % 3) * 0.23 - 0.17,
              );
              if (i < 3)
                place(
                  rock,
                  0xea9821,
                  P + b * 0.45,
                  y + H * 0.83,
                  z + c * 0.45,
                  0.76,
                  0.84,
                  0.76,
                );
            } else {
              place(
                leaf,
                green,
                X + b * 1.34,
                Y,
                z + c * 1.34,
                4,
                3.4,
                3.55,
                0,
                a,
              );
              place(
                rock,
                i % 2 ? red : 0xff8a16,
                X + b * 2.47,
                Y - 1.11,
                z + c * 2.47,
                0.72,
                0.72,
                0.72,
              );
            }
          }
        }
      }
    }
    if (coast && [312, 351, 402, 456].includes(t)) {
      const side = t === 312 || t === 402 ? 1 : -1;
      const H = t === 351 || t === 456 ? 31 : 24;
      const X = x + side * 31;
      cascade(scene, X - side * 3, z + 3, H, side);
      place(cliff, 0xffffff, X + side * 3, -6, z - 3, 18, H + 3, 19);
      for (let i = 0; i < 12; i++) {
        const a = i * 2.4;
        place(
          rock,
          i % 2 ? 0x407657 : 0x79ad2d,
          X + Math.cos(a) * 6,
          H - 5,
          z - 2 + Math.sin(a) * 4,
          5,
          3,
          5,
          0,
          a,
        );
        place(
          rock,
          i % 2 ? 0x6b685b : 0x43565c,
          X - side * 7 + i - 6,
          -3,
          z + 6 + i - 6,
          5,
          3 + (i % 5),
          5,
          0,
          a,
        );
      }
    }
    if (desert && t >= 300 && t <= 474 && t % 15 === 0) {
      const f = t % 30 ? -1 : 1,
        X = x + 17 * f;
      for (let i = -3; i <= 3; i++) {
        const a = i * 0.17,
          H = 16 - 3 * Math.abs(i) + 4 * Math.sin(t + i);
        const c = [0xff8035, 0xff342e, 0xca2761, 0xf24560][Math.abs(i)];
        place(
          pole,
          c,
          X - 5 * Math.sin(a),
          y + H * 0.35,
          z + i,
          3.8,
          H,
          3.8,
          0,
          0,
          a,
        );
        place(
          cone,
          amber,
          X - (5 + H * 0.5 + 2) * Math.sin(a),
          y + H * 0.35 + (H * 0.5 + 2) * Math.cos(a),
          z + i,
          2.8,
          4.3,
          2.8,
          0,
          0,
          a,
        );
      }
    }
    if (farm && (t === 348 || t === 453)) {
      const X = x + (t === 348 ? -31 : 31),
        Y = y + 18;
      for (const sign of [-1, 1])
        post(red, X + sign * 5, Y - 10, z, 1.12, 24, 1.12, 0, 0, sign * 0.45);
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8,
          dx = Math.cos(a),
          dy = Math.sin(a);
        const P = X + dx * 14,
          Q = Y + dy * 14;
        post(cream, X + dx * 7, Y + dy * 7, z, 14, 0.24, 0.28, 0, 0, a);
        post(amber, P, Q, z, 0.58, 5.76, 0.52, 0, 0, a);
        place(leaf, i % 2 ? 0xff7629 : red, P, Q - 1, z + 1, 3.4, 3, 3.2);
        place(
          leaf,
          0x74ba33,
          P + 0.58,
          Q + 0.65,
          z + 1,
          2,
          0.62,
          1,
          0,
          0,
          0.42,
        );
        place(light, cream, P, Q - 1, z + 2.5, 1.8, 1, 0.42, 0, 0, 0, true);
      }
      place(leaf, amber, X, Y, z + 1, 6, 6, 3);
    }
    if ((coast || farm) && t % 132 === 54 && (t < 300 || t > 473)) {
      const f = t % 264 === 54 ? -1 : 1;
      // Painted harbor houses grouped around a small headland.
      const base = x + f * 28;
      if (coast) place(cliff, 0xffffff, base, -9, z, 31, 11, 24);
      for (let j = -1; j <= 1; j++) {
        const X = base + f * j * 5.5,
          Z = z + j * j * 3,
          H = 6 + ((j + 1) % 3) * 2;
        const paint = [0xf4a46c, cream, 0xffd157][j + 1];
        post(paint, X, H / 2 - 2, Z, 5.2, H + 4, 5.35);
        post(wood, X, H, Z, 5.8, 0.42, 5.8);
        place(hip, 0xe75225, X, H + 1.5, Z, 6.35, 3, 6.35, 0, Math.PI * 0.25);
        post(cream, X + 1.45, H + 1.9, Z, 1, 3, 1);
        if (j === 0) {
          place(pole, cream, X, H + 3, Z, 3.8, 5, 3.8);
          place(cone, teal, X, H + 6.7, Z, 4.4, 3, 4.4);
          place(
            light,
            amber,
            X,
            H + 4.2,
            Z + 1.55,
            1.4,
            1.4,
            0.4,
            0,
            0,
            0,
            true,
          );
        }
        for (let n = -4; n <= 4; n++)
          post(
            n % 2 ? cream : j ? red : teal,
            X + n * 0.58,
            H - 2.9,
            Z + 3.35,
            0.58,
            0.17,
            1.55,
            0.3,
          );
        post(wood, X, H - 2.7, Z + 3.1, 5.5, 0.24, 1.25);
        for (let k = -2; k <= 2; k++)
          place(
            rock,
            k % 2 ? 0x56811a : 0xcf3570,
            X + k,
            H - 2.45,
            Z + 3.6,
            1.25,
            0.64,
            0.9,
          );
        for (let l = H - 1.7; l > 0; l -= 2.57)
          for (const k of [-1, 1]) {
            post(navy, X + k * 1.2, l, Z + 2.7, 1.16, 1.67, 0.19);
            post(0x3bb0be, X + k * 1.2, l, Z + 2.8, 0.82, 1.4, 0.08);
            post(cream, X + k * 1.2, l - 0.88, Z + 2.89, 1.46, 0.21, 0.5);
            post(navy, X - f * 2.66, l, Z + k * 1.2, 0.16, 1.68, 1.1);
          }
      }
    }
    if (s % 9 === 0)
      post(cream, x, y + 0.024, z, 0.12, 0.035, span * 0.8, slope, rot);
    if (t % 99 === 45) {
      const side = t % 198 === 45 ? -1 : 1;
      const X = x + side * (11 + rand() * 16),
        Y = y + 14 + rand() * 9;
      place(balloon, 0xffffff, X, Y, z, 11, 11, 11);
      post(wood, X, Y - 9, z, 2, 1.6, 2);
      post(amber, X, Y - 8.32, z, 2.19, 0.32, 2.19);
      for (const sign of [-1, 1])
        post(navy, X + sign * 0.88, Y - 7.55, z, 0.09, 1.95, 0.09);
    }
    if (t % 132 === 30) {
      for (const f of [-1, 1])
        post(navy, x + f * (width + 0.65), y + 4, z, 0.14, 8.2, 0.14);
      for (let j = -9; j <= 9; j++) {
        const X = x + j * 0.81,
          Y = y + 6.48 + j * j * 0.017;
        post(wood, X, Y, z, 0.9, 0.064, 0.07, 0, 0, j * 0.042);
        place(
          flag,
          [red, cream, amber, teal][(j + 9) % 4],
          X,
          Y - 0.54,
          z,
          0.79,
          1.11,
          0.1,
          Math.PI,
          0,
          -0.04 * j,
        );
        place(
          light,
          0xffff9a,
          X + 0.38,
          Y - 0.02,
          z,
          0.17,
          0.18,
          0.17,
          0,
          0,
          0,
          true,
        );
      }
    }
    if (desert && (t === 111 || t === 594)) {
      // Eroded sandstone arch. Tall piers flare into connected slabs,
      // with a darker seam directly beneath the sunlit cap.
      for (const side of [-1, 1]) {
        const X = x + side * 19;
        place(cliff, 0xffffff, X, y - 4, z, 17, 23, 18, 0, side);
        place(cliff, 0xffffff, X + side * 6, y - 4, z - 4, 9, 28, 10, 0, side);
      }
      for (let i = -6; i <= 6; i++) {
        const X = x + i * 2.75,
          Y = y + 17.5 - i * i * 0.15;
        const r = -0.102 * i;
        place(
          rock,
          i % 2 ? 0xb8452a : 0xcc582f,
          X,
          Y,
          z,
          8,
          5 + Math.abs(i) * 0.74,
          6.5,
          0.13,
          i * 0.04,
          r,
        );
        place(rock, 0xff9954, X, Y + 2.1, z, 7.6, 2.25, 7.2, 0.02, 0, r * 0.72);
      }
    }
    if (coast && t % 99 === 63) {
      const X = x + 31;
      place(rock, cream, X, -3.25, z, 11, 2.2, 3.3);
      place(rock, red, X, -3.3, z, 11.4, 1.4, 3.6);
      post(navy, X, 3, z, 0.16, 14, 0.16);
      place(flag, cream, X - 1.9, 4.6, z, 4.7, 9, 0.3, 0, 0, -0.33);
      place(
        flag,
        t % 198 === 63 ? red : amber,
        X + 1.95,
        4,
        z,
        4.4,
        8,
        0.3,
        0,
        0,
        0.35,
      );
      for (let i = -9; i <= 9; i++)
        post(
          0xaaffee,
          X + i * 0.69,
          -3.67,
          z + Math.sin(i * 3) * 2.4,
          0.83,
          0.03,
          0.16,
        );
    }
    if (!desert && (t === 111 || t === 363 || t === 594)) {
      const X = x + (t === 363 ? -1 : 1) * 18;
      if (coast) {
        place(cliff, 0xffffff, X, -7, z, 12, 8, 12);
        for (let i = 0; i < 13; i++)
          place(
            rock,
            i % 2 ? 0x605572 : 0xb6a591,
            X + 6 * Math.cos(i * 2.4),
            -3.42,
            z + 6 * Math.sin(i * 2.4),
            4,
            2 + (i % 4),
            3.8,
            0,
            i,
          );
      }
      place(pole, cream, X, y + 5, z, 8, 21, 8);
      for (let n = 0; n < 4; n++) {
        const d = 3.92 - 0.2 * n;
        post(navy, X, y + 2 + n * 3, z + d, 0.91, 1.42, 0.23);
        post(teal, X, y + 2 + n * 3, z + d + 0.12, 0.62, 1.15, 0.12);
      }
      for (let i = 0; i < 3; i++)
        place(
          pole,
          red,
          X,
          y + 1 + i * 6,
          z,
          8.1 - i * 0.83,
          2.8,
          8.1 - i * 0.83,
        );
      place(pole, navy, X, y + 15.5, z, 7, 0.62, 7);
      place(light, 0xffee81, X, y + 17, z, 4.4, 4.2, 4.4, 0, 0, 0, true);
      place(cone, red, X, y + 20, z, 7.3, 4, 7.3);
      if (farm)
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2 + 0.55;
          post(
            wood,
            X - 4 * Math.sin(a),
            y + 13 + 4 * Math.cos(a),
            z + 4,
            0.4,
            8,
            0.33,
            0,
            0,
            a,
          );
          post(
            cream,
            X - 5 * Math.sin(a),
            y + 13 + 5 * Math.cos(a),
            z + 4.3,
            1.73,
            5,
            0.17,
            0,
            0,
            a,
          );
        }
    }
    if (t === 228 || t === 510) {
      for (const f of [-1, 1]) {
        const X = x + f * (width + 4);
        post(wood, X, y + 4, z, 1, 13, 2.3);
        post(wood, x + f * 8, y + 7, z, 0.77, 9, 0.91, 0, 0, f * 0.79);
      }
      for (const f of [-1, 1]) {
        const X = x + f * 24;
        post(navy, X, y + 9, z, 1.5, 30, 2.7);
        post(stripe, X, y + 14, z + 1.4, 0.64, 19, 0.36);
        post(cream, X, y + 23, z, 2.1, 1.2, 3.1);
        place(light, amber, X, y + 24.3, z, 0.95, 0.95, 0.95, 0, 0, 0, true);
      }
      post(wood, x, y + 10, z, 68, 1.4, 3.2);
      for (let j = -19; j <= 19; j++) {
        if (Math.abs(j) <= 14) {
          const h = 2.75 + j * j * 0.046;
          post(
            navy,
            x + j * 1.68,
            y + 11 + h,
            z,
            1.82 * Math.hypot(1, j * 0.0548),
            0.23,
            0.23,
            0,
            0,
            Math.atan(j * 0.0548),
          );
          post(wood, x + j * 1.68, y + 11 + h / 2, z, 0.088, h, 0.09);
        }
        post(j % 2 ? stripe : cream, x + j * 1.68, y + 11, z, 1.68, 0.78, 3.3);
        place(
          light,
          j % 2 ? amber : cream,
          x + j * 1.68,
          y + 9.22,
          z + 1.59,
          0.46,
          0.56,
          0.46,
          0,
          0,
          0,
          true,
        );
      }
    }
  }
}
