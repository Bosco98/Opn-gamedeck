import * as T from "three";
import dirt from "./rushArt/trail/scree.webp";
import course from "./rushArt/trail/course.webp";

// A ribbon and two fixture batches per sector, irrespective of post count.
function batch() {
  const vertices = [],
    colors = [],
    uv = [],
    indices = [];
  function quad(a, b, c, d, bottom = 1, top = 0, left = 0, right = 1) {
    const i = vertices.length / 3;
    vertices.push(...a, ...b, ...c, ...d);
    uv.push(left, bottom, right, bottom, right, top, left, top);
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  function solid(shape, color, pos, size, rotation) {
    const m = new T.Matrix4().compose(
      pos,
      rotation || new T.Quaternion(),
      new T.Vector3(...size),
    );
    const p = new T.Vector3(),
      tint = new T.Color(color);
    const start = vertices.length / 3;
    for (let j = 0; j < shape.attributes.position.count; j++) {
      p.fromBufferAttribute(shape.attributes.position, j).applyMatrix4(m);
      vertices.push(p.x, p.y, p.z);
      colors.push(tint.r, tint.g, tint.b);
    }
    if (shape.index) for (const i of shape.index.array) indices.push(start + i);
    else for (let i = start; i < vertices.length / 3; i++) indices.push(i);
  }
  function mesh(group, mat) {
    if (!vertices.length) return;
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    if (colors.length)
      geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    if (uv.length) geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const obj = new T.Mesh(geo, mat);
    obj.receiveShadow = true;
    obj.castShadow = !!colors.length;
    group.add(obj);
  }
  return { quad, solid, mesh };
}

const cube = new T.BoxGeometry(),
  chip = new T.OctahedronGeometry(1),
  boulder = new T.DodecahedronGeometry(1);
const log = new T.CylinderGeometry(0.5, 0.5, 1, 12);
const up = new T.Vector3(0, 1, 0);
const ink = 0x182239,
  red = 0xf84212,
  gold = 0xffc323,
  wood = 0x783e23;
function fixtures(parts) {
  function box(pos, w, h, d, color) {
    parts.solid(cube, color, new T.Vector3(...pos), [w, h, d]);
  }
  function beam(a, b, r, color, shape = cube) {
    const start = new T.Vector3(...a),
      end = new T.Vector3(...b);
    const axis = end.clone().sub(start);
    parts.solid(
      shape,
      color,
      start.lerp(end, 0.5),
      [r, axis.length(), r],
      new T.Quaternion().setFromUnitVectors(up, axis.normalize()),
    );
  }
  return { box, beam };
}

let surface, graphics, pending;
function texture(map) {
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export function loadTrail() {
  if (!pending) {
    const loader = new T.TextureLoader();
    pending = Promise.all(
      [dirt, course].map((url) => loader.loadAsync(url)),
    ).then(([a, b]) => {
      surface = texture(a);
      graphics = texture(b);
    });
  }
  return pending;
}

export function rushTrail(
  scene,
  { cx, cy, width, length, jumps, pads, obstacles, side: flank },
) {
  const ground = surface ?? texture(new T.TextureLoader().load(dirt));
  ground.wrapT = T.RepeatWrapping;
  const roadMat = new T.MeshLambertMaterial({ map: ground });
  const printMat = new T.MeshLambertMaterial({
    map: graphics ?? texture(new T.TextureLoader().load(course)),
    side: T.DoubleSide,
  });
  const paint = new T.MeshLambertMaterial({ vertexColors: true });
  const point = (s, x, y = 0) => [cx(s) + x, cy(s) + y, -s];
  const groups = [];
  let seed = 81;
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const span = 96;
  const lift = batch(),
    cable = fixtures(lift),
    stations = [];

  for (let base = 0; base < length + 72; base += span) {
    const group = new T.Group();
    groups.push({ base, group });
    scene.add(group);
    const road = batch(),
      signs = batch(),
      parts = batch();
    const { box, beam } = fixtures(parts);
    const within = (s) => s >= base && s < base + span;
    function panel(a, b, c, d, row, flip = false) {
      signs.quad(
        a,
        b,
        c,
        d,
        1 - (row * 192 + 188) / 2048,
        1 - (row * 192 + 4) / 2048,
        flip ? 1 : 0,
        flip ? 0 : 1,
      );
    }
    const edge = (s, side) =>
      point(
        s,
        side *
          (width +
            0.2 +
            0.12 * Math.sin(s * 3 + side) +
            0.12 * Math.cos(s * 0.8)),
        0.024,
      );
    for (let s = base || -24; s < base + span; s++) {
      const a = edge(s, -1),
        b = edge(s, 1),
        c = edge(s + 1, 1),
        d = edge(s + 1, -1);
      road.quad(
        a,
        b,
        c,
        d,
        s / 22 + 0.11 * Math.sin(s * 0.14),
        (s + 1) / 22 + 0.11 * Math.sin((s + 1) * 0.14),
      );
      for (const [p, q] of [
        [b, c],
        [d, a],
      ]) {
        const drop = ([x, y, z]) => [x, y - 0.45, z];
        road.quad(drop(p), drop(q), q, p, 0, 0.02, 0.02, 0.09);
      }
      for (const side of [-1, 1]) {
        for (let k = 0; k < 2; k++) {
          const size = 0.035 + random() ** 3 * 0.14;
          const loc = point(
            s + random(),
            side * (width + 0.1 - random() ** 3 * 1.7),
            0.014,
          );
          parts.solid(
            chip,
            [0x8e5538, 0xb98969, 0x67402b, 0xc8ab90][
              k + Math.floor(random() * 2)
            ],
            new T.Vector3(...loc),
            [size, size * 0.51, size * 0.82],
          );
        }
      }
    }
    for (const side of [-1, 1]) {
      const x = side * (width + 0.12);
      for (let s = base; s < Math.min(base + span, length + 1); s += 6) {
        const flag =
          s === 12 || s === 18 || (s + (side === 1 ? 12 : 0)) % 36 === 0;
        box(point(s, x, 0.35), 0.11, 1.5, 0.11, wood);
        box(point(s, x, 0.98), 0.126, 0.18, 0.126, gold);
        if (s > 0 && flag && (s < 76 || s > 92)) {
          const f = (h, w) => point(s - w * 0.35, x + side * w, h);
          beam(f(0.6, 0), f(4.56, 0), 0.064, ink);
          panel(
            f(4.52, 0.02),
            f(1.08, 0.02),
            f(1.38, 0.83),
            f(4.32, 0.83),
            3 + (s % 72 ? 1 : 0),
            side === -1,
          );
        }
        if ((s + (side === 1 ? 18 : 0)) % 48 >= 36) continue;
        if ((s + (side === 1 ? 0 : 24)) % 48 === 0) {
          panel(
            point(s, x, 0.12),
            point(s + 6, x, 0.12),
            point(s + 6, x, 0.92),
            point(s, x, 0.92),
            0,
            side === 1,
          );
        } else
          for (let i = 0; i < 3; i++) {
            const tape = (j, h) =>
              point(s + 2 * j, x, h - (j === 1 || j === 2 ? 0.125 : 0));
            signs.quad(
              tape(i, 0.78),
              tape(i + 1, 0.78),
              tape(i + 1, 0.9),
              tape(i, 0.9),
              0.504,
              0.528,
              i / 3,
              (i + 1) / 3,
            );
          }
      }
    }

    for (const { s, x } of pads) {
      if (!within(s)) continue;
      for (const d of [-2, -1, 0]) {
        for (const sign of [-1, 1]) {
          beam(
            point(s + d, x + 0.95 * sign, 0.06),
            point(s + d + 0.55, x, 0.06),
            0.16,
            0x0fd7da,
          );
        }
      }
    }
    for (const { s, x, w, len, h } of jumps) {
      if (!within(s)) continue;
      const ramp = (i, side, dy = 0) =>
        point(
          s - len + (len * i) / 32,
          x + side * w * 0.5,
          0.044 + h * (i / 32) ** 1.5 + dy,
        );
      for (let i = 0; i < 32; i++) {
        signs.quad(
          ramp(i, -1),
          ramp(i, 1),
          ramp(i + 1, 1),
          ramp(i + 1, -1),
          i / 64,
          (i + 1) / 64,
        );
        for (const side of [-1, 1]) {
          if (i % 4 === 0) {
            const foot = point(
              s - len + (len * (i + 4)) / 32,
              x + side * w * 0.5,
              -0.08,
            );
            beam(ramp(i, side, -0.1), ramp(i + 4, side, -0.1), 0.16, wood);
            beam(foot, ramp(i + 4, side, -0.08), 0.15, wood);
            beam(foot, ramp(i, side, -0.12), 0.093, 0xb57641);
          }
        }
      }
      for (const side of [-1, 1]) {
        beam(ramp(32, side, -0.1), ramp(32, side, 1.12), 0.065, ink);
        box(ramp(32, side, 0.91), 0.11, 0.43, 0.115, red);
      }
    }
    for (const { s, x, w, type } of obstacles) {
      if (!within(s)) continue;
      if (type === "log") {
        const at = (u) => point(s, x + w * u, 0.29);
        beam(at(-0.5), at(0.5), 0.58, wood, log);
        for (const side of [-1, 1]) {
          beam(at(side * 0.5), at(side * 0.505), 0.49, 0xf0b06b, log);
          beam(at(side * 0.39), at(side * 0.45), 0.59, red, log);
          beam(at(side * 0.35), at(side * 0.39), 0.59, 0xffeabb, log);
        }
      } else {
        for (const side of [-1, 1, 0]) {
          parts.solid(
            boulder,
            side ? 0x645858 : 0x81706a,
            new T.Vector3(...point(s + 0.12 * side, x + side * w * 0.33)),
            [w * (side ? 0.17 : 0.34), side ? 0.37 : 0.62, side ? 0.4 : 0.55],
          );
        }
      }
    }
    for (const s of [6, length]) {
      if (!within(s)) continue;
      const a = width + 0.35,
        height = s === length ? 9 : 3.7;
      for (const side of [-1, 1]) {
        if (s === length)
          box(point(s, a * side, height * 0.5), 0.53, height + 1, 0.64, ink);
        else {
          const truss = (x, h) => point(s, side * a + x, h);
          for (const dx of [-0.21, 0.21])
            beam(truss(dx, 0), truss(dx, 5.05), 0.075, ink);
          for (let j = 0; j < 6; j++) {
            beam(
              truss(-0.21, 2.32 + j * 0.45),
              truss(0.21, 2.77 + j * 0.45),
              0.051,
              ink,
            );
            beam(
              truss(0.21, 2.32 + j * 0.45),
              truss(-0.21, 2.77 + j * 0.45),
              0.051,
              ink,
            );
          }
          beam(truss(0, 2.1), truss(-side, 2.92), 0.092, ink);
        }
        box(point(s, a * side, 1.1), 0.86, 2.6, 0.87, red);
        for (const y of [2, 2.2])
          box(point(s, a * side, y), 0.89, 0.09, 0.9, gold);
      }
      if (s === 6) {
        for (const y of [4.6, 5])
          box(point(s, 0, y), a * 2 + 0.48, 0.081, 0.27, ink);
        for (let j = 0; j < 24; j++) {
          const x = a * (j / 12 - 1);
          beam(
            point(s, x, j % 2 ? 4.6 : 5),
            point(s, x + a / 12, j % 2 ? 5 : 4.6),
            0.055,
            ink,
          );
        }
      }
      box(point(s, 0, height), a * 2 + (s === 6 ? -0.48 : 1), 1.62, 0.75, ink);
      panel(
        point(s - 0.39, -a, height - 0.74),
        point(s - 0.39, a, height - 0.74),
        point(s - 0.39, a, height + 0.74),
        point(s - 0.39, -a, height + 0.74),
        s === length ? 2 : 1,
      );
      if (s === length)
        for (let j = 0; j < 2; j++)
          for (let i = 0; i < 32; i++) {
            box(
              point(s + j * 0.31, width * ((i + 0.5) / 16 - 1), 0.038),
              width / 16,
              0.028,
              0.31,
              (i + j) % 2 ? ink : 0xffffff,
            );
          }
    }
    // Trestle roof and open lattice sides. Keep the camera clear even on
    // extended launches by starting well beyond the landing zone.
    if (flank < 0 && within(76)) {
      const truss = 0x714228,
        cap = 0x713528;
      for (let s = 76; s <= 92; s += 4) {
        const joint = (side, h) => point(s, side * 5.46, h);
        for (const side of [-1, 1]) {
          beam(joint(side, -0.5), joint(side, 6.4), 0.35, truss);
          beam(joint(side, 6), point(s, 0, 7.45), 0.24, wood);
          if (s === 76)
            beam(point(75.5, side * 6, 6.3), point(75.5, 0, 7.92), 0.43, wood);
          beam(joint(side, 4), point(s, side * 3.1, 6), 0.24, wood);
          box(joint(side, 1.3), 0.44, 0.38, 0.44, ink);
          if (s === 92) continue;
          const next = (h) => point(s + 4, side * 5.46, h);
          for (const h of [0.3, 2.8, 5.95])
            beam(joint(side, h), next(h), 0.24, truss);
          beam(joint(side, 0.3), next(2.8), 0.2, wood);
          beam(joint(side, 2.8), next(0.3), 0.2, wood);
          for (let j = 0; j < 6; j++) {
            const offs = side * (j + 0.5);
            beam(
              point(s, offs, 7.63 - Math.abs(offs) * 0.265),
              point(s + 4, offs, 7.63 - Math.abs(offs) * 0.265),
              1.045,
              cap,
            );
          }
        }
        beam(joint(1, 5.92), joint(-1, 5.92), 0.32, truss);
      }
      for (let s = 76; s < 92; s += 0.25) {
        const across = (x) => point(s, x, -0.063);
        beam(
          across(-5.34),
          across(5.34),
          0.239,
          [0x905535, 0xa86941, 0x995937][Math.floor(s * 4) % 3],
        );
      }
      panel(
        point(75.4, -3, 5.53),
        point(75.4, 3, 5.53),
        point(75.4, 3, 6.6),
        point(75.4, -3, 6.6),
        0,
      );
    }

    // Compact timber viewing decks with a staggered second row.
    for (const [index, s] of [
      8, 9, 16, 17, 22, 148, 298, 540, 698, 1006, 1168,
    ].entries()) {
      if (!within(s)) continue;
      const side = flank;
      if (index === 1 || index === 3) continue;
      const stand = (z, x, y) => point(s + z, side * (x + 5.63), y);
      for (let row = 0; row < (s < 20 ? 1 : 2); row++) {
        const floor = (s < 20 ? 0.67 : 1.35) + row * 0.77;
        for (const z of [-3, 0, 3])
          beam(
            stand(z, row + 0.69, -1),
            stand(z, row + 0.69, floor),
            0.25,
            wood,
          );
        beam(
          stand(-3.6, row + 0.69, floor - 0.52),
          stand(3.6, row + 0.69, floor - 0.52),
          1.06,
          wood,
        );
        for (let i = 0; i < 8; i++) {
          const z = i * 0.88 - 3.25 + 0.35 * row;
          const pos = (dz, dx, h) => stand(z + dz, row + 0.64 + dx, floor + h);
          const c = [red, 0xf9ece3, gold, 0x04b9df, ink, 0xf9588f][
            Math.floor(random() * 6)
          ];
          const skin = random() < 0.4 ? 0x975130 : 0xf2ad79;
          const head = 1.42 + random() * 0.23;
          for (const dir of [-1, 1]) {
            beam(pos(dir * 0.105, 0, 0), pos(dir * 0.08, 0, 0.76), 0.15, ink);
            const cheer = random() < 0.52;
            const hand = pos(dir * 0.34, -0.26, head + (cheer ? 0.25 : -0.78));
            const elbow = pos(dir * 0.32, -0.06, head - (cheer ? 0.1 : 0.65));
            beam(pos(dir * 0.17, 0, head - 0.38), elbow, 0.14, c);
            beam(elbow, hand, 0.108, c);
            box(hand, 0.115, 0.126, 0.115, skin);
          }
          box(pos(0, -0.127, head + 0.018), 0.055, 0.062, 0.26, ink);
          box(pos(0, 0, head - 0.58), 0.29, 0.68, 0.4, c);
          parts.solid(
            boulder,
            skin,
            new T.Vector3(...pos(0, 0, head)),
            [0.15, 0.19, 0.16],
          );
          box(
            pos(0, -0.035, head + 0.13),
            0.38,
            0.103,
            0.32,
            random() < 0.4 ? ink : c,
          );
        }
      }
      for (const z of [-3.6, 0, 3.6])
        beam(stand(z, 0, -0.6), stand(z, 0, s < 20 ? 1.52 : 2.2), 0.1, ink);
      beam(
        stand(-3.6, 0, s < 20 ? 1.49 : 2.17),
        stand(3.6, 0, s < 20 ? 1.49 : 2.17),
        0.11,
        gold,
      );
      if (s >= 20)
        panel(
          stand(-3.6, 0, 0.96),
          stand(3.6, 0, 0.96),
          stand(3.6, 0, 2.1),
          stand(-3.6, 0, 2.1),
          0,
          side === 1,
        );
    }

    // Each hot air balloon uses sixteen curved fabric gores.
    for (const [i, s] of [109, 204, 364, 532, 709, 924, 1085, 1224].entries()) {
      if (!within(s)) continue;
      if (flank === 1) continue;
      const x = i % 2 ? 14 : -16;
      const pos = new T.Vector3(...point(s, x, 27 + (i % 3) * 4));
      const profile = [
        [0.66, 0],
        [1, 1.1],
        [2.54, 3.3],
        [3.09, 4.7],
        [3.15, 5.7],
        [2.8, 6.85],
        [2.13, 7.6],
        [1, 8],
        [0, 8.08],
      ].map(([r, y]) => new T.Vector2(r, y));
      for (let j = 0; j < 16; j++) {
        const geo = new T.LatheGeometry(
          profile,
          2,
          (j * Math.PI) / 8,
          Math.PI / 8,
        );
        parts.solid(
          geo,
          j % 2 ? 0xffeabf : [red, 0x008ae4, 0xeb184c][i % 3],
          pos,
          [1, 1, 1],
        );
      }
      box(
        pos
          .clone()
          .add(new T.Vector3(0, -1.57, 0))
          .toArray(),
        1.12,
        0.93,
        1.12,
        wood,
      );
      for (const dx of [-0.48, 0.48])
        for (const dz of [-0.48, 0.48]) {
          beam(
            point(s + dz, x + dx, pos.y - cy(s) - 1.2),
            point(s + dz, x + dx, pos.y - cy(s)),
            0.05,
            ink,
          );
        }
    }
    road.mesh(group, roadMat);
    signs.mesh(group, printMat);
    parts.mesh(group, paint);
  }
  // Each span shares its sag curve with the cabins riding it.
  for (let s = -12; s <= length + 130; s += 126) {
    const x = flank * (stations.length % 2 ? 17 : 8);
    const top = new T.Vector3(...point(s, x, 16));
    stations.push(top);
    cable.beam(point(s, x, -2), top.toArray(), 0.62, 0x455165, log);
    cable.box(top.toArray(), 6, 0.4, 0.8, ink);
    for (const side of [-1, 1]) {
      cable.beam(
        point(s, x, 13.6),
        point(s, x + side * 2.5, 16),
        0.18,
        0x495366,
      );
      cable.box(point(s, x + side * 2.5, 16.2), 0.46, 0.4, 2.6, ink);
    }
  }
  function ride(i, u, side) {
    const pos = stations[i].clone().lerp(stations[i + 1], u);
    pos.x += side * 2.5;
    pos.y += 0.38 - 9 * u * (1 - u);
    return pos;
  }
  const cabins = [];
  for (const side of [-1, 1]) {
    const model = batch(),
      cab = fixtures(model);
    const color = side > 0 ? gold : red;
    cab.box([0, -0.75, 0], 0.12, 1.5, 0.19, ink);
    cab.box([0, -1.55, 0], 2.5, 0.39, 2.22, color);
    cab.box([0, -2.4, 0], 2.38, 1.4, 2.1, 0x1a3952);
    cab.box([0, -2.1, 0], 2.39, 0.19, 2.11, 0x4984a6);
    cab.box([0, -3.32, 0], 2.52, 0.69, 2.22, color);
    cab.box([0, -3.73, 0], 2.23, 0.19, 1.96, ink);
    for (const x of [-1.16, 0, 1.16])
      for (const z of [-1, 1]) {
        cab.box([x, -2.4, z], 0.11, 1.44, 0.12, ink);
      }
    const prototype = new T.Group();
    model.mesh(prototype, paint);
    for (let i = 0; i < stations.length - 1; i++) {
      for (let j = 0; j < 12; j++) {
        cable.beam(
          ride(i, j / 12, side).toArray(),
          ride(i, (j + 1) / 12, side).toArray(),
          0.075,
          ink,
        );
      }
      for (const offset of [0, 0.5]) {
        const obj = prototype.clone();
        scene.add(obj);
        cabins.push({ obj, i, offset, side });
      }
    }
  }
  lift.mesh(scene, paint);
  return function update(s, t = 0) {
    for (const { group, base } of groups)
      group.visible = base < s + 290 && base + span > s - 27;
    for (const { obj, i, offset, side } of cabins) {
      const f = (i + offset + 0.19 + t * 0.032 * side) % (stations.length - 1);
      const u = f < 0 ? f + stations.length - 1 : f;
      obj.position.copy(ride(Math.floor(u), u % 1, side));
      obj.visible = -obj.position.z > s - 12 && -obj.position.z < s + 270;
    }
  };
}
