// Bodies, faces and clothes are described as soft volumes: ellipsoids and
// tapered capsules that melt into each other like muscle under skin. This file
// holds the volumes and turns any of them into a clean triangle mesh.
// All lengths are metres.

const soft = (a, b, k) => {
  const h = k - Math.abs(a - b);
  return (a < b ? a : b) - (h > 0 ? (h * h) / (4 * k) : 0);
};
const hard = (a, b, k) => -soft(-a, -b, k);
export { soft, hard };

// A volume made of parts. Every part has a frame (origin and three axes), a
// blend radius `k` and an operation: 'add' or 'cut'. The numbers lie in one flat
// array, because a body asks for a few million distances while it is built.
const SIZE = 19;
export class Volume {
  constructor(data = []) {
    this.data = data;
  }

  #push(kind, op, k, a, b, c, flat, { x, y, z, o }) {
    this.data.push(kind, op === 'cut' ? 1 : 0, k, a, b, c, flat, ...x, ...y, ...z, ...o);
    return this;
  }

  ellipsoid(frame, [rx, ry, rz], k = 0.02, op = 'add') {
    return this.#push(0, op, k, rx, ry, rz, 1, frame);
  }

  // From the origin of the frame along its y axis. `flat` squeezes it along x.
  cone(frame, length, r1, r2, k = 0.02, op = 'add', flat = 1) {
    return this.#push(1, op, k, r1, r2, length, flat, frame);
  }

  at(x, y, z) {
    return total(this.data, x, y, z);
  }

  // The parts that can matter within `reach` of a point, as a volume.
  near(x, y, z, reach) {
    const { data } = this,
      far = [];
    let best = 1;
    for (let i = 0; i < data.length; i += SIZE) {
      const d = one(data, i, x, y, z);
      if (!data[i + 1] && d < best) best = d;
      far.push(d);
    }
    const list = [];
    for (let i = 0, j = 0; i < data.length; i += SIZE, j++) if (far[j] < (data[i + 1] ? 0 : best) + 2.2 * reach + data[i + 2]) for (let q = 0; q < SIZE; q++) list.push(data[i + q]);
    const packed = Float64Array.from(list);
    return { at: (a, b, c) => total(packed, a, b, c) };
  }
}

function one(t, i, x, y, z) {
  const dx = x - t[i + 16],
    dy = y - t[i + 17],
    dz = z - t[i + 18],
    u = dx * t[i + 7] + dy * t[i + 8] + dz * t[i + 9],
    v = dx * t[i + 10] + dy * t[i + 11] + dz * t[i + 12],
    w = dx * t[i + 13] + dy * t[i + 14] + dz * t[i + 15],
    p = t[i + 3],
    r = t[i + 4],
    s = t[i + 5];
  if (t[i] === 0) {
    const a = u / p,
      b = v / r,
      c = w / s,
      q = Math.sqrt(a * a + b * b + c * c),
      e = a / p,
      f = b / r,
      h = c / s,
      g = Math.sqrt(e * e + f * f + h * h);
    return g > 1e-9 ? (q * (q - 1)) / g : -Math.min(p, r, s);
  }
  const flat = t[i + 6],
    e = u / flat,
    l = Math.sqrt(e * e + w * w),
    k = (p - r) / s,
    q = Math.sqrt(Math.max(0, 1 - k * k)),
    m = v * q - l * k,
    scale = flat < 1 ? flat : 1;
  if (m < 0) return (Math.sqrt(l * l + v * v) - p) * scale;
  if (m > q * s) return (Math.sqrt(l * l + (v - s) * (v - s)) - r) * scale;
  return (l * q + v * k - p) * scale;
}

function total(t, x, y, z) {
  let d = 1;
  for (let i = 0; i < t.length; i += SIZE) {
    let e = one(t, i, x, y, z);
    const k = t[i + 2];
    if (t[i + 1]) {
      e = -e;
      const h = k - Math.abs(d - e);
      d = (d > e ? d : e) + (h > 0 ? (h * h) / (4 * k) : 0);
    } else {
      const h = k - Math.abs(d - e);
      d = (d < e ? d : e) - (h > 0 ? (h * h) / (4 * k) : 0);
    }
  }
  return d;
}

// Frames. `axis` points along the part, `front` says which way is forward.
export function frame(o, axis = [0, 1, 0], front = [0, 0, 1]) {
  const n = (v) => {
      const l = Math.hypot(...v);
      return v.map((c) => c / l);
    },
    y = n(axis),
    x = n([y[1] * front[2] - y[2] * front[1], y[2] * front[0] - y[0] * front[2], y[0] * front[1] - y[1] * front[0]]),
    z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
  return { x, y, z, o };
}

