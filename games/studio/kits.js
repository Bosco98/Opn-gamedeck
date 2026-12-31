import * as T from "three";
const v = (...args) => new T.Vector3(...args);
const navy = 0x111c42,
  blue = 0x1746bd,
  white = 0xfff9ef,
  gold = 0xffc51f;
const sides = [-1, 1];

export function footballer(index, tools, sculpt) {
  const { block, oval, bar } = tools;
  const tide = index >= 3;
  const shirt = tide ? blue : gold,
    shorts = tide ? white : navy,
    trim = tide ? white : navy;
  const skin = [0x934128, 0xf1b288, 0xb56842, 0xe48b54, 0x603325, 0xcc8058][
    index
  ];
  const hair = [0x2a171a, 0x542327, 0x271920, 0x40202c, 0x1c1724, 0x683124][
    index
  ];
  const boot = [0xff4024, 0x76f8ff, 0xf5f4d6, 0xffec24, 0xf93877, 0x91fa3b][
    index
  ];
  const band = (node, col, a, b, r, end = r) =>
    bar(node, col, v(0, a, 0), v(0, b, 0), r, end);
  function face(head) {
    const jaw = [0.142, 0.109, 0.172, 0.121, 0.148, 0.18][index];
    const cheek = [0.202, 0.184, 0.209, 0.195, 0.187, 0.218][index];
    const chin = [-0.212, -0.227, -0.24, -0.215, -0.236, -0.225][index];
    const shade = new T.Color(skin).multiplyScalar(0.44);
    sculpt(
      head,
      [
        [chin, 0, 0, 0.095],
        [chin + 0.01, jaw * 0.63, 0.079, 0.095],
        [-0.164, jaw, 0.138, 0.061],
        [-0.083, cheek, 0.192, 0.024],
        [0.02, cheek, 0.209, 0.005],
        [0.106, 0.197, 0.201],
        [0.19, 0.161, 0.157],
        [0.241, 0, 0],
      ],
      skin,
      0.78,
    );
    const eye = [0.086, 0.078, 0.095, 0.081, 0.076, 0.092][index];
    const tilt = [0.23, 0.04, 0.31, 0.13, 0.18, 0.08][index];
    for (const s of sides) {
      oval(head, skin, s * cheek, -0.05, 0, 0.068, 0.104, 0.091);
      oval(
        head,
        shade,
        s * (cheek + 0.014),
        -0.048,
        0.024,
        0.029,
        0.064,
        0.037,
      );
      const x = s * eye;
      oval(
        head,
        0x261726,
        x,
        -0.015,
        0.202,
        0.114,
        0.059,
        0.03,
        0,
        s * 0.23,
        s * tilt,
      );
      oval(
        head,
        white,
        x,
        -0.02,
        0.208,
        0.104,
        0.047,
        0.027,
        0,
        s * 0.23,
        s * tilt,
      );
      oval(
        head,
        index === 1 ? 0x248590 : hair,
        x,
        -0.016,
        0.222,
        0.046,
        0.056,
        0.025,
      );
      oval(head, 0x130e21, x, -0.016, 0.231, 0.027, 0.043, 0.016);
      oval(head, white, x - 0.008, -0.006, 0.24, 0.012, 0.013, 0.01);
      bar(
        head,
        hair,
        v(s * 0.033, 0.023, 0.225),
        v(s * 0.148, 0.025 + tilt * 0.12, 0.18),
        0.016,
        0.009,
      );
      if (index === 1 || index === 3)
        for (let j = 0; j < 3; j++)
          oval(
            head,
            shade,
            s * (0.089 + j * 0.02),
            -0.069 + (j % 2) * 0.01,
            0.21 - j * 0.004,
            0.009,
            0.009,
            0.009,
          );
      if (index === 2 || index === 5) {
        bar(
          head,
          hair,
          v(s * 0.18, -0.078, 0.073),
          v(s * 0.119, -0.184, 0.157),
          0.016,
          0.039,
        );
        bar(
          head,
          hair,
          v(s * 0.122, -0.185, 0.156),
          v(0, chin + 0.021, 0.166),
          0.039,
          0.041,
        );
      }
    }
    oval(
      head,
      skin,
      0,
      -0.062,
      0.216,
      index === 0 ? 0.085 : 0.063,
      0.076,
      0.071,
    );
    oval(head, shade, 0, -0.088, 0.227, 0.046, 0.012, 0.022);
    for (const s of sides)
      bar(
        head,
        shade,
        v(0, -0.143, 0.21),
        v(s * 0.057, -0.144 + (index % 2 ? 0.016 : 0.003), 0.201),
        0.009,
        0.005,
      );
    if (index === 2)
      for (const s of sides)
        bar(
          head,
          hair,
          v(0, -0.111, 0.221),
          v(s * 0.082, -0.132, 0.199),
          0.014,
          0.01,
        );
    // Every cut has a separate silhouette, including the hairline and nape.
    oval(head, hair, 0, 0.116, -0.037, 0.45, 0.308, 0.453);
    if (index === 0 || index === 4) {
      const top = index === 0 ? 0xffcf71 : hair;
      for (let i = 0; i < 22; i++) {
        const a = i * 2.4,
          r = 0.179 * Math.sqrt(i / 21);
        oval(
          head,
          i % 4 === 0 && index === 0 ? 0xe39437 : top,
          r * Math.cos(a),
          0.27 - 0.54 * r + 0.026 * Math.sin(a * 2),
          0.014 + r * Math.sin(a),
          0.134,
          0.152,
          0.154,
        );
      }
      if (index === 4)
        for (const s of sides)
          oval(head, hair, s * 0.142, 0.286, -0.116, 0.237, 0.249, 0.24);
      if (index === 0)
        for (let j = 0; j < 2; j++)
          bar(
            head,
            0xc67955,
            v(-0.214, 0.054 + j * 0.028, 0.024),
            v(-0.204, 0.086 + j * 0.028, -0.064),
            0.006,
          );
    } else if (index === 1 || index === 3) {
      for (const s of sides)
        oval(
          head,
          hair,
          s * 0.167,
          0.031,
          -0.064,
          0.121,
          0.36,
          0.256,
          0,
          0,
          s * 0.12,
        );
      for (let i = -2; i <= 2; i++)
        oval(
          head,
          hair,
          i * 0.068,
          0.134 + i * 0.016,
          0.148,
          0.11,
          0.22,
          0.128,
          0,
          0,
          -0.52,
        );
      if (index === 1) {
        oval(head, hair, 0, 0.154, -0.244, 0.22, 0.22, 0.25);
        oval(head, gold, 0, 0.108, -0.297, 0.16, 0.119, 0.115);
        oval(head, hair, 0, -0.038, -0.348, 0.194, 0.377, 0.169, 0.26);
      } else oval(head, hair, 0, 0.295, -0.101, 0.271, 0.228, 0.243);
    } else if (index === 2) {
      for (let i = -2; i <= 2; i++)
        oval(
          head,
          hair,
          i * 0.072,
          0.206,
          0.055,
          0.15,
          0.171,
          0.371,
          -0.32,
          0,
          -0.25,
        );
    } else {
      oval(head, 0xda723e, 0, 0.191, 0.043, 0.422, 0.22, 0.376);
      for (let i = -1; i <= 1; i++)
        oval(
          head,
          0xf39449,
          i * 0.089,
          0.239,
          0.119,
          0.17,
          0.158,
          0.244,
          -0.42,
          0,
          -0.38,
        );
    }
  }
  function body({ hips, chest, head, breadth, label }) {
    block(hips, shorts, 0, 0, 0, 0.484 * breadth, 0.188, 0.323, 0.065);
    sculpt(
      chest,
      [
        [0, 0, 0],
        [0.01, 0.258, 0.175],
        [0.055, 0.267, 0.181],
        [0.086, 0.248, 0.179],
        [0.117, 0.266, 0.189],
        [0.158, 0.251, 0.18],
        [0.208, 0.257, 0.179],
        [0.275, 0.25, 0.188],
        [0.352, 0.262, 0.19],
        [0.478, 0.295, 0.197],
        [0.54, 0.302, 0.18],
        [0.591, 0.25, 0.151],
        [0.62, 0.134, 0.123],
        [0.617, 0, 0],
      ],
      (row, i) => {
        if (row === 12) return trim;
        if (row >= 10) return tide ? blue : navy;
        if (row === 1) return tide ? blue : 0xf69a16;
        const panel = Math.abs((i % 12) - 5.5);
        if (panel < 1) return tide ? blue : navy;
        if (tide && panel > 2 && panel < 5) return white;
        if (!tide && panel === 2.5) return 0xffb80c;
        return shirt;
      },
      0.79,
      0.006,
    );
    band(chest, skin, 0.59, 0.78, 0.105, 0.095);
    band(chest, trim, 0.599, 0.627, 0.142, 0.123);
    for (const s of sides) {
      bar(chest, trim, v(0, 0.514, 0.199), v(s * 0.129, 0.602, 0.117), 0.02);
      bar(
        chest,
        shirt,
        v(s * 0.125, 0.611, 0.102),
        v(s * 0.302, 0.536, 0.057),
        0.017,
      );
      oval(chest, shirt, s * 0.291, 0.501, 0, 0.135, 0.17, 0.292);
    }
    // Club shield and maker's chevron. The large number belongs on the back.
    block(
      chest,
      navy,
      0.137,
      0.436,
      0.193,
      0.089,
      0.089,
      0.018,
      0.013,
      0,
      0.17,
      0,
    );
    if (tide) {
      for (let j = 0; j < 2; j++)
        bar(
          chest,
          white,
          v(0.109, 0.414 + j * 0.024, 0.204),
          v(0.161, 0.434 + j * 0.024, 0.199),
          0.008,
        );
    } else {
      oval(chest, gold, 0.137, 0.437, 0.206, 0.061, 0.061, 0.013);
    }
    for (const s of sides)
      bar(
        chest,
        navy,
        v(-0.143, 0.421, 0.207),
        v(-0.143 + s * 0.039, 0.455, 0.199),
        0.009,
      );
    const number = new T.Mesh(new T.PlaneGeometry(0.29, 0.294), label);
    number.position.set(0, 0.337, -0.204);
    number.rotation.y = Math.PI;
    chest.add(number);
    face(head);
  }
  function limb({ upper, lower, end, arm, s }) {
    if (arm) {
      band(upper, skin, 0, 1, 0.096, 0.067);
      oval(upper, shirt, 0, 0.04, 0, 0.252, 0.557, 0.256);
      band(upper, shirt, 0.02, 0.62, 0.128, 0.113);
      band(upper, trim, 0.54, 0.64, 0.119, 0.117);
      if (s < 0 && index % 3 === 0) band(upper, 0xfa4336, 0.355, 0.49, 0.129);
      oval(lower, skin, 0, 0, 0, 0.138, 0.303, 0.143);
      band(lower, skin, 0, 0.292, 0.069, 0.081);
      band(lower, skin, 0.292, 1, 0.081, 0.048);
      if (s > 0) band(lower, white, 0.815, 0.943, 0.061, 0.058);
      oval(end, skin, 0, 0, 0.055, 0.133, 0.105, 0.188);
      oval(end, skin, -s * 0.061, -0.023, 0.052, 0.061, 0.07, 0.118);
    } else {
      band(upper, skin, 0.29, 1, 0.128, 0.083);
      oval(upper, shorts, 0, 0.022, 0, 0.284, 0.38, 0.3);
      band(upper, shorts, 0.01, 0.445, 0.145, 0.152);
      band(upper, shirt, 0.394, 0.433, 0.156);
      bar(upper, shirt, v(s * 0.143, 0.02, 0), v(s * 0.153, 0.42, 0), 0.014);
      oval(lower, skin, 0, 0, 0, 0.176, 0.329, 0.179);
      band(lower, skin, 0, 0.28, 0.085, 0.09);
      band(lower, shirt, 0.14, 0.366, 0.098, 0.106);
      band(lower, shirt, 0.366, 1, 0.106, 0.056);
      for (const y of [0.15, 0.239]) band(lower, trim, y, y + 0.043, 0.11);
      block(end, boot, 0, -0.015, 0.06, 0.202, 0.126, 0.407, 0.054);
      block(end, boot, 0, 0.026, -0.045, 0.2, 0.135, 0.211, 0.046);
      block(end, navy, 0, -0.078, 0.056, 0.205, 0.03, 0.41, 0.013);
      for (const edge of sides) {
        for (const z of [-0.093, 0.081, 0.197])
          block(end, boot, edge * 0.066, -0.106, z, 0.036, 0.032, 0.043, 0.009);
        bar(
          end,
          white,
          v(edge * 0.1, 0.03, -0.065),
          v(edge * 0.1, -0.045, 0.109),
          0.013,
        );
      }
      for (let j = 0; j < 3; j++)
        block(
          end,
          navy,
          0,
          0.062 - j * 0.008,
          0.045 + j * 0.031,
          0.107,
          0.016,
          0.016,
        );
    }
  }
  return { body, limb };
}
