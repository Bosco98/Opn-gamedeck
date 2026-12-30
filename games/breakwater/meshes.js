import * as THREE from "three";

const tau = Math.PI * 2;
const { sin, cos } = Math;
const surface = new THREE.MeshStandardMaterial({
  vertexColors: true,
  flatShading: true,
  roughness: 0.78,
  side: THREE.DoubleSide,
});

// Each rigid part has one material and one draw call. Profiles run bottom to top.
function sculpt() {
  const positions = [],
    colors = [],
    indices = [];
  const tint = new THREE.Color();
  function vertex(point, c) {
    positions.push(...point);
    tint.set(c);
    colors.push(tint.r, tint.g, tint.b);
    return positions.length / 3 - 1;
  }
  function quad(c, a, b, d, e) {
    const i = vertex(a, c);
    vertex(b, c);
    vertex(d, c);
    vertex(e, c);
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  function profile(c, rings, n = 10) {
    const start = positions.length / 3;
    for (const [y, rx, rz = rx, x = 0, z = 0, color = c] of rings) {
      for (let i = 0; i < n; i++) {
        const a = (tau * (i + 0.5)) / n;
        vertex([x + sin(a) * rx, y, z + cos(a) * rz], color);
      }
    }
    const end = start + (rings.length - 1) * n;
    for (let j = start; j < end; j += n) {
      for (let i = 0; i < n; i++) {
        const a = j + i,
          b = j + ((i + 1) % n);
        indices.push(a, a + n, b, b, a + n, b + n);
      }
    }
    for (let i = 1; i < n - 1; i++) {
      indices.push(start, start + i, start + i + 1, end, end + i + 1, end + i);
    }
  }
  function oval(c, x, y, z, w, h, d, n = 8) {
    profile(
      c,
      [-0.97, -0.58, 0.08, 0.72, 0.98].map((t) => {
        const r = Math.sqrt(1 - t * t);
        return [y + t * h, w * r, d * r, x, z];
      }),
      n,
    );
  }
  function finish(parent, y = 0, x = 0, z = 0) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const part = new THREE.Mesh(geometry, surface);
    part.position.set(x, y, z);
    part.castShadow = part.receiveShadow = true;
    parent?.add(part);
    return part;
  }
  return { profile, oval, quad, finish };
}

function joint(parent, y, x = 0, z = 0) {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);
  parent.add(pivot);
  return pivot;
}

