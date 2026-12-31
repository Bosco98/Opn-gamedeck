import { water } from "./water.js";
import { wear } from "./wear.js";
import { sunlight } from "./dusk.js";
import * as T from "three";

const TAU = Math.PI * 2;
const colors = ["#2beaff", "#ff5477"];
const dark = ["#085294", "#a4144d"];
const white = "#efffff";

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

function surface(random) {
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
      for (let x = -1400 + random() * 200; x < 1200; x += 200) {
        c.fillStyle = "rgba(222,250,255," + random() * 0.085 + ")";
        c.fillRect(x, y, 199, 24);
        c.fillStyle = "#02072c33";
        c.fillRect(x, y, 200, 1);
      }
    }
    // Directional brush strokes and short broken reflections from the light banks.
    for (let i = 0; i < 9500; i++) {
      c.fillStyle = i % 2 ? "#f1f7ff10" : "#03092a15";
      c.fillRect(
        random() * 2400 - 1200,
        random() * 1400 - 700,
        random() * 54,
        1,
      );
    }
    for (let s of [-1, 1]) {
      c.save();
      c.translate(800 * s, -590);
      c.scale(0.38, 1);
      const pool = c.createRadialGradient(0, 0, 0, 0, 0, 700);
      pool.addColorStop(0, colors[+(s > 0)] + "77");
      pool.addColorStop(1, colors[+(s > 0)] + "00");
      c.fillStyle = pool;
      c.fillRect(-700, -110, 1400, 810);
      for (let i = 0; i < 420; i++) {
        const y = random() * 650;
        c.globalAlpha = 0.18 * (1 - y / 650);
        c.fillStyle = white;
        c.fillRect(
          (random() - 0.5) * 600 - 80,
          y,
          random() * 130,
          random() * 3,
        );
      }
      c.restore();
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
    for (let index = 0; index < 2; index++) {
      c.save();
      c.rotate(index * Math.PI);
      c.strokeStyle = colors[index];
      c.lineWidth = 9;
      c.beginPath();
      c.arc(0, 0, 200, Math.PI * 0.54, Math.PI * 1.46);
      c.stroke();
      c.setLineDash([3, 11]);
      c.lineWidth = 6;
      c.beginPath();
      c.arc(0, 0, 216, Math.PI * 0.54, Math.PI * 1.46);
      c.stroke();
      c.restore();
    }
    c.font = "italic 900 65px sans-serif";
    c.textAlign = "center";
    c.fillStyle = "#eafaff";
    c.fillText("N I G H T   / /   S H I F T", 0, 673);
  });
}

