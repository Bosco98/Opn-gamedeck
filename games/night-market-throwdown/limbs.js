import * as T from "three";

// Cross sections are measured along the bone, with separate front and side
// radii. Sleeves and trouser cuffs have actual rolled edges, not painted bands.
const ink = 0x15182d,
  gold = 0xffbd41,
  sun = 0xff9a12,
  red = 0xb51e29,
  wrap = 0xf5d8a4,
  skin = 0x995237,
  bronze = 0xc67748,
  teal = 0x086b71,
  marine = 0x0d3342;
const mei = [
  [
    [-0.108, 0.012, ink],
    [-0.082, 0.113, ink],
    [0, 0.172, ink],
    [0.13, 0.184, ink],
    [0.39, 0.18, ink],
    [0.56, 0.164, ink],
    [0.65, 0.174, ink],
    [0.71, 0.147, ink],
    [0.81, 0.155, ink],
    [0.94, 0.133, ink],
    [1, 0.126, ink],
    [1.13, 0.063, ink],
    [1.16, 0.004, ink],
  ],
  [
    [-0.16, 0.008, ink],
    [-0.1, 0.103, ink],
    [0, 0.134, ink],
    [0.13, 0.138, ink],
    [0.32, 0.16, ink, -0.028],
    [0.46, 0.133, ink, -0.018],
    [0.52, 0.149, ink],
    [0.58, 0.122, ink],
    [0.65, 0.13, ink],
    [0.71, 0.101, ink],
    [0.735, 0.103, red],
    [0.79, 0.098, red],
    [0.8, 0.099, gold],
    [0.82, 0.097, gold],
    [0.835, 0.092, ink],
    [0.96, 0.082, ink],
    [1, 0.074, ink],
  ],
  [
    [-0.22, 0.022, sun],
    [-0.13, 0.117, sun],
    [0.04, 0.15, sun],
    [0.26, 0.146, sun],
    [0.34, 0.139, sun],
    [0.36, 0.142, ink],
    [0.41, 0.143, ink],
    [0.44, 0.145, sun],
    [0.56, 0.134, sun],
    [0.65, 0.142, sun],
    [0.7, 0.117, sun],
    [0.72, 0.12, ink],
    [0.81, 0.115, ink],
    [0.82, 0.087, bronze],
    [0.97, 0.081, bronze],
    [1.14, 0.055, bronze],
    [1.17, 0.008, bronze],
  ],
  [
    [-0.17, 0.009, bronze],
    [-0.1, 0.065, bronze],
    [0.04, 0.079, bronze],
    [0.25, 0.093, bronze],
    [0.42, 0.081, bronze],
    [0.59, 0.061, bronze],
    [0.6, 0.071, red],
    [0.68, 0.074, red],
    [0.7, 0.073, gold],
    [0.73, 0.074, gold],
    [0.75, 0.073, red],
    [0.91, 0.066, red],
    [1, 0.065, ink],
  ],
];
const kai = [
  [
    [-0.16, 0.012, marine],
    [-0.09, 0.137, marine],
    [0.03, 0.188, marine],
    [0.22, 0.206, marine],
    [0.48, 0.188, marine],
    [0.55, 0.196, marine],
    [0.61, 0.178, marine],
    [0.64, 0.182, teal],
    [0.71, 0.189, teal],
    [0.72, 0.19, gold],
    [0.74, 0.189, gold],
    [0.75, 0.138, skin],
    [0.84, 0.135, skin],
    [0.97, 0.114, skin],
    [1.1, 0.086, skin],
    [1.16, 0.006, skin],
  ],
  [
    [-0.14, 0.005, skin],
    [-0.08, 0.09, skin],
    [0.01, 0.116, skin],
    [0.18, 0.128, skin, -0.014],
    [0.3, 0.134, skin, -0.028],
    [0.47, 0.112, skin, -0.021],
    [0.5, 0.117, wrap],
    [0.54, 0.118, wrap],
    [0.56, 0.11, wrap],
    [0.62, 0.102, wrap],
    [0.65, 0.106, wrap],
    [0.7, 0.099, wrap],
    [0.75, 0.088, ink],
    [0.97, 0.089, ink],
    [1, 0.078, ink],
  ],
  [
    [-0.24, 0.01, skin],
    [-0.17, 0.115, skin],
    [0, 0.163, skin],
    [0.16, 0.16, skin],
    [0.33, 0.134, skin],
    [0.45, 0.122, skin],
    [0.61, 0.132, skin, 0.012],
    [0.74, 0.114, skin, 0.009],
    [0.91, 0.091, skin],
    [1, 0.093, skin],
    [1.14, 0.058, skin],
    [1.17, 0.005, skin],
  ],
  [
    [-0.18, 0.01, skin],
    [-0.11, 0.071, skin],
    [0.01, 0.093, skin],
    [0.17, 0.114, skin],
    [0.33, 0.108, skin],
    [0.46, 0.096, skin],
    [0.57, 0.08, skin],
    [0.58, 0.087, wrap],
    [0.63, 0.089, wrap],
    [0.65, 0.084, wrap],
    [0.78, 0.081, wrap],
    [0.8, 0.084, wrap],
    [0.92, 0.073, wrap],
    [0.94, 0.078, red],
    [1, 0.078, red],
  ],
];
const v = (...a) => new T.Vector3(...a);
export function segment(group, id, index, side, style = id) {
  const sections = (id ? kai : mei)[index],
    vertices = [],
    colors = [],
    faces = [],
    n = 32;
  const material = new T.MeshPhongMaterial({ vertexColors: true, shininess: 16, specular: 0x281a16 });
  sections.forEach(([u, r, color, offset = 0], i) => {
    for (let j = 0; j < n; j++) {
      const angle = (j * Math.PI * 2) / n;
      const a = Math.cos(angle),
        b = Math.sin(angle);
      const fabric = color === ink || color === marine || color === sun;
      const crease = Math.sin(4 * angle + u * 23) + 0.5 * Math.sin(7 * angle - u * 33);
      const size = r * (index === 2 ? 0.943 : 1) * (1 + (fabric ? 0.051 : 0.009) * crease);
      const stripe = fabric && b * side > 0.979 && index < 2;
      vertices.push(u, offset + size * a, size * b * (index < 2 ? 0.89 : 0.95));
      const base = stripe ? (id ? teal : gold) : color;
      let dye = base;
      if (style === 2) {
        if (base === sun || base === gold) dye = 0xca244c;
        if (base === ink) dye = 0x40223f;
      }
      if (style === 3) {
        if (base === teal) dye = 0x909544;
        if (base === marine) dye = 0x2a2a21;
      }
      const tint = new T.Color(dye);
      // Cloth stress at creases and worn edges, fixed to the mesh through motion.
      if (fabric) tint.multiplyScalar(0.92 + crease * 0.21);
      if (color === wrap && i % 2 === 0) tint.multiplyScalar(0.67);
      colors.push(tint.r, tint.g, tint.b);
      const k = i * n + j,
        q = i * n + ((j + 1) % n);
      if (i) faces.push(k - n, q - n, k, k, q - n, q);
    }
  });
  const geo = new T.BufferGeometry();
  for (const [name, data] of [
    ["position", vertices],
    ["color", colors],
  ])
    geo.setAttribute(name, new T.Float32BufferAttribute(data, 3));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  const piece = new T.Mesh(geo, material);
  group.add(piece);
  const x = v(),
    y = v(),
    z = v(),
    matrix = new T.Matrix4();
  return (start, end) => {
    x.subVectors(end, start);
    piece.scale.x = x.length();
    x.normalize();
    // Keep trim on the outside of the limb, including when a kick is horizontal.
    y.set(-x.y, x.x, 0);
    if (y.lengthSq() < 0.0001) y.set(0, 1, 0);
    y.normalize();
    z.crossVectors(x, y).normalize();
    piece.position.copy(start);
    piece.quaternion.setFromRotationMatrix(matrix.makeBasis(x, y, z));
  };
}
