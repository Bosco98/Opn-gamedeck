import * as T from "three";

const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const TAU = Math.PI * 2;
const colors = ["#2beaff", "#ff5477"];
const dark = ["#085294", "#a4144d"];
const white = "#efffff";
const attack = (team) => (team ? -1 : 1);
const goal = (team) => ({ x: 9.6 * attack(team), z: 0 });
const numbers = [7, 13, 21, 4, 18, 30];

function paint(w, h, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d"), w, h);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function surface() {
  return paint(2400, 1400, (c, w, h) => {
    const grad = c.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, "#0b506e");
    grad.addColorStop(0.52, "#292c54");
    grad.addColorStop(1, "#6a244e");
    c.fillStyle = grad;
    c.fillRect(0, 0, w, h);
    c.translate(w / 2, h / 2);
    for (let team of [0, 1]) {
      c.save();
      if (team) c.rotate(Math.PI);
      c.fillStyle = team ? "#8b2556" : "#095b83";
      c.beginPath();
      c.arc(-960, 0, 610, -1.82, 1.82);
      c.fill();
      c.fillStyle = team ? "#ce3967" : "#118bb2";
      c.fillRect(-1100, -215, 490, 430);
      c.restore();
    }
    for (let y = -700; y < 700; y += 25) {
      for (let x = -1400 + Math.random() * 200; x < 1200; x += 200) {
        c.fillStyle = "rgba(222,250,255," + Math.random() * 0.085 + ")";
        c.fillRect(x, y, 199, 24);
        c.fillStyle = "#02072c33";
        c.fillRect(x, y, 200, 1);
      }
    }
    c.strokeStyle = "#c3e9ff";
    c.lineWidth = 5;
    c.strokeRect(-1100, -600, 2200, 1200);
    c.beginPath();
    c.moveTo(0, -600);
    c.lineTo(0, 600);
    c.stroke();
    for (let team of [0, 1]) {
      c.save();
      if (team) c.rotate(Math.PI);
      c.strokeRect(-1100, -215, 490, 430);
      for (const [x, r, a] of [
        [-610, 153, Math.PI],
        [-960, 119, Math.PI / 2],
        [-960, 610, 1.802],
      ]) {
        c.beginPath();
        c.arc(x, 0, r, -a, a);
        c.stroke();
      }
      c.fillStyle = colors[team];
      for (let side of [-1, 1]) {
        for (let j = 0; j < 4; j++)
          c.fillRect(-962 + j * 84, side * 216, 9, side * 25);
        for (let j = 0; j < 9; j++) {
          c.save();
          c.translate(-1050 + 33 * j, side * 650);
          c.transform(1, 0, -0.6, 1, 0, 0);
          c.fillRect(0, -18, 17, 36);
          c.restore();
        }
      }
      c.restore();
    }
    c.beginPath();
    c.arc(0, 0, 181, 0, TAU);
    c.fillStyle = "#111934";
    c.fill();
    c.stroke();
    for (let t of [0, 1]) {
      c.save();
      c.rotate(Math.PI * t - 0.28);
      c.fillStyle = colors[t];
      c.beginPath();
      c.moveTo(-125, 75);
      c.lineTo(-50, -112);
      c.lineTo(19, -112);
      c.lineTo(-22, -8);
      c.lineTo(-4, -8);
      c.lineTo(35, -101);
      c.lineTo(23, 20);
      c.lineTo(-61, 20);
      c.lineTo(-83, 75);
      c.fill();
      c.restore();
    }
    c.font = "italic 900 65px sans-serif";
    c.textAlign = "center";
    c.fillStyle = "#eafaff";
    c.fillText("N I G H T   / /   S H I F T", 0, 673);
  });
}