export function athlete(color = 0xff6942) {
  const root = new THREE.Group();
  const hips = joint(root, 0.96);
  const skin = 0xb96c46,
    glow = 0xe79a68,
    ink = 0x15233c,
    chalk = 0xfff3d6;
  const shadow = new THREE.Color(color).multiplyScalar(0.5);
  const shirt = sculpt();
  shirt.profile(
    color,
    [
      [-0.055, 0.177, 0.122, 0, 0.008, shadow],
      [0.085, 0.158, 0.115],
      [0.26, 0.193, 0.135, 0, -0.01],
      [0.405, 0.235, 0.138, 0, -0.012],
      [0.47, 0.215, 0.112],
      [0.515, 0.11, 0.092],
    ],
    12,
  );
  shirt.profile(ink, [
    [-0.08, 0.181, 0.127],
    [0.014, 0.178, 0.13],
    [0.048, 0.169, 0.124],
  ]);
  shirt.profile(chalk, [
    [0.032, 0.176, 0.128],
    [0.047, 0.174, 0.128],
  ]);
  shirt.profile(chalk, [
    [0.492, 0.146, 0.106],
    [0.525, 0.096, 0.09],
  ]);
  shirt.profile(skin, [
    [0.511, 0.081, 0.076],
    [0.625, 0.078, 0.075, 0, -0.023],
  ]);
  for (const s of [-1, 1]) {
    shirt.quad(
      chalk,
      [s * 0.077, 0.259, 0.116],
      [s * 0.118, 0.257, 0.09],
      [s * 0.181, 0.482, 0.074],
      [s * 0.131, 0.51, 0.082],
    );
    shirt.quad(
      ink,
      [s * 0.133, 0.09, 0.072],
      [s * 0.164, 0.09, 0.032],
      [s * 0.215, 0.38, 0.047],
      [s * 0.187, 0.38, 0.084],
    );
  }
  // Race number on the back and twin chevrons on the breast.
  shirt.quad(
    chalk,
    [-0.065, 0.382, 0.13],
    [0.066, 0.382, 0.13],
    [0.066, 0.348, 0.133],
    [-0.065, 0.348, 0.133],
  );
  shirt.quad(
    chalk,
    [0.028, 0.349, 0.133],
    [0.066, 0.349, 0.133],
    [-0.015, 0.191, 0.131],
    [-0.056, 0.191, 0.131],
  );
  for (const y of [0.342, 0.375]) {
    shirt.quad(
      chalk,
      [0.045, y, -0.15],
      [0.111, y + 0.027, -0.142],
      [0.111, y + 0.01, -0.142],
      [0.045, y - 0.018, -0.15],
    );
  }
  const torso = shirt.finish(hips);
  const face = sculpt();
  face.profile(
    glow,
    [
      [-0.015, 0.053, 0.064, 0, -0.062],
      [0.037, 0.103, 0.105, 0, -0.046],
      [0.127, 0.128, 0.135, 0, -0.024],
      [0.201, 0.122, 0.132, 0, -0.017],
      [0.239, 0.077, 0.092],
    ],
    12,
  );
  face.oval(skin, 0, 0.077, -0.156, 0.02, 0.027, 0.022, 6);
  face.quad(
    0x763733,
    [-0.033, 0.037, -0.149],
    [0.028, 0.037, -0.149],
    [0.036, 0.045, -0.15],
    [-0.017, 0.045, -0.154],
  );
  for (const s of [-1, 1]) {
    face.oval(skin, s * 0.122, 0.09, -0.007, 0.024, 0.04, 0.024);
    face.oval(ink, s * 0.047, 0.107, -0.15, 0.013, 0.016, 0.009, 6);
    face.quad(
      ink,
      [s * 0.021, 0.13, -0.159],
      [s * 0.077, 0.141, -0.14],
      [s * 0.074, 0.153, -0.14],
      [s * 0.022, 0.142, -0.159],
    );
  }
  face.oval(0x291e2a, 0, 0.144, 0.04, 0.14, 0.135, 0.107);
  face.profile(
    chalk,
    [
      [0.155, 0.138, 0.152, 0, -0.019],
      [0.19, 0.139, 0.151, 0, -0.019],
    ],
    12,
  );
  face.profile(0x261b29, [
    [0.184, 0.142, 0.154, 0, -0.02],
    [0.227, 0.152, 0.157, -0.009, -0.025],
    [0.277, 0.095, 0.127, -0.032, -0.037],
    [0.294, 0.06, 0.07, -0.04, -0.068],
  ]);
  face.oval(0x402639, -0.048, 0.237, -0.112, 0.11, 0.058, 0.07);
  face.oval(0x39212c, 0.065, 0.223, -0.097, 0.089, 0.054, 0.078);
  const head = face.finish(torso, 0.598, 0, -0.012);
  const limbs = [-1, 1].map((s) => {
    const upper = sculpt();
    upper.profile(skin, [
      [-0.32, 0.047],
      [-0.245, 0.061],
      [-0.15, 0.069, 0.078, 0, -0.008],
      [-0.03, 0.073],
    ]);
    upper.profile(color, [
      [-0.114, 0.081, 0.092],
      [-0.02, 0.092, 0.102],
      [0.035, 0.08, 0.086],
      [0.066, 0.045],
    ]);
    upper.profile(chalk, [
      [-0.125, 0.082, 0.093],
      [-0.101, 0.085, 0.097],
    ]);
    const arm = upper.finish(torso, 0.418, s * 0.216);
    const lower = sculpt();
    lower.profile(
      glow,
      [
        [-0.249, 0.035],
        [-0.17, 0.046],
        [-0.068, 0.06],
        [0, 0.053],
        [0.036, 0.034],
      ],
      8,
    );
    lower.profile(
      s < 0 ? ink : chalk,
      [
        [-0.244, 0.042],
        [-0.186, 0.051],
      ],
      8,
    );
    lower.oval(glow, 0, -0.288, -0.008, 0.046, 0.07, 0.056);
    lower.oval(skin, -s * 0.032, -0.274, -0.052, 0.022, 0.038, 0.025, 6);
    const forearm = lower.finish(arm, -0.302);
    const hand = joint(forearm, -0.288, 0, -0.008);
    const thigh = sculpt();
    thigh.profile(skin, [
      [-0.457, 0.058],
      [-0.394, 0.07, 0.078],
      [-0.18, 0.092, 0.109],
      [0, 0.093],
    ]);
    thigh.profile(ink, [
      [-0.286, 0.105, 0.113],
      [-0.106, 0.107, 0.131],
      [0.017, 0.098, 0.118],
    ]);
    thigh.profile(color, [
      [-0.291, 0.106, 0.116],
      [-0.263, 0.107, 0.119],
    ]);
    thigh.quad(
      chalk,
      [s * 0.101, -0.26, -0.026],
      [s * 0.101, -0.26, 0.023],
      [s * 0.105, -0.035, 0.024],
      [s * 0.105, -0.035, -0.027],
    );
    const leg = thigh.finish(hips, 0, s * 0.09);
    const shin = sculpt();
    shin.profile(glow, [
      [-0.393, 0.042],
      [-0.24, 0.058, 0.065, 0, 0.019],
      [-0.117, 0.067, 0.075, 0, 0.014],
      [-0.016, 0.061, 0.069],
      [0.033, 0.049],
    ]);
    shin.profile(chalk, [
      [-0.407, 0.05],
      [-0.298, 0.056, 0.058, 0, 0.009],
      [-0.232, 0.065, 0.074, 0, 0.019],
    ]);
    shin.profile(ink, [
      [-0.263, 0.065, 0.072, 0, 0.017],
      [-0.246, 0.066, 0.074, 0, 0.019],
    ]);
    const calf = shin.finish(leg, -0.438);
    const shoe = sculpt();
    shoe.profile(chalk, [
      [-0.091, 0.074, 0.144, 0, -0.055],
      [-0.064, 0.079, 0.156, 0, -0.057],
      [-0.034, 0.075, 0.146, 0, -0.057],
      [0.023, 0.063, 0.078, 0, 0.004],
    ]);
    shoe.profile(ink, [
      [-0.095, 0.074, 0.147, 0, -0.056],
      [-0.076, 0.078, 0.154, 0, -0.056],
    ]);
    shoe.profile(color, [
      [-0.041, 0.077, 0.145, 0, -0.056],
      [-0.018, 0.075, 0.129, 0, -0.035],
    ]);
    const foot = shoe.finish(calf, -0.427);
    return { s, arm, forearm, hand, leg, calf, foot };
  });
  function pose(action = "idle", phase = 0) {
    const angle = phase * tau,
      beat = sin(angle),
      step = cos(angle);
    const run = action === "run",
      ride = action === "ride",
      row = action === "paddle";
    const guard = action === "guard",
      swing = action === "swing",
      toss = action === "throw";
    const leap = action === "jump" ? sin(Math.PI * phase) : 0;
    const strike = THREE.MathUtils.smoothstep(phase, 0.15, 0.76);
    const twist = swing ? 1.12 - strike * 2.26 : toss ? 0.76 - strike * 1.39 : 0;
    hips.position.y =
      0.96 -
      (ride
        ? 0.225
        : row
          ? 0.76
          : guard
            ? 0.098
            : run
              ? 0.01 + 0.071 * step * step
              : swing
                ? 0.06
                : toss
                  ? 0.108
                  : 0.009);
    torso.rotation.set(
      ride ? -0.76 : row ? -0.23 - 0.12 * step : run ? -0.31 : swing ? -0.33 : -0.042 + 0.018 * beat,
      twist + (row ? 0.49 * beat : run ? 0.25 * step : guard ? -0.55 : 0),
      row ? 0.11 * beat : 0,
    );
    head.rotation.set(-torso.rotation.x * 0.8, -torso.rotation.y * 0.67, 0);
    for (const { s, arm, forearm, leg, calf, foot } of limbs) {
      const cycle = step * s;
      let hip = 0.14,
        knee = -0.28,
        spread = s * 0.058;
      let shoulder = -0.15 + 0.043 * beat,
        elbow = 0.31,
        out = s * 0.14,
        yaw = 0;
      if (run) {
        hip = 0.23 + 0.61 * cycle;
        knee = -0.36 - 1.07 * Math.max(0, s * beat);
        shoulder = -0.24 - 0.96 * cycle;
        elbow = 1.3 + 0.21 * cycle;
      } else if (ride) {
        // Solve both links to keep the ankles opposite on a circular crank.
        const forward = 0.18 + 0.166 * s * beat,
          down = 0.473 + 0.166 * cycle;
        knee = -Math.acos((forward ** 2 + down ** 2 - 0.438 ** 2 - 0.427 ** 2) / (2 * 0.438 * 0.427));
        hip = Math.atan2(forward, down) - Math.atan2(0.427 * sin(knee), 0.438 + 0.427 * cos(knee));
        shoulder = 1.03;
        elbow = 0.45;
        out = s * 0.032;
      } else if (row) {
        hip = 2.04;
        knee = -1.22;
        shoulder = 1.39 + 0.59 * cycle + 0.42 * s * beat;
        elbow = 0.76 - 0.5 * cycle;
        yaw = s * 0.29 - 0.35 * beat;
      } else if (guard) {
        hip = s < 0 ? 0.94 : -0.24;
        knee = s < 0 ? -1.13 : -0.33;
        spread = 0.22 * s;
        shoulder = s < 0 ? 0.48 + 0.97 * strike : -0.69;
        elbow = s < 0 ? 1.47 - 1.29 * strike : 1.53;
        out = 0.36 * s;
      } else if (swing) {
        hip = 0.34;
        knee = -0.64;
        spread = 0.23 * s;
        shoulder = 0.98 + 0.65 * Math.abs(twist);
        yaw = s * 0.43 - twist * 0.65;
        elbow = 0.28 + 0.65 * Math.max(0, s * twist);
        out = 0;
      } else if (toss) {
        hip = 0.33 + 0.47 * s;
        knee = -0.57;
        shoulder = s < 0 ? -0.55 + 2.19 * strike : 1.29 - 1.81 * strike;
        elbow = s < 0 ? 2.32 - 2.13 * strike : 0.57;
        out = s * (s < 0 ? 1.34 - 1.21 * strike : 0.37);
      } else {
        shoulder += 2.67 * leap;
        out += s * 0.57 * leap;
        hip += leap * 0.59;
        knee -= leap * 0.91;
      }
      arm.rotation.set(shoulder, yaw, out, "YZX");
      forearm.rotation.set(elbow, 0, -s * 0.087);
      leg.rotation.set(hip, 0, spread);
      calf.rotation.x = knee;
      foot.rotation.set(
        -hip - knee - (run ? 0.54 * Math.max(0, s * beat) : leap * 0.52),
        -s * 0.11,
        -spread,
      );
    }
  }
  root.userData.pose = pose;
  Object.defineProperties(root.userData, {
    head: { value: head },
    rightHand: { value: limbs[0].hand },
    leftHand: { value: limbs[1].hand },
  });
  pose();
  return root;
}

