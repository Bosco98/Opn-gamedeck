import { BufferAttribute, BufferGeometry, Color, Float32BufferAttribute, Matrix4, Mesh, MeshStandardMaterial, SkinnedMesh, Sphere, SphereGeometry, CatmullRomCurve3, TubeGeometry, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { anatomy, buildPose } from './anatomy.js';
import { wardrobe } from './clothes.js';
import { complexion, eyes, join, skull } from './face.js';
import { grow, scalp } from './hair.js';
import { fingerBones, handWeights } from './hand.js';
import { hem, openness, sampled, skinOf } from './implicit.js';
import { clothMaterial, skinMaterial } from './materials.js';
import { shoe } from './shoe.js';
import { makeSkeleton, makeWeights, smooth } from './weights.js';

// Turns a mesh from implicit.js into a skinned one. `weigh` gives the bones of a
// point, `paint` its colour.
export function wrap(mesh, order, weigh, material, paint, shade) {
  const n = mesh.position.length / 3,
    index = new Uint8Array(n * 4),
    share = new Float32Array(n * 4),
    color = new Float32Array(n * 3),
    g = new BufferGeometry(),
    c = new Color();
  for (let i = 0; i < n; i++) {
    const p = [mesh.position[3 * i], mesh.position[3 * i + 1], mesh.position[3 * i + 2]],
      w = weigh(...p)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4),
      sum = w.reduce((s, x) => s + x[1], 0);
    w.forEach(([bone, x], q) => {
      if (order[bone] === undefined) throw new Error('No bone ' + bone);
      index[4 * i + q] = order[bone];
      share[4 * i + q] = x / sum;
    });
    paint(c, ...p, mesh.normal.slice(3 * i, 3 * i + 3), shade ? shade[i] : 1);
    c.toArray(color, 3 * i);
  }
  g.setAttribute('position', new Float32BufferAttribute(mesh.position, 3));
  g.setAttribute('normal', new Float32BufferAttribute(mesh.normal, 3));
  g.setAttribute('skinIndex', new BufferAttribute(index, 4));
  g.setAttribute('skinWeight', new BufferAttribute(share, 4));
  g.setAttribute('color', new BufferAttribute(color, 3));
  g.setAttribute('edge', new Float32BufferAttribute(mesh.edge ?? new Float32Array(n), 1));
  if (mesh.seam) g.setAttribute('seam', new Float32BufferAttribute(mesh.seam, 1));
  g.setIndex(mesh.index);
  const out = new SkinnedMesh(g, material);
  out.castShadow = out.receiveShadow = true;
  return out;
}

const BOX = { min: [-0.9, 0.02, -0.3] };

