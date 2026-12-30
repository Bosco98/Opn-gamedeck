import * as T from "three";
import { box, ball, rod, ring, group, clamp, label } from "./kit.js";
import { athlete, palm } from "./meshes.js";
import { material } from "./surface.js";
import { wear } from "./wear.js";

export const tips = {
  cycling:
    "Rock the phone or alternate pushing each end forward. Roll to steer. Pedal faster to sprint. A shifts gears. With buttons, tap A to pedal and hold B to sprint.",
};
const navy = 0x152844,
  white = 0xfff5df,
  red = 0xff4e30,
  lime = 0xd7ff50,
  sea = 0x19b6bd;
const tau = Math.PI * 2;
const length = 600;
const center = (s) => 13 * Math.sin(s / 65) + 5 * Math.cos(s / 38) - 5;
const height = (s) => 4.8 - 2.1 * Math.cos(s / 43) + 0.82 * Math.sin(s / 26);
const grade = (s) => (2.1 / 43) * Math.sin(s / 43) + (0.82 / 26) * Math.cos(s / 26);
const curve = (s) => (13 / 65) * Math.cos(s / 65) - (5 / 38) * Math.sin(s / 38);
const point = (s, x = 0, y = 0) => new T.Vector3(center(s) + x, height(s) + y, -s);

// Bake the painted frame, spokes and controls into rigid pieces.
function combine(parent) {
  const positions = [],
    colors = [],
    normals = [];
  for (const part of [...parent.children]) {
    part.updateMatrix();
    const { attributes, index } = part.geometry;
    const { position, normal } = attributes;
    const matrix = new T.Matrix3().getNormalMatrix(part.matrix);
    const v = new T.Vector3();
    for (let i = 0; i < (index?.count ?? position.count); i++) {
      const n = index ? index.getX(i) : i;
      v.fromBufferAttribute(position, n).applyMatrix4(part.matrix);
      positions.push(v.x, v.y, v.z);
      v.fromBufferAttribute(normal, n).applyNormalMatrix(matrix);
      normals.push(v.x, v.y, v.z);
      colors.push(...part.material.color.toArray());
    }
    parent.remove(part);
  }
  const geo = new T.BufferGeometry();
  for (const [key, data] of Object.entries({ position: positions, normal: normals, color: colors })) {
    geo.setAttribute(key, new T.Float32BufferAttribute(data, 3));
  }
  const mesh = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true }));
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
}

