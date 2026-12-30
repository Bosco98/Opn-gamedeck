import * as T from "three";
import { group, ball, rod, ring, clamp, line } from "./kit.js";
import { pine } from "./meshes.js";

const red = 0xf44b24,
  butter = 0xffecb3,
  ink = 0x102f44;
export function sailplane(parent) {
  const plane = group(parent);
  // Elliptic shells taper along the boom. Closed wing ribs give each foil
  // a rounded leading edge, camber and a sharp trailing edge.
  function skin(ribs, color) {
    const p = [],
      index = [];
    for (const [i, pts] of ribs.entries()) {
      pts.forEach((pt, j) => {
        p.push(...pt);
        if (i) {
          const a = (i - 1) * pts.length + j,
            b = (i - 1) * pts.length + ((j + 1) % pts.length);
          index.push(a, b, a + pts.length, b, b + pts.length, a + pts.length);
        }
      });
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    geo.setIndex(index);
    geo.computeVertexNormals();
    const m = new T.Mesh(
      geo,
      new T.MeshStandardMaterial({ color, side: T.DoubleSide, roughness: 0.32 }),
    );
    plane.add(m);
    m.castShadow = true;
  }
  const body = [
    [-2.45, 0.008, 0.01],
    [-2.22, 0.24, 0.23],
    [-1.38, 0.39, 0.43],
    [-0.2, 0.34, 0.39],
    [1.4, 0.17, 0.205],
    [3.2, 0.084, 0.12],
    [3.65, 0.01, 0.02],
  ];
  skin(
    body.map(([z, w, h]) =>
      Array.from({ length: 20 }, (_, i) => [
        Math.cos((i * Math.PI) / 10) * w,
        Math.sin((i * Math.PI) / 10) * h,
        z,
      ]),
    ),
    red,
  );
  const glass = ball(plane, ink, 1, 0, 0.29, -1);
  glass.scale.set(0.33, 0.43, 0.94);
  for (const z of [-1.26, -0.63]) ring(plane, butter, 0.33, 0.024, 0, 0.28, z).scale.y = 1.24;
  for (const s of [-1, 1]) {
    const foil = (x, y, z, c) =>
      [
        [0, 0],
        [0.07, 0.076],
        [0.28, 0.103],
        [0.64, 0.078],
        [1, 0],
        [0.25, -0.04],
        [0.06, -0.035],
        [0, 0],
      ].map(([t, v]) => [s * x, y + v * c, z + t * c]);
    const wing = [
      [0.09, 0.025, -0.98, 1.52],
      [2, 0.12, -0.93, 1.23],
      [3.5, 0.25, -0.88, 1.04],
      [3.82, 0.28, -0.86, 1],
      [4.05, 0.3, -0.85, 0.94],
      [5.32, 0.44, -0.74, 0.61],
      [5.58, 0.56, -0.61, 0.42],
      [5.68, 1.08, -0.43, 0.2],
      [5.69, 1.09, -0.4, 0.01],
    ];
    for (let i = 1; i < wing.length; i++)
      skin(
        [foil(...wing[i - 1]), foil(...wing[i])],
        [0, red, butter, ink, red, butter, red, red, red][i],
      );
    skin([foil(0, 0.64, 2.58, 1), foil(1.38, 0.67, 2.85, 0.55), foil(1.46, 0.7, 3.1, 0.02)], butter);
    line(plane, ink, [
      [s * 2.2, 0.23, 0.06],
      [s * 5.12, 0.505, -0.225],
    ]);
  }
  const fin = ball(plane, red, 1, 0, 0.45, 3.04);
  fin.scale.set(0.092, 0.74, 0.38);
  fin.rotation.x = 0.3;
  return plane;
}
export const tips = {
  flight:
    "Roll to bank. Tip down to gain speed. Lift gently to climb. Bank inside a gold hoop to circle. A dives. B brakes.",
};
export function flight({ scene, camera, fx, note, finish }) {
  const plane = sailplane(scene),
    gates = [];
  let x = 0,
    y = 14,
    d = 0,
    vx = 0,
    vy = 0,
    speed = 19,
    lift = 1,
    count = 0,
    streak = 0,
    score = 0,
    time = 0;
  let stalled = false,
    stallTime = 0,
    thermal = 0,
    bankTime = 0,
    orbit = 0,
    heading = 0,
    circleX = 0,
    circleD = 0,
    previous,
    held = 0;
  let cleared = 0,
    recovering = false,
    rearmAt = 0;
  for (let i = 0; i < 17; i++) {
    const z = -50 - i * 57,
      g = group(scene, Math.sin(i * 1.2) * 12, 14 + Math.sin(i * 0.88) * 6, z);
    const golden = i % 4 === 2;
    const color = golden ? 0xffc536 : 0x38ffe4;
    ring(g, ink, 6.55, 0.32);
    ring(g, new T.MeshBasicMaterial({ color }), 6.5, 0.21, 0, 0, 0.23);
    for (const sign of [-1, 1]) {
      rod(g, butter, 0.15, [sign * 6.7, 0, 0], [sign * 8.5, 0, 0]);
      rod(g, red, 0.22, [sign * 7.7, 0, 0], [sign * 8.7, 0, 0]);
    }
    for (const part of g.children) part.material.transparent = true;
    gates.push({ g, golden });
    const side = i % 2 ? -1 : 1,
      rock = group(scene, side * (38 + Math.sin(i * 17) * 8), 0, z - 10);
    const cliff = new T.Mesh(
      new T.DodecahedronGeometry(1, 0),
      new T.MeshStandardMaterial({ color: 0x825465, flatShading: true }),
    );
    cliff.scale.set(11, 8 + (i % 5), 15);
    rock.add(cliff);
    const cap = cliff.clone();
    cap.material = new T.MeshStandardMaterial({ color: 0x346059 });
    cap.scale.multiplyScalar(0.78);
    cap.position.y = 3.1;
    rock.add(cap);
    for (let j = -1; j <= 1; j++) {
      const tree = pine(i * 3 + j + 5);
      tree.position.set(j * 2.6, 7 + (i % 5), j);
      tree.scale.setScalar(2 - j * 0.36);
      rock.add(tree);
    }
  }
  return (dt, k) => {
    time += dt;
    if (k.swing > 0.25 && lift > 0.18) {
      vy += 5;
      lift -= 0.17;
      note("Lift", "bell");
    }
    const climb = clamp(-k.y, -1, 1);
    // Prompt only on a sustained, deliberate tilt. Prioritize the nose
    // angle so a slight residual bank cannot hide a dive or a climb.
    const movement = !k.pose
      ? undefined
      : climb < -0.28
        ? "dive"
        : climb > 0.28
          ? "climb"
          : Math.abs(k.x) > 0.24
            ? "bank"
            : undefined;
    held = movement === previous ? held + dt : 0;
    previous = movement;
    const drill = held >= 0.12 ? movement : undefined;
    thermal = Math.max(0, thermal - dt);
    const banking = thermal && Math.abs(k.x) > 0.65 && !stalled && !k.a && !k.b;
    bankTime = banking ? Math.sign(k.x) * (Math.max(0, Math.sign(k.x) * bankTime) + dt) : 0;
    if (Math.abs(bankTime) >= 0.24) {
      orbit = Math.sign(k.x);
      circleX = x;
      circleD = d;
      heading = thermal = 0;
      note("Riding the thermal", "bell");
    }
    if (orbit) {
      // One complete circle places the glider back on course. Gate
      // progress is suspended while the aircraft is facing upstream.
      heading = Math.min(2 * Math.PI, heading + (dt * speed) / 8);
      x = circleX + orbit * 8 * (1 - Math.cos(heading));
      d = circleD + 8 * Math.sin(heading);
      vx = orbit * 12;
      vy += (2 - vy) * dt * 3;
      speed += (20 - speed) * dt;
      lift = Math.min(1, lift + dt * 0.28);
      y = Math.min(34, y + vy * dt);
      if (heading >= 2 * Math.PI) orbit = heading = vx = 0;
    } else {
      stallTime = climb > 0.78 && speed < 16.5 && !k.practice ? stallTime + dt : 0;
      if (!stalled && stallTime > 0.32) {
        stalled = true;
        note("Stall · Lower the nose", "miss");
      }
      if (stalled && (climb < -0.16 || k.a) && speed >= 17) {
        stalled = false;
        note("Recovered", "bell");
      }
      const steer = stalled ? 5 : 15;
      const vertical = stalled ? -7 : climb * (lift > 0 ? 10 : 2) - (k.a ? 4 : 0) - 0.6 - k.x ** 2;
      vx += (k.x * steer - vx) * (1 - Math.exp(-dt * 4));
      vy += (vertical - vy) * (1 - Math.exp(-dt * 3.8));
      // Trade airspeed for altitude. Preserve momentum through level flight.
      const trim = k.b ? 13 : k.a ? 31 : 21;
      speed = clamp(
        speed + dt * ((trim - speed) * (k.b || k.a ? 1.7 : 0.55) - (9.81 * vy) / speed),
        11,
        36,
      );
      lift = k.practice ? 1 : clamp(lift + dt * (0.025 - vy * 0.019), 0, 1);
      x = clamp(x + vx * dt, -24, 24);
      y = clamp(y + vy * dt, k.practice ? 6 : 1.8, 34);
      if (!k.practice) d += speed * dt;
    }
    // The automatic bounce stays below rearm height. Holding dive skims the water.
    if (recovering && time >= rearmAt && y > 4) recovering = false;
    if (y <= 1.81 && vy < 0) {
      if (recovering) vy = 0;
      else {
        recovering = true;
        rearmAt = time + 1.25;
        vy = 6;
        score = Math.max(0, score - 30);
        streak = 0;
        fx("spray", x, 0, -d, 3);
        note("Wave strike −30", "splash");
      }
    }
    plane.position.set(x, y, -d);
    const turn = heading * orbit;
    plane.rotation.set(Math.atan2(vy, speed) * 0.55, -turn - vx * 0.021, -vx * 0.045, "YXZ");
    camera.position.set(x - vx * 0.12 - 13 * Math.sin(turn), y + 3.45, -d + 13 * Math.cos(turn));
    camera.lookAt(x + vx * 0.22 + 19 * Math.sin(turn), y + 0.45, -d - 19 * Math.cos(turn));
    const gate = gates[count];
    if (gate && !orbit && d >= -gate.g.position.z) {
      const offset = Math.hypot(x - gate.g.position.x, y - gate.g.position.y);
      if (offset < 6.4) {
        const points = (offset < 2.25 ? 150 : 90) + Math.min(5, streak) * 15;
        score += points;
        streak++;
        cleared++;
        if (gate.golden) {
          thermal = 0.85;
          lift = Math.min(1, lift + 0.36);
        }
        note((gate.golden ? "Thermal" : offset < 2.25 ? "Bullseye" : "Clear") + " +" + points, "bell");
        fx("spark", x, y, -d, 2);
      } else {
        streak = 0;
        note("Wide", "miss");
      }
      count++;
    }
    for (let i = 0; i < gates.length; i++) {
      const { g } = gates[i],
        ahead = -g.position.z - d;
      g.visible = ahead > -14 && ahead < 175;
      if (!g.visible) continue;
      const opacity = i <= count ? 1 : 0.48 * (1 - T.MathUtils.smoothstep(ahead, 57, 175));
      for (const part of g.children) part.material.opacity = opacity;
    }
    const progress = cleared + " / " + gates.length + " cleared";
    if (count === gates.length && d > 982)
      finish(score, progress + " · " + Math.round(time) + " seconds");
    const target = count < gates.length ? "Gate " + (count + 1) : "Finish";
    return {
      drill,
      score,
      stat: target + " · " + progress + " · " + Math.round(speed * 3.6) + " km/h",
      hint: stalled
        ? "Lower the nose to recover"
        : orbit
          ? "Circling · Lift rising"
          : thermal
            ? "Bank firmly to circle"
            : lift < 0.15
              ? "Descend to restore lift"
              : "Steer through the center · Gold refills lift",
      meter: lift,
    };
  };
}