// Turns a volume into triangles: one vertex per cell the surface passes
// through, moved onto the exact surface, with exact normals. `clip` is a
// function that is positive where the surface is kept: hems, necklines, patches.
export function skinOf(volume, { min, max, cell, clip = null, relax = 2, bump = null, grain = 0.0012 }) {
  const n = min.map((v, i) => Math.max(2, Math.ceil((max[i] - v) / cell) + 1)),
    [nx, ny, nz] = n,
    sample = new Float32Array(nx * ny * nz).fill(NaN),
    id = (i, j, k) => i + nx * (j + ny * k),
    size = 4,
    owner = new Map(),
    raw = (v, x, y, z) => v.at(x, y, z) + (bump ? bump(x, y, z) : 0);
  const radius = (size * cell * Math.sqrt(3)) / 2,
    // Room for the folds, and for a distance that is a little off.
    spare = bump ? 0.007 : 0.002,
    blocks = [],
    seen = new Set(),
    wide = quick(volume);
  const build = (a, b, c, sure) => {
    const at = id(a, b, c);
    if (seen.has(at)) return;
    const x = min[0] + (a + size / 2) * cell,
      y = min[1] + (b + size / 2) * cell,
      z = min[2] + (c + size / 2) * cell;
    if (clip && clip(x, y, z) < -1.5 * radius - 2 * cell) return;
    if (!sure && Math.abs(wide.at(x, y, z)) > 1.15 * radius + spare) return;
    seen.add(at);
    const local = volume.near ? volume.near(x, y, z, radius + 1.5 * cell) : volume;
    blocks.push([a, b, c, local]);
    const ia = Math.min(nx, a + size + 1),
      jb = Math.min(ny, b + size + 1),
      kc = Math.min(nz, c + size + 1);
    for (let k = c; k < kc; k++)
      for (let j = b; j < jb; j++)
        for (let i = a; i < ia; i++) {
          const at = id(i, j, k);
          if (sample[at] !== sample[at]) sample[at] = raw(local, min[0] + i * cell, min[1] + j * cell, min[2] + k * cell);
        }
  };
  for (let c = 0; c < nz - 1; c += size) for (let b = 0; b < ny - 1; b += size) for (let a = 0; a < nx - 1; a += size) build(a, b, c, false);
  // The distance is only an estimate where a form is thin, so a block may be
  // missing. Where the surface leaves a block, the next one is built as well.
  // The list grows during the loop.
  for (const block of blocks)
    for (let axis = 0; axis < 3; axis++)
      for (const side of [0, size]) {
        const next = block.slice(0, 3);
        next[axis] += side ? size : -size;
        if (next[axis] < 0 || next[axis] >= n[axis] - 1) continue;
        const u = (axis + 1) % 3,
          v = (axis + 2) % 3,
          p = block.slice(0, 3);
        p[axis] += side;
        let inside = 0,
          count = 0;
        for (p[u] = block[u]; p[u] <= Math.min(n[u] - 1, block[u] + size); p[u]++)
          for (p[v] = block[v]; p[v] <= Math.min(n[v] - 1, block[v] + size); p[v]++) {
            inside += sample[id(...p)] < 0;
            count++;
          }
        if (inside && inside < count) build(...next, true);
      }
  const points = [],
    locals = [],
    corner = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1],
    edges = [];
  for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) if (!(a & bit)) edges.push([a, a | bit]);
  for (const [a, b, c, local] of blocks)
    for (let k = c; k < Math.min(nz - 1, c + size); k++)
      for (let j = b; j < Math.min(ny - 1, b + size); j++)
        for (let i = a; i < Math.min(nx - 1, a + size); i++) {
          const at = id(i, j, k);
          let inside = 0;
          for (let q = 0; q < 8; q++) inside += sample[at + corner[q]] < 0;
          if (!inside || inside === 8) continue;
          let x = 0,
            y = 0,
            z = 0,
            m = 0;
          for (const [p, q] of edges) {
            const e = sample[at + corner[p]],
              f = sample[at + corner[q]];
            if (e < 0 === f < 0) continue;
            const t = e / (e - f);
            x += (p & 1) + t * ((q & 1) - (p & 1));
            y += ((p >> 1) & 1) + t * (((q >> 1) & 1) - ((p >> 1) & 1));
            z += (p >> 2) + t * ((q >> 2) - (p >> 2));
            m++;
          }
          owner.set(at, points.length / 3);
          locals.push(local);
          points.push(min[0] + (i + x / m) * cell, min[1] + (j + y / m) * cell, min[2] + (k + z / m) * cell);
        }
  const faces = [];
  const step = [1, nx, nx * ny];
  for (const at of owner.keys())
    for (let axis = 0; axis < 3; axis++) {
      const u = step[(axis + 1) % 3],
        v = step[(axis + 2) % 3],
        e = sample[at],
        f = sample[at + step[axis]];
      if (e < 0 === f < 0) continue;
      const q = [owner.get(at), owner.get(at - u), owner.get(at - u - v), owner.get(at - v)];
      if (q.some((x) => x === undefined)) continue;
      if (e >= 0) q.reverse();
      faces.push(q);
    }
  const count = points.length / 3,
    P = Float64Array.from(points),
    N = new Float64Array(points.length);
  const slope = (v, x, y, z, s, out) => {
    // Four corners of a cube are enough for a gradient.
    const a = raw(v, x + s, y - s, z - s),
      b = raw(v, x - s, y - s, z + s),
      c = raw(v, x - s, y + s, z - s),
      d = raw(v, x + s, y + s, z + s);
    out[0] = a - b - c + d;
    out[1] = c - a - b + d;
    out[2] = b - a - c + d;
    const l = Math.sqrt(out[0] ** 2 + out[1] ** 2 + out[2] ** 2) || 1;
    out[0] /= l;
    out[1] /= l;
    out[2] /= l;
    return l / (4 * s);
  };
  // Even out the triangles, then put every point onto the exact surface. The
  // slope of the last step is the normal.
  const sum = new Float64Array(points.length),
    links = new Float64Array(count);
  for (let r = 0; r < relax; r++) {
    sum.fill(0);
    links.fill(0);
    for (const q of faces)
      for (let e = 0; e < 4; e++) {
        const a = q[e],
          b = q[(e + 1) % 4];
        links[a]++;
        links[b]++;
        for (let c = 0; c < 3; c++) {
          sum[3 * a + c] += P[3 * b + c];
          sum[3 * b + c] += P[3 * a + c];
        }
      }
    for (let i = 0; i < count; i++) if (links[i] >= 6) for (let c = 0; c < 3; c++) P[3 * i + c] += 0.5 * (sum[3 * i + c] / links[i] - P[3 * i + c]);
  }
  const g = [0, 0, 0];
  for (let i = 0; i < count; i++)
    for (const step of [cell * 0.12, grain]) {
      const x = P[3 * i],
        y = P[3 * i + 1],
        z = P[3 * i + 2],
        steep = Math.max(0.3, slope(locals[i], x, y, z, step, g)),
        d = Math.max(-cell, Math.min(cell, raw(locals[i], x, y, z) / steep));
      for (let q = 0; q < 3; q++) {
        P[3 * i + q] -= d * g[q];
        N[3 * i + q] = g[q];
      }
    }
  const index = [],
    far = (a, b) => (P[3 * a] - P[3 * b]) ** 2 + (P[3 * a + 1] - P[3 * b + 1]) ** 2 + (P[3 * a + 2] - P[3 * b + 2]) ** 2;
  for (const [a, b, c, d] of faces)
    if (far(a, c) < far(b, d)) index.push(a, b, c, a, c, d);
    else index.push(a, b, d, b, c, d);
  const mesh = { position: Array.from(P), normal: Array.from(N), index, edge: null, rim: [] };
  unfold(mesh);
  return clip ? cut(mesh, clip, cell) : mesh;
}