function bicycle(scene, color) {
  const root = group(scene);
  const rider = athlete(color);
  root.add(rider);
  const helmet = group(rider.userData.head, 0, 0.22, -0.02);
  ball(helmet, color, 0.16).scale.set(1.03, 0.74, 1.4).multiplyScalar(0.16);
  for (const s of [-1, 1])
    ball(helmet, white, 0.035, s * 0.065, 0.086, 0)
      .scale.set(0.82, 0.73, 4.3)
      .multiplyScalar(0.035);
  combine(helmet);
  const frame = group(root);
  const seat = [0, 0.65, 0.015],
    hub = [0, 0.262, -0.18],
    back = [0, 0.333, 0.377];
  const front = [0, 0.333, -0.714],
    fork = [0, 0.705, -0.55];
  for (const [a, b, c] of [
    [seat, hub, color],
    [seat, fork, color],
    [hub, fork, color],
    [seat, back, navy],
    [hub, back, navy],
    [fork, front, color],
  ]) {
    rod(frame, c, 0.024, a, b);
  }
  ball(frame, navy, 0.067, 0, 0.655, 0.014).scale.set(1.25, 0.46, 2.05).multiplyScalar(0.067);
  rod(frame, white, 0.036, [0, 0.38, -0.21], [0, 0.53, -0.142]);
  rod(frame, navy, 0.016, [0, 0.53, -0.142], [0, 0.56, -0.129]);
  rod(frame, navy, 0.022, fork, [0, 0.79, -0.63]);
  rod(frame, navy, 0.021, [-0.206, 0.79, -0.63], [0.206, 0.79, -0.63]);
  for (const s of [-1, 1]) {
    rod(frame, navy, 0.022, [s * 0.204, 0.79, -0.63], [s * 0.204, 0.55, -0.66]);
    rod(frame, white, 0.026, [s * 0.204, 0.55, -0.66], [s * 0.204, 0.55, -0.49]);
    rod(frame, navy, 0.006, [0.047, 0.262 + s * 0.083, -0.18], [0.047, 0.333 + s * 0.045, 0.377]);
  }
  ring(frame, navy, 0.081, 0.012, 0.047, 0.262, -0.18).rotation.y = Math.PI / 2;
  combine(frame);
  const crank = group(root, 0, 0.262, -0.18);
  for (const s of [-1, 1]) {
    rod(crank, navy, 0.016, [s * 0.05, 0, 0], [s * 0.05, -s * 0.166, 0]);
    rod(crank, white, 0.014, [s * 0.05, -s * 0.166, 0], [s * 0.136, -s * 0.166, 0]);
  }
  combine(crank);
  const wheels = [front, back].map((at) => {
    const w = group(root, ...at);
    ring(w, 0x142130, 0.311, 0.022).rotation.y = Math.PI / 2;
    ring(w, 0x90abba, 0.287, 0.009).rotation.y = Math.PI / 2;
    for (let j = 0; j < 8; j++) {
      const z = 0.287 * Math.sin((j * tau) / 8),
        y = 0.287 * Math.cos((j * tau) / 8);
      rod(w, j ? navy : color, j ? 0.004 : 0.009, [0, 0, 0], [0, y, z]);
    }
    combine(w);
    return w;
  });
  function pose(s, x, turn, phase, tuck = 0) {
    root.position.copy(point(s, x, 0.015));
    root.rotation.set(Math.atan(grade(s)), -Math.atan(curve(s) + turn * 0.33), -turn * 0.23, "YXZ");
    wheels.forEach((w) => (w.rotation.x = -s / 0.333));
    crank.rotation.x = phase * tau;
    rider.userData.pose("ride", phase);
    rider.userData.head.parent.rotation.x -= tuck * 0.16;
    rider.userData.head.rotation.x += tuck * 0.12;
  }
  return { pose, root };
}

