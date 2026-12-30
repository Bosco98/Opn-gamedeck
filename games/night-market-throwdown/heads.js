import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const V = (x, y, z) => new T.Vector3(x, y, z);
const tau = 2 * Math.PI;
const mix = T.MathUtils.lerp;
const clamp = T.MathUtils.clamp;
const bell = (x) => Math.exp(-x * x);
const ink = 0x160e1b;
const gold = 0xf9a531;

// Rows shape the chin, jaw hinge, cheekbone, brow, forehead and skull.
// [height, front, back, half width]. Forward is +X. Eye line is Y=0.
const female = [
  [-0.185, 0.074, 0.046, 0.014],
  [-0.176, 0.128, 0.024, 0.048],
  [-0.148, 0.146, -0.046, 0.087],
  [-0.11, 0.148, -0.089, 0.117],
  [-0.077, 0.144, -0.128, 0.137],
  [-0.037, 0.151, -0.153, 0.151],
  [0, 0.147, -0.161, 0.153],
  [0.036, 0.162, -0.168, 0.154],
  [0.104, 0.146, -0.158, 0.15],
  [0.159, 0.104, -0.117, 0.119],
  [0.198, 0.052, -0.074, 0.075],
  [0.212, -0.006, -0.009, 0.004],
];
const male = [
  [-0.185, 0.131, 0.039, 0.025],
  [-0.178, 0.15, 0.001, 0.077],
  [-0.143, 0.15, -0.082, 0.133],
  [-0.118, 0.143, -0.101, 0.146],
  [-0.071, 0.144, -0.133, 0.148],
  [-0.036, 0.15, -0.159, 0.154],
  [0, 0.148, -0.167, 0.157],
  [0.03, 0.164, -0.169, 0.157],
  [0.08, 0.158, -0.166, 0.159],
  [0.121, 0.14, -0.155, 0.147],
  [0.183, 0.086, -0.101, 0.107],
  [0.21, -0.006, -0.009, 0.004],
];
function dimensions(rings, y) {
  const next = rings.findIndex((r) => r[0] >= y);
  const i = next < 0 ? rings.length - 1 : Math.max(1, next);
  const a = rings[i - 1],
    b = rings[i],
    u = clamp((y - a[0]) / (b[0] - a[0]), 0, 1);
  return [mix(a[1], b[1], u), mix(a[2], b[2], u), mix(a[3], b[3], u)];
}