function randomSource(seed) {
  let state = (seed * 10007) | 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function palm(seed = 1) {
  const rnd = randomSource(seed);
  const tree = sculpt(),
    height = 3.72 + rnd() * 0.44,
    bend = rnd() * 0.92 - 0.46;
  const trunk = [];
  for (let i = 0; i <= 19; i++) {
    const t = i / 19,
      r = 0.082 + 0.076 * (1 - t) ** 3;
    const x = bend * t * t;
    trunk.push(
      [t * height, r, r, x, 0, 0x985e43],
      [t * height + 0.045, r + 0.016, r + 0.016, x, 0, 0xd79966],
    );
  }
  tree.profile(0xc58962, trunk, 7);
  tree.oval(0x6f4730, bend, height, 0, 0.213, 0.243, 0.213);
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4 + rnd() * 0.2,
      lift = i / 15;
    const reach = 1.91 - 0.91 * lift + rnd() * 0.32;
    const green = [0x33715b, 0x488552, 0x78a33f, 0x97ae4c][Math.floor(lift * 4)];
    function blade(t, w, h) {
      const r = t * reach;
      return [
        bend + r * cos(a) - w * sin(a),
        height + (1.68 + lift) * t - (2.66 - 1.24 * lift) * t * t + h,
        r * sin(a) + w * cos(a),
      ];
    }
    for (let j = 0; j < 9; j++) {
      const t = j / 9,
        next = (j + 1) / 9;
      const w = (0.11 + 0.21 * sin(t * Math.PI)) * (1 - 0.42 * lift);
      for (const s of [-1, 1]) {
        tree.quad(
          green,
          blade(t, 0, 0),
          blade(next, 0, 0),
          blade(next + 0.068, s * w * 0.6, -w * 0.53),
          blade(t + 0.058, s * w, -w * 0.46),
        );
      }
    }
  }
  return tree.finish();
}

