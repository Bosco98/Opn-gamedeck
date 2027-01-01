import * as T from 'three';

// All section dimensions are in metres. The heel and toe are separate lasts,
// each with its own tread samples in the local frame of the matching bone.
export function shoe(foot, toe, sign, { paint, shape, ball, block, tube, fit }) {
  const rubber = paint(0x101e28, 0.84, 0);
  const foam = paint(0xfff5dc, 0.67, 0);
  const mesh = paint(0xfffcf4, 0.89, 0);
  const petrol = paint(0x034354, 0.59, 0.035);
  const coral = paint(0xff4423, 0.49, 0);
  const orange = paint(0xff8b29, 0.55, 0);
  const binding = paint(0xc0d0cc, 0.78, 0);
  const floor = -fit.ankle,
    t = fit.offset;
  const mid = (z, w, base, top) => [z, w, (top - base) / 2, floor + (top + base) / 2];
  const section = (m, rows) =>
    shape(
      foot,
      m,
      rows.map((r) => mid(...r)),
      0.59,
      true,
    );
  const heel = section(rubber, [
    [-0.064, 0.002, 0.033, 0.034],
    [-0.056, 0.046, 0.026, 0.041],
    [-0.021, 0.061, 0.006, 0.034],
    [0, 0.063, 0, 0.025],
    [0.06, 0.05, 0.006, 0.02],
    [0.112, 0.055, 0.004, 0.018],
    [t - 0.009, 0.057, 0.002, 0.015],
    [t - 0.004, 0.001, 0.011, 0.012],
  ]);
  foot.userData.tread = heel.geometry.getAttribute('position').array;
  const front = shape(
    toe,
    rubber,
    [
      [-0.015, 0.003, 0.002, 0.001],
      [-0.009, 0.053, 0.008, -0.013],
      [0.005, 0.06, 0.011, -0.011],
      [0.041, 0.057, 0.011, -0.011],
      [0.075, 0.047, 0.011, -0.004],
      [0.088, 0.02, 0.004, 0.006],
      [0.089, 0.001, 0.002, 0.008],
    ],
    0.65,
    true,
  );
  toe.userData.tread = front.geometry.getAttribute('position').array;

  // Rockered foam under the arch, a flared heel and a split at the toe hinge.
  const base = [
    [-0.077, 0.001, 0.052, 0.053],
    [-0.072, 0.031, 0.045, 0.055],
    [-0.059, 0.05, 0.032, 0.059],
    [-0.036, 0.062, 0.021, 0.058],
    [-0.012, 0.065, 0.013, 0.054],
    [0.015, 0.064, 0.012, 0.048],
    [0.044, 0.058, 0.016, 0.043],
    [0.069, 0.054, 0.016, 0.041],
    [0.093, 0.057, 0.013, 0.042],
    [0.122, 0.061, 0.011, 0.04],
    [t - 0.004, 0.061, 0.011, 0.039],
    [t + 0.004, 0.001, 0.026, 0.028],
  ];
  section(foam, base);
  shape(
    toe,
    foam,
    [
      [-0.015, 0.002, 0.003, 0.016],
      [-0.009, 0.058, 0.014, 0.005],
      [0.01, 0.061, 0.016, 0.004],
      [0.042, 0.06, 0.017, 0.005],
      [0.068, 0.054, 0.015, 0.011],
      [0.083, 0.04, 0.013, 0.017],
      [0.091, 0.021, 0.009, 0.022],
      [0.093, 0.001, 0.002, 0.023],
    ],
    0.62,
    true,
  );

  // The z, half-width and low/high y values also drive the fitted textile panels.
  const upper = [
    [-0.058, 0.002, 0.077, 0.081],
    [-0.052, 0.029, 0.057, 0.105],
    [-0.043, 0.045, 0.049, 0.121],
    [-0.023, 0.053, 0.042, 0.123],
    [0.002, 0.054, 0.041, 0.117],
    [0.024, 0.052, 0.039, 0.124],
    [0.044, 0.049, 0.036, 0.13],
    [0.066, 0.049, 0.035, 0.114],
    [0.093, 0.053, 0.033, 0.096],
    [0.119, 0.057, 0.031, 0.081],
    [0.139, 0.058, 0.03, 0.074],
    [t + 0.003, 0.054, 0.03, 0.071],
    [t + 0.009, 0.002, 0.043, 0.045],
  ];
  shape(
    foot,
    mesh,
    upper.map((r) => mid(...r)),
    0.75,
    true,
  );
  shape(
    toe,
    mesh,
    [
      [-0.022, 0.002, 0.002, 0.027],
      [-0.012, 0.052, 0.019, 0.029],
      [0.002, 0.058, 0.021, 0.029],
      [0.025, 0.057, 0.02, 0.029],
      [0.047, 0.054, 0.018, 0.029],
      [0.068, 0.047, 0.014, 0.029],
      [0.081, 0.031, 0.008, 0.028],
      [0.085, 0.001, 0.001, 0.027],
    ],
    0.78,
    true,
  );

  // Interpolate the actual cross sections to wrap the graphic and seams around
  // the mesh. Angle runs from 0 at the bottom to pi at the centre of the tongue.
  function surface(rows, side, z, angle, offset = 0.0014) {
    let i = 1;
    while (i < rows.length - 1 && z > rows[i][0]) ++i;
    const a = rows[i - 1],
      b = rows[i],
      u = (z - a[0]) / (b[0] - a[0]);
    const at = (j) => a[j] * (1 - u) + b[j] * u;
    const power = rows === base ? 0.59 : 0.75;
    const f = (x) => Math.sign(x) * Math.pow(Math.abs(x), power);
    const x = side * (at(1) + offset) * f(Math.sin(angle));
    const y = floor + (at(3) + at(2)) / 2 - ((at(3) - at(2)) / 2 + offset) * f(Math.cos(angle));
    return [x, y, z];
  }
  // Each station gives its lower and upper corner in (z, angle) coordinates.
  function panel(side, rows, material, stations, offset = 0.0014) {
    const points = [],
      uv = [],
      indices = [],
      cols = 7,
      n = 5;
    for (let j = 0; j <= n * (stations.length - 1); j++) {
      const i = Math.min(stations.length - 2, Math.floor(j / n));
      const a = stations[i],
        b = stations[i + 1],
        s = j / n - i;
      const p = a.map((x, k) => x * (1 - s) + b[k] * s);
      for (let k = 0; k <= cols; k++) {
        const v = k / cols;
        points.push(...surface(rows, side, p[0] * (1 - v) + p[2] * v, p[1] * (1 - v) + p[3] * v, offset));
        uv.push(v, j / n);
        if (j && k) {
          const hi = j * (cols + 1) + k,
            lo = hi - cols - 1;
          if (side > 0) indices.push(lo - 1, lo, hi, lo - 1, hi, hi - 1);
          else indices.push(lo, lo - 1, hi, hi, lo - 1, hi - 1);
        }
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    foot.add(new T.Mesh(g, material));
  }
  for (const s of [sign, -sign]) {
    panel(s, base, coral, [
      [-0.072, 1.55, -0.072, 2.34],
      [-0.056, 1.25, -0.056, 2.43],
      [-0.027, 1.16, -0.027, 2.21],
      [0.014, 1.23, 0.014, 1.86],
      [0.069, 1.44, 0.069, 1.65],
      [0.104, 1.62, 0.104, 1.63],
    ]);
    panel(
      s,
      base,
      orange,
      [
        [-0.069, 1.85, -0.069, 2.14],
        [-0.036, 1.51, -0.036, 1.79],
        [0.018, 1.45, 0.018, 1.47],
      ],
      0.0022,
    );
    panel(s, upper, petrol, [
      [-0.057, 0.79, -0.057, 2.16],
      [-0.045, 0.79, -0.045, 2.29],
      [-0.021, 0.76, -0.028, 1.89],
      [0.019, 0.66, -0.004, 1.28],
      [0.033, 0.66, 0.033, 0.69],
    ]);
    panel(s, upper, petrol, [
      [-0.008, 1.22, -0.009, 1.28],
      [0.036, 1.12, 0.036, 1.58],
      [0.066, 1.21, 0.066, 1.84],
      [0.102, 1.69, 0.102, 2.1],
      [0.132, 2.03, 0.132, 2.04],
    ]);
    panel(
      s,
      upper,
      coral,
      [
        [0.049, 0.78, 0.081, 2.48],
        [0.065, 0.78, 0.091, 2.47],
        [0.072, 0.82, 0.093, 2.43],
      ],
      0.0026,
    );
    panel(
      s,
      upper,
      coral,
      [
        [0.092, 0.88, 0.109, 2.4],
        [0.104, 0.84, 0.113, 2.31],
        [0.112, 0.79, 0.117, 2.14],
      ],
      0.0025,
    );
    panel(
      s,
      upper,
      binding,
      [
        [0.034, 2.14, 0.034, 2.63],
        [0.061, 2.1, 0.061, 2.65],
        [0.114, 2.28, 0.117, 2.68],
      ],
      0.0031,
    );
    // Woven pull straps crossing above the tongue.
    const eye = (z, a = 2.41) => surface(upper, s, z, a, 0.004);
    for (let j = 0; j < 4; j++) {
      const z = 0.045 + j * 0.017;
      const p = eye(z),
        q = surface(upper, -s, z + 0.013, 2.45, 0.004);
      const centre = surface(upper, 1, z + 0.0065, Math.PI, s > 0 ? 0.006 : 0.009);
      tube(foot, mesh, 0.00265, [
        p,
        eye(z + 0.003, 2.82),
        centre,
        surface(upper, -s, z + 0.01, 2.82, 0.0045),
        q,
      ]);
    }
    tube(foot, binding, 0.0016, [
      surface(upper, s, 0.125, 1.04),
      surface(upper, s, 0.127, 1.71),
      surface(upper, s, 0.132, 2.31),
      surface(upper, s, 0.135, Math.PI),
    ]);
    if (s === sign) {
      for (let j = 0; j < 3; j++) {
        const z = -0.026 + j * 0.007;
        tube(foot, orange, 0.0017, [
          surface(upper, s, z, 1.2, 0.003),
          surface(upper, s, z - 0.004, 1.6, 0.003),
        ]);
      }
    }
  }
  // Padded collar, pull tab and tongue. The sock passes through the collar.
  shape(
    foot,
    petrol,
    [
      [0.011, 0.045, 0.043, -0.003],
      [0.024, 0.052, 0.049, -0.003],
      [0.034, 0.05, 0.046, -0.006],
      [0.038, 0.044, 0.043, -0.006],
      [0.036, 0.035, 0.035, -0.004],
    ],
    0.95,
  );
  block(foot, coral, 0, 0.019, -0.053, 0.024, 0.062, 0.008, 0.003).rotation.x = 0.12;
  block(foot, orange, 0, 0.038, -0.055, 0.025, 0.006, 0.01, 0.002);
  block(foot, petrol, 0, 0.043, 0.043, 0.053, 0.03, 0.013, 0.006).rotation.x = -0.38;
  block(foot, coral, 0, 0.048, 0.049, 0.028, 0.01, 0.004, 0.0015).rotation.x = -0.38;
}