// Where two surfaces are closer than a cell, a triangle can end up inside out.
// Its corners move to the middle of their neighbours until it lies flat.
function unfold({ position: P, normal: N, index }) {
  for (let round = 0; round < 4; round++) {
    const bad = new Map();
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = [3 * index[i], 3 * index[i + 1], 3 * index[i + 2]],
        ux = P[b] - P[a],
        uy = P[b + 1] - P[a + 1],
        uz = P[b + 2] - P[a + 2],
        vx = P[c] - P[a],
        vy = P[c + 1] - P[a + 1],
        vz = P[c + 2] - P[a + 2],
        x = uy * vz - uz * vy,
        y = uz * vx - ux * vz,
        z = ux * vy - uy * vx,
        l = Math.sqrt(x * x + y * y + z * z);
      if (x * (N[a] + N[b] + N[c]) + y * (N[a + 1] + N[b + 1] + N[c + 1]) + z * (N[a + 2] + N[b + 2] + N[c + 2]) < 0.6 * l) for (const v of [a, b, c]) bad.set(v, new Set());
    }
    if (!bad.size) return;
    for (let i = 0; i < index.length; i++) {
      const near = bad.get(3 * index[i]);
      if (near) for (let q = 0; q < 3; q++) near.add(3 * index[i - (i % 3) + q]);
    }
    for (const [v, near] of bad) {
      near.delete(v);
      for (const list of [P, N]) for (let q = 0; q < 3; q++) list[v + q] = 0.25 * list[v + q] + (0.75 * [...near].reduce((sum, n) => sum + list[n + q], 0)) / near.size;
      const l = Math.hypot(N[v], N[v + 1], N[v + 2]) || 1;
      for (let q = 0; q < 3; q++) N[v + q] /= l;
    }
  }
}

