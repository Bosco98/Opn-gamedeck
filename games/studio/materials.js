import * as T from "three";

// Periodic value noise. Coordinates cover one tile, even on a curved ribbon.
const fract = (v) => v - Math.floor(v);
const clamp = (v) => Math.max(0, Math.min(1, v));
const smooth = (v) => v * v * (3 - 2 * v);
const mix = (a, b, t) => a + (b - a) * t;
function hash(x, y) {
  let n = Math.imul(x + 17, 374761393) + Math.imul(y + 83, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function noise(u, v, cols, rows = cols) {
  const x = fract(u) * cols,
    y = fract(v) * rows;
  const i = Math.floor(x),
    j = Math.floor(y);
  const s = (i + 1) % cols,
    t = (j + 1) % rows;
  const a = smooth(x - i);
  return (
    mix(
      mix(hash(i, j), hash(s, j), a),
      mix(hash(i, t), hash(s, t), a),
      smooth(y - j),
    ) - 0.5
  );
}

function texture(data, size, meters) {
  const map = new T.DataTexture(data, size, size);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.setScalar(1 / meters);
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

const roads = new Map();
function pave(game) {
  // One texel per cm. Bake all layers together so the relief, reflected
  // highlights and pigment line up and stay stable in the distance.
  const size = 512,
    count = size * size;
  const albedo = new Uint8Array(4 * count);
  const normal = new Uint8Array(4 * count);
  const rough = new Uint8Array(4 * count);
  const height = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const x = i % size,
      y = Math.floor(i / size);
    const u = (x + 0.5) / size,
      v = (y + 0.5) / size;
    const cloud = noise(u, v, 5),
      chip = noise(u, v, 65);
    const grain = hash(x, y) - 0.5;
    let tone, warmth, gloss;
    if (game === "pass") {
      // Chipped edges and uneven courses of dressed stone.
      const by = v * 8 + 0.08 * noise(u, v, 16) + 0.04 * chip;
      const row = Math.floor(by) & 7;
      const bx = u * 5 + hash(row, 7) + 0.13 * noise(u, v, 29) + chip * 0.03;
      const tile = hash((Math.floor(bx) + 5) % 5, row);
      const dx = ((0.5 - Math.abs(fract(bx) - 0.5)) * size) / 5;
      const dy = ((0.5 - Math.abs(fract(by) - 0.5)) * size) / 8;
      const edge = Math.min(dx, dy, (dx + dy - 2) * 0.67) + grain * 0.9;
      const face = smooth(clamp((edge - 0.45) / 3));
      tone =
        (0.68 + 0.31 * tile + cloud * 0.18 + chip * 0.16 + grain * 0.12) *
        (0.55 + 0.45 * face);
      warmth = (tile - 0.5) * 0.19;
      height[i] = face * 0.91 + chip * 0.47 + grain * 0.18;
      gloss = face * (0.39 + cloud * 0.24);
    } else if (game === "terrace") {
      const row = Math.floor(y / 32);
      const bx = u * 2 + hash(row, 13);
      const board = hash(Math.floor(bx) % 2, row);
      const dx = (0.5 - Math.abs(fract(bx) - 0.5)) * 256;
      const dy = (y % 32) + 0.5;
      const edge = Math.min(dx, dy, 32 - dy);
      const face = smooth(clamp((edge - 0.4) / 2.1));
      // Growth rings deflect around a knot, with paired recessed fasteners.
      const knot = Math.hypot((fract(bx) - 0.27 - board * 0.48) * 85, dy - 16);
      const wave = v + (noise(u, v, 7, 21) * 4 + 15 / (1 + knot)) / size;
      const fiber = noise(u, wave, 12, 205);
      const rings = Math.sin(wave * Math.PI * 256 + board * 15);
      const nail = clamp(2 - Math.hypot(dx - 5, Math.abs(dy - 16) - 10));
      tone =
        (0.68 +
          board * 0.29 +
          fiber * 0.31 +
          rings * 0.045 +
          grain * 0.08 -
          0.4 * clamp(1 - knot / 3) -
          0.48 * nail) *
        (0.23 + 0.77 * face);
      warmth = 0.12 + (board - 0.5) * 0.18;
      height[i] = face * 1.2 + fiber * 0.26 - 0.53 * nail;
      gloss = face * (0.51 + fiber * 0.18);
    } else {
      const dirt = game === "timber";
      const wash = noise(u, v, 22, dirt ? 6 : 17);
      const grit = noise(u, v, 178);
      const pebble = smooth(clamp((chip + grit * 0.32 - 0.22) * 6));
      tone =
        0.78 +
        cloud * (dirt ? 0.29 : 0.12) +
        wash * (dirt ? 0.34 : 0.065) +
        grit * 0.32 +
        grain * (dirt ? 0.19 : 0.34) +
        pebble * 0.18;
      warmth = (cloud - wash) * (dirt ? 0.2 : 0.065);
      height[i] =
        (dirt ? pebble * 0.62 + wash * 1.6 : pebble * 0.12) +
        grain * 0.19 +
        grit * 0.35;
      gloss = (dirt ? 0.17 : 0.44) + wash * 0.22 + grain * 0.19;
    }
    albedo[4 * i] = 255 * clamp(tone * (1 + warmth));
    albedo[4 * i + 1] = 255 * clamp(tone);
    albedo[4 * i + 2] = 255 * clamp(tone * (1 - warmth));
    albedo[4 * i + 3] = 255;
    rough[4 * i + 1] = 255 * clamp(1 - gloss);
  }
  // Central differences wrap over both seams, including the last course.
  for (let i = 0; i < count; i++) {
    const x = i % size,
      row = i - x;
    const dx =
      height[row + ((x + size - 1) % size)] - height[row + ((x + 1) % size)];
    const dy = height[(i + count - size) % count] - height[(i + size) % count];
    const scale = 127 / Math.hypot(dx, dy, 2);
    normal[4 * i] = Math.round(128 + dx * scale);
    normal[4 * i + 1] = Math.round(128 + dy * scale);
    normal[4 * i + 2] = Math.round(128 + 2 * scale);
    normal[4 * i + 3] = 255;
  }
  return {
    map: texture(albedo, size, 5.12),
    normalMap: texture(normal, size, 5.12),
    roughnessMap: texture(rough, size, 5.12),
  };
}

export function roadMaterial(game, color) {
  if (!roads.has(game)) roads.set(game, pave(game));
  return new T.MeshStandardMaterial({
    color: new T.Color(color).multiplyScalar(1.24),
    side: T.DoubleSide,
    ...roads.get(game),
  });
}

let patina;
function propTexture() {
  const size = 128;
  const data = new Uint8Array(4 * size * size);
  for (let i = 0; i < size * size; i++) {
    const u = (i % size) / size,
      v = Math.floor(i / size) / size;
    const f =
      0.79 +
      noise(u, v, 5) * 0.24 +
      noise(u, v, 19) * 0.19 +
      noise(u, v, 61) * 0.15;
    data.fill(255 * clamp(f), i * 4, i * 4 + 3);
    data[i * 4 + 3] = 255;
  }
  return texture(data, size, 4);
}

export function propMaterial(game, color) {
  patina ??= propTexture();
  const material = new T.MeshLambertMaterial({
    color: new T.Color(color).multiplyScalar(1.26),
    flatShading: true,
    map: patina,
  });
  // One oblique projection covers horizontal and vertical faces, with
  // per-instance variation from placement and a single filtered sample.
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <project_vertex>",
      `
      #include <project_vertex>
      vec4 p = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        p = instanceMatrix * p;
      #endif
      p = modelMatrix * p;
      vMapUv = (mapTransform * vec3(p.xz + p.y * vec2(0.73, -0.81), 1.0)).xy;
    `,
    );
  };
  return material;
}
