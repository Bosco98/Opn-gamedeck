import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const v = (x, y, z) => new T.Vector3(x, y, z);
const pi = Math.PI,
  sides = [-1, 1],
  up = v(0, 1, 0);
const ink = 0x15182a,
  rubber = 0x222333,
  navy = 0x323952,
  silver = 0xa9bacc,
  cream = 0xfff8dd,
  amber = 0xffb52e,
  ice = 0x60efff;

function group(parent, x = 0, y = 0, z = 0) {
  const node = new T.Group();
  node.position.set(x, y, z);
  parent.add(node);
  return node;
}

// Bake paint and local transforms into one draw per moving assembly.
export function workshop() {
  const buckets = new Map();
  const material = new T.MeshLambertMaterial({ vertexColors: true });
  function add(node, geo, paint, x, y, z, rx = 0, ry = 0, rz = 0) {
    if (geo.index) geo = geo.toNonIndexed();
    geo.deleteAttribute("uv");
    geo.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
    const color = new T.Color(paint);
    const colors = new Float32Array(geo.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
    geo.setAttribute("color", new T.BufferAttribute(colors, 3));
    if (!buckets.has(node)) buckets.set(node, []);
    buckets.get(node).push(geo);
    return geo;
  }
  const block = (node, c, x, y, z, w, h, d, r = 0, ...angles) =>
    add(
      node,
      r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d),
      c,
      x,
      y,
      z,
      ...angles,
    );
  const oval = (node, c, x, y, z, w, h, d, ...angles) =>
    add(
      node,
      new T.SphereGeometry(0.5, 12, 8).scale(w, h, d),
      c,
      x,
      y,
      z,
      ...angles,
    );
  const ring = (node, c, x, y, z, r, t, ...angles) =>
    add(node, new T.TorusGeometry(r, t, 6, 24), c, x, y, z, ...angles);
  function bar(node, c, a, b, r, end = r) {
    const geo = new T.CylinderGeometry(end, r, a.distanceTo(b), 10);
    geo.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(up, b.clone().sub(a).normalize()),
    );
    add(node, geo, c, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  }
  function finish() {
    for (const [node, parts] of buckets)
      node.add(new T.Mesh(mergeGeometries(parts), material));
    buckets.clear();
  }
  return { block, oval, ring, bar, finish };
}

