import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { fabric } from "./light.ts";
const up = new T.Vector3(0, 1, 0),
  v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
export function skier(scene: T.Scene, color: number) {
  const root = new T.Group(),
    body = new T.Group();
  scene.add(root);
  root.add(body);
  const jacket = fabric(color),
    dark = fabric(0x101f3c),
    white = fabric(0xfff3d9),
    gold = new T.MeshStandardMaterial({ color: 0xffbe30, roughness: 0.27 }),
    glass = new T.MeshStandardMaterial({
      color: 0x36cef8,
      metalness: 0.67,
      roughness: 0.13,
    });
  function add(
    group: T.Group,
    geo: T.BufferGeometry,
    mat: T.Material,
    x = 0,
    y = 0,
    z = 0,
  ) {
    const mesh = new T.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }
  const box = (
    group: T.Group,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0.05,
  ) => add(group, new RoundedBoxGeometry(w, h, d, 2, r), m, x, y, z);
  const oval = (
    group: T.Group,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) =>
    add(group, new T.SphereGeometry(1, 22, 14), m, x, y, z).scale.set(w, h, d);
  function link(m: T.Material, r: number, end = r) {
    const limb = add(root, new T.CylinderGeometry(end, r, 1, 12), m);
    return (a: T.Vector3, b: T.Vector3) => {
      limb.position.lerpVectors(a, b, 0.5);
      limb.scale.y = a.distanceTo(b) + 0.04;
      limb.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize());
    };
  }
  box(body, jacket, 0, 0.36, 0, 0.69, 0.81, 0.49, 0.19);
  box(body, dark, 0, 0.04, 0, 0.59, 0.22, 0.43, 0.09);
  box(body, white, 0, 0.42, 0.02, 0.71, 0.12, 0.49);
  box(body, dark, 0, 0.48, 0.26, 0.47, 0.59, 0.16, 0.075);
  for (const i of [-1, 1])
    box(body, gold, i * 0.067, 0.49, 0.35, 0.07, 0.25, 0.022, 0.01).rotation.z =
      -i * 0.51;
  oval(body, dark, 0, 0.77, -0.02, 0.36, 0.15, 0.29);
  const helmet = new T.Group();
  body.add(helmet);
  helmet.position.set(0, 1, -0.07);
  oval(helmet, white, 0, 0, 0, 0.325, 0.325, 0.34);
  oval(helmet, dark, 0, -0.03, 0, 0.341, 0.126, 0.352);
  oval(helmet, glass, 0, -0.035, -0.21, 0.32, 0.16, 0.21);
  for (const i of [-1, 1]) {
    oval(helmet, jacket, i * 0.302, -0.1, 0.012, 0.06, 0.14, 0.127);
    box(helmet, dark, i * 0.1, 0.3, 0, 0.044, 0.039, 0.18);
  }
  const limbs = [-1, 1].map((i) => {
    const ski = new T.Group();
    root.add(ski);
    ski.position.x = i * 0.25;
    box(ski, dark, 0, 0.05, 0, 0.198, 0.09, 2.67);
    box(ski, jacket, 0, 0.09, 0, 0.185, 0.046, 2.65);
    box(ski, gold, 0, 0.155, -1.45, 0.2, 0.088, 0.36).rotation.x = 0.42;
    for (let j = 0; j < 3; j++)
      box(
        ski,
        white,
        0,
        0.12,
        0.81 + 0.13 * j,
        0.185,
        0.016,
        0.065,
      ).rotation.y = 0.38;
    box(ski, dark, 0, 0.24, 0, 0.246, 0.32, 0.52);
    box(ski, gold, 0, 0.34, 0, 0.25, 0.09, 0.38);
    const thigh = link(dark, 0.174, 0.149),
      calf = link(dark, 0.138, 0.1),
      arm = link(jacket, 0.153, 0.125),
      sleeve = link(white, 0.124, 0.099),
      pole = link(dark, 0.018);
    const knee = add(root, new T.SphereGeometry(0.15, 14, 9), dark),
      hand = add(root, new T.SphereGeometry(0.123, 14, 9), dark);
    const basket = add(root, new T.CylinderGeometry(0.082, 0.082, 0.028), gold);
    return (lean: number, air: number, low: number) => {
      const hip = v(lean * 0.21 + i * 0.155, body.position.y, 0.08),
        leg = v(i * 0.25 + lean * 0.14, 0.65 - low * 0.4, -0.31 - low * 0.46);
      knee.position.copy(leg);
      thigh(hip, leg);
      calf(leg, v(i * 0.25, 0.32, 0));
      ski.rotation.z = lean * 0.32;
      ski.rotation.y = -i * air * 0.21;
      const shoulder = body.localToWorld(v(i * 0.31, 0.59, 0));
      root.worldToLocal(shoulder);
      const elbow = shoulder
        .clone()
        .add(v(i * (0.17 + air * 0.27), -0.32 + air * 0.23, 0.24));
      const fist = elbow
        .clone()
        .add(v(i * (0.12 + air * 0.21), -0.19 + air * 0.14, -0.38));
      hand.position.copy(fist);
      arm(shoulder, elbow);
      sleeve(elbow, fist);
      basket.position.copy(fist).add(v(i * 0.29, -0.89 + air * 0.43, 1.36));
      pole(fist, basket.position);
    };
  });
  const shadow = add(
    new T.Group(),
    new T.CircleGeometry(1, 28),
    new T.MeshBasicMaterial({
      color: 0x20356a,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    }),
  );
  scene.add(shadow);
  shadow.castShadow = false;
  shadow.scale.set(0.64, 1.54, 1);
  function pose(lean: number, height: number, speed: number, load: number) {
    const air = Math.min(1, height * 1.5),
      low = Math.min(
        0.31,
        Math.max(0, speed * 0.005 + air * 0.11 + (load - 1) * 0.023),
      );
    body.position.set(lean * 0.21, 1.04 - low, 0.105 + low * 0.44);
    body.rotation.set(-0.22 - low * 1.05, lean * 0.19, -lean * 0.27);
    helmet.rotation.x = 0.21 + low;
    limbs.forEach((f) => f(lean, air, low));
    shadow.material.opacity = 0.31 / (1 + height);
  }
  return { root, pose, shadow };
}