// `detail` 1 is for close-ups. Triangles go with its square. Small parts such as
// the face, the ears and the fingers lose theirs more slowly.
export function dress(actor, detail = 1) {
  const { profile, bones, root, fit } = actor,
    fine = Math.sqrt(detail),
    { figure, muscle, weight, build, legs } = profile,
    pose = buildPose(bones, root),
    { world } = pose,
    size = (1 - 0.1 * figure) * Math.sqrt(build),
    body = anatomy(world, { figure, muscle, weight, build, legs }),
    clothes = wardrobe(world, body, { seed: profile.seed, loose: profile.loose }),
    fingers = fingerBones(bones, world, size),
    updates = [],
    gaze = eyes(bones, world, profile, updates),
    { order, skeleton, follow } = makeSkeleton(bones, pose, { ...fingers.extra, ...gaze.extra }),
    weigh = makeWeights(pose, body),
    // The shirt rides on the hips and gives way to the thighs only a little.
    loose = makeWeights(pose, body, { leg: 0.45 });
  const place = (name) => new Vector3().setFromMatrixPosition(world[name]);
  const skin = skinMaterial({ freckles: profile.freckles, face: place('head').toArray() }),
    parts = [],
    base = new Color(profile.skin),
    blood = new Color(profile.skin).multiply(new Color(1.02, 0.72, 0.66));
  const add = (mesh) => {
    parts.push(mesh);
    root.add(mesh);
    return mesh;
  };
  const red = ['lowerL', 'lowerR', 'shinL', 'shinR'].map(place);
  // Creases go dark and warm, not grey. Knees and elbows have more colour.
  const flesh = (c, x, y, z, n, open) => {
    let r = 0;
    for (const p of red) r = Math.max(r, smooth(0.075, 0.02, Math.hypot(x - p.x, y - p.y, z - p.z)));
    const o = 0.32 + 0.68 * open;
    c.copy(base).lerp(blood, 0.3 * r);
    c.r *= o ** 0.72;
    c.g *= o ** 1.05;
    c.b *= o ** 1.12;
  };
  const cloth = (c, x, y, z, n, open) => c.setScalar(0.25 + 0.75 * open);
  const covers = [
    { at: (x, y, z) => Math.max(clothes.shirt.at(x, y, z), -clothes.shirt.clip(x, y, z)) },
    { at: (x, y, z) => Math.max(clothes.shorts.at(x, y, z), -clothes.shorts.clip(x, y, z)) },
  ];
  const neck = place('head'),
    head = skull(world, profile),
    all = join(body, head, neck.y),
    // Distances for the shade: everything, and the head once more in detail.
    space = sampled([all, ...covers], 0.012),
    close = sampled([all], 0.0027),
    // The head starts on a plane from the throat to the nape.
    above = (x, y, z) => y - neck.y + 0.062 + 0.12 * (z - neck.z);
  // Skin down to the wrists, then the hands with smaller triangles.
  const wrist = { L: place('handL'), R: place('handR') },
    down = { L: new Vector3(0, -1, 0).transformDirection(world.handL), R: new Vector3(0, -1, 0).transformDirection(world.handR) },
    past = (x, y, z) => {
      const id = x > 0 ? 'L' : 'R',
        w = wrist[id],
        d = down[id];
      if (Math.hypot(x - w.x, y - w.y, z - w.z) > 0.25) return -0.1;
      return (x - w.x) * d.x + (y - w.y) * d.y + (z - w.z) * d.z;
    };
  {
    const mesh = skinOf(all, { ...BOX, max: [0.9, neck.y + 0.03, 0.3], cell: 0.0085 / detail, clip: (x, y, z) => Math.min(clothes.shown(x, y, z), 0.004 - past(x, y, z), 0.004 - above(x, y, z)) });
    add(wrap(mesh, order, weigh, skin, flesh, openness(space, mesh))).name = 'Skin';
  }
  {
    // The face and the ears have more triangles than the rest of the head.
    const tones = complexion(profile),
      mm = 1000,
      own = (f) => (x, y, z) => f((x - neck.x) * mm, (y - neck.y) * mm, (z - neck.z) * mm) / mm,
      front = own((x, y, z) => Math.min(z - 26, 106 - y, 64 - Math.abs(x), y + 62)),
      ear = own((x, y, z) => 1000 * (0.036 - Math.hypot(Math.abs(x) - 80, y - 56, z + 8) / 1000)),
      root = new Color(profile.hairColor).multiplyScalar(profile.hairStyle === 'bun' ? 0.62 : 0.24);
    const paint = (c, x, y, z, n, open) => {
      const p = [(x - neck.x) * mm, (y - neck.y) * mm, (z - neck.z) * mm],
        o = 0.32 + 0.68 * open;
      tones.paint(c, ...p);
      c.lerp(root, 0.94 * scalp(...p, figure, profile.faceWidth));
      c.r *= o ** 0.72;
      c.g *= o ** 1.05;
      c.b *= o ** 1.12;
    };
    const bind = (x, y, z) => {
      const list = weigh(x, y, z),
        lid = gaze.lid((x - neck.x) * mm, (y - neck.y) * mm, (z - neck.z) * mm);
      return lid > 0 ? [...list.map(([b, w]) => [b, w * (1 - lid)]), [x > 0 ? 'lidL' : 'lidR', lid]] : list;
    };
    const part = (name, cell, clip, min, max) => {
      const mesh = skinOf(all, { min: min.map((v, i) => v / mm + neck.getComponent(i)), max: max.map((v, i) => v / mm + neck.getComponent(i)), cell, clip, grain: 0.0005 });
      mesh.edge = mesh.edge.map((_, i) => -scalp(...[0, 1, 2].map((q) => (mesh.position[3 * i + q] - neck.getComponent(q)) * mm), figure, profile.faceWidth));
      // The shade of the small forms on top of the shade of the large ones.
      const open = openness(close, mesh, { reach: 0.016 }),
        wide = openness(space, mesh);
      add(wrap(mesh, order, bind, skin, paint, open.map((v, i) => (0.35 + 0.65 * v) * wide[i]))).name = name;
    };
    part('Head', 0.0045 / detail, (x, y, z) => Math.min(above(x, y, z), 0.003 - front(x, y, z), 0.003 - ear(x, y, z)), [-110, -95, -115], [110, 200, 130]);
    part('Face', 0.0016 / fine, (x, y, z) => Math.min(front(x, y, z), above(x, y, z), 0.0025 - ear(x, y, z)), [-68, -66, 22], [68, 110, 130]);
    part('Ears', 0.0021 / fine, (x, y, z) => Math.min(ear(x, y, z), above(x, y, z)), [-108, 14, -48], [108, 98, 36]);
    bones.head.add(grow(neck.toArray(), close, { ...profile, face: tones }, detail));
  }
  for (const [i, id] of ['L', 'R'].entries()) {
    const w = wrist[id],
      side = i ? -1 : 1,
      arm = body.arms[i],
      mesh = skinOf(arm, { min: [Math.min(w.x, w.x + side * 0.2) - 0.05, w.y - 0.21, w.z - 0.09], max: [Math.max(w.x, w.x + side * 0.2) + 0.05, w.y + 0.05, w.z + 0.13], cell: 0.0034 / fine, clip: (x, y, z) => past(x, y, z) + 0.001 });
    const tips = handWeights(world, id, size);
    add(wrap(mesh, order, tips, skin, flesh, openness(sampled([arm], 0.004), mesh, { reach: 0.03 }))).name = 'Hand ' + id;
  }
  {
    const { shirt } = clothes,
      m = clothMaterial({ seam: true, design: profile.design, a: profile.jersey, b: profile.trim, c: profile.accent }),
      mesh = hem(skinOf(shirt, { min: [-0.55, place('hips').y - 0.09, -0.3], max: [0.55, neck.y + 0.03, 0.3], cell: 0.0075 / detail, clip: shirt.clip, bump: shirt.bump }), shirt.clip);
    mesh.seam = mesh.edge.map((_, i) => shirt.seam(mesh.position[3 * i], mesh.position[3 * i + 1], mesh.position[3 * i + 2]));
    add(wrap(mesh, order, loose, m, cloth, openness(space, mesh))).name = 'Shirt';
  }
  {
    const { shorts } = clothes,
      m = clothMaterial({ design: 'shorts', a: profile.shorts, b: profile.trim, c: profile.accent, thread: 0.0012, sheen: 0.25 }),
      mesh = hem(skinOf(shorts, { min: [-0.34, place('hips').y - 0.42, -0.26], max: [0.34, place('hips').y + 0.16, 0.26], cell: 0.0085 / detail, clip: shorts.clip, bump: shorts.bump }), shorts.clip);
    add(wrap(mesh, order, weigh, m, cloth, openness(space, mesh))).name = 'Shorts';
  }
  {
    const { socks } = clothes,
      m = clothMaterial({ design: 'sock', a: 0xf1efe8, b: profile.jersey, c: profile.shorts, thread: 0.0018, band: 0.012 }),
      mesh = hem(skinOf(socks, { min: [-0.34, 0.04, -0.2], max: [0.34, 0.36, 0.2], cell: 0.0065 / detail, clip: socks.clip }), socks.clip, { thick: 0.0022, deep: 0.012 });
    add(wrap(mesh, order, weigh, m, cloth, openness(space, mesh))).name = 'Socks';
  }
  shoes(actor, fit);
  pose.restore();
  for (const p of parts) {
    p.bind(skeleton, new Matrix4());
    p.boundingSphere = new Sphere(new Vector3(), 1.35);
  }
  actor.skeleton = skeleton;
  actor.updateForm = () => {
    const { x, y, z } = bones.hips.position;
    for (const p of parts) p.boundingSphere.center.set(x, y, z);
  };
  actor.follow = () => {
    follow();
    fingers.curl(actor.grasp ?? 0.12 + 0.62 * smooth(1.5, 3.4, actor.speed));
    for (const update of updates) update(actor.time, actor.look);
  };
}

