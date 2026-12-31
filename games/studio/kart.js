import * as T from "three";

const pi = Math.PI,
  sides = [-1, 1],
  v = (...args) => new T.Vector3(...args);
const carbon = 0x17162c,
  steel = 0x434763,
  silver = 0xbdcee2,
  white = 0xfff7dc,
  gold = 0xffbb21;
const light = new T.Color(2.2, 2.8, 3.4),
  brake = new T.Color(3, 0.13, 0.04);

// A cool reflection below the horizon, warm rim above. Preserve the scene's
// directional shadows on the diffuse coat and use a tight highlight on paint.
export function kartMaterial(gloss = false) {
  const m = new T.MeshPhongMaterial({
    vertexColors: true,
    specular: gloss ? 0x717187 : 0x39364c,
    shininess: 36,
  });
  if (gloss) m.defines = { CLEAR_PAINT: 1 };
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
 float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
 vec3 sky=mix(vec3(.12,.23,.45),vec3(1.,.69,.33),smoothstep(-.2,.5,normal.y));
 outgoingLight+=rim*sky*(.16+.46*diffuseColor.rgb)+.14*diffuseColor.rgb;
 #ifdef CLEAR_PAINT
   vec3 ray=reflect(-normalize(vViewPosition),normal);
   float band=abs(ray.y-.29+.19*ray.x);
   float gleam=1.-smoothstep(.01,.075,band);
   float shine=pow(max(0.,dot(ray,vec3(-.55,.65,.525))),15.);
   outgoingLight*=.77+.23*smoothstep(-.4,.35,ray.y);
   outgoingLight+=vec3(.61,.82,1.)*(.22*gleam+.06*smoothstep(.11,.55,ray.y));
   outgoingLight+=vec3(.85,.62,.39)*shine;
 #endif
 #include <opaque_fragment>
 `,
    );
  };
  return m;
}

function group(parent, x = 0, y = 0, z = 0) {
  const node = new T.Group();
  node.position.set(x, y, z);
  parent.add(node);
  return node;
}

// Turn a section through an arc about the axle. The section runs from
// the inner lip over the shoulders to the outer lip.
function revolved(profile, start = 0, sweep = 2 * pi, n = 24) {
  return new T.LatheGeometry(
    profile.map(([z, r]) => new T.Vector2(r, z)),
    n,
    start,
    sweep,
  ).rotateX(pi / 2);
}

export function assembleKart({
  rig,
  body,
  head,
  wheels,
  driverId: id,
  kartId: type,
  color,
  tools,
}) {
  const { add, block, oval, bar, ring } = tools;
  const round = type === 1,
    fin = type === 2;
  const accent = [gold, 0xff3375, 0x00efff][type];
  const dark = new T.Color(color).multiplyScalar(0.41);
  const axial = (o, c, x, y, z, r, d, end = r) =>
    bar(o, c, v(x, y, z - d / 2), v(x, y, z + d / 2), r, end);
  const wheelProfile = [
    [-0.196, 0.21],
    [-0.206, 0.31],
    [-0.19, 0.354],
    [-0.145, 0.377],
    [-0.073, 0.38],
    [-0.064, 0.369],
    [-0.056, 0.38],
    [0.056, 0.38],
    [0.064, 0.369],
    [0.073, 0.38],
    [0.145, 0.377],
    [0.19, 0.354],
    [0.206, 0.31],
    [0.196, 0.21],
  ];
  function wheel(s, z) {
    const front = z < 0;
    const w = group(rig, s * 0.844, front ? 0.33 : 0.38, z);
    wheels.push(w);
    w.rotation.order = "YXZ";
    w.rotation.y = pi / 2;
    if (front) w.scale.set(0.866, 0.866, 0.83);
    add(w, revolved(wheelProfile), 0x28263a, 0, 0, 0);
    for (let i = 0; i < 16; i++) {
      const a = (i * pi) / 8;
      for (const k of sides)
        block(
          w,
          carbon,
          0.379 * Math.sin(a),
          0.379 * Math.cos(a),
          k * 0.101,
          0.028,
          0.006,
          0.148,
          0,
          k * 0.31,
          -a,
        );
    }
    axial(w, steel, 0, 0, 0, 0.225, 0.408);
    ring(w, accent, 0, 0, s * 0.206, 0.228, 0.018);
    ring(w, carbon, 0, 0, s * 0.205, 0.266, 0.009);
    axial(w, carbon, 0, 0, s * 0.206, 0.179, 0.02);
    for (let i = 0; i < 5; i++) {
      const a = i * pi * 0.4;
      block(
        w,
        round ? white : silver,
        0.116 * Math.sin(a),
        0.116 * Math.cos(a),
        s * 0.222,
        0.059,
        0.174,
        0.032,
        0,
        0,
        0,
        -a + 0.23,
      );
    }
    axial(w, accent, 0, 0, s * 0.244, 0.079, 0.045);
    axial(w, carbon, 0, 0, s * 0.271, 0.033, 0.015);
    // The arch is fixed to the chassis, with a pinstripe along its outside.
    const x = s * 0.844,
      y = front ? 0.33 : 0.38,
      scale = front ? 0.88 : 1;
    const arc = round ? 2.28 : fin ? 1.12 : 1.48;
    function arch(c, lo, hi, r) {
      const p = [
        [lo, r - 0.045],
        [lo, r - 0.016],
        [lo + 0.015, r],
        [hi - 0.015, r],
        [hi, r - 0.016],
        [hi, r - 0.045],
        [lo, r - 0.045],
      ];
      add(
        rig,
        revolved(p, pi - arc / 2 + (front ? -0.12 : 0.24), arc, 14).scale(
          scale,
          scale,
          scale,
        ),
        c,
        x,
        y,
        z,
        0,
        pi / 2,
      );
    }
    arch(color, -0.233, 0.233, 0.465);
    arch(white, s * 0.159 - 0.027, s * 0.159 + 0.027, 0.468);
  }
  block(rig, carbon, 0, 0.27, 0, 1.49, 0.23, 2.46, 0.095);
  block(rig, dark, 0, 0.49, 0.01, 1.31, 0.53, 2.37, 0.19);
  block(rig, color, 0, 0.62, 0.03, 1.29, 0.46, 2.36, 0.19);
  block(rig, carbon, 0, 0.78, 0.1, 0.98, 0.26, 1.19, 0.12);
  block(rig, steel, 0, 0.94, 0.54, 0.84, 0.73, 0.19, 0.094, 0.19);
  block(rig, carbon, 0, 0.96, 0.56, 0.72, 0.74, 0.19, 0.094, 0.19);
  ring(rig, carbon, 0, 1.04, -0.39, 0.276, 0.043, -0.6);
  bar(rig, silver, v(0, 0.61, -0.68), v(0, 1.04, -0.39), 0.062);
  // Nose, air dam, intake and racing stripes.
  for (let i = -3; i <= 3; i++)
    block(rig, steel, i * 0.078, 0.43, -1.437, 0.024, 0.127, 0.012);
  block(rig, accent, 0, 0.441, -1.451, 0.107, 0.107, 0.024, 0, 0, 0, pi / 4);
  block(rig, carbon, 0, 0.441, -1.466, 0.064, 0.064, 0.014, 0, 0, 0, pi / 4);
  block(rig, carbon, 0, 0.26, -1.25, 1.89, 0.132, 0.42, 0.063);
  block(rig, color, 0, 0.46, -1.18, 1.69, 0.34, 0.47, 0.16);
  if (round) oval(rig, color, 0, 0.59, -0.95, 1.32, 0.61, 0.94);
  else
    block(
      rig,
      color,
      0,
      0.641,
      -0.94,
      fin ? 0.71 : 1.03,
      0.39,
      0.88,
      0.15,
      -0.27,
    );
  block(rig, carbon, 0, 0.43, -1.411, 0.69, 0.165, 0.048, 0.024);
  for (const s of sides) {
    wheel(s, -0.76);
    wheel(s, 0.775);
    block(rig, color, s * 0.785, 0.486, 0, 0.419, 0.46, 0.85, 0.109, -0.1);
    block(rig, white, s * 0.977, 0.456, 0, 0.054, 0.089, 0.735, 0.025, -0.15);
    for (let i = 0; i < 3; i++)
      block(
        rig,
        carbon,
        s * 0.99,
        0.588,
        0.05 + i * 0.081,
        0.026,
        0.106,
        0.044,
        0,
        0.34,
      );
    if (!round)
      block(rig, white, s * 0.11, 0.845, -0.985, 0.105, 0.015, 0.586, 0, -0.27);
    block(
      rig,
      carbon,
      s * 0.562,
      0.523,
      -1.39,
      0.344,
      0.148,
      0.072,
      0.034,
      0,
      0,
      -s * 0.17,
    );
    block(
      rig,
      light,
      s * 0.562,
      0.534,
      -1.427,
      0.271,
      0.073,
      0.02,
      0.009,
      0,
      0,
      -s * 0.17,
    );
  }
  // Stacked diffuser, recessed lamp housings, dual turbine collars.
  block(rig, color, 0, 0.619, 1.077, 1.372, 0.516, 0.458, 0.143);
  block(rig, carbon, 0, 0.392, 1.22, 1.245, 0.357, 0.232, 0.104);
  block(rig, steel, 0, 0.231, 1.243, 1.223, 0.094, 0.223, 0.046);
  block(rig, dark, 0, 0.715, 1.289, 0.35, 0.216, 0.058, 0.027);
  block(rig, accent, 0, 0.725, 1.323, 0.125, 0.125, 0.028, 0, 0, 0, pi / 4);
  for (const s of sides) {
    const x = s * 0.402,
      a = s * 0.144;
    block(rig, carbon, x, 0.686, 1.286, 0.426, 0.186, 0.099, 0.045, 0, 0, a);
    block(rig, 0xef063f, x, 0.686, 1.331, 0.359, 0.122, 0.054, 0.027, 0, 0, a);
    block(rig, brake, x, 0.697, 1.358, 0.281, 0.046, 0.016, 0.008, 0, 0, a);
    for (let j = 0; j < 2; j++)
      block(
        rig,
        carbon,
        s * (0.457 + j * 0.107),
        0.269,
        1.287,
        0.042,
        0.202,
        0.262,
        0.019,
        -0.31,
      );
    axial(rig, steel, s * 0.246, 0.398, 1.33, 0.205, 0.223, 0.174);
    ring(rig, silver, s * 0.246, 0.398, 1.439, 0.158, 0.022);
    axial(rig, carbon, s * 0.246, 0.398, 1.442, 0.136, 0.017);
    ring(rig, accent, s * 0.246, 0.398, 1.453, 0.103, 0.015);
    axial(rig, 0x832c46, s * 0.246, 0.398, 1.454, 0.081, 0.008);
    if (round) {
      block(rig, silver, s * 0.64, 0.448, 1.174, 0.168, 0.143, 0.288, 0.071);
      oval(rig, color, s * 0.595, 0.72, 0.976, 0.443, 0.377, 0.637);
      block(rig, white, s * 0.245, 0.868, 0.954, 0.132, 0.031, 0.49, 0.015);
    } else {
      block(
        rig,
        carbon,
        s * 0.496,
        0.955,
        1.028,
        0.086,
        0.417,
        0.192,
        0.029,
        0.32,
      );
      const angle = fin ? s * 0.307 : 0;
      const width = fin ? 1.197 : 1.038;
      block(
        rig,
        fin ? steel : color,
        (s * width) / 2,
        1.102,
        1.088,
        width + 0.018,
        0.12,
        0.391,
        0.055,
        -0.12,
        -s * (fin ? 0.28 : 0.074),
        angle,
      );
      block(
        rig,
        fin ? accent : white,
        (s * width) / 2,
        1.123,
        1.268,
        width - 0.052,
        0.045,
        0.044,
        0.019,
        0,
        -s * (fin ? 0.28 : 0.074),
        angle,
      );
      block(
        rig,
        fin ? color : carbon,
        s * (fin ? 1.094 : 1.015),
        fin ? 1.289 : 1.125,
        fin ? 1.251 : 1.162,
        0.095,
        0.279,
        0.509,
        0.047,
        -0.2,
        0,
        -s * 0.13,
      );
      if (!fin)
        block(
          rig,
          white,
          s * 0.264,
          1.167,
          1.107,
          0.112,
          0.014,
          0.345,
          0,
          -0.12,
        );
    }
  }
  return mascot({ id, body, head, tools, color });
}

function mascot({ id, body, head, tools, color }) {
  const { add, oval, block, ring, bar } = tools;
  const fur = [
    0xff7622,
    0xffa1ba,
    0x85dc38,
    0xa57aff,
    0xe99b44,
    0x53abed,
    white,
    0xffd425,
  ][id];
  const band = [
    0x1847c4, 0xd51b56, 0x167760, 0x453079, 0xb52c21, 0x17284a, 0xe6274d,
    0x1074a4,
  ][id];
  const blush = 0xff7873;
  const fox = id === 0,
    bunny = id === 1,
    frog = id === 2,
    cat = id === 3,
    raccoon = id === 5,
    panda = id === 6,
    chick = id === 7;
  const eyes = group(head, 0, frog ? 0.321 : 0.042, -0.452);
  const tail = group(body, 0.212, 0.347, 0.36);
  const ears = group(head, 0, 0.24, 0);
  const scarf = group(body, -0.269, 0.618, 0.262);
  // Hand-painted caps, dorsal stripes and cheek bibs follow the head
  // surface, with a darker tone under the strap and at the nape.
  const cap = add(
    head,
    new T.SphereGeometry(0.5, 32, 20).scale(1.217, 0.998, 1.02),
    fur,
    0,
    0,
    0,
  );
  const { position, color: paint } = cap.attributes;
  const base = new T.Color(fur),
    tip = new T.Color(
      [
        0xb12c0f,
        white,
        0x277841,
        0x4a247f,
        0x9d4121,
        0x183158,
        carbon,
        0xf69013,
      ][id],
    );
  const tint = new T.Color(),
    bib = new T.Color(white);
  for (let i = 0; i < position.count; i++) {
    const x = Math.abs(position.getX(i)),
      y = position.getY(i),
      z = position.getZ(i);
    tint.copy(base);
    if (y > 0.14) {
      const ridge = x - 0.125 * z;
      if (cat || raccoon) {
        if (
          (x < 0.064 && z > -0.32) ||
          (Math.abs(ridge - 0.136) < 0.048 && z > -0.16)
        )
          tint.lerp(tip, 0.91);
      } else if (frog || bunny || id === 4) {
        if (
          (x - 0.21) ** 2 + (z - 0.36) ** 2 < 0.009 ||
          (x - 0.076) ** 2 + (z - 0.23) ** 2 < 0.005
        )
          tint.lerp(tip, 0.86);
      } else if (fox && z > 0 && x < 0.083 + 0.095 * z) tint.lerp(tip, 0.48);
      else if (chick && x < 0.07) tint.lerp(tip, 0.7);
    }
    if (y < -0.26 + 0.275 * x && !panda) tint.lerp(bib, 0.9);
    tint.multiplyScalar(0.82 + 0.49 * y + 0.15 * Math.abs(z));
    paint.setXYZ(i, tint.r, tint.g, tint.b);
  }
  oval(head, white, 0, -0.192, -0.23, 1.073, 0.558, 0.648);
  // Leather racing goggles, with a double piping and a brass buckle.
  for (const [h, r, c] of [
    [0.175, 0.532, band],
    [0.035, 0.536, gold],
  ]) {
    const profile = [
      [-h / 2, r - 0.013],
      [-h * 0.42, r],
      [h * 0.42, r],
      [h / 2, r - 0.013],
    ];
    add(
      head,
      revolved(profile)
        .rotateX(-pi / 2)
        .scale(1.191, 1, 1),
      c,
      0,
      0.061,
      0,
    );
  }
  block(head, gold, 0, 0.061, 0.536, 0.25, 0.196, 0.058, 0.028);
  block(head, carbon, 0, 0.061, 0.567, 0.187, 0.132, 0.022, 0.011);
  block(head, band, 0, 0.061, 0.578, 0.156, 0.095, 0.017);
  block(head, gold, 0, 0.061, 0.59, 0.034, 0.155, 0.023);
  for (const s of sides) {
    const x = s * 0.264;
    if (frog) {
      oval(ears, fur, s * 0.298, 0.112, -0.225, 0.54, 0.455, 0.426);
      oval(head, white, s * 0.298, 0.336, -0.38, 0.41, 0.371, 0.228);
    } else if (fox || cat || bunny) {
      const h = bunny ? 0.887 : cat ? 0.469 : 0.583;
      const ear = group(ears, s * 0.35, 0.018, 0.019);
      ear.rotation.z = -s * (bunny ? 0.203 : 0.424);
      if (bunny) {
        oval(ear, fur, 0, h * 0.46, 0, 0.352, h, 0.296);
        oval(ear, blush, 0, h * 0.49, -0.092, 0.215, h * 0.756, 0.156);
        oval(ear, white, 0, h * 0.73, 0.058, 0.233, 0.104, 0.121);
      } else {
        const section = [
          [0, 0.249],
          [0.179, 0.21],
          [0.34, 0.129],
          [h, 0.018],
          [h + 0.009, 0.001],
        ];
        add(
          ear,
          revolved(section)
            .rotateX(-pi / 2)
            .scale(1, 1, 0.768),
          fox ? carbon : fur,
          0,
          0,
          0,
        );
        add(
          ear,
          revolved([
            [0, 0.261],
            [0.195, 0.217],
            [0.352, 0.132],
            [0.364, 0.114],
          ])
            .rotateX(-pi / 2)
            .scale(1, 1, 0.78),
          fur,
          0,
          0,
          0,
        );
        oval(ear, blush, 0, 0.222, -0.124, 0.219, 0.365, 0.123);
      }
    } else if (!chick) {
      oval(
        ears,
        panda || raccoon ? carbon : fur,
        s * 0.435,
        0.127,
        0.02,
        0.427,
        0.459,
        0.315,
      );
      oval(
        ears,
        panda ? steel : blush,
        s * 0.435,
        0.123,
        -0.092,
        0.266,
        0.293,
        0.163,
      );
    }
    if (!frog) {
      oval(head, carbon, x, 0.063, -0.429, 0.549, 0.47, 0.277, 0, -s * 0.28);
      oval(head, gold, x, 0.063, -0.461, 0.521, 0.44, 0.26, 0, -s * 0.28);
      oval(
        head,
        panda || raccoon ? steel : white,
        x,
        0.063,
        -0.492,
        0.465,
        0.387,
        0.226,
        0,
        -s * 0.28,
      );
    }
    const pupil = frog ? s * 0.296 : x;
    const z = frog ? -0.05 : -0.143;
    oval(eyes, carbon, pupil, 0, z, 0.189, 0.257, 0.121, 0, -s * 0.24);
    oval(eyes, light, pupil - 0.027, 0.054, z - 0.053, 0.062, 0.074, 0.033);
    oval(eyes, white, pupil + 0.029, -0.052, z - 0.057, 0.032, 0.032, 0.019);
    oval(
      head,
      blush,
      s * 0.41,
      -0.166,
      -0.453,
      0.145,
      0.078,
      0.047,
      0,
      -s * 0.53,
    );
    if (fox || cat || raccoon) {
      for (let j = 0; j < 2; j++)
        bar(
          head,
          j ? white : fur,
          v(s * 0.402, -0.18 + j * 0.086, 0.046),
          v(s * (0.687 - j * 0.036), -0.088 + j * 0.092, 0.032),
          0.169,
          0.008,
        );
    }
    if (cat || raccoon || fox) {
      for (let j = 0; j < 2; j++)
        oval(
          head,
          cat ? band : fox ? 0xcc421c : steel,
          s * (0.434 - j * 0.087),
          0.16 + j * 0.12,
          0.332,
          0.133,
          0.062,
          0.18,
          0,
          s * 0.64,
          s * 0.46,
        );
    }
  }
  if (fox || cat) {
    for (const s of sides) {
      oval(
        head,
        white,
        s * 0.345,
        -0.256,
        0.278,
        0.314,
        0.151,
        0.181,
        0,
        s * 0.54,
        s * 0.39,
      );
      oval(head, gold, s * 0.43, 0.061, 0.398, 0.069, 0.075, 0.057);
    }
  }
  if (chick) {
    oval(head, 0xff7922, 0, -0.144, -0.578, 0.334, 0.161, 0.246);
    oval(ears, fur, 0.064, 0.291, 0.053, 0.182, 0.337, 0.309, 0.45, 0, -0.32);
    oval(ears, 0xff971a, -0.084, 0.291, 0.06, 0.165, 0.278, 0.25, 0.23, 0, 0.5);
  } else {
    if (!frog) {
      for (const s of sides)
        oval(head, white, s * 0.102, -0.159, -0.516, 0.312, 0.216, 0.195);
      oval(
        head,
        bunny ? blush : carbon,
        0,
        -0.111,
        -0.612,
        0.159,
        0.116,
        0.105,
      );
    }
    add(
      head,
      new T.TorusGeometry(0.092, 0.016, 5, 14, pi),
      carbon,
      0,
      -0.189,
      frog ? -0.553 : -0.582,
      0,
      0,
      pi,
    );
  }
  // Scarf and two loose ends stream behind the shoulder.
  oval(body, band, 0, 0.59, 0.02, 0.916, 0.258, 0.799);
  oval(body, gold, 0, 0.534, 0.019, 0.902, 0.083, 0.771);
  for (const s of sides) {
    block(
      scarf,
      band,
      -0.203,
      s * 0.059,
      0.363,
      0.224,
      0.085,
      0.808,
      0.04,
      -s * 0.176,
      -0.495,
    );
    block(
      scarf,
      gold,
      -0.351,
      s * 0.114,
      0.643,
      0.231,
      0.092,
      0.074,
      0.027,
      -s * 0.176,
      -0.495,
    );
  }
  if (fox || cat || raccoon) {
    tail.rotation.order = "YXZ";
    const profile = [
      [0, 0.085],
      [0.22, 0.14],
      [0.419, 0.196],
      [0.591, 0.193],
      [0.77, 0.13],
      [0.973, 0.01],
    ];
    for (let i = 0; i < profile.length - 1; i++) {
      const c = raccoon && i % 2 ? carbon : i >= 3 ? white : fur;
      add(tail, revolved(profile.slice(i, i + 2), 0, pi * 2, 14), c, 0, 0, 0);
    }
  } else
    oval(
      tail,
      panda ? carbon : bunny ? white : fur,
      0,
      0.069,
      0.318,
      0.395,
      0.397,
      0.373,
    );
  let time = id * 0.593;
  return (p, dt, steer, air) => {
    time += dt;
    const speed = Math.min(1, p.v / 25);
    const flutter = Math.sin(time * (7 + speed * 11));
    const blink = Math.min(1, 0.07 + Math.abs((time % 3.54) - 2.7) * 13);
    eyes.scale.y = p.stun > 0 ? 0.13 : blink;
    head.rotation.y += Math.sin(time * 2.1) * 0.096;
    head.rotation.z = -steer * 0.084 + Math.sin(time * 2.95) * 0.039;
    ears.rotation.x = 0.067 + speed * 0.204 + flutter * 0.065 + air * 0.122;
    ears.rotation.z = steer * 0.091;
    tail.rotation.y = 0.706 + 0.236 * Math.sin(time * 4.15) - steer * 0.251;
    tail.rotation.x = -0.439 - 0.096 * flutter - air * 0.237;
    scarf.rotation.x = -0.143 - 0.138 * flutter - air * 0.19;
    scarf.rotation.y = -steer * 0.31 + 0.103 * Math.cos(time * 8);
    body.position.y +=
      0.022 * Math.sin(time * 4) + speed * 0.011 * flutter + air * 0.071;
  };
}

// Lay the ribbon along the turbine axis, opening it towards the camera to
// keep the exhaust visible even when viewed directly from the rear.
export function afterburners(jets) {
  const material = new T.ShaderMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    uniforms: { clock: { value: 0 }, power: { value: 0 } },
    vertexShader: `
      varying vec2 plume;
      void main(){
        plume=vec2(uv.x-.5,(uv.y-.28)/.72);
        vec4 origin=modelViewMatrix[3];
        vec3 axis=modelViewMatrix[2].xyz;
        vec2 projected=axis.xy+vec2(0.,-.27);
        vec2 tangent=normalize(projected);
        vec2 across=vec2(-tangent.y,tangent.x);
        origin.xy+=across*plume.x*1.32 + projected*plume.y*1.5;
        origin.z+=axis.z*max(0.,plume.y)*1.45+.04;
        gl_Position=projectionMatrix*origin;
      }`,
    fragmentShader: `
      varying vec2 plume;
      uniform float clock, power;
      void main(){
        float t=max(plume.y,0.);
        float u=plume.x+.008*t*sin(37.*t-clock*33.);
        float radius=dot(plume*vec2(1.,.87),plume*vec2(1.,.87));
        float halo=exp(-36.*radius);
        float width=.128*(1.-t)+.01;
        float jet=exp(-u*u/(width*width))*smoothstep(-.095,.03,plume.y)*(1.-t*t);
        vec3 hot=mix(vec3(.95,.26,.025),vec3(.14,.65,1.),power);
        vec3 cool=mix(vec3(.94,.056,.08),vec3(.49,.085,.94),power);
        vec3 flame=hot*halo*.83+mix(hot,cool,smoothstep(.05,.83,t))*jet*1.15;
        flame+=vec3(1.,1.,.83)*pow(jet,3.)*(1.-t);
        gl_FragColor=vec4(flame,1.);
      }`,
  });
  const geometry = new T.PlaneGeometry(1, 1);
  for (const jet of jets) {
    const ribbon = new T.Mesh(geometry, material);
    ribbon.frustumCulled = false;
    jet.add(ribbon);
  }
  return (p, dt) => {
    material.uniforms.clock.value += dt;
    material.uniforms.power.value = p.boost > 0 ? 1 : p.charge > 0 ? 0 : 0.67;
    for (const jet of jets) jet.scale.z *= p.boost > 0 ? 1.5 : 0.63;
  };
}
