import * as T from "three";

// Dark residue and the lighter material exposed along the lip of a scrape.
const palette = {
  wood: [0x432921, 0xffdaa2],
  grass: [0x564123, 0xd9c476],
  sand: [0x94593a, 0xffefc3],
  clay: [0x652b22, 0xffba77],
  concrete: [0x212632, 0xe8d9bb],
  rubber: [0x14151c, 0xdaa77c],
  steel: [0x3c302b, 0xcce4ef],
};

export function wear(parent, x, y, z, width, depth, kind = "wood", seed = 1) {
  const [dark, light] = (palette[kind] || palette.wood).map((c) => new T.Color(c));
  const loose = ["sand", "grass", "clay"].includes(kind);
  const road = kind === "concrete" || kind === "rubber";
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const jitter = () => random() - 0.5;
  const positions = [],
    colors = [],
    indices = [];
  const halfW = width / 2,
    halfD = depth / 2;

  // Sweep a feathered stroke along a shallow arc. The same topology serves
  // for dust, skid marks and the short, jagged segments of a fracture.
  function stroke(u, v, angle, length, radius, bend, color, opacity, steps = 6) {
    const c = Math.cos(angle),
      s = Math.sin(angle);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps - 0.5;
      const taper = 1 - 4 * t * t;
      const row = positions.length / 3;
      const r = radius * (0.7 + random() * 0.6) * Math.sqrt(taper);
      for (let j = -1; j <= 1; j++) {
        const offset = bend * taper + j * r;
        positions.push(
          T.MathUtils.clamp(u + c * length * t - s * offset, -halfW, halfW),
          0,
          T.MathUtils.clamp(v + s * length * t + c * offset, -halfD, halfD),
        );
        colors.push(color.r, color.g, color.b, j === 0 ? opacity * taper : 0);
        if (i && j < 1) {
          const k = row + j + 1;
          indices.push(k - 3, k - 2, k, k, k - 2, k + 1);
        }
      }
    }
  }

  function crack(u, v, angle, length, count) {
    for (let i = 0; i < count; i++) {
      const a = angle + jitter() * 1.55;
      const du = Math.cos(a) * length,
        dv = Math.sin(a) * length;
      stroke(u + du / 2, v + dv / 2, a, length * 1.65, 0.012, 0, dark, 0.32, 3);
      u += du;
      v += dv;
      if (i === 2 && count > 4) crack(u, v, angle + 1.1, length * 0.6, 4);
    }
  }

  const count = Math.min(120, Math.ceil(width * depth * 0.42) + 2);
  for (let i = 0; i < count; i++) {
    const u = jitter() * width,
      v = jitter() * depth;
    const angle = road
      ? Math.PI / 2 + jitter() * 0.65
      : kind === "steel"
        ? jitter() * 0.3
        : random() * Math.PI;
    const len = (0.35 + random()) * (road ? 1.8 : loose ? 0.65 : 0.42);
    if ((kind === "concrete" || kind === "clay") && random() < 0.17) {
      crack(u, v, random() * 6.28, 0.07 + random() * 0.13, 8);
      continue;
    }
    const bend = kind === "steel" ? 0 : len * jitter() * 0.18;
    const tint = random() < (loose ? 0.45 : 0.22) ? light : dark;
    stroke(u, v, angle, len, loose ? 0.19 : 0.085, bend, tint, loose ? 0.16 : 0.075);
    for (let n = 0; n < (loose ? 7 : 3); n++) {
      const across = jitter() * (loose ? 0.29 : 0.075);
      const along = loose ? jitter() * len : 0;
      const a = u + along * Math.cos(angle) - across * Math.sin(angle);
      const b = v + along * Math.sin(angle) + across * Math.cos(angle);
      stroke(
        a,
        b,
        angle,
        len * (loose ? random() * 0.27 : 0.8 + 0.4 * random()),
        0.007 + random() * 0.016,
        loose ? 0 : bend,
        n === 2 ? light : tint,
        0.19,
      );
    }
  }

  // Reserve identical strokes for the last 32 contacts in the same draw.
  const start = positions.length / 3;
  const staticIndices = indices.length;
  function contact(u, v, angle, length) {
    const r = length * (loose ? 0.35 : 0.19);
    stroke(u, v, angle, length, r, 0, dark, 0.4);
    stroke(u, v, angle, length * 1.18, r * 0.29, r * 0.65, light, 0.23);
  }
  for (let i = 0; i < 32; i++) contact(0, 0, 0, 0);
  const stride = (positions.length / 3 - start) / 32;
  const geometry = new T.BufferGeometry();
  const pos = new T.Float32BufferAttribute(positions, 3);
  const rgba = new T.Float32BufferAttribute(colors, 4);
  geometry.setAttribute("position", pos);
  geometry.setAttribute("color", rgba);
  geometry.setIndex(indices);
  geometry.boundingSphere = new T.Sphere(new T.Vector3(), Math.hypot(halfW, halfD));
  const mesh = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({
      transparent: true,
      vertexColors: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  mesh.position.set(x, y, z);
  parent.add(mesh);
  positions.length = colors.length = indices.length = 0;
  geometry.setDrawRange(0, staticIndices);
  let hits = 0;
  // Parent coordinates, with angle measured from +X towards +Z.
  return (hitX, hitZ, angle = 0, length = 0.24) => {
    if (Math.abs(hitX - x) > halfW || Math.abs(hitZ - z) > halfD) return;
    const offset = start + (hits++ % 32) * stride;
    contact(hitX - x, hitZ - z, angle, length);
    pos.set(positions, offset * 3);
    rgba.set(colors, offset * 4);
    pos.addUpdateRange(offset * 3, positions.length);
    rgba.addUpdateRange(offset * 4, colors.length);
    pos.needsUpdate = rgba.needsUpdate = true;
    geometry.setDrawRange(0, staticIndices + Math.min(32, hits) * indices.length);
    positions.length = colors.length = indices.length = 0;
  };
}