export function pine(seed = 1) {
  const rnd = randomSource(seed);
  const tree = sculpt(),
    height = 4.63 + rnd() * 0.71;
  tree.profile(
    0x704238,
    [
      [-0.05, 0.21],
      [0.42, 0.155],
      [2.02, 0.116, 0.122, 0.092],
      [height - 0.58, 0.067],
    ],
    8,
  );
  // Broad windswept stone pine canopy, with warm sunset-facing tips.
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4,
      r = i ? 0.76 + rnd() * 0.62 : 0;
    const x = r * sin(a),
      z = r * cos(a);
    const y = height - 0.67 - 0.43 * r + rnd() * 0.21;
    if (i)
      tree.profile(
        0x804736,
        [
          [1.83 + rnd(), 0.085, 0.082, 0.083],
          [y - 0.69, 0.059, 0.059, x * 0.71, z * 0.71],
          [y, 0.04, 0.04, x, z],
        ],
        5,
      );
    const width = i ? 0.71 + rnd() * 0.47 : 1.24;
    tree.profile(
      0x236450,
      [
        [y - 0.52, 0.48, 0.4, x, z, 0x123f3d],
        [y - 0.22, width, width * 0.83, x, z, 0x1d5648],
        [y + 0.11, width * 0.93, width * 0.78, x + 0.07, z],
        [y + 0.44, width * 0.68, width * 0.62, x + 0.13, z, 0x497846],
        [y + 0.59, width * 0.33, width * 0.29, x + 0.22, z, 0x758e49],
      ],
      8,
    );
  }
  return tree.finish();
}