function causeway(scene) {
  // Continuous ribbons follow the same rolling profile as the rider.
  function strip(left, right, y, c) {
    const points = [],
      uv = [],
      indices = [];
    for (let s = -32; s <= 680; s += 2) {
      const n = points.length / 3;
      for (const x of [left, right]) {
        points.push(...point(s, x, y).toArray());
        uv.push(x / 5, s / 5);
      }
      if (n) indices.push(n - 2, n - 1, n, n, n - 1, n + 1);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    const mesh = new T.Mesh(g, c.isMaterial ? c : new T.MeshStandardMaterial({ color: c }));
    scene.add(mesh);
    mesh.receiveShadow = true;
  }
  strip(-4.4, 4.4, 0, material("concrete", 0x566073));
  for (const s of [-1, 1]) {
    strip(s * 3.84 - 0.055, s * 3.84 + 0.055, 0.012, white);
    strip(s * 4.12 - 0.21, s * 4.12 + 0.21, 0.011, red);
  }
  const instances = new Map();
  function plank(c, s, x, y, w, h, d, follow = true) {
    const m = new T.Matrix4().makeScale(w, h, d);
    if (follow) {
      m.elements[8] = -curve(s) * d;
      m.elements[9] = -grade(s) * d;
    }
    m.setPosition(point(s, x, y));
    if (!instances.has(c)) instances.set(c, []);
    instances.get(c).push(m);
  }
  for (let s = -28; s < 674; s += 4) {
    plank(navy, s, 0, -0.36, 8.9, 0.7, 4.04);
    plank(white, s, 0, 0.009, 0.09, 0.009, 1.4);
    for (const side of [-1, 1]) {
      plank(s % 8 ? white : sea, s, side * 4.33, 0.16, 0.23, 0.32, 4.04);
      plank(navy, s, side * 4.33, 0.54, 0.106, 0.78, 0.13, false);
      plank(white, s, side * 4.33, 0.87, 0.13, 0.106, 4.04);
      if (s % 24 === 0) {
        plank(white, s, side * 3.3, -height(s) / 2, 1.03, height(s) + 0.2, 1.38, false);
        plank(navy, s, side * 4.38, 1.94, 0.078, 3.92, 0.078, false);
        const c = s % 48 ? red : sea;
        plank(c, s, side * 4.85, 3.17, 0.93, 1.55, 0.08, false);
        plank(white, s, side * 4.85, 2.71, 0.96, 0.15, 0.09, false);
      }
    }
    if (s % 80 === 0) {
      const side = s % 160 ? 1 : -1;
      plank(0xc28e66, s, side * 9, -height(s) * 0.5, 9.25, height(s) - 0.18, 16, false);
      plank(0xf7ce8a, s, side * 9, -0.14, 9.38, 0.22, 16, false);
      for (let k = 0; k < 3; k++) {
        const tree = palm(s + 100 + k);
        tree.position.copy(point(s, side * (6.2 + k * 2.6), -0.13));
        tree.position.z += k * 4 - 4;
        scene.add(tree);
      }
    }
  }
  for (let s = 100; s <= length; s += 100) {
    const final = s === length;
    for (const side of [-1, 1]) {
      plank(navy, s, side * 4, 2.41, 0.37, 4.82, 0.54, false);
      plank(red, s, side * 4, 1.3, 0.43, 2, 0.6, false);
    }
    plank(final ? red : navy, s, 0, 4.59, 8.45, 1.02, 0.59, false);
    plank(lime, s, 0, 4.02, 8.5, 0.09, 0.59, false);
    label(scene, final ? "FINISH" : length - s + " m", ...point(s - 0.36, 0, 4.59).toArray(), 0.88);
    for (let n = 0; n < 20; n++)
      for (let j = 0; j < 2; j++) {
        plank((n + j) % 2 ? navy : white, s + j * 0.38, -3.61 + 0.38 * n, 0.017, 0.38, 0.018, 0.38);
      }
  }
  for (const [color, matrices] of instances) {
    const mesh = new T.InstancedMesh(
      new T.BoxGeometry(),
      new T.MeshStandardMaterial({ color }),
      matrices.length,
    );
    matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.receiveShadow = mesh.castShadow = true;
    scene.add(mesh);
  }
  for (let s = 0; s <= length; s += 100) {
    const marks = group(scene, ...point(s, 0, 0.019).toArray());
    marks.rotation.x = Math.atan(grade(s));
    wear(marks, 0, 0, 0, 6, 7, "concrete", s + 1);
  }
}

export function cycling({ scene, camera, fx, note, finish }) {
  causeway(scene);
  const player = bicycle(scene, red);
  const pack = [sea, 0xf2b832, 0x874be5, 0x3a78f5].map((color, i) => {
    const bike = bicycle(scene, color);
    const wake = group(scene);
    const paint = new T.MeshBasicMaterial({
      color: lime,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    });
    for (let j = 0; j < 3; j++) {
      for (const side of [-1, 1]) {
        const bar = box(wake, paint, 0.55, 0.018, 0.093, 0.235 * side, 0, j * 1.08);
        bar.rotation.y = -side * 0.46;
        bar.castShadow = false;
      }
    }
    const lane = [0, -2.35, 2.38, -0.58][i];
    return { bike, wake, lane, x: lane, s: [5, 8, 12, 17][i], v: 7 + i * 0.5, phase: i * 0.22 };
  });
  let s = 0,
    x = 0,
    v = 7.6,
    steer = 0,
    seconds = 0,
    beat = 0,
    strokes = 0,
    effort = 0,
    energy = 0.32;
  let streak = 0,
    tapped = false,
    finished = false,
    cooldown = 0,
    feedback = "",
    rank = 5,
    drafting = false;
  let used = false,
    sprinting = false,
    blocked = false;
  const target = 0.71;
  let side = 0,
    lastStroke = -Infinity,
    rpm = 0;
  let cadenceMode = false,
    barMode = false,
    fastBeats = 0,
    gear = 0,
    tuck = 0,
    tuckTime = 0,
    coasting = false;
  const gears = ["Auto", "Low", "High"];

  function position() {
    const ramp = grade(s);
    player.pose(s, x, steer, strokes, tuck);
    camera.position.copy(point(s - 4.45, x * 0.85, 2.11));
    camera.lookAt(center(s + 6) + x * 0.62, height(s) + 0.96 + ramp * 6, -s - 6);
    for (const r of pack) {
      r.bike.root.visible = r.s > s - 3.1 && r.s < s + 144;
      if (r.bike.root.visible) r.bike.pose(r.s, r.x, 0, r.phase);
      r.wake.visible = r.s > s + 1 && r.s < s + 26 && r.s < length;
      if (r.wake.visible) {
        r.wake.position.copy(point(r.s - 2.45, r.x, 0.046));
        r.wake.rotation.set(Math.atan(grade(r.s - 3.5)), -Math.atan(curve(r.s - 3.5)), 0, "YXZ");
      }
    }
  }
  position();

  return (dt, input) => {
    const slope = grade(s);
    const { pose } = input;
    const yaw = pose?.landscape ? clamp(pose.yaw / 11, -1, 1) : 0;
    const pitch = input.pedal ?? clamp((pose?.pitch || 0) / 9, -1, 1);
    let drill;
    if (dt > 0 && !finished) {
      seconds += dt;
      cooldown = Math.max(0, cooldown - dt);
      const period = clamp(0.67 + 1.65 * slope, 0.54, 0.81);
      beat += dt / period;
      if (beat >= 1) {
        beat--;
        if (!tapped) streak = 0;
        tapped = false;
        feedback = "";
      }
      // One crossing is half a crank revolution. Opposite thresholds keep
      // tremor at the midpoint and a held tilt from producing extra strokes.
      cadenceMode = !!pose || (input.motion && Number.isFinite(input.pedal) && !input.a);
      if (cadenceMode) {
        if (pose && input.press) gear = (gear + 1) % gears.length;
        const interval = seconds - lastStroke;
        // Keep one axis for a whole pedalling sequence. A wobble on the
        // other axis must not register as another half-turn.
        if (interval > 0.85) {
          barMode = Math.abs(yaw) > Math.abs(pitch);
          rpm = fastBeats = 0;
          if (pose && Number.isFinite(lastStroke)) {
            effort = 0;
            if (!coasting) drill = "coast";
            coasting = true;
          }
        }
        const axis = barMode ? yaw : pitch;
        const next = axis > 0.48 ? 1 : axis < -0.48 ? -1 : 0;
        if (next && next !== side && interval >= 0.21) {
          side = next;
          lastStroke = seconds;
          coasting = false;
          rpm = interval <= 0.85 ? Math.round(30 / interval) : 0;
          fastBeats = rpm >= 98 ? fastBeats + 1 : 0;
          const matched = rpm >= 55 && rpm <= 125;
          effort = matched ? 1.1 : rpm > 125 ? 0.85 : 0.56;
          if (rpm) drill = fastBeats >= 3 ? "sprint" : "pedal";
          if (matched && fastBeats < 3) energy = Math.min(1, energy + 0.012);
        }
      } else {
        side = rpm = fastBeats = 0;
        barMode = coasting = false;
        lastStroke = -Infinity;
      }
      // Lower the nose and hold. A normal pedal stroke passes through this angle.
      tuckTime = pose?.pitch > 11 ? tuckTime + dt : 0;
      tuck += ((tuckTime > 0.38 ? 1 : 0) - tuck) * Math.min(1, dt * 6);
      if (!tapped && input.press && !pose) {
        const timing = Math.abs(beat - target);
        tapped = true;
        const clean = timing < 0.135;
        streak = clean ? streak + 1 : 0;
        feedback = clean ? "On beat ×" + streak : beat < target ? "Early" : "Late";
        effort = clean ? 1.12 : 0.53;
        if (clean) {
          energy = Math.min(1, energy + 0.033);
          if (streak % 8 === 0) note(streak + " in rhythm", "bell");
        }
      }
      effort = Math.max(0, effort - dt * (cadenceMode ? 0.68 : 0.43));
      steer += (input.x - steer) * Math.min(1, dt * 8);
      let nextX = x + steer * dt * 3.26;
      if (Math.abs(nextX) > 3.64) {
        if (!cooldown) {
          note("Watch the rail", "miss");
          cooldown = 1.5;
          v *= 0.88;
          fx("spark", center(s) + x, height(s) + 0.19, -s, 0.5);
        }
        nextX = clamp(nextX, -3.64, 3.64);
        steer = 0;
      }
      drafting = false;
      let limit = Infinity;
      for (let i = 0; i < pack.length; i++) {
        const r = pack[i];
        const pace =
          9.25 +
          i * 0.77 -
          17 * grade(r.s) +
          0.63 * Math.sin(r.s * 0.065 + i * 3) +
          (r.s > 524 ? 1.2 : 0);
        r.v += (pace - r.v) * dt * 0.82;
        r.s += r.v * dt;
        r.phase = (r.phase + (r.v * dt) / 7.4) % 1;
        const gap = r.s - s;
        const lane = r.lane + 0.48 * Math.sin(r.s * 0.053 + i);
        if (Math.abs(gap) > 1.84 || Math.abs(lane - x) > 0.8) r.x += (lane - r.x) * dt * 1.7;
        if (Math.abs(gap) < 1.84 && Math.abs(nextX - r.x) < 0.78) {
          nextX = r.x + Math.sign(x - r.x || 1) * 0.78;
        }
        if (gap > 1.8 && gap < 9 && Math.abs(nextX - r.x) < 0.93) drafting = true;
        if (gap >= 1.84 && Math.abs(nextX - r.x) < 0.78) limit = Math.min(limit, r.s - 1.84);
      }
      x = clamp(nextX, -3.64, 3.64);
      const push = input.b || (pose && fastBeats >= 3 && seconds - lastStroke < 0.42);
      if (!push) used = false;
      sprinting = push && energy > 0 && !used;
      if (sprinting) {
        energy = Math.max(0, energy - dt * 0.255);
        if (!energy) used = true;
      } else if (drafting) energy = Math.min(1, energy + dt * 0.151);
      const climbing = slope > 0.025 || v < 8;
      const low = gear === 0 ? climbing : gear === 1;
      const ratio = !pose ? 1 : low === climbing ? (gear ? 1.14 : 1.05) : 0.79;
      const drive = Math.max(!pose && input.a ? 0.56 : 0, effort) * ratio;
      // Power-limited drive, quadratic air drag, rolling loss and gravity.
      const force =
        ((pose && coasting ? 0 : 3.4) + drive * 17.8 + (sprinting ? 18 : 0)) / Math.max(5, v);
      const drag = v * v * (drafting ? 0.0056 : 0.0088) * (1 - 0.22 * tuck);
      v = clamp(v + (force - drag - 0.122 - 9.81 * slope) * dt, 2, 20);
      blocked = s + v * dt > limit;
      if (blocked) v = Math.max(0, (limit - s) / dt);
      s += v * dt;
      strokes = (strokes + dt * (pose ? rpm / 60 : v / 7.4)) % 1;
      rank = 1 + pack.filter((r) => r.s > s).length;
      position();
    }
    const score =
      Math.floor(Math.min(s, length)) +
      (s >= length ? (5 - rank) * 100 + Math.max(0, Math.round((85 - seconds) * 10)) : 0);
    if (!finished && (s >= length || seconds >= 85)) {
      finished = true;
      finish(
        score,
        s >= length
          ? "Place " + rank + " of 5  ·  " + seconds.toFixed(2) + " s"
          : "Time up  ·  " + Math.floor(s) + " m",
      );
    }
    const stat =
      rank + "/5  ·  " + Math.max(0, Math.ceil(length - s)) + " m  ·  " + Math.round(v * 3.6) + " km/h";
    const status = sprinting
      ? "Sprint"
      : drafting
        ? "Draft"
        : slope > 0.03
          ? "Climb"
          : slope < -0.03
            ? "Descent"
            : "Cruise";
    const prompt =
      seconds > 75
        ? "Finish in " + Math.max(0, Math.ceil(85 - seconds)) + " s"
        : blocked
          ? (cadenceMode && rpm ? rpm + " rpm · " : "") + "Steer out to pass"
          : cadenceMode
            ? !rpm
              ? coasting
                ? "Coast"
                : pose?.landscape
                  ? "Alternate pushing each end"
                  : "Rock forward and back"
              : rpm + " rpm · " + (rpm > 125 ? "Ease off" : rpm < 55 ? "Quicker" : "Good rhythm")
            : feedback || "Tap A at the mark";
    return {
      score,
      drill,
      stat: stat + (pose ? " · " + gears[gear] + (tuck > 0.5 ? " · Tuck" : "") : ""),
      hint: prompt + "  ·  " + status + "  ·  B " + Math.round(energy * 100) + "%",
      meter: cadenceMode ? 0.5 + 0.5 * (barMode ? yaw : pitch) : beat,
      target: cadenceMode ? (side > 0 ? 0.25 : 0.75) : target,
    };
  };
}