// Vertex colors give soft occlusion beneath the cheek and a dark hairline.
// Consolidate the many sculpted profiles by material once, before play.
function grid(parent, color, nu, nv, point, material) {
  const pos = [],
    rgb = [],
    indices = [];
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      const u = i / nu,
        v = j / nv;
      const p = point(u, v);
      pos.push(p.x, p.y, p.z);
      const c = typeof color === "function" ? color(p, u, v) : new T.Color(color);
      rgb.push(c.r, c.g, c.b);
      if (i < nu && j < nv) {
        const a = i + j * (nu + 1),
          b = a + nu + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const object = new T.Mesh(geo, material);
  parent.add(object);
  return object;
}

export function createHead(id, style = id) {
  const group = new T.Group();
  const sculpture = new T.Group();
  const skin = id ? 0x995237 : 0xc67748;
  const mat = new T.MeshPhongMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    specular: 0x161015,
    shininess: 31,
  });
  const surface = (...args) => grid(...args, mat);
  const rings = id ? male : female;
  let seed = id ? 149 : 5;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function ball(parent, color, x, y, z, w, h, d) {
    const shape = surface(parent, color, 13, 8, (u, v) => {
      const r = Math.sin(Math.PI * v);
      return V(r * Math.cos(tau * u), -Math.cos(Math.PI * v), r * Math.sin(tau * u));
    });
    shape.position.set(x, y, z);
    shape.scale.set(w, h, d);
    return shape;
  }
  function lock(parent, color, points, width, depth = 1, end = 0.03) {
    const curve = new T.CatmullRomCurve3(points.map((p) => V(...p)));
    const segments = points.length * 3;
    const axes = curve.computeFrenetFrames(segments, false);
    const centers = curve.getSpacedPoints(segments);
    surface(parent, color, 7, segments, (u, v) => {
      const i = Math.round(v * segments),
        r = width * mix(1, end, v ** 1.58);
      return centers[i]
        .clone()
        .addScaledVector(axes.normals[i], r * Math.cos(tau * u))
        .addScaledVector(axes.binormals[i], r * depth * Math.sin(tau * u));
    });
  }
  function profile(y, z) {
    const [front, back, w] = dimensions(rings, y);
    const h = Math.abs(z);
    const flatten = id ? 2.55 : 2.22;
    const contour = Math.sqrt(Math.max(0, 1 - (h / w) ** flatten));
    const bridge = (id ? 0.054 : 0.045) * bell((y + 0.049) / 0.039) * bell(h / 0.021);
    const nostril = 0.012 * bell((y + 0.068) / 0.014) * bell((h - 0.023) / 0.018);
    const socket = 0.014 * bell(y / 0.025) * bell((h - 0.077) / 0.034);
    const cheek = 0.015 * bell((y + 0.046) / 0.026) * bell((h - 0.089) / 0.036);
    const lips = 0.007 * bell((y + 0.106) / 0.016) * bell(h / 0.067);
    return (
      (front + back) / 2 + (front - back) * 0.5 * contour + bridge + nostril + cheek + lips - socket
    );
  }
  surface(
    sculpture,
    (p) => {
      const color = new T.Color(skin);
      if (p.x > 0) {
        const cheek = bell((p.y + 0.049) / 0.037) * bell((Math.abs(p.z) - 0.09) / 0.053);
        color.lerp(new T.Color(id ? 0xab4833 : 0xd65938), 0.41 * cheek);
        if (id && p.y < -0.082)
          color.lerp(new T.Color(0x291a23), 0.58 * T.MathUtils.smoothstep(-p.y, 0.09, 0.172));
      }
      return color.multiplyScalar(0.75 + 0.25 * clamp(p.x * 7, 0, 1));
    },
    60,
    62,
    (u, v) => {
      const y = mix(-0.185, id ? 0.21 : 0.212, v);
      const [front, back, w] = dimensions(rings, y);
      const a = (u + 0.5) * tau,
        z = w * Math.sin(a);
      return V(
        Math.cos(a) >= 0 ? profile(y, z) : (front + back) / 2 + (front - back) * 0.5 * Math.cos(a),
        y,
        z,
      );
    },
  );
  const eyes = [],
    brows = [];
  for (const s of [-1, 1]) {
    ball(sculpture, skin, -0.019, -0.024, s * 0.153, 0.034, 0.053, 0.017).rotation.z = 0.28;
    ball(sculpture, id ? 0x61291f : 0x963e2f, -0.014, -0.02, s * 0.169, 0.021, 0.033, 0.006);
    lock(
      sculpture,
      skin,
      [
        [-0.03, -0.023, s * 0.174],
        [-0.031, 0.002, s * 0.174],
        [0.003, 0.002, s * 0.167],
        [0.004, -0.03, s * 0.173],
      ],
      0.006,
      0.9,
    );
    ball(sculpture, 0x582725, 0.165, -0.068, s * 0.022, 0.008, 0.004, 0.008);
    const eye = new T.Group(),
      brow = new T.Group();
    group.add(eye, brow);
    eyes.push(eye);
    brows.push(brow);
    // Expressive wedge-shaped eye. The sclera closely follows the orbit.
    const edge = (u, v, lift) => {
      const z = s * (0.035 + u * 0.083);
      const h = Math.sin(Math.PI * u) ** 0.64;
      const y = (u - 0.5) * (id ? 0.012 : 0.022) + mix(-0.012, 0.015, v) * h;
      return V(profile(y, z) + 0.0033 + lift + 0.006 * h, y, z);
    };
    surface(eye, 0xffe6ba, 18, 5, (u, v) => edge(u, v, 0));
    const iris = edge(0.38, 0.5, 0.003);
    ball(eye, id ? 0x2c1110 : 0x351910, iris.x, iris.y, iris.z, 0.009, 0.014, 0.013);
    ball(eye, ink, iris.x + 0.007, iris.y, iris.z - s * 0.003, 0.006, 0.011, 0.007);
    ball(eye, 0xfff4d2, iris.x + 0.012, iris.y + 0.005, iris.z - s * 0.003, 0.0024, 0.0025, 0.0025);
    const line = [];
    for (let i = 0; i <= 6; i++) line.push(edge(i / 6, 1, 0.005).toArray());
    line.push([0.103, 0.016, s * 0.129]);
    lock(eye, ink, line, id ? 0.004 : 0.006, 0.95, 0.11);
    lock(
      brow,
      ink,
      [
        [0.163, 0.012, s * 0.028],
        [0.155, 0.02, s * 0.063],
        [0.136, 0.038, s * 0.104],
        [0.103, 0.039, s * 0.129],
      ],
      id ? 0.012 : 0.009,
      0.85,
      0.12,
    );
    if (!id) {
      ball(sculpture, gold, -0.012, -0.065, s * 0.173, 0.009, 0.011, 0.009);
      surface(sculpture, gold, 8, 24, (u, v) => {
        const radius = 0.024 + 0.0037 * Math.cos(u * tau);
        return V(
          -0.011 + radius * Math.sin(v * tau),
          -0.089 + radius * Math.cos(v * tau) * 1.22,
          s * 0.179 + 0.004 * Math.sin(u * tau),
        );
      });
    }
  }
  const mouth = new T.Group();
  mouth.position.set(0.154, -0.109, 0);
  group.add(mouth);
  // Wrap the lip edge around the lower face instead of a straight chord.
  const lip = (u, v) => {
    const z = (u - 0.5) * 0.112;
    const depth = 0.01 * Math.sin(Math.PI * u);
    const y =
      mix(-depth, 0.006 + 0.002 * bell((Math.abs(z) - 0.013) / 0.008), v) - 0.005 * (2 * u - 1) ** 2;
    return V(profile(-0.109 + y, z) - 0.154 + 0.006, y, z);
  };
  surface(mouth, 0x351117, 18, 4, lip);
  const teeth = surface(mouth, 0xffe7c9, 14, 2, (u, v) => {
    const p = lip(0.15 + 0.7 * u, 0.47 + 0.34 * v);
    p.x += 0.001;
    return p;
  });
  lock(
    mouth,
    id ? 0x74342c : 0x991f24,
    Array.from({ length: 9 }, (_, i) => lip(i / 8, 1).toArray()),
    0.004,
    0.87,
    0.52,
  );
  ball(mouth, id ? 0x9b4c36 : 0xc84234, 0.002, -0.008, 0, 0.005, 0.004, 0.04);
  if (id) {
    // Trimmed goatee and a stippled fade running under the jaw.
    lock(
      sculpture,
      ink,
      [
        [0.15, -0.148, 0],
        [0.155, -0.177, 0],
        [0.135, -0.192, 0],
      ],
      0.016,
      1.8,
      0.13,
    );
    for (const s of [-1, 1]) {
      lock(
        sculpture,
        ink,
        [
          [0.154, -0.093, s * 0.006],
          [0.15, -0.095, s * 0.033],
          [0.144, -0.11, s * 0.057],
        ],
        0.006,
        1,
        0.45,
      );
      lock(
        sculpture,
        ink,
        [
          [0.131, -0.174, s * 0.042],
          [0.091, -0.164, s * 0.094],
          [0.018, -0.144, s * 0.131],
        ],
        0.014,
        0.82,
        0.18,
      );
      for (let i = 0; i < 32; i++) {
        const y = -0.117 - random() * 0.046,
          z = s * (0.017 + random() * 0.078);
        const x = profile(y, z);
        lock(
          sculpture,
          0x2e1821,
          [
            [x, y, z],
            [x + 0.004, y - 0.008, z],
          ],
          0.0018,
        );
      }
    }
  }
  // Hairline follows the temples, with the rear hair cropped over the nape.
  const hairColor = style === 2 ? 0xb5b6cf : style === 3 ? 0x302026 : id ? 0x150f1a : 0x1c1222;
  surface(
    sculpture,
    (p) => new T.Color(hairColor).multiplyScalar(0.57 + 1.12 * T.MathUtils.smoothstep(p.y, -0.1, 0.159)),
    38,
    14,
    (u, v) => {
      const a = tau * u,
        front = 0.5 + 0.5 * Math.cos(a);
      const y = mix(-0.106 + 0.221 * front ** 2, 0.208, v);
      const [f, b, w] = dimensions(rings, y);
      return V((f + b) / 2 + ((f - b) * 0.5 + 0.014) * Math.cos(a), y, (w + 0.014) * Math.sin(a));
    },
  );
  const tails = [];
  if (style === 2) {
    // Swept silver bob, split fringe and a pair of enamel clips.
    for (let i = 0; i < 24; i++) {
      const a = (tau * i) / 24,
        x = Math.cos(a),
        z = Math.sin(a);
      lock(
        sculpture,
        [0xd5d9df, 0x959bbc, 0xb5bbd6][i % 3],
        [
          [-0.04, 0.19, 0],
          [0.126 * x, 0.221, 0.142 * z],
          [0.186 * x - 0.02, 0.119, 0.184 * z],
          [0.19 * x - 0.045, 0.031 + 0.07 * x, 0.195 * z],
          [0.171 * x - 0.084, -0.068 + 0.15 * x, 0.174 * z],
        ],
        0.047,
        0.86,
        0.13,
      );
    }
    for (const side of [-1, 1])
      for (const x of [0.02, 0.06])
        ball(sculpture, 0xd92e58, x, 0.102, side * 0.195, 0.012, 0.048, 0.012).rotation.z = -0.6;
  } else if (style === 3) {
    // Top knot, cloth headband and tapered beard.
    ball(sculpture, 0x2b1a21, -0.091, 0.173, 0, 0.13, 0.1, 0.135);
    ball(sculpture, 0xddac41, -0.117, 0.246, 0, 0.079, 0.037, 0.072);
    ball(sculpture, 0x211822, -0.133, 0.301, 0, 0.11, 0.086, 0.113);
    ball(sculpture, 0x989e32, -0.01, 0.102, 0, 0.196, 0.057, 0.19);
    for (let i = -9; i <= 9; i++) {
      const u = i / 9;
      lock(
        sculpture,
        0x311e24,
        [
          [0.108 - 0.075 * u * u, -0.121, 0.119 * u],
          [0.112 - 0.055 * u * u, -0.185, 0.11 * u],
          [0.082, -0.247 + 0.077 * u * u, 0.079 * u],
        ],
        0.029,
        0.84,
        0.1,
      );
    }
  } else if (id) {
    // Coils clustered over the crown above a narrow fade.
    for (let i = 0; i < 78; i++) {
      const a = i * 2.399963,
        length = 0.153 * Math.sqrt((i + 0.5) / 78);
      const x = length * Math.cos(a) + 0.018,
        z = length * Math.sin(a);
      const y = 0.222 - 0.099 * (length / 0.156) ** 2 + 0.044 * random() + 0.14 * x;
      const r = 0.028 + 0.022 * random();
      const color = [0x1a101b, 0x21141b, 0x100d18, 0x28181f][i % 4];
      ball(sculpture, color, x, y, z, r, 0.036 + r * 0.32, r * 0.91).rotation.z = 1.1 * (random() - 0.5);
      if (i % 3 === 0)
        lock(
          sculpture,
          0x331e28,
          [
            [x + r, y, z],
            [x, y + r, z + 0.007],
            [x - r, y + 0.02, z],
            [x, y, z - 0.014],
          ],
          0.009,
        );
    }
    for (const s of [-1, 1]) {
      ball(sculpture, gold, -0.008, -0.061, s * 0.171, 0.008, 0.008, 0.006);
      lock(
        sculpture,
        ink,
        [
          [0.043, 0.077, s * 0.15],
          [0.029, 0.025, s * 0.159],
          [0.027, -0.052, s * 0.153],
        ],
        0.022,
        0.76,
        0.32,
      );
      for (let j = 0; j < 2; j++)
        lock(
          sculpture,
          skin,
          [
            [-0.088, 0.044 + j * 0.02, s * 0.151],
            [-0.035, 0.069 + j * 0.019, s * 0.172],
            [0.018, 0.087 + j * 0.018, s * 0.168],
          ],
          0.0036,
          1,
          0.84,
        );
    }
  } else {
    // Layer overlapping curved locks into a short, swept bob.
    for (let i = 0; i < 24; i++) {
      const a = mix(0.72, tau - 0.72, i / 23);
      const x = Math.cos(a),
        z = Math.sin(a);
      const h = 0.142 + random() * 0.067;
      lock(
        sculpture,
        [0x201321, 0x120f1a, 0x251522][i % 3],
        [
          [0.051 * x, 0.203, 0.049 * z],
          [0.147 * x, 0.117, 0.147 * z],
          [0.16 * x - 0.019, 0.04, 0.165 * z],
          [0.183 * x - 0.053, -0.061, 0.169 * z],
          [0.183 * x - 0.098 - random() * 0.074, -h, 0.142 * z],
        ],
        0.044,
        1.08,
        0.077,
      );
    }
    for (const s of [-1, 1]) {
      lock(
        sculpture,
        0x2d1b26,
        [
          [0.063, 0.211, s * 0.038],
          [0.166, 0.129, s * 0.063],
          [0.156, 0.066, s * 0.121],
          [0.088, -0.108, s * 0.154],
        ],
        0.026,
      );
      lock(
        sculpture,
        0x1c1222,
        [
          [0.069, 0.185, s * 0.079],
          [0.142, 0.122, s * 0.093],
          [0.129, 0.05, s * 0.141],
          [0.095, -0.11, s * 0.148],
        ],
        0.017,
      );
    }
    const band = 0xc7131c;
    surface(sculpture, band, 46, 5, (u, v) => {
      const a = tau * u;
      return V(
        0.207 * Math.cos(a) - 0.028,
        0.043 + 0.047 * Math.cos(a) + 0.054 * v,
        0.217 * Math.sin(a),
      );
    });
    ball(sculpture, band, -0.228, 0.036, 0.026, 0.048, 0.048, 0.049);
    for (let j = 0; j < 2; j++) {
      const tail = surface(group, j ? 0xc70c1b : 0xf01e18, 1, 23, () => V(0, 0, 0));
      tail.frustumCulled = false;
      tail.geometry.attributes.position.setUsage(T.DynamicDrawUsage);
      tails.push(tail);
    }
  }
  const parts = sculpture.children.map((o) => {
    o.updateMatrix();
    return o.geometry.applyMatrix4(o.matrix);
  });
  group.add(new T.Mesh(mergeGeometries(parts), mat));
  for (const p of parts) p.dispose();
  function animate(time, hurt = 0, power = 0, momentum = 0, turn = 0) {
    const blink = Math.max(hurt * 0.92, Math.max(0, Math.sin(time * 2.31 + id) * 96 - 95));
    eyes.forEach((e) => (e.scale.y = 1 - 0.95 * blink));
    brows.forEach((b, i) => {
      b.position.y = -0.006 * power + 0.009 * hurt + (i ? 0 : 0.003);
    });
    mouth.scale.y = 1 + 1.9 * power + 2.72 * hurt;
    teeth.visible = power + hurt > 0.31;
    mouth.position.x = 0.154 - 0.002 * hurt;
    tails.forEach((tail, j) => {
      const pos = tail.geometry.attributes.position;
      const length = j ? 0.48 : 0.728;
      for (let i = 0; i <= 23; i++)
        for (let k = 0; k < 2; k++) {
          const u = i / 23;
          const t = time * 6.7 - u * 8 + j * 1.6;
          const w = (k - 0.5) * (0.061 - 0.023 * u);
          pos.setXYZ(
            i * 2 + k,
            -0.237 - length * u + 0.034 * k * u ** 9,
            0.038 +
              u * u * (0.175 * momentum + 0.115 * turn) +
              w +
              (0.073 + 0.122 * power) * u * Math.sin(t) -
              u * u * (0.125 + j * 0.184 - 0.188 * hurt),
            0.017 + 0.18 * turn * u * u + 0.095 * j * u + 0.073 * Math.cos(0.86 * t) * u - 0.48 * w,
          );
        }
      pos.needsUpdate = true;
      tail.geometry.computeVertexNormals();
    });
  }
  animate(0);
  return { group, animate, ready: Promise.resolve() };
}
