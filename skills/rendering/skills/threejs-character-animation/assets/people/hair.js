import { BufferGeometry, Color, Float32BufferAttribute, Mesh } from 'three';
import { hairMaterial } from './materials.js';
import { smooth } from './weights.js';

// Hair as strands: thin ribbons that start on the scalp, follow it and end in a
// point. Millimetres in the frame of the head bone, on the same surface as the
// skin.
const noise = (seed) => {
  let s = (seed * 2654435761) >>> 0;
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) >>> 0;
    return ((s ^ (s >>> 13)) >>> 0) / 4294967296;
  };
};
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  unit = (a) => {
    const l = Math.sqrt(dot(a, a)) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  };

// The height of the hairline above the head bone for a direction around the
// head: 0 is the front, pi the back.
function hairline(x, z, figure = 0) {
  const a = Math.abs(Math.atan2(x, z - 4));
  return 139 - 2 * figure - (13 - 6 * figure) * Math.exp(-(((a - 0.62) / 0.2) ** 2)) * -0.55 - 52 * smooth(0.74, 1.12, a) - 14 * smooth(1.12, 1.3, a) - 30 * (1 - figure) * smooth(1.24, 1.34, a) * smooth(1.52, 1.44, a) + 26 * smooth(1.45, 1.62, a) - 78 * smooth(1.66, 2.15, a);
}
// How far a point sticks out where the ear is.
const onEar = (x, y, z, w) => smooth(68 * w, 72 * w, Math.abs(x)) * smooth(35, 30, Math.hypot(y - 57, z + 8));
export const scalp = (x, y, z, figure, w) => smooth(-4, 5, y - hairline(x, z, figure) + 2.4 * Math.sin(x * 0.9) * Math.sin(z * 1.1 + 1)) * (1 - onEar(x, y, z, w));