export function court({ scene, camera, players, inputs, hud, end, fx }) {
  scene.background = new T.Color("#663e99");
  scene.fog = new T.FogExp2("#814797", 0.012);
  scene.add(new T.HemisphereLight(0xfff6ff, 0x9293ef, 1.8));
  const sun = new T.DirectionalLight(0xffe2cf, 2);
  sun.position.set(-6, 11, 6);
  scene.add(sun);
  const cube = new T.BoxGeometry();
  const orb = new T.SphereGeometry(0.5, 14, 10);
  const materials = new Map();
  function mat(color) {
    if (typeof color !== "string") return color;
    if (!materials.has(color))
      materials.set(color, new T.MeshLambertMaterial({ color }));
    return materials.get(color);
  }
  const lit = (color) => new T.MeshBasicMaterial({ color });
  const mapped = (map) => new T.MeshBasicMaterial({ map, side: T.DoubleSide });
  function add(parent, node, x, y, z) {
    node.position.set(x, y, z);
    parent.add(node);
    return node;
  }
  const group = (parent, x = 0, y = 0, z = 0) =>
    add(parent, new T.Group(), x, y, z);
  function piece(parent, color, x, y, z, w, h, d, shape = cube) {
    const mesh = add(parent, new T.Mesh(shape, mat(color)), x, y, z);
    mesh.scale.set(w, h, d);
    return mesh;
  }
  const plane = new T.PlaneGeometry();
  const neon = colors.map(lit);
  const steel = "#18203c";
  const chalk = lit(white);
  const batch = new Map();
  function block(color, x, y, z, w, h, d) {
    if (!batch.has(color)) batch.set(color, []);
    batch
      .get(color)
      .push(new T.Matrix4().makeScale(w, h, d).setPosition(x, y, z));
  }
  block(steel, 0, -0.36, 0, 24, 0.7, 14);
  piece(scene, mapped(surface()), 0, 0, 0, 24, 14, 1, plane).rotation.x =
    -Math.PI / 2;
  const skyline = mapped(
    paint(256, 512, (c) => {
      c.fillStyle = "#171738";
      c.fillRect(0, 0, 256, 512);
      for (let y = 4; y < 512; y += 17)
        for (let x = 6; x < 256; x += 22) {
          c.fillStyle = ["#263059", "#383467", "#feb587", "#784881", "#69abce"][
            Math.floor(Math.random() ** 2 * 5)
          ];
          c.fillRect(x, y, 13, 8);
        }
    }),
  );
  block(skyline, 0, -8, 0, 23.9, 14.8, 13.9);
  for (let k = -10; k <= 10; k += 2) block(steel, k, -7.9, 7, 0.24, 15, 0.28);
  for (let row = 0; row < 3; row++)
    for (let i = -10; i <= 10; i++) {
      const h = 8 + Math.random() * 8 + row * 3;
      const z = -13 - row * 7 - Math.random() * 3;
      const x = i * 4.8;
      block(skyline, x, -14 + h / 2, z, 4.3, h, 4);
      block(steel, x, -14 + h, z, 3, 0.35, 3.6);
      block(steel, x, -13 + h, z, 0.09, 2, 0.09);
      block(neon[row % 2], x, -12 + h, z, 0.14, 0.14, 0.14);
    }
  for (let side of [-1, 1]) {
    for (let j = 0; j < 5; j++)
      block(skyline, side * 17, -7, -8 + j * 5, 5, 14 - Math.random() * 6, 4);
    const edge = side < 0 ? 0 : 1;
    for (let j = 0; j < 9; j++)
      block(steel, side * 11.94, 1, -6.9 + j * 1.7, 0.08, 2, 0.08);
    for (let y of [0.25, 1, 2])
      block(steel, side * 11.94, y, 0, 0.07, 0.06, 14);
    block(neon[edge], side * 11.94, 2.05, 0, 0.07, 0.05, 14);
    block(neon[edge], side * 6, 0.025, 6.95, 11.94, 0.05, 0.08);
    block(steel, side * 8, 2.1, -7, 0.16, 4.2, 0.16);
    block(steel, side * 8, 4.2, -7, 3, 0.55, 0.28);
    for (let j = -3; j <= 3; j++)
      block(chalk, side * 8 + j * 0.4, 4.2, -6.85, 0.32, 0.36, 0.06);
    block(steel, side * 11.48, 1.57, 0, 0.21, 3.14, 0.21);
    block(dark[edge], side * 11.48, 0.86, 0, 0.48, 1.72, 0.54);
    block(steel, side * 10.85, 3.1, 0, 1.34, 0.18, 0.18);
    block(
      new T.MeshBasicMaterial({
        color: "#93dfff",
        transparent: true,
        opacity: 0.35,
      }),
      side * 10.13,
      3.31,
      0,
      0.06,
      1.4,
      2.35,
    );
    for (const [width, height, y] of [
      [2.35, 1.4, 3.31],
      [0.95, 0.62, 3.25],
    ]) {
      for (let s of [-1, 1]) {
        block(
          chalk,
          side * 10.08,
          y + (height * s) / 2,
          0,
          0.055,
          0.052,
          width,
        );
        block(chalk, side * 10.08, y, (width * s) / 2, 0.055, height, 0.052);
      }
    }
    piece(
      scene,
      lit("#ff632d"),
      side * 9.6,
      2.95,
      0,
      1,
      1,
      1,
      new T.TorusGeometry(0.46, 0.051, 8, 36),
    ).rotation.x = Math.PI / 2;
    const net = new T.MeshBasicMaterial({
      color: white,
      wireframe: true,
      transparent: true,
      opacity: 0.64,
    });
    piece(
      scene,
      net,
      side * 9.6,
      2.68,
      0,
      1,
      1,
      1,
      new T.CylinderGeometry(0.45, 0.27, 0.56, 12, 3, true),
    );
  }
  for (let i = -12; i <= 12; i += 2) block(steel, i, 1, -6.94, 0.08, 2, 0.08);
  for (let y of [0.25, 1, 2]) block(steel, 0, y, -6.94, 24, 0.07, 0.08);
  block(chalk, 0, 2.06, -6.94, 24, 0.035, 0.04);
  const banner = mapped(
    paint(2048, 128, (c, w, h) => {
      c.fillStyle = "#101128";
      c.fillRect(0, 0, w, h);
      c.font = "italic 900 72px sans-serif";
      c.textAlign = "center";
      for (let i = 0; i < 5; i++) {
        c.fillStyle = i === 2 ? white : colors[+(i > 2)];
        c.fillText(
          ["///", "VOLT", "3 × 3", "BLAZE", "///"][i],
          ((i + 0.5) * w) / 5,
          89,
        );
      }
    }),
  );
  piece(scene, banner, 0, 0.68, -6.86, 22, 1.33, 1, plane);
  for (let [color, matrices] of batch) {
    const mesh = new T.InstancedMesh(cube, mat(color), matrices.length);
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    scene.add(mesh);
  }
  const shade = new T.MeshBasicMaterial({
    color: "#080923",
    transparent: true,
    opacity: 0.46,
  });
  function shadow(r) {
    const mesh = piece(
      scene,
      shade,
      0,
      0.018,
      0,
      r,
      r * 0.72,
      1,
      new T.CircleGeometry(1, 22),
    );
    mesh.rotation.x = -Math.PI / 2;
    return mesh;
  }
  const roster = numbers.map((num, i) => {
    const team = +(i >= 3),
      slot = i % 3;
    const body = group(scene);
    const skin = [
      "#bc7955",
      "#784437",
      "#f2ad73",
      "#874836",
      "#f4b685",
      "#b96e4d",
    ][i];
    const hair = ["#1c1324", "#251927", "#ec8841"][slot];
    const jersey = colors[team];
    const ring = piece(
      scene,
      neon[team],
      0,
      0.035,
      0,
      1,
      1,
      1,
      new T.RingGeometry(0.65, 0.75, 40),
    );
    ring.rotation.x = -Math.PI / 2;
    const label = mapped(
      paint(128, 128, (c) => {
        c.fillStyle = jersey;
        c.fillRect(0, 0, 128, 128);
        c.fillStyle = "#121838";
        c.textAlign = "center";
        c.font = "900 96px sans-serif";
        c.fillText(num, 64, 100);
      }),
    );
    piece(body, jersey, 0, 1, 0, 0.58, 0.66, 0.38);
    piece(body, dark[team], 0, 0.68, 0, 0.61, 0.24, 0.41);
    piece(body, skin, 0, 1.59, 0, 0.59, 0.58, 0.56, orb);
    piece(
      body,
      hair,
      0,
      1.76,
      -0.035,
      0.62,
      slot === 1 ? 0.48 : 0.32,
      0.58,
      orb,
    );
    piece(
      body,
      white,
      0,
      1.724,
      0,
      0.64,
      0.094,
      0.61,
      new T.CylinderGeometry(0.5, 0.5, 1, 16),
    );
    const legs = [],
      arms = [];
    for (let s of [-1, 1]) {
      piece(body, label, 0, 1.046, 0.195 * s, 0.42, 0.42, 1, plane).rotation.y =
        s < 0 ? Math.PI : 0;
      piece(body, steel, 0.115 * s, 1.604, 0.251, 0.045, 0.076, 0.04);
      const leg = group(body, s * 0.155, 0.65, 0);
      legs.push(leg);
      piece(leg, dark[team], 0, -0.12, 0, 0.26, 0.25, 0.33);
      piece(leg, skin, 0, -0.353, 0, 0.176, 0.234, 0.2);
      piece(leg, white, 0, -0.49, 0, 0.184, 0.145, 0.21);
      piece(leg, jersey, 0, -0.58, 0.048, 0.215, 0.141, 0.354);
      const arm = group(body, s * 0.35, 1.23, 0);
      arms.push(arm);
      piece(arm, skin, 0, -0.18, 0, 0.17, 0.46, 0.179);
      piece(arm, skin, 0, -0.41, 0.113, 0.17, 0.17, 0.37);
      piece(arm, white, 0, -0.41, 0.166, 0.18, 0.18, 0.08);
    }
    return {
      body,
      legs,
      arms,
      ring,
      shade: shadow(0.57),
      slot,
      team,
      x: 0,
      z: 0,
      vx: 0,
      vz: 0,
      phase: 0,
      reach: 0,
      spin: 0,
      cool: 0,
    };
  });
  const ball = group(scene);
  piece(ball, "#ff790a", 0, 0, 0, 0.54, 0.54, 0.54, orb);
  const seam = new T.TorusGeometry(0.268, 0.012, 5, 28);
  for (let i = 0; i < 3; i++) {
    const line = piece(ball, "#2b1211", 0, 0, 0, 1, 1, 1, seam);
    if (i === 1) line.rotation.y = Math.PI / 2;
    if (i === 2) line.rotation.x = Math.PI / 2;
  }
  const ballShade = shadow(0.29);
  const meter = group(scene);
  piece(meter, lit("#13152f"), 0, 0, 0, 2, 0.26, 0.05);
  piece(meter, lit("#63ff93"), 0.3, 0, 0.04, 0.42, 0.24, 0.06);
  const tick = piece(meter, chalk, 0, 0, 0.09, 0.08, 0.38, 0.05);
  const scores = [0, 0],
    control = [roster[0], roster[3]];
  let owner,
    flight,
    charge,
    clock,
    guard,
    notice = "",
    ttl = 0,
    time = 0,
    decision = 0,
    finished = false;
  const teamOf = (t) => roster.filter((p) => p.team === t);
  const closest = (t, to) =>
    teamOf(t).sort((a, b) => dist(a, to) - dist(b, to))[0];
  function say(message, duration = 0.85) {
    notice = message;
    ttl = duration;
  }
  function possess(p, reset = true) {
    owner = p;
    flight = null;
    charge = 0;
    guard = 0.65;
    control[p.team] = p;
    if (reset) {
      clock = 16;
      control[1 - p.team] = closest(1 - p.team, p);
    }
    decision = 0.6 + Math.random() * 0.6;
  }
  function restart(t) {
    for (const p of roster) {
      p.x = (p.team === t ? -1 : 1) * attack(t) * (p.slot ? 2.6 : 5);
      p.z = [0, -3.65, 3.65][p.slot];
      p.vx = p.vz = p.spin = p.reach = 0;
      p.body.rotation.y = (attack(p.team) * Math.PI) / 2;
    }
    possess(roster[3 * t]);
    control[1 - t] = roster[3 * (1 - t)];
  }
  restart(0);
  function pass(p, input) {
    const value = (q) =>
      ((q.x - p.x) * input.x + (q.z - p.z) * input.y) / dist(p, q) +
      0.06 * dist(q, closest(1 - p.team, q));
    const to = teamOf(p.team)
      .filter((q) => q !== p)
      .sort((a, b) => value(b) - value(a))[0];
    flight = {
      p,
      to,
      start: ball.position.clone(),
      t: 0,
      duration: 0.18 + dist(p, to) / 32,
    };
    charge = 0;
    fx(380, 0.053);
  }
  function shoot(p, accuracy) {
    const d = dist(p, goal(p.team)),
      space = dist(p, closest(1 - p.team, p));
    const pressure = clamp(1.85 - space, 0, 1) * 0.32;
    const chance = clamp(
      0.98 -
        0.041 * d -
        pressure +
        0.21 * accuracy -
        0.56 * (1 - accuracy) -
        0.055 * Math.max(0, d - 8),
      0.04,
      0.96,
    );
    const perfect = accuracy > 0.83 && d < 9;
    const hit = perfect || Math.random() < chance;
    flight = {
      p,
      start: ball.position.clone(),
      t: 0,
      duration: 0.46 + d * 0.062,
      hit,
      points: d >= 6.1 ? 3 : 2,
    };
    charge = 0;
    say(
      perfect
        ? "PERFECT"
        : space < 1.35
          ? "CONTESTED"
          : d >= 6.1
            ? "FOR THREE"
            : "JUMP SHOT",
    );
    fx(480, 0.08);
  }
  function animateBall(dt) {
    const p = owner;
    if (flight) {
      const f = flight;
      f.t = Math.min(1, f.t + dt / f.duration);
      const u = f.t;
      const target = f.to || goal(p.team);
      ball.position.lerpVectors(
        f.start,
        new T.Vector3(target.x, f.to ? 1.1 : 2.95, target.z),
        u,
      );
      ball.position.y +=
        4 * u * (1 - u) * (f.to ? 0.5 : 1.65 + f.duration * 0.6);
      if (u === 1) {
        if (f.to) possess(f.to, false);
        else if (f.hit) {
          scores[p.team] += f.points;
          fx(860, 0.22);
          say((p.team ? "BLAZE" : "VOLT") + "  +" + f.points, 1.3);
          if (scores[p.team] >= 11) {
            finished = true;
            end(
              (p.team ? "Blaze" : "Volt") + " wins",
              scores.join("  –  ") + "   /   First to 11",
            );
          } else restart(1 - p.team);
        } else {
          fx(130, 0.14);
          possess(closest(1 - p.team, target));
          say("REBOUND");
        }
      }
    } else {
      const a = p.body.rotation.y;
      ball.position.set(
        p.x + Math.sin(a) * 0.45 + Math.cos(a) * 0.4,
        charge ? 1.95 : 0.29 + 0.83 * Math.abs(Math.sin(time * 10)),
        p.z + Math.cos(a) * 0.45 - Math.sin(a) * 0.4,
      );
    }
    ball.rotation.z += dt * 5;
    ballShade.position.set(ball.position.x, 0.026, ball.position.z);
  }
  function move(p, dt) {
    const sign = attack(p.team);
    const offense = p.team === owner.team;
    const input =
      control[p.team] === p && p.team < players ? inputs[p.team] : null;
    let dx,
      dz,
      speed = 4.1;
    if (input) {
      dx = input.x;
      dz = input.y;
      speed = input.xBtn ? 6.25 : 4.65;
      if (input.press.y && p.cool <= 0) {
        p.spin = 0.4;
        p.cool = 1.55;
      }
      if (p.spin > 0) {
        speed = 8;
        if (!dx && !dz) dx = sign;
      }
    } else {
      let dest;
      if (p === owner) {
        dest = { x: sign * 8, z: Math.sin(time * 1.3) * 1.8 };
        if (!flight && decision <= 0) {
          const d = dist(p, goal(p.team));
          if (d < 3.6 || clock < 2) shoot(p, 0.46 + Math.random() * 0.35);
          else if (dist(p, closest(1 - p.team, p)) < 1.7 && clock > 6)
            pass(p, { x: sign, y: 0 });
          decision = 0.85;
        }
      } else if (offense) {
        const wing = teamOf(p.team)
          .filter((q) => q !== owner)
          .indexOf(p);
        dest = {
          x: sign * clamp(owner.x * sign + 4 + Math.sin(time + p.slot), -4, 8),
          z: (wing ? 1 : -1) * 3.95,
        };
      } else {
        const mark = roster[3 * owner.team + p.slot];
        dest = {
          x: mark.x - sign * (mark === owner ? 1.08 : 1.85),
          z: mark.z * 0.83,
        };
        if (
          !flight &&
          guard <= 0 &&
          dist(p, owner) < 1.25 &&
          owner.spin <= 0 &&
          Math.random() < dt * 0.21
        ) {
          possess(p);
          say("STEAL");
          fx(180);
        }
      }
      dx = dest.x - p.x;
      dz = dest.z - p.z;
    }
    const norm = Math.max(1, Math.hypot(dx, dz));
    const ease = 1 - Math.exp(-14 * dt);
    if (p === owner && (charge || flight)) speed *= 0.18;
    p.vx += ((dx * speed) / norm - p.vx) * ease;
    p.vz += ((dz * speed) / norm - p.vz) * ease;
    p.x += dt * p.vx;
    p.z += dt * p.vz;
    p.reach -= dt;
    p.spin -= dt;
    p.cool -= dt;
  }
  function pose(p, dt) {
    for (const q of roster)
      if (p !== q) {
        const d = dist(p, q);
        if (d < 0.88 && d > 0.001) {
          p.x += ((p.x - q.x) * (0.88 - d) * 0.5) / d;
          p.z += ((p.z - q.z) * (0.88 - d) * 0.5) / d;
        }
      }
    p.x = clamp(p.x, -10.55, 10.55);
    p.z = clamp(p.z, -5.62, 5.62);
    const running = Math.min(1, Math.hypot(p.vx, p.vz) / 3);
    const shooting = p === owner && (charge || (flight && !flight.to));
    const jump =
      shooting && flight
        ? Math.max(0, Math.sin(Math.min(1, flight.t * 2) * Math.PI)) * 0.67
        : 0;
    p.phase += dt * 13 * running;
    const swing = Math.sin(p.phase) * running * 0.69;
    p.body.position.set(p.x, jump + Math.abs(swing) * 0.15, p.z);
    p.shade.position.set(p.x, 0.016, p.z);
    p.ring.position.set(p.x, 0.035, p.z);
    p.ring.visible = control[p.team] === p && p.team < players;
    const target = owner === p ? goal(p.team) : owner;
    const facing =
      running > 0.2 && !shooting
        ? Math.atan2(p.vx, p.vz)
        : Math.atan2(target.x - p.x, target.z - p.z);
    const delta = facing - p.body.rotation.y;
    p.body.rotation.y +=
      p.spin > 0
        ? (dt * TAU) / 0.4
        : Math.atan2(Math.sin(delta), Math.cos(delta)) * Math.min(1, dt * 15);
    p.legs[0].rotation.x = swing;
    p.legs[1].rotation.x = -swing;
    p.arms[0].rotation.x = shooting ? -2.4 : -swing;
    p.arms[1].rotation.x = shooting
      ? -2.4
      : p.reach > 0
        ? -1.23
        : p === owner
          ? -0.47 + Math.sin(time * 20) * 0.35
          : swing;
  }
  return function step(dt) {
    if (finished) return;
    time += dt;
    ttl -= dt;
    guard -= dt;
    decision -= dt;
    if (!flight) {
      clock -= dt;
      if (clock <= 0) {
        restart(1 - owner.team);
        say("SHOT CLOCK");
        fx(110, 0.2);
      }
      for (let t = 0; t < players; t++) {
        const input = inputs[t],
          p = control[t];
        if (t === owner.team) {
          if (input.press.b) pass(p, input);
          else if (input.a) charge = Math.min(1.2, charge + dt);
          else if (charge || input.press.a)
            shoot(p, clamp(1 - Math.abs(charge - 0.65) * 2.35, 0, 1));
        } else if (input.press.b) {
          control[t] = teamOf(t)
            .filter((q) => q !== p)
            .sort((a, b) => dist(a, owner) - dist(b, owner))[0];
        } else if (input.press.a && p.reach < -0.45 && !flight) {
          p.reach = 0.28;
          if (dist(p, owner) < 1.66 && guard <= 0 && owner.spin <= 0) {
            possess(p);
            say("STEAL");
            fx(190);
          }
        }
      }
    }
    for (const p of roster) move(p, dt);
    for (const p of roster) pose(p, dt);
    animateBall(dt);
    meter.visible = charge > 0;
    meter.position.set(owner.x, 2.58, owner.z);
    meter.rotation.x = -0.62;
    tick.position.x = 2 * clamp(charge, 0, 1) - 1;
    const range = Math.max(24, 36 / camera.aspect);
    camera.fov = 46;
    camera.position.set(owner.x * 0.085, range * 0.65, range * 0.76);
    camera.lookAt(owner.x * 0.085, 0.53, 0);
    camera.updateProjectionMatrix();
    hud(
      "VOLT   " + scores[0],
      (ttl > 0 ? notice + "  ·  " : "") +
        (owner.team ? "◀  " : "") +
        Math.ceil(clock) +
        "s  /  FIRST TO 11" +
        (owner.team ? "" : "  ▶"),
      scores[1] + "   BLAZE",
    );
  };
}