export function buildModel({ index, game, scene, color }) {
  const kart = game === "rally",
    skate = game === "terrace",
    trail = game === "timber",
    road = game === "pass";
  const root = group(scene),
    rig = group(root),
    body = group(rig),
    wheels = [],
    legs = [],
    jets = [];
  const { block, oval, ring, bar, finish } = workshop();
  const trim = [amber, ice, 0xff6b39, 0xff93ce, 0xb2ff63, cream][index];
  const skin = [0xa95c42, 0xe6a571, 0x744034][index % 3];
  const shadow = new T.Mesh(
    new T.CircleGeometry(1, 24),
    new T.MeshBasicMaterial({
      color: 0x261934,
      transparent: true,
      vertexColors: true,
      depthWrite: false,
    }),
  );
  const fade = new T.BufferAttribute(
    new Float32Array(shadow.geometry.attributes.position.count * 4).fill(1),
    4,
  );
  for (let i = 1; i < fade.count; i++) fade.setW(i, 0);
  shadow.geometry.setAttribute("color", fade);
  root.add(shadow);
  shadow.rotation.x = -pi / 2;
  shadow.position.y = 0.012;
  shadow.scale.set(kart ? 1.15 : skate ? 0.4 : 0.51, skate ? 0.9 : 1.26, 1);
  const radius = kart ? 0.355 : skate ? 0.075 : 0.46;
  function wheel(x, z) {
    const w = group(rig, x, radius, z);
    wheels.push(w);
    w.rotation.order = "YXZ";
    w.rotation.y = pi / 2;
    const axle = (c, r, d, offset = 0) =>
      bar(w, c, v(0, 0, offset - d / 2), v(0, 0, offset + d / 2), r);
    if (skate) {
      axle(cream, radius, 0.095);
      axle(trim, 0.043, 0.103);
      axle(ink, 0.02, 0.111);
    } else if (kart) {
      axle(rubber, radius, 0.32);
      const s = Math.sign(x);
      for (const f of sides) ring(w, ink, 0, 0, f * 0.141, 0.307, 0.048);
      axle(silver, 0.228, 0.04, s * 0.18);
      axle(navy, 0.188, 0.04, s * 0.19);
      for (let i = 0; i < 3; i++)
        block(
          w,
          cream,
          0,
          0,
          s * 0.216,
          0.052,
          0.36,
          0.022,
          0,
          0,
          0,
          (i * pi) / 3,
        );
      axle(trim, 0.077, 0.052, s * 0.213);
      for (let i = 0; i < 12; i++) {
        const a = (i * pi) / 6;
        block(
          w,
          ink,
          0.35 * Math.sin(a),
          0.35 * Math.cos(a),
          0,
          0.028,
          0.014,
          0.25,
          0,
          0,
          0,
          -a,
        );
      }
    } else {
      const t = trail ? 0.066 : 0.043;
      ring(w, rubber, 0, 0, 0, radius - t, t);
      ring(w, trail ? trim : cream, 0, 0, 0, radius - t * 1.63, 0.014);
      ring(w, navy, 0, 0, 0, radius - t * 2, road ? 0.034 : 0.019);
      axle(color, 0.054, 0.173);
      axle(silver, 0.109, 0.014, -0.06);
      for (let i = 0; i < 8; i++)
        block(
          w,
          silver,
          0,
          0,
          0,
          0.012,
          2 * (radius - t * 2),
          0.012,
          0,
          0,
          0,
          (i * pi) / 8,
        );
      if (trail)
        for (let i = 0; i < 24; i++) {
          const a = (i * pi) / 12;
          block(
            w,
            ink,
            0.453 * Math.sin(a),
            0.453 * Math.cos(a),
            0,
            0.057,
            0.024,
            0.096,
            0,
            0,
            0,
            -a,
          );
        }
    }
  }

  if (kart) {
    // Low side pods, split diffuser, exposed turbine nozzles and wing.
    block(rig, ink, 0, 0.26, 0, 1.39, 0.19, 2.35, 0.075);
    block(rig, color, 0, 0.48, 0, 1.18, 0.47, 2.29, 0.17);
    block(rig, ink, 0, 0.68, 0.16, 0.93, 0.29, 1.23, 0.12);
    block(rig, navy, 0, 0.93, 0.55, 0.77, 0.65, 0.19, 0.09, 0.19);
    block(rig, color, 0, 0.55, -0.98, 0.96, 0.42, 0.79, 0.16, 0.26);
    block(rig, cream, 0, 0.72, -1, 0.19, 0.094, 0.65, 0.03, 0.26);
    block(rig, navy, 0, 0.31, -1.27, 1.86, 0.117, 0.34, 0.05);
    block(rig, ink, 0, 0.55, 1.13, 1.26, 0.34, 0.134, 0.06);
    block(rig, color, 0, 1.04, 1.01, 1.94, 0.113, 0.38, 0.05, 0.12);
    block(rig, cream, 0, 1.08, 1.17, 1.9, 0.05, 0.07, 0.02);
    ring(rig, ink, 0, 1.04, -0.39, 0.276, 0.04, -0.6);
    bar(rig, silver, v(0, 0.61, -0.68), v(0, 1.04, -0.39), 0.062);
    for (const s of sides) {
      for (const z of [-0.78, 0.78]) wheel(s * 0.805, z);
      block(rig, color, s * 0.756, 0.485, 0, 0.42, 0.476, 0.83, 0.11, -0.1);
      block(rig, cream, s * 0.894, 0.5, 0, 0.164, 0.108, 0.78, 0.035, -0.1);
      block(rig, trim, s * 0.574, 0.31, -1.26, 0.44, 0.19, 0.32, 0.075);
      block(rig, ink, s * 0.475, 0.82, 0.97, 0.082, 0.44, 0.17, 0.022, 0.24);
      block(
        rig,
        navy,
        s * 0.946,
        1.058,
        1.01,
        0.088,
        0.265,
        0.495,
        0.043,
        0.12,
      );
      block(rig, cream, s * 0.26, 1.103, 1.015, 0.122, 0.015, 0.334, 0, 0.12);
      block(rig, 0xff244b, s * 0.39, 0.62, 1.203, 0.369, 0.106, 0.06, 0.03);
      block(rig, 0xff9974, s * 0.39, 0.64, 1.235, 0.278, 0.028, 0.01);
      bar(
        rig,
        navy,
        v(s * 0.315, 0.375, 1.08),
        v(s * 0.315, 0.375, 1.33),
        0.163,
        0.136,
      );
      ring(rig, silver, s * 0.315, 0.375, 1.33, 0.12, 0.023);
      oval(rig, ink, s * 0.315, 0.375, 1.334, 0.203, 0.203, 0.012);
    }
  } else if (skate) {
    block(rig, trim, 0, 0.163, 0, 0.485, 0.06, 1.35, 0.03);
    block(rig, ink, 0, 0.196, 0, 0.482, 0.016, 1.35);
    for (const s of sides) {
      block(
        rig,
        color,
        0,
        0.218,
        s * 0.716,
        0.482,
        0.076,
        0.33,
        0.038,
        -s * 0.32,
      );
      block(rig, cream, 0, 0.257, s * 0.718, 0.45, 0.013, 0.054, 0, -s * 0.32);
      block(rig, navy, 0, 0.111, s * 0.515, 0.17, 0.079, 0.13, 0.028);
      bar(
        rig,
        silver,
        v(-0.218, 0.075, s * 0.515),
        v(0.218, 0.075, s * 0.515),
        0.026,
      );
      for (const f of sides) wheel(f * 0.215, s * 0.515);
    }
  } else {
    const crank = v(0, 0.47, 0),
      seat = v(0, 1.09, 0.19),
      head = v(0, 1.13, -0.55);
    for (const s of sides) {
      wheel(0, s * 0.76);
      const rear = v(s * 0.093, 0.46, 0.76),
        fork = v(s * 0.095, 0.46, -0.76);
      bar(rig, color, rear, seat, 0.028);
      bar(rig, navy, rear, crank, 0.039);
      bar(rig, ink, fork, v(s * 0.092, 1.145, -0.55), 0.035);
      bar(rig, trail ? amber : color, fork, v(s * 0.094, 0.86, -0.637), 0.052);
      bar(rig, ink, v(0, 1.345, -0.605), v(s * 0.49, 1.368, -0.55), 0.029);
      bar(
        rig,
        navy,
        v(s * 0.315, 1.36, -0.568),
        v(s * 0.52, 1.37, -0.545),
        0.047,
      );
      if (road)
        bar(
          rig,
          navy,
          v(s * 0.41, 1.37, -0.55),
          v(s * 0.41, 1.17, -0.69),
          0.041,
        );
      bar(
        rig,
        ink,
        v(0.119, 0.47 + s * 0.126, 0),
        v(0.119, 0.46 + s * 0.056, 0.76),
        0.012,
      );
    }
    bar(rig, color, crank, seat, 0.055);
    bar(rig, color, crank, head, 0.075, 0.052);
    bar(rig, color, head, v(0, trail ? 0.907 : 1.07, 0.15), 0.049);
    bar(rig, cream, head, v(0, 1.345, -0.49), 0.049);
    bar(rig, ink, v(0, 1.345, -0.49), v(0, 1.345, -0.605), 0.043);
    bar(rig, ink, seat, v(0, 1.193, 0.21), 0.039);
    oval(rig, ink, 0, 1.187, 0.192, 0.31, 0.12, 0.43);
    ring(rig, silver, 0.119, 0.47, 0, 0.125, 0.018, 0, pi / 2);
    block(rig, 0xff3b4a, 0, 1.123, 0.328, 0.13, 0.067, 0.057, 0.024);
  }
  // The pelvis is the origin for the jacket and helmet, but feet and
  // handlebars are anchored to the vehicle, independent of the lean.
  oval(body, ink, 0, 0, 0, 0.526, 0.332, 0.392);
  block(body, color, 0, 0.33, 0, 0.585, 0.699, 0.418, 0.178);
  oval(body, color, 0, 0.562, 0, 0.772, 0.36, 0.483);
  block(body, navy, 0, 0.092, 0, 0.574, 0.111, 0.436, 0.053);
  bar(body, skate ? skin : ink, v(0, 0.6, 0), v(0, 0.84, 0), 0.146);
  const head = group(body, 0, 0.96, -0.036);
  if (skate) {
    oval(head, skin, 0, 0, -0.023, 0.427, 0.499, 0.459);
    oval(head, ink, 0, 0.052, 0.073, 0.525, 0.493, 0.465);
    oval(head, navy, 0, 0.159, 0, 0.562, 0.331, 0.582);
    block(head, trim, 0, 0.113, 0.298, 0.417, 0.052, 0.311, 0.025, 0.135);
    block(head, cream, 0, 0.147, 0.231, 0.139, 0.063, 0.072, 0.023);
    oval(body, trim, 0, 0.61, 0.179, 0.637, 0.316, 0.391);
    for (const s of sides)
      block(body, navy, s * 0.208, 0.388, 0, 0.081, 0.633, 0.51, 0.04);
    block(body, ink, 0, 0.339, 0.286, 0.477, 0.557, 0.246, 0.094);
    block(body, 0x8662cb, 0, 0.272, 0.406, 0.397, 0.259, 0.087, 0.043);
    block(body, cream, 0, 0.319, 0.452, 0.276, 0.041, 0.01);
  } else {
    block(body, cream, 0, 0.469, 0.215, 0.361, 0.229, 0.05, 0.025);
    // Sewn chevron on the back.
    for (const s of sides)
      block(
        body,
        ink,
        s * 0.063,
        0.474,
        0.245,
        0.158,
        0.062,
        0.01,
        0,
        0,
        0,
        -s * 0.49,
      );
    if (kart) {
      // Festival mascots wear aviator goggles and a knotted racing scarf.
      const fur = [0xee7028, 0xffeed6, 0x995537, 0x43445c, 0x98c54a, 0xe7a9b2][
        index
      ];
      const bunny = index === 1 || index === 5;
      oval(head, fur, 0, 0, 0, 1.05, 0.92, 0.91);
      oval(head, cream, 0, -0.17, -0.32, 0.63, 0.39, 0.44);
      oval(head, ink, 0, -0.11, -0.53, 0.15, 0.12, 0.1);
      oval(head, navy, 0, 0.065, 0, 1.095, 0.18, 0.94);
      oval(head, color, 0, 0.065, 0, 1.106, 0.06, 0.95);
      for (const f of sides) {
        const tall = bunny ? 0.85 : index === 0 ? 0.55 : 0.37;
        oval(
          head,
          index === 0 ? ink : fur,
          f * 0.33,
          0.39 + tall * 0.2,
          0.02,
          0.34,
          tall,
          0.28,
          0,
          0,
          -f * 0.32,
        );
        oval(
          head,
          fur,
          f * 0.324,
          0.34 + tall * 0.16,
          0.06,
          0.34,
          tall * 0.78,
          0.31,
          0,
          0,
          -f * 0.32,
        );
        oval(
          head,
          0xff9977,
          f * 0.33,
          0.39 + tall * 0.19,
          -0.085,
          0.21,
          tall * 0.74,
          0.14,
          0,
          0,
          -f * 0.32,
        );
        oval(head, amber, f * 0.22, 0.065, -0.388, 0.47, 0.39, 0.23);
        oval(head, 0x193151, f * 0.22, 0.065, -0.415, 0.41, 0.325, 0.23);
        oval(
          head,
          ice,
          f * 0.22 - 0.055,
          0.12,
          -0.52,
          0.14,
          0.052,
          0.026,
          0,
          0,
          0.45,
        );
        oval(head, cream, f * 0.397, -0.14, 0, 0.33, 0.33, 0.49);
      }
      oval(body, amber, 0, 0.641, 0.034, 0.84, 0.24, 0.7);
      block(body, amber, -0.3, 0.56, 0.47, 0.24, 0.09, 0.58, 0.04, -0.26, -0.5);
      block(
        body,
        cream,
        -0.41,
        0.614,
        0.68,
        0.243,
        0.1,
        0.07,
        0.015,
        -0.26,
        -0.5,
      );
    } else if (road) {
      oval(head, skin, 0, -0.028, -0.023, 0.426, 0.454, 0.473);
      oval(head, ink, 0, 0.014, 0.095, 0.451, 0.353, 0.379);
      oval(head, cream, 0, 0.117, 0.011, 0.554, 0.378, 0.702);
      for (const s of [-1, 0, 1])
        oval(
          head,
          s ? navy : color,
          s * 0.137,
          0.222,
          0.044,
          0.075,
          0.181,
          0.494,
        );
      block(head, ink, 0, -0.009, -0.168, 0.476, 0.103, 0.193, 0.05);
    } else {
      const shell = cream;
      oval(head, ink, 0, -0.021, 0, 0.637, 0.603, 0.669);
      oval(head, 0x254d68, 0, 0, -0.144, 0.654, 0.384, 0.576);
      oval(head, shell, 0, 0.085, 0.06, 0.686, 0.58, 0.703);
      oval(head, shell, 0, -0.174, -0.057, 0.614, 0.268, 0.727);
      oval(head, color, 0, 0.112, 0.07, 0.192, 0.562, 0.723);
      block(head, ink, 0, 0.016, 0.397, 0.35, 0.076, 0.059, 0.028);
      if (trail)
        block(head, color, 0, 0.197, -0.28, 0.627, 0.056, 0.435, 0.028, 0.147);
      for (const s of sides) {
        bar(head, trim, v(s * 0.304, 0, 0), v(s * 0.346, 0, 0), 0.081);
      }
    }
  }

  // Solve the elbow/knee in the plane of the limb and its bend direction.
  function limb(arm, s) {
    const upper = group(rig),
      lower = group(rig),
      tip = group(rig);
    if (!arm) legs.push(upper);
    const r = arm ? 0.109 : skate ? 0.144 : 0.123;
    const cloth = arm ? color : skate ? navy : ink;
    bar(upper, cloth, v(), up, r * 1.15, r);
    bar(
      upper,
      arm ? cream : color,
      v(0, 0.625, 0),
      v(0, 0.804, 0),
      r * 1.09,
      r * 1.064,
    );
    oval(upper, cloth, 0, 0, 0, 2.25 * r, 0.55, 2.25 * r);
    const cuff = arm ? (road || skate ? skin : navy) : skate ? navy : rubber;
    oval(lower, cuff, 0, 0, 0, 2 * r, 0.483, 2 * r);
    bar(lower, cuff, v(), up, r, r * 0.763);
    bar(
      lower,
      arm ? ink : cream,
      v(0, 0.773, 0),
      v(0, 0.946, 0),
      r * 0.901,
      r * 0.847,
    );
    if (arm) {
      oval(tip, skate ? skin : ink, 0, 0, 0, 0.191, 0.182, 0.226);
      if (!skate) block(tip, trim, 0, 0.078, 0, 0.146, 0.051, 0.102, 0.025);
    } else {
      block(tip, cream, 0, -0.023, -0.043, 0.205, 0.137, 0.377, 0.063);
      block(
        tip,
        skate ? ink : color,
        0,
        -0.081,
        -0.043,
        0.216,
        0.047,
        0.39,
        0.022,
      );
      block(tip, ink, 0, 0.022, -0.106, 0.151, 0.045, 0.083, 0.021);
      if (!kart && !skate)
        block(tip, navy, 0, -0.129, -0.047, 0.214, 0.053, 0.169, 0.023);
    }
    const joint = v(),
      axis = v(),
      bend = v(),
      a = v();
    function link(node, start, end) {
      node.position.copy(start);
      axis.subVectors(end, start);
      node.scale.y = axis.length();
      node.quaternion.setFromUnitVectors(up, axis.normalize());
    }
    return (phase, steer, air) => {
      a.set((skate ? -s : s) * (arm ? 0.312 : 0.135), arm ? 0.562 : 0, 0)
        .applyQuaternion(body.quaternion)
        .add(body.position);
      const b = tip.position;
      if (kart)
        b.set(
          s * (arm ? 0.273 : 0.192),
          arm ? 1.063 : 0.551,
          arm ? -0.39 : -0.699,
        );
      else if (skate) {
        if (arm)
          b.set(-0.227, 1.16 + air * 0.465 - s * steer * 0.249, s * 0.934);
        else {
          b.set(0, 0.309, s * 0.436);
          tip.rotation.y = 1.26 + s * 0.254;
        }
      } else if (arm) b.set(s * 0.421, 1.364, -0.56);
      else
        b.set(
          s * 0.24,
          0.625 + s * Math.sin(phase) * 0.178,
          0.047 + s * Math.cos(phase) * 0.178,
        );
      axis.subVectors(b, a);
      const length = arm
        ? skate
          ? 0.407
          : kart
            ? 0.346
            : 0.385
        : kart
          ? 0.436
          : skate
            ? 0.514
            : 0.483;
      const offset = Math.sqrt(
        Math.max(0.001, length ** 2 - axis.lengthSq() / 4),
      );
      axis.normalize();
      if (skate) bend.set(arm ? 1 : -1, arm ? -0.65 : 0, s * 0.362);
      else bend.set(s * (arm ? 0.63 : 0.148), arm ? -1 : 0, arm ? 0.43 : -1);
      bend.addScaledVector(axis, -bend.dot(axis)).normalize();
      joint.lerpVectors(a, b, 0.5).addScaledVector(bend, offset);
      link(upper, a, joint);
      link(lower, joint, b);
    };
  }
  const limbs = sides.flatMap((s) => [limb(false, s), limb(true, s)]);
  const crank = group(rig, 0, 0.47, 0);
  if (!kart && !skate)
    for (const s of sides) {
      bar(crank, silver, v(s * 0.138, 0, 0), v(s * 0.138, 0, s * 0.178), 0.027);
      bar(
        crank,
        ink,
        v(s * 0.13, 0, s * 0.178),
        v(s * 0.26, 0, s * 0.178),
        0.022,
      );
    }
  for (const s of sides) {
    const jet = group(
      rig,
      s * (kart ? 0.315 : 0.192),
      kart ? 0.375 : skate ? 0.206 : 0.476,
      kart ? 1.315 : 0.794,
    );
    jets.push(jet);
    jet.visible = false;
    bar(jet, ice, v(), v(0, 0, 1), 0.119, 0.001);
    bar(jet, cream, v(), v(0, 0, 0.36), 0.128, 0.007);
  }
  finish();
  if (kart) {
    // A soft halo at the nozzle and a tapered luminous trail along its axis.
    const plume = new T.ShaderMaterial({
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
      vertexShader: `
        varying vec2 coord;
        void main(){
          coord=uv;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        varying vec2 coord;
        void main(){
          vec2 p=vec2(coord.x-.5,coord.y-.22);
          float halo=exp(-20.*dot(p,p));
          float t=clamp(p.y/.78,0.,1.);
          float trail=exp(-abs(p.x)*(17.+37.*t))*smoothstep(-.06,.04,p.y)*(1.-t);
          vec3 flame=vec3(.39,.36,.96)*halo+vec3(.43,1.45,1.8)*trail;
          gl_FragColor=vec4(flame,1.);
        }`,
    });
    for (const jet of jets) {
      const glow = new T.Mesh(new T.PlaneGeometry(1.55, 2.1), plume);
      glow.position.z = 0.52;
      glow.rotation.x = 2.08;
      jet.add(glow);
    }
  }
  let phase = 0,
    spin = 0,
    crouch = 0;
  function pose(p, dt, gas, steer, tuck) {
    const air = Math.min(1, p.h * 1.7);
    shadow.material.opacity = 0.18 - air * 0.12;
    if (!air && gas) phase += dt * Math.min(10, p.v * 0.47);
    crank.rotation.x = -phase;
    spin -= (dt * p.v) / radius;
    for (const w of wheels) w.rotation.z = spin;
    for (const jet of jets) jet.scale.z = 0.85 + 0.185 * Math.sin(spin);
    crouch += ((tuck ? 1 : 0) - crouch) * (1 - Math.exp(-dt * 11));
    if (kart) {
      body.position.set(0, 0.793, 0.225);
      body.rotation.set(-0.086, 0, -steer * 0.148);
    } else if (skate) {
      body.position.set(
        0.072,
        1.171 - air * 0.195 - Math.abs(steer) * 0.102,
        0,
      );
      body.rotation.set(-0.142, 1.277, -steer * 0.178, "ZXY");
    } else {
      rig.rotation.x = 0;
      body.position.set(0, 1.327 + air * 0.064, 0.193);
      body.rotation.set(
        -(trail ? 0.617 : 0.76) - 0.388 * crouch,
        0,
        -steer * 0.108,
      );
    }
    head.rotation.set(
      -body.rotation.x * 0.69,
      skate ? -1.103 : -steer * 0.28,
      0,
    );
    for (const update of limbs) update(phase, steer, air);
  }
  pose({ v: 0, h: 0 }, 0, false, 0, false);
  return { root, rig, body, shadow, wheels, legs, jets, pose };
}