// Cuts a mesh along clip = 0. The cut is a smooth curve, not a staircase.
function cut(mesh, clip, cell) {
  const P = mesh.position,
    N = mesh.normal,
    value = [],
    e = cell * 0.05;
  for (let i = 0; i < P.length; i += 3) {
    let c = clip(P[i], P[i + 1], P[i + 2]);
    if (Math.abs(c) < 0.3 * cell) {
      // Close to the line: slide the point onto it instead of making a sliver.
      for (let r = 0; r < 3; r++) {
        const g = [0, 1, 2].map((q) => (clip(P[i] + e * (q === 0), P[i + 1] + e * (q === 1), P[i + 2] + e * (q === 2)) - c) / e),
          along = g[0] * N[i] + g[1] * N[i + 1] + g[2] * N[i + 2],
          t = g.map((v, q) => v - along * N[i + q]),
          l = t[0] ** 2 + t[1] ** 2 + t[2] ** 2;
        if (l < 0.04) break;
        for (let q = 0; q < 3; q++) P[i + q] -= (c * t[q]) / l;
        c = clip(P[i], P[i + 1], P[i + 2]);
      }
      if (Math.abs(c) < 0.05 * cell) c = 0;
    }
    value.push(c);
  }
  const index = [],
    made = new Map(),
    rim = [];
  const between = (a, b) => {
    const key = a < b ? a + '_' + b : b + '_' + a;
    if (made.has(key)) return made.get(key);
    const t = value[a] / (value[a] - value[b]),
      i = value.length;
    for (const list of [P, N]) for (let q = 0; q < 3; q++) list.push(list[3 * a + q] + t * (list[3 * b + q] - list[3 * a + q]));
    const l = Math.hypot(N[3 * i], N[3 * i + 1], N[3 * i + 2]);
    for (let q = 0; q < 3; q++) N[3 * i + q] /= l;
    value.push(0);
    made.set(key, i);
    return i;
  };
  for (let i = 0; i < mesh.index.length; i += 3) {
    const t = [mesh.index[i], mesh.index[i + 1], mesh.index[i + 2]];
    if (t.every((v) => value[v] <= 0)) continue;
    const poly = [];
    for (let q = 0; q < 3; q++) {
      const a = t[q],
        b = t[(q + 1) % 3];
      if (value[a] >= 0) poly.push(a);
      if (value[a] * value[b] < 0) poly.push(between(a, b));
    }
    for (let q = 2; q < poly.length; q++) index.push(poly[0], poly[q - 1], poly[q]);
    for (let q = 0; q < poly.length; q++) {
      const a = poly[q],
        b = poly[(q + 1) % poly.length];
      if (value[a] === 0 && value[b] === 0) rim.push([a, b]);
    }
  }
  return compact({ position: P, normal: N, index, edge: value, rim });
}

function compact(mesh) {
  const map = new Map(),
    out = { position: [], normal: [], index: [], edge: [], rim: [] },
    use = (i) => {
      if (!map.has(i)) {
        map.set(i, map.size);
        for (let q = 0; q < 3; q++) {
          out.position.push(mesh.position[3 * i + q]);
          out.normal.push(mesh.normal[3 * i + q]);
        }
        out.edge.push(mesh.edge[i]);
      }
      return map.get(i);
    };
  out.index = mesh.index.map(use);
  out.rim = mesh.rim.map((r) => r.map(use));
  return out;
}