export function arena(scene) {
  let seed = 1024;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const illuminate = sunlight(scene, "nightshift");
  const courtFloor = { scene, game: "nightshift" };
  const puddles = water(courtFloor),
    scuffs = wear(courtFloor);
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
  const floor = piece(
    scene,
    new T.MeshStandardMaterial({
      map: surface(random),
      roughness: 0.49,
      metalness: 0.07,
    }),
    0,
    0,
    0,
    24,
    14,
    1,
    plane,
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;

  // The nearer roofs sit below the stands. Step the silhouette up toward the horizon.
  const facades = ["#11152c", "#211e42", "#34275b"].map((base, row) =>
    mapped(
      paint(256, 768, (c, w, h) => {
        c.fillStyle = base;
        c.fillRect(0, 0, w, h);
        for (let y = 9; y < h; y += 24) {
          c.fillStyle = "#06072555";
          c.fillRect(0, y - 4, w, 3);
          for (let x = 6; x < w; x += 16) {
            c.fillStyle = [
              "#303864",
              "#594c87",
              "#ffbd87",
              "#f188a7",
              "#7ad6ed",
            ][Math.floor(random() ** 3.6 * 5)];
            c.fillRect(x, y, 11, row === 1 ? 8 : 13);
          }
        }
      }),
    ),
  );
  block(facades[0], 0, -8, 0, 23.9, 14.8, 13.9);
  for (let row = 0; row < 3; row++) {
    for (let i = -11; i <= 11; i++) {
      const x = i * 5 + row * 2,
        z = -16 - row * 10 - random() * 3;
      const top = -3 + row * 2.7 + random() * (6 + row * 2);
      const width = 3.4 + random() * 1.6;
      block(facades[row], x, (top - 14) / 2, z, width, top + 14, 4);
      block(steel, x, top, z, width + 0.1, 0.19, 4.2);
      block(steel, x - 0.55, top + 0.45, z, 1.9, 0.9, 1.9);
      if (random() < 0.4) {
        block(neon[+(i % 2 === 0)], x, top - 0.25, z + 2.02, width, 0.07, 0.05);
        block(steel, x - 0.5, top + 1.55, z, 0.07, 2, 0.07);
        block(neon[1], x - 0.5, top + 2.55, z, 0.13, 0.18, 0.13);
      }
    }
  }
  for (let side of [-1, 1]) {
    for (let j = 0; j < 5; j++)
      block(facades[0], side * 17, -7, -8 + j * 5, 5, 14 - random() * 6, 4);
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
  const halo = paint(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "#ffffffee");
    g.addColorStop(0.2, "#ffffff6c");
    g.addColorStop(1, "#ffffff00");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  });
  for (const sign of [-1, 1]) {
    const tint = colors[sign < 0 ? 0 : 1];
    const light = new T.PointLight(tint, 75, 13, 2);
    light.position.set(8 * sign, 4.1, -6.2);
    scene.add(light);
    const bloom = new T.Sprite(
      new T.SpriteMaterial({
        map: halo,
        color: tint,
        opacity: 0.63,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    bloom.position.set(8 * sign, 4.18, -6.64);
    bloom.scale.set(8, 4, 1);
    scene.add(bloom);
    const glow = new T.PointLight(tint, 19, 7, 2);
    glow.position.set(9.35 * sign, 2.85, 0.17);
    scene.add(glow);
  }
  // Painted kickboards and wire end fences.
  block(steel, 0, 0.48, -7, 24, 0.98, 0.2);
  piece(scene, mapped(mural(random)), 0, 0.48, -6.88, 24, 0.96, 1, plane);
  const links = mapped(
    paint(512, 128, (c, w, h) => {
      c.strokeStyle = "#68648f";
      c.lineWidth = 1.1;
      for (let x = -h; x < w + h; x += 14) {
        c.beginPath();
        c.moveTo(x, 0);
        c.lineTo(x + h, h);
        c.moveTo(x, 0);
        c.lineTo(x - h, h);
        c.stroke();
      }
    }),
  );
  links.transparent = true;
  links.opacity = 0.58;
  links.depthWrite = false;
  links.map.wrapS = T.RepeatWrapping;
  links.map.repeat.x = 2;
  for (const s of [-1, 1]) {
    block(neon[+(s > 0)], s * 6, 1, -6.87, 12, 0.045, 0.07);
    piece(scene, links, s * 11.95, 1, 0, 14, 2, 1, plane).rotation.y =
      (-s * Math.PI) / 2;
    block(steel, 3 * s, 2, -10, 0.12, 4, 0.12);
  }
  block(steel, 0, 3.86, -10, 7.9, 1.47, 0.15);
  const sign = mapped(
    paint(1024, 192, (c, w, h) => {
      c.fillStyle = "#090d24";
      c.fillRect(0, 0, w, h);
      c.font = "italic 900 114px sans-serif";
      c.textAlign = "center";
      for (const [index, label] of ["NIGHT", "SHIFT"].entries()) {
        c.shadowColor = colors[index];
        c.shadowBlur = 26;
        c.strokeStyle = colors[index];
        c.lineWidth = 5;
        c.strokeRect(10 + index * 512, 11, 492, h - 22);
        c.fillStyle = index ? "#ffdde8" : "#c3fbff";
        for (let pass = 0; pass < 2; pass++)
          c.fillText(label, 256 + index * 512, 137);
      }
    }),
  );
  piece(scene, sign, 0, 3.86, -9.91, 7.86, 1.46, 1, plane);
  block(steel, 0, -0.4, -8.5, 24, 0.85, 3);
  block(steel, 0, 0.35, -9.15, 24, 0.65, 1.65);
  const cheer = stands(scene, random);
  function follow(camera) {
    illuminate(camera);
    cheer(performance.now() * 0.001);
  }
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
  return {
    follow,
    puddles,
    scuffs,
    piece,
    group,
    neon,
    shadow,
    lit,
    mapped,
    paint,
    orb,
    chalk,
  };
}

// A continuous spray-painted ribbon, with the same team hues as the keys.
function mural(random) {
  return paint(3600, 144, (c, w, h) => {
    c.fillStyle = "#12122e";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 114; i++) {
      const x = random() * w,
        y = random() * h;
      const team = +(x > w / 2);
      const ink = [dark[team], "#6332a2", colors[team], "#f8bd44", "#141332"][
        i % 5
      ];
      c.save();
      c.translate(x, y);
      c.rotate(random() * 0.8 - 0.4);
      c.strokeStyle = ink;
      c.fillStyle = ink;
      c.lineWidth = 10 + random() * 18;
      c.beginPath();
      c.moveTo(-90, 40);
      c.lineTo(5, -36);
      c.lineTo(-12, 32);
      c.lineTo(83, -48);
      c.stroke();
      for (let j = 0; j < 25; j++) {
        const r = random() ** 3 * 6 + 1;
        c.beginPath();
        c.arc(random() * 250 - 125, random() * 160 - 80, r, 0, TAU);
        c.fill();
      }
      c.restore();
    }
    c.font = "italic 900 126px sans-serif";
    c.textAlign = "center";
    c.lineJoin = "round";
    ["03", "VOLT", "UP!", "3 × 3", "UP!", "BLAZE", "03"].forEach((word, i) => {
      c.save();
      c.translate(220 + i * 527, 68);
      c.rotate(-0.065);
      c.scale(1, 0.9);
      for (const [width, ink, offset] of [
        [27, colors[+(i > 3)], 5],
        [21, "#15102f", 5],
        [13, "#15102f", 0],
      ]) {
        c.lineWidth = width;
        c.strokeStyle = ink;
        c.strokeText(word, 0, 42 + offset);
      }
      c.fillStyle = i % 2 ? white : "#ffcf5f";
      c.fillText(word, 0, 42);
      c.restore();
    });
  });
}

// Split the supporters into moving sections so they can bounce in six draw calls.
function stands(scene, random) {
  const groups = Array.from({ length: 6 }, () => []);
  const pick = (palette) => palette[Math.floor(random() * palette.length)];
  const part = new T.Object3D();
  for (let row = 0; row < 2; row++) {
    for (let seat = 0; seat < 32; seat++) {
      const x = (seat - 15.5) * 0.73 + (row - 0.5) * 0.33;
      const y = 1.44 + random() * 0.28 + row * 0.64;
      const z = -7.64 - row * 0.98;
      const team = +(x > 0);
      const shirt = pick([
        dark[team],
        colors[team],
        "#6c4d92",
        "#24214a",
        "#e69232",
        "#b6b6de",
      ]);
      const skin = pick(["#a65e48", "#e69773", "#72392b", "#f6bd8f"]);
      const hair = pick(["#18132a", "#28132c", "#482626", "#17152c"]);
      const pieces = pick(groups);
      function oval(color, dx, dy, dz, w, h, d, roll = 0) {
        part.position.set(x + dx, y + dy, z + dz);
        part.scale.set(w, h, d);
        part.rotation.z = roll;
        part.updateMatrix();
        pieces.push([part.matrix.clone(), color]);
      }
      oval(shirt, 0, -0.47, 0, 0.58, 0.88, 0.42);
      oval(skin, 0, 0, 0, 0.38, 0.46, 0.4);
      const cap = random() < 0.3;
      oval(
        cap ? shirt : hair,
        0,
        0.14,
        -0.035,
        0.45,
        0.3 + random() * 0.16,
        0.47,
      );
      if (cap) oval(shirt, 0, 0.1, 0.2, 0.41, 0.05, 0.29);
      for (const side of [-1, 1]) {
        oval(hair, side * 0.075, 0, 0.188, 0.038, 0.054, 0.035);
        const up = random() < 0.35;
        oval(shirt, side * 0.29, -0.31, 0, 0.19, 0.35, 0.25, -side * 0.35);
        oval(
          skin,
          side * 0.34,
          up ? -0.11 : -0.52,
          0.11,
          0.14,
          0.46,
          0.18,
          -side * 0.25,
        );
        oval(
          skin,
          side * (up ? 0.4 : 0.29),
          up ? 0.12 : -0.72,
          0.14,
          0.18,
          0.19,
          0.18,
        );
      }
    }
  }
  const shape = new T.IcosahedronGeometry(0.5, 1);
  const material = new T.MeshLambertMaterial();
  const sections = groups.map((pieces) => {
    const mesh = new T.InstancedMesh(shape, material, pieces.length);
    pieces.forEach(([matrix, color], i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, new T.Color(color));
    });
    scene.add(mesh);
    return mesh;
  });
  return (time) =>
    sections.forEach((mesh, i) => {
      const beat = time * (3.6 + 0.42 * i) + i * 2.1;
      mesh.position.y = 0.14 * Math.max(0, Math.sin(beat)) ** 2;
      mesh.position.x = 0.045 * Math.cos(beat * 0.5);
    });
}