export function grow(head, volume, profile, detail = 1) {
  const { hairStyle: style, figure, seed } = profile,
    random = noise(seed + 5),
    mm = 0.001,
    // Distance and slope of the head, both in millimetres.
    d = (p) => volume.at(p[0] * mm + head[0], p[1] * mm + head[1], p[2] * mm + head[2]) / mm,
    slope = (p) => {
      const s = 1.2,
        a = d([p[0] + s, p[1] - s, p[2] - s]),
        b = d([p[0] - s, p[1] - s, p[2] + s]),
        c = d([p[0] - s, p[1] + s, p[2] - s]),
        e = d([p[0] + s, p[1] + s, p[2] + s]);
      return unit([a - b - c + e, c - a - b + e, b - a - c + e]);
    },
    middle = [0, 96, 0],
    // The head grows out of the neck, so the search ends there.
    far = 118;
  // The point of the skin in a direction from the middle of the head.
  const skin = (dir) => {
    let t = 60;
    for (let i = 0; i < 12; i++) {
      const e = d(add(middle, dir, t));
      t -= e * 0.92;
      if (Math.abs(e) < 0.05) break;
    }
    return add(middle, dir, dir[2] < 0 ? Math.min(far, t) : t);
  };
  const position = [],
    normal = [],
    uv = [],
    color = [],
    index = [];
  const base = new Color(profile.hairColor),
    tone = new Color();
  // One ribbon along `path`, with the outside facing `ups`.
  const ribbon = (path, ups, width, shade = 1, tip = 0, root = 0.42) => {
    const first = position.length / 3,
      warm = 0.86 + 0.3 * random(),
      n = path.length;
    for (let i = 0; i < n; i++) {
      const along = unit(sub(path[Math.min(n - 1, i + 1)], path[Math.max(0, i - 1)])),
        up = ups[i],
        side = unit(cross(along, up)),
        t = i / (n - 1),
        w = (width / detail) * 0.5 * (0.3 + 0.7 * smooth(0, 0.22, t)) * (1 - (1 - tip) * smooth(0.45, 1, t) ** 1.3);
      // Two corners per step. Their normals lean apart, so it shades as round.
      for (const s of [-1, 1]) {
        const p = add(path[i], side, s * w);
        position.push(p[0] * mm, p[1] * mm, p[2] * mm);
        normal.push(...unit(add(up, side, s * 0.75)));
        uv.push(0.5 + 0.5 * s, t);
        // Darker at the root, lighter where the sun gets at it.
        tone.copy(base).multiplyScalar(shade * warm * (root + (1.14 - root) * smooth(0, 0.45, t)));
        color.push(tone.r, tone.g, tone.b);
      }
      if (i)
        for (const a of [first + 2 * i - 2]) index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  };
  // Lets a strand run over the head. `way` gives the direction it wants to go
  // and `lift` its height above the skin.
  const comb = (root, length, steps, way, lift) => {
    const path = [],
      ups = [];
    let p = root;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps,
        n = slope(p),
        e = d(p) - lift(t, p);
      p = add(p, n, -e);
      // It ends where the ear begins.
      if (i > 1 && ear(p)) break;
      path.push(p);
      ups.push(n);
      let w = way(p, t, n);
      w = unit(add(w, n, -dot(w, n)));
      p = add(p, w, length / steps);
    }
    return [path, ups];
  };
  // Roots spread evenly over the scalp, about `count` of them.
  const roots = (count, { edge = 2.5, keep = () => true } = {}) => {
    const list = [],
      total = Math.round(count * detail * 1.6);
    for (let i = 0; i < total; i++) {
      const y = 1 - (1.88 * (i + 0.5)) / total,
        a = i * 2.399963 + 0.5 * random(),
        r = Math.sqrt(1 - y * y),
        p = skin([r * Math.sin(a), y, r * Math.cos(a)]);
      if (p[1] > hairline(p[0], p[2], figure) + edge * random() && keep(p)) list.push(p);
    }
    return list;
  };
  const ear = (p) => onEar(...p, profile.faceWidth) > 0.2;

  if (style === 'crop') {
    for (const p of roots(8000)) {
      if (ear(p)) continue;
      const top = smooth(118, 158, p[1]),
        l = 9 + 17 * top + 5 * random(),
        swirl = 1.4 * Math.sin(p[0] * 0.11 + 2) + 1.2 * Math.sin(p[2] * 0.09) + 1.1 * (random() - 0.5);
      const [path, ups] = comb(p, l, 3, () => [p[0] * 0.012 * (1 - top) + 0.55 * swirl * top, -1.1 * (1 - top) - 0.1, 0.9 * top + 0.12 - 0.3 * (1 - top)], (t) => 0.4 + (2.5 + 9 * top) * t ** 0.8 * (0.7 + 0.6 * random()));
      ribbon(path, ups, 1.3 + 0.7 * top, 0.9 + 0.2 * random());
    }
  } else if (style === 'bun') {
    const knot = unit([0, 0.62, -0.95]);
    const gather = (p, t) => {
      const a = unit(sub(p, middle)),
        k = t ** 0.9,
        q = unit(add([a[0] * (1 - k), a[1] * (1 - k), a[2] * (1 - k)], knot, k * (1 + 0.55 * Math.max(0, 0.4 - dot(a, knot)) * (1 - k))));
      return skin(q);
    };
    for (const p of [...roots(1500, { edge: 9 }), ...roots(5200, { edge: 0, keep: (q) => q[1] < hairline(q[0], q[2], figure) + 5 })]) {
      if (ear(p)) continue;
      const path = [],
        ups = [],
        fine = p[1] < hairline(p[0], p[2], figure) + 5,
        high = (fine ? 1.4 : 2.4) + 2.2 * random(),
        j = 2 * (random() - 0.5);
      for (let i = 0; i <= 9; i++) {
        const t = i / 9,
          q = gather(p, t * 0.965),
          n = slope(q);
        path.push(add(add(q, n, 0.3 + high * smooth(0, 0.16, t) * (1 - 0.35 * smooth(0.8, 1, t))), [j * Math.sin(3.1 * t), 0, 0]));
        ups.push(n);
      }
      ribbon(path, ups, fine ? 1.5 : 3.2, 0.92 + 0.16 * random(), 0.5, 0.86);
    }
    const root = skin(knot),
      out = unit(add(knot, [0, 0.35, 0])),
      c = add(root, out, 25),
      u = unit(cross(out, [1, 0, 0])),
      v = unit(cross(out, u));
    // The knot: strands wound around it in both directions.
    for (let i = 0; i < 420 * detail; i++) {
      const start = random() * 6.283,
        spin = (random() < 0.12 ? -1 : 1) * (1.5 + 1.2 * random()),
        from = -0.95 + 0.5 * random(),
        to = Math.min(1, from + 0.9 + 0.9 * random()),
        R = 28 + 2.6 * Math.sin(start * 3 + from * 5) + 2.5 * random(),
        path = [],
        ups = [];
      for (let k = 0; k <= 8; k++) {
        const h = from + ((to - from) * k) / 8,
          a = start + (spin * k) / 8,
          r = Math.sqrt(Math.max(0, 1 - h * h)),
          n = unit(add(add([out[0] * h, out[1] * h, out[2] * h], u, r * Math.cos(a)), v, r * Math.sin(a)));
        path.push(add(add(c, n, R), out, -0.18 * R * h));
        ups.push(n);
      }
      ribbon(path, ups, 3.8, 0.88 + 0.22 * random(), 0.25, 0.7);
    }
    // Fine loose hairs at the temples and the neck.
    for (const p of roots(1300, { edge: -5, keep: (q) => q[1] < hairline(q[0], q[2], figure) + 3 })) {
      const [path, ups] = comb(p, 9 + 9 * random(), 4, (q) => add(sub(root, q), [0, 10 - 20 * random(), 0]), (t) => 0.3 + 2.4 * t);
      ribbon(path, ups, 0.9, 1.1);
    }
  } else {
    // Short at the sides, longer on top: up from the forehead, over and back.
    for (const p of roots(5000)) {
      if (ear(p)) continue;
      const top = smooth(118, 150, p[1]) * smooth(-86, -30, p[2]);
      if (top > 0.4 && random() < 0.4) continue;
      const front = smooth(0, 85, p[2]),
        lock = Math.sin(p[0] * 0.17 + 0.05 * p[2] + seed) + 0.6 * Math.sin(p[0] * 0.09 - p[2] * 0.08),
        l = 8 + (38 + 22 * front + 6 * lock) * top + 9 * random() * top + 4 * random();
      const over = smooth(0.08, 0.45, top);
      const way = (q, t) => [over * (0.8 + 0.25 * lock + 0.7 * t), over * 1.2 - 1, over * (-0.2 + 0.75 * front - 1.3 * t * front) - 0.35];
      const high = 7 + 9 * front + 3 * lock * front + 5 * random();
      const [path, ups] = comb(p, l, top > 0.12 ? 9 : 4, way, (t) => 0.4 + 2 * t * (1 - top) + top * high * Math.sin(Math.PI * Math.min(1, 0.06 + 0.84 * t)) ** 0.75);
      ribbon(path, ups, 1.6 + 1.5 * top, 0.8 + 0.34 * random());
    }
  }
  // Brows.
  for (const s of [1, -1])
    for (let i = 0; i < 190 * detail; i++) {
      const u = (i + random()) / (190 * detail),
        row = random() - 0.5,
        x = 11.5 + 37 * u,
        y = 80.5 + (5.6 + 1.6 * figure) * Math.sin(Math.min(1, u * 1.08) * 2.25) * (1 - 0.18 * figure) + row * (9 - 2.8 * figure) * (1 - 0.72 * u ** 2) * (0.6 + 0.4 * smooth(0, 0.2, u)),
        way = unit([s * (0.7 + 0.4 * smooth(0, 0.3, u)), 0.7 - 1.2 * u - 0.5 * row, 0]),
        p = front(d, [s * x, y]);
      const [path, ups] = comb(p, 4 + 4 * smooth(0, 0.3, u) + 2 * random(), 3, () => way, (t) => 0.2 + 0.7 * Math.sin(2.4 * t));
      ribbon(path, ups, 0.62, 0.95);
    }
  if (profile.beard) {
    const { beard } = profile.face;
    for (let i = 0, made = 0; i < 30000 && made < 7500 * detail; i++) {
      const a = (random() * 2 - 1) * 1.9,
        p = skin(unit([Math.sin(a), -1.45 + 1.4 * random(), Math.cos(a)]));
      if (random() > beard(...p) ** 1.5 || onEar(...p, profile.faceWidth) > 0.05) continue;
      made++;
      const [path, ups] = comb(p, 5.5 + 3.5 * random(), 3, () => [0.25 * Math.sign(p[0]) * (random() - 0.2), -1, 0.15], (t) => 0.2 + 3 * t);
      ribbon(path, ups, 0.68, 0.75 + 0.4 * random());
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new Float32BufferAttribute(color, 3));
  g.setIndex(index);
  const mesh = new Mesh(g, hairMaterial());
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.name = 'Hair';
  return mesh;
}

// The point of the face at x and y, seen from the front.
function front(d, [x, y]) {
  let z = 130;
  for (let i = 0; i < 30; i++) {
    const e = d([x, y, z]);
    z -= e * 0.9;
    if (e < 0.05) break;
  }
  return [x, y, z];
}