// Gives the cut edge of a cloth a rolled hem and an inside, so a sleeve is a
// sleeve and not a sheet of paper.
export function hem(mesh, clip, { thick = 0.0035, deep = 0.012 } = {}) {
  const e = 0.0005,
    ring = new Map(),
    P = mesh.position,
    N = mesh.normal;
  const add = (p, n, edge) => {
    P.push(...p);
    N.push(...n);
    mesh.edge.push(edge);
    return P.length / 3 - 1;
  };
  const strip = (i) => {
    if (ring.has(i)) return ring.get(i);
    const p = P.slice(3 * i, 3 * i + 3),
      n = N.slice(3 * i, 3 * i + 3),
      c = clip(...p),
      g = [0, 1, 2].map((q) => (clip(p[0] + e * (q === 0), p[1] + e * (q === 1), p[2] + e * (q === 2)) - c) / e),
      along = g[0] * n[0] + g[1] * n[1] + g[2] * n[2],
      t = g.map((v, q) => v - along * n[q]),
      l = Math.hypot(...t) || 1,
      d = t.map((v) => v / l),
      at = (up, inn) => p.map((v, q) => v + d[q] * up - n[q] * inn),
      mix = (a, b) => {
        const v = n.map((m, q) => a * m + b * d[q]),
          k = Math.hypot(...v);
        return v.map((m) => m / k);
      };
    const row = [
      add(p, mix(1, -0.35), 0),
      add(at(-0.0012, thick * 0.5), mix(0, -1), -0.001),
      add(at(0, thick), mix(-1, -0.6), -0.002),
      add(at(deep, thick * 1.3), mix(-1, 0), -deep),
    ];
    ring.set(i, row);
    return row;
  };
  for (const [a, b] of mesh.rim) {
    const u = strip(a),
      v = strip(b);
    for (let q = 0; q < 3; q++) mesh.index.push(u[q], u[q + 1], v[q + 1], u[q], v[q + 1], v[q]);
  }
  return mesh;
}

// A volume cut down to what matters in each cube of the given size. Building the
// short list costs as much as a few lookups and saves thousands.
function nearby(volume, size, reach = 0) {
  if (!volume.near) return () => volume;
  const cubes = new Map(),
    radius = (size * Math.sqrt(3)) / 2 + reach;
  return (x, y, z) => {
    const i = Math.floor(x / size),
      j = Math.floor(y / size),
      k = Math.floor(z / size),
      key = i * 1e6 + j * 1e3 + k;
    let found = cubes.get(key);
    if (!found) cubes.set(key, (found = volume.near((i + 0.5) * size, (j + 0.5) * size, (k + 0.5) * size, radius)));
    return found;
  };
}

// The same volume, only quicker to look up.
export function quick(volume) {
  const find = nearby(volume, 0.06);
  return { at: (x, y, z) => find(x, y, z).at(x, y, z), near: volume.near && ((x, y, z, r) => volume.near(x, y, z, r)) };
}

// The distance to the nearest of some volumes, from a grid that is filled in
// where somebody asks. For work that needs many lookups and no fine edges.
export function sampled(volumes, cell) {
  const fast = volumes.map(quick),
    grid = new Map();
  const node = (i, j, k) => {
    // One small whole number per cell, which a Map finds fastest. Good for a body
    // of up to 1024 cells in height and depth, 2.7 m with the finest grid in use.
    const key = (i + 512) * 1048576 + (j + 512) * 1024 + k + 512;
    let d = grid.get(key);
    if (d === undefined) {
      d = 1;
      for (const v of fast) d = Math.min(d, v.at(i * cell, j * cell, k * cell));
      grid.set(key, d);
    }
    return d;
  };
  return {
    at(x, y, z) {
      x /= cell;
      y /= cell;
      z /= cell;
      const i = Math.floor(x),
        j = Math.floor(y),
        k = Math.floor(z),
        u = x - i,
        v = y - j,
        w = z - k,
        row = (b, c) => node(i, b, c) * (1 - u) + node(i + 1, b, c) * u;
      return (row(j, k) * (1 - v) + row(j + 1, k) * v) * (1 - w) + (row(j, k + 1) * (1 - v) + row(j + 1, k + 1) * v) * w;
    },
  };
}

// How much of the sky a point of the mesh sees, from the space around it.
export function openness(space, mesh, { reach = 0.07, steps = 4 } = {}) {
  const out = new Float32Array(mesh.position.length / 3);
  for (let i = 0; i < out.length; i++) {
    const p = 3 * i,
      [x, y, z, a, b, c] = [mesh.position[p], mesh.position[p + 1], mesh.position[p + 2], mesh.normal[p], mesh.normal[p + 1], mesh.normal[p + 2]];
    let shade = 0,
      weight = 1,
      sum = 0;
    for (let s = 1; s <= steps; s++) {
      const h = reach * (s / steps) ** 1.4;
      shade += (weight * Math.max(0, h - Math.max(0, space.at(x + a * h, y + b * h, z + c * h)))) / h;
      sum += weight;
      weight *= 0.8;
    }
    out[i] = 1 - shade / sum;
  }
  return out;
}