// The shoes do not bend, except at the toe, so they are plain meshes on the
// foot and toe bones.
function shoes(actor, fit) {
  const { bones } = actor,
    tau = Math.PI * 2,
    pow = (x, a) => Math.sign(x) * Math.abs(x) ** a;
  const add = (p, g, m, x = 0, y = 0, z = 0) => {
    const o = new Mesh(g, m);
    o.position.set(x, y, z);
    p.add(o);
    return o;
  };
  const made = new Map();
  const paint = (color, roughness = 0.6, metalness = 0) => {
    const key = color + '_' + roughness;
    if (!made.has(key)) made.set(key, new MeshStandardMaterial({ color, roughness, metalness }));
    return made.get(key);
  };
  const ball = (p, m, x, y, z, w, h, d) => add(p, new SphereGeometry(1, 20, 14).scale(w, h, d), m, x, y, z),
    block = (p, m, x, y, z, w, h, d, r = 0.007) => add(p, new RoundedBoxGeometry(w, h, d, 3, r), m, x, y, z),
    tube = (p, m, r, path) => add(p, new TubeGeometry(new CatmullRomCurve3(path.map((a) => new Vector3(...a))), 20, r, 8, false), m);
  // Rings [along, width, depth, centre, shift] joined to a closed form.
  const shape = (p, m, rows, power = 0.87, alongZ = false) => {
    const N = 32,
      v = [],
      uv = [],
      ix = [];
    rows.forEach(([h, w, d, c = 0, x = 0], i) => {
      for (let k = 0; k <= N; k++) {
        const a = (tau * k) / N,
          A = w * pow(Math.sin(a), power),
          B = d * pow(Math.cos(a), power);
        if (alongZ) v.push(A + x, c - B, h);
        else v.push(A + x, h, B + c);
        uv.push(k / N, i / rows.length);
        if (i && k) {
          const q = i * (N + 1) + k,
            r = q - N - 1;
          ix.push(r - 1, r, q, q, q - 1, r - 1);
        }
      }
    });
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(v, 3));
    g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    g.computeVertexNormals();
    const normal = g.getAttribute('normal'),
      a = new Vector3(),
      b = new Vector3();
    for (let i = 0; i < rows.length; i++) {
      const k = i * (N + 1);
      a.fromBufferAttribute(normal, k).add(b.fromBufferAttribute(normal, k + N)).normalize();
      normal.setXYZ(k, a.x, a.y, a.z);
      normal.setXYZ(k + N, a.x, a.y, a.z);
    }
    return add(p, g, m);
  };
  for (const [id, s] of [['L', 1], ['R', -1]]) {
    shoe(bones['foot' + id], bones['toe' + id], s, { paint, shape, ball, block, tube, fit });
    for (const bone of [bones['foot' + id], bones['toe' + id]]) pack(bone);
  }
}

// One draw call per material and bone.
function pack(bone) {
  const sets = new Map();
  for (const child of [...bone.children])
    if (child.isMesh) {
      child.updateMatrix();
      const g = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry;
      g.applyMatrix4(child.matrix);
      sets.set(child.material, [...(sets.get(child.material) ?? []), g]);
      bone.remove(child);
    }
  for (const [material, list] of sets) {
    const mesh = new Mesh(mergeGeometries(list), material);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = bone.name + ' shoe';
    bone.add(mesh);
  }
}
