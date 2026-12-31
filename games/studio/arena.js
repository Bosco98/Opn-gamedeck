import { harbour } from "./harbour.js";
import { turf } from "./pitch.js";
import { water } from "./water.js";
import { wear } from "./wear.js";
import { sunlight } from "./dusk.js";
import * as T from "three";

import { colors, dark, clubColors } from "./palette.js";
const TAU = Math.PI * 2;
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

// A winged basketball at half court, with the long flight feathers brushed into the paint.
function surface(random) {
  return paint(3072, 1792, (c, w, h) => {
    c.translate(w / 2, h / 2);
    c.scale(w / 2400, h / 1400);
    const ink = "#140f2e";
    function path(color, d) {
      c.fillStyle = color;
      c.fill(new Path2D(d));
    }
    function disc(x, y, r, color) {
      c.fillStyle = color;
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fill();
    }
    const grad = c.createLinearGradient(0, -600, 0, 650);
    grad.addColorStop(0, "#283435");
    grad.addColorStop(0.6, "#162329");
    grad.addColorStop(1, "#283637");
    c.fillStyle = grad;
    c.fillRect(-1200, -700, 2400, 1400);
    c.save();
    c.beginPath();
    c.rect(-1100, -600, 2200, 1200);
    c.clip();
    for (let t of [0, 1]) {
      c.save();
      if (t) c.rotate(Math.PI);
      const [a, b, d, e] = t
        ? ["#4d251f", "#7d3023", "#bd4727", "#f98741"]
        : ["#0a3739", "#07544e", "#16826b", "#5be2a7"];
      c.fillStyle = a;
      c.beginPath();
      c.arc(-960, 0, 610, -1.82, 1.82);
      c.fill();
      for (let i = 0; i < 2; i++) {
        c.save();
        if (i) c.scale(1, -1);
        path(
          a,
          "M-1120 45 Q-648 448 -27 514 Q-139 579 -395 538 L-312 580 Q-709 583 -1100 382Z",
        );
        path(
          b,
          "M-1100 114 Q-663 437 -75 519 Q-319 553 -685 426 L-417 547 Q-729 513 -1100 335Z",
        );
        path(
          d,
          "M-1100 131 Q-641 435 -199 507 Q-455 478 -769 358 L-613 446 Q-822 389 -1100 241Z",
        );
        path(b, "M-1100 393 Q-841 511 -586 560 Q-851 570 -1100 458Z");
        path(d, "M-1100 465 Q-908 548 -752 563 Q-910 576 -1100 510Z");
        path(e, "M-974 276 Q-695 398 -490 444 Q-718 399 -974 288Z");
        c.restore();
      }
      c.fillStyle = b;
      c.fillRect(-1100, -215, 490, 430);
      c.fillStyle = d;
      c.fillRect(-1100, -202, 478, 404);
      disc(-610, 0, 153, b);
      c.restore();
    }
    c.restore();
    c.strokeStyle = "#f8e6da";
    c.lineWidth = 5;
    c.strokeRect(-1100, -600, 2200, 1200);
    c.fillStyle = "#efded7";
    c.fillRect(-2, -600, 4, 1200);
    for (const t of [0, 1]) {
      c.save();
      if (t) c.rotate(Math.PI);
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
      c.fillStyle = colors[t];
      for (const s of [-1, 1]) {
        for (let j = 0; j < 4; j++)
          c.fillRect(-962 + j * 84, s * 216, 9, s * 25);
        for (let j = 0; j < 10; j++) {
          c.save();
          c.translate(-1050 + j * 30, s * 645);
          c.transform(1, 0, -0.6, 1, 0, 0);
          c.fillRect(0, -16, 16, 32);
          c.restore();
        }
      }
      c.restore();
    }
    disc(0, 0, 187, ink);
    c.stroke();
    disc(0, 0, 168, "#163031");
    for (let y = -156; y < 160; y += 10)
      for (let x = -156; x < 160; x += 10)
        if (x * x + y * y < 25500) disc(x, y, 2.3, ink);
    c.save();
    c.scale(0.75, 0.75);
    c.rotate(-0.23);
    for (const s of [-1, 1]) {
      c.save();
      c.scale(s, 1);
      path(
        ink,
        "M45 -40 L302 -114 Q278 -56 240 -39 L269 -43 Q232 12 182 22 L211 24 Q177 76 69 74Z",
      );
      const hue = s === 1 ? "#cd5130" : "#2d9f7c";
      path(
        hue,
        "M57 -33 L279 -98 Q249 -46 187 -34 L71 -7Z M70 6 L239 -31 Q219 -4 163 9 L85 27Z M84 37 L187 22 Q162 52 85 61Z",
      );
      path("#ffda86", "M64 -36 L279 -98 L269 -87 L71 -25Z");
      c.restore();
    }
    disc(0, 0, 102, ink);
    disc(0, 0, 89, "#fc9c45");
    path("#ffe397", "M-85 -27 A89 89 0 0 1 75 -48 Q-1 -114 -85 -27");
    path("#da4551", "M-85 27 Q24 123 86 -19 A88 88 0 0 1 -85 27");
    c.strokeStyle = ink;
    c.lineWidth = 9;
    c.stroke(
      new Path2D(
        "M0 -91 L0 91 M-90 0 L90 0 M-64 -68 Q-16 0 -64 68 M64 -68 Q16 0 64 68",
      ),
    );
    c.restore();
    {
      c.save();
      c.font = "italic 900 60px sans-serif";
      c.textAlign = "center";
      c.fillStyle = "#dec3bb";
      c.fillText("N I G H T   /   S H I F T", 0, 670);
      c.restore();
    }
    for (let y = -700; y < 700; y += 22)
      for (let x = -1400 + random() * 190; x < 1200; x += 190) {
        c.fillStyle = "rgba(242,204,207," + random() * 0.044 + ")";
        c.fillRect(x, y, 189, 21);
        c.fillStyle = "#09082630";
        c.fillRect(x, y, 190, 1);
      }
    for (let i = 0; i < 22000; i++) {
      c.fillStyle = i % 2 ? "#f8e5ff0b" : "#140b3419";
      c.fillRect(
        random() * 2400 - 1200,
        random() * 1400 - 700,
        random() * 39,
        random() * 2,
      );
    }
  });
}

export function arena(scene, soccer = false) {
  let seed = 1024;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const illuminate = sunlight(scene, soccer ? "goldengoal" : "nightshift");
  const courtFloor = { scene, game: "nightshift" };
  const puddles = soccer ? null : water(courtFloor),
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
  const neon = (soccer ? clubColors : colors).map(lit);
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
      map: soccer ? turf(paint, random) : surface(random),
      roughness: soccer ? 1 : 0.68,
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

  const nets = [];
  if (soccer)
    harbour({ scene, block, piece, lit, paint, mapped, nets, random });
  else rooftop();
  function rooftop() {
    // The skyline falls away into the river valley between the bridge towers.
    scene.children.find(
      (o) => o.material?.uniforms?.lift,
    ).material.uniforms.lift.value = 0.061;
    scene.fog.color.set("#9d498c");
    const facades = ["#191331", "#351943", "#572658"].map((base, row) =>
      mapped(
        paint(256, 768, (c, w, h) => {
          c.fillStyle = base;
          c.fillRect(0, 0, w, h);
          for (let y = 7; y < h; y += 32) {
            c.fillStyle = "#100d2e6b";
            c.fillRect(0, y - 5, w, 5);
            for (let x = 8; x < w; x += 24) {
              c.fillStyle = [
                "#241d42",
                "#693558",
                "#ffae72",
                "#eb6877",
                "#ffdb9e",
              ][Math.floor(random() ** 3.8 * 5)];
              c.fillRect(x, y, 15, row === 1 ? 10 : 19);
              c.fillStyle = "#100e30a5";
              c.fillRect(x + 6, y, 2, 19);
            }
          }
          c.fillStyle = "#09052562";
          c.fillRect(190, 0, 66, h);
        }),
      ),
    );
    block(facades[0], 0, -8, 0, 23.9, 14.8, 13.9);
    for (let row = 0; row < 3; row++) {
      for (let i = -11; i <= 11; i++) {
        const x = i * 5 + row * 2,
          z = -15 - row * 14 - random() * 4;
        const top = -5 + row * 1.4 + random() * 5 + (Math.abs(x) > 13 ? 5 : 0);
        const width = 3.1 + random() * 2.2;
        block(facades[row], x, top - 7, z, width, 14, 4);
        block(steel, x, top, z, width + 0.1, 0.19, 4.2);
        block(steel, x - 0.55, top + 0.45, z, 1.9, 0.9, 1.9);
        if (random() < 0.35) {
          block(steel, x - 0.5, top + 1.55, z, 0.07, 2, 0.07);
          block(neon[1], x - 0.5, top + 2.55, z, 0.13, 0.18, 0.13);
        }
      }
    }
    const bridge = mapped(
      paint(3072, 768, (c, w, h) => {
        c.fillStyle = "#29183c";
        c.fillRect(0, 523, w, 82);
        for (const x of [952, 2120]) {
          c.fillRect(x - 30, 105, 60, h);
          c.fillRect(x - 43, 120, 86, 19);
          c.fillStyle = "#ff9260";
          c.fillRect(x + 22, 105, 6, 418);
          c.fillStyle = "#ffefe2";
          c.fillRect(x - 9, 85, 18, 20);
          c.fillStyle = "#29183c";
        }
        for (let x = 0; x < w; x += 16) {
          const y =
            450 -
            314 * ((x - 1536) / 584 - Math.round((x - 1536) / 1168) * 2) ** 2;
          c.fillRect(x, y, 18, 11);
          c.fillRect(x, y, 3, 526 - y);
          c.fillStyle = "#ffd491";
          c.fillRect(x, y, 6, 6);
          c.fillRect(x, 532, 10, 5);
          c.fillStyle = "#29183c";
        }
      }),
    );
    bridge.alphaTest = 0.42;
    piece(scene, bridge, 0, 2.3, -25, 54, 13.5, 1, plane);

    const moon = lit("#ffdfac");
    piece(scene, moon, -8, 5.6, -47, 4.4, 4.4, 1, new T.CircleGeometry(1, 64));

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
      nets.push(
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
        ),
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
      const light = new T.PointLight(tint, 34, 13, 2);
      light.position.set(8 * sign, 4.1, -6.2);
      scene.add(light);
      const bloom = new T.Sprite(
        new T.SpriteMaterial({
          map: halo,
          color: tint,
          opacity: 0.42,
          blending: T.AdditiveBlending,
          depthWrite: false,
        }),
      );
      bloom.position.set(8 * sign, 4.18, -6.64);
      bloom.scale.set(8, 4, 1);
      scene.add(bloom);
      const glow = new T.PointLight(tint, 11, 7, 2);
      glow.position.set(9.35 * sign, 2.85, 0.17);
      scene.add(glow);
    }
    // Painted kickboards and wire end fences.
    block(steel, 0, 0.48, -7, 24, 0.98, 0.2);
    piece(
      scene,
      mapped(mural(random, soccer)),
      0,
      0.48,
      -6.88,
      24,
      0.96,
      1,
      plane,
    );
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
    }
    // Balcony speakers, string lights and team flags.
    const amber = lit("#ffd591");
    for (const s of [-1, 1]) {
      const x = 11.38 * s;
      block(steel, x, 1.38, -7.67, 1.04, 2.76, 0.85);
      for (const y of [1.36, 2.22]) {
        piece(
          scene,
          lit("#413454"),
          x,
          y,
          -7.21,
          0.4,
          0.4,
          1,
          new T.CircleGeometry(1, 18),
        );
        piece(
          scene,
          lit("#100e24"),
          x,
          y,
          -7.2,
          0.32,
          0.32,
          1,
          new T.CircleGeometry(1, 18),
        );
        piece(
          scene,
          amber,
          x,
          y,
          -7.18,
          0.11,
          0.11,
          1,
          new T.CircleGeometry(1, 18),
        );
      }
      for (let i = 0; i <= 20; i++) {
        const t = i / 20,
          y = 4.1 - 3.5 * t * (1 - t);
        block(steel, s * t * 8, y, -9.9, 0.41, 0.043, 0.045);
        if (i % 2) block(amber, s * t * 8, y - 0.09, -9.9, 0.09, 0.15, 0.09);
      }
      block(steel, s * 8, 2.1, -9.9, 0.09, 4.2, 0.09);
    }
    block(steel, 0, 2.1, -9.9, 0.09, 4.2, 0.09);

    block(steel, 0, -0.4, -8.5, 24, 0.85, 3);
    block(steel, 0, 0.35, -9.15, 24, 0.65, 1.65);
    // Corner food stalls stand outside the end fences, behind the basket supports.
    for (const s of [-1, 1]) {
      const x = s * 15.05;
      const trim = s < 0 ? "#159595" : "#b3274a";
      block(steel, x, -3, -6.9, 4, 6, 5);
      block(trim, x, 1.57, -7.12, 3.8, 3.14, 2.4);
      block(steel, x, 3.2, -7.12, 4, 0.17, 2.67);
      block(steel, x, 1.1, -5.63, 3.87, 0.13, 0.64);
      block(amber, x, 2.69, -5.84, 3.73, 0.05, 0.12);
      const stall = mapped(
        paint(512, 416, (c, w, h) => {
          c.fillStyle = "#22122e";
          c.fillRect(0, 0, w, h);
          const light = c.createLinearGradient(0, 60, 0, 270);
          light.addColorStop(0, "#ffbb60");
          light.addColorStop(1, "#912447");
          c.fillStyle = light;
          c.fillRect(12, 61, 488, 205);
          for (let i = 0; i < 10; i++) {
            c.fillStyle = "#3a1432";
            c.fillRect(19 + i * 29, 110, 24, 70);
            c.fillStyle = i % 3 ? "#ea6740" : "#ffbc40";
            c.fillRect(24 + i * 29, 116, 14, 36);
          }
          c.fillStyle = "#37102f";
          c.fillRect(10, 174, 299, 9);
          c.fillRect(320, 84, 162, 158);
          c.fillStyle = "#ffd791";
          c.font = "bold 24px sans-serif";
          c.fillText("SPECIAL", 339, 121);
          for (let i = 0; i < 6; i++) {
            c.fillRect(341, 133 + i * 15, 76 + (i % 3) * 10, 5);
            c.fillRect(447, 133 + i * 15, 16, 5);
          }
          for (let i = 0; i < 4; i++) {
            c.fillStyle = "#ffc677";
            c.fillRect(32 + i * 43, 214, 33, 42);
            c.fillStyle = trim;
            c.fillRect(29 + i * 43, 210, 39, 10);
          }
          c.fillStyle = trim;
          c.fillRect(0, 267, w, 149);
          for (let i = 0; i < 14; i++) {
            c.fillStyle = "#1b0c3338";
            c.fillRect(i * 37, 267, 6, 149);
          }
          c.fillStyle = "#ffca7b";
          c.font = "italic 900 92px sans-serif";
          c.textAlign = "center";
          c.fillText("PIER 36", 256, 380);
        }),
      );
      piece(scene, stall, x, 1.56, -5.9, 3.78, 3.09, 1, plane);
      for (let i = 0; i < 12; i++) {
        block(
          i % 2 ? trim : amber,
          x - 1.76 + i * 0.32,
          2.97,
          -5.58,
          0.32,
          0.45,
          1.03,
        );
      }
      block(steel, x, 3.78, -6.07, 3.6, 1.06, 0.15);
      const sign = mapped(
        paint(512, 152, (c, w, h) => {
          c.fillStyle = "#170c26";
          c.fillRect(0, 0, w, h);
          c.strokeStyle = s < 0 ? "#78ffc5" : "#ff7139";
          c.shadowColor = c.strokeStyle;
          c.shadowBlur = 12;
          c.lineWidth = 6;
          c.strokeRect(8, 8, 496, 136);
          c.textAlign = "center";
          c.font = "italic 900 99px sans-serif";
          c.fillStyle = "#fff099";
          for (let i = 0; i < 2; i++)
            c.fillText(s < 0 ? "SODA" : "TACOS", 256, 111);
        }),
      );
      piece(scene, sign, x, 3.78, -5.98, 3.59, 1.05, 1, plane);
    }
    // Alternating bands of salvaged seats show through the gaps in the crowd.
    for (let i = -12; i <= 12; i++) {
      const seat = ["#461b48", "#22143d", "#33204d", "#803141"][(i + 12) % 4];
      block(seat, i * 0.86, 0.94, -8.16, 0.83, 0.93, 0.24);
      block(seat, i * 0.86, 1.48, -9.45, 0.83, 0.93, 0.24);
    }
    block(steel, 0, 1.96, -9.68, 23, 0.12, 0.12);
  }
  const cheer = stands(scene, random, soccer);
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
    nets,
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
function mural(random, soccer) {
  return paint(3600, 144, (c, w, h) => {
    c.fillStyle = "#100e24";
    c.fillRect(0, 0, w, h);
    c.textAlign = "center";
    c.font = "italic 900 76px sans-serif";
    [
      "VOLT",
      "FLY HIGH",
      soccer ? "GOLDEN GOAL" : "NIGHT SHIFT",
      "RISE UP",
      "BLAZE",
    ].forEach((word, i) => {
      c.save();
      c.translate(360 + i * 720, 72);
      c.fillStyle = ["#113453", "#202049", "#381d47", "#372047", "#52203c"][i];
      c.fillRect(-356, -65, 712, 130);
      c.fillStyle = "#090c2780";
      for (let j = -350; j < 355; j += 18) c.fillRect(j, -64, 4, 128);
      c.fillStyle = ["#68efbe", "#8786c5", "#ffbb76", "#b485b2", "#ff7045"][i];
      c.fillText(word, 0, 26);
      for (const s of [-1, 1]) {
        c.scale(s, 1);
        for (let j = 0; j < 3; j++)
          c.fillRect(283, 11 * j - 18, 60 - j * 15, 6);
      }
      c.restore();
    });
    for (let i = 0; i < 2000; i++) {
      c.fillStyle = "#0d082b42";
      c.fillRect(random() * w, random() * h, 1 + random() * 6, 2);
    }
  });
}

// Place illustrated supporters on staggered terraces. Separate strips let small
// groups move independently without issuing a draw call per spectator.
function stands(scene, random, soccer) {
  const pick = (items) => items[Math.floor(random() * items.length)];
  const ink = "#160e24",
    gold = "#ffb149",
    cream = "#ffcf99";
  function supporter(c, team, placard, number) {
    const [skin, shade] = pick([
      ["#ffae73", "#ab5c50"],
      ["#824035", "#512034"],
      ["#c87552", "#804035"],
      ["#ffca99", "#d67862"],
    ]);
    const hair = pick([
      "#241126",
      "#2f1a38",
      "#241126",
      "#632639",
      "#be5135",
      "#ed9f34",
    ]);
    const color = pick([
      soccer ? clubColors[+team] : team ? "#dd365b" : "#15bad4",
      soccer ? (team ? "#1646be" : "#ffc62d") : team ? "#b23554" : "#219697",
      "#583db2",
      "#26203b",
      "#301635",
      "#cc652d",
      "#dba3a8",
    ]);
    const outfit = pick(["jacket", "shirt", "jersey", "sweater"]);
    const style = pick(["bun", "cap", "cap", "curls", "high", "long", "short"]);
    const pose = placard
      ? "sign"
      : pick(["wave", "both", "down", "hip", "down", "fold", "phone"]);
    function path(col, d, edge = 2) {
      const shape = new Path2D(d);
      if (edge) {
        c.lineWidth = edge;
        c.strokeStyle = ink;
        c.stroke(shape);
      }
      c.fillStyle = col;
      c.fill(shape);
    }
    function line(col, width, ...pts) {
      c.strokeStyle = col;
      c.lineWidth = width;
      c.beginPath();
      c.moveTo(pts[0], pts[1]);
      for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
      c.stroke();
    }
    function disc(col, x, y, r) {
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fillStyle = col;
      c.fill();
    }
    c.lineJoin = "round";
    c.lineCap = "round";
    c.textAlign = "center";
    const flip = random() < 0.5 ? -1 : 1;
    c.save();
    c.scale(flip, 1);
    if (style === "long")
      path(hair, "M-15 1 Q-18 -21 0 -18 Q16 -17 16 4 L24 47 L-22 44Z");
    path(ink, "M-18 78 L20 78 L25 146 H8 L1 104 L-7 146 H-22Z");
    path(
      color,
      "M-8 17 L-26 24 L-21 54 L-23 85 L17 90 L23 80 L19 59 L25 23 L7 17Z",
    );
    path(
      "#260d3673",
      "M-26 24 L-12 39 L-16 58 L6 71 L-14 68 L18 84 L-23 85Z",
      0,
    );
    if (outfit === "jersey") {
      c.font = "900 24px sans-serif";
      c.fillStyle = cream;
      c.scale(flip, 1);
      c.fillText(String(number), 0, 59);
      c.scale(flip, 1);
      line(cream, 3, -20, 78, 20, 81);
    }
    if (outfit === "jacket") {
      path(ink, "M-8 22 L-1 42 L9 21 L11 82 L-6 82Z", 0);
      line(cream, 2, -11, 22, -6, 81);
    }
    if (outfit === "sweater") {
      for (let y = 36; y < 70; y += 12) line("#eeb77b", 5, -19, y, 18, y + 4);
    }
    path(shade, "M-7 6 L8 6 L8 20 L1 27 L-8 20Z");
    path(skin, "M-12 -8 L11 -9 L12 7 L6 14 L-4 14 L-12 6Z");
    path(shade, "M-12 -5 L-6 -2 L-4 8 L3 14 L-5 14 L-12 7Z", 0);
    line(ink, 2, -4, -1, -1, 0);
    line(ink, 2, 7, 0, 10, -1);
    if (random() < 0.28) line(ink, 6, -7, 1, 11, 1);
    line(ink, 3, 1, 8, 6, 8);
    path(
      hair,
      "M-13 5 L-16 -10 L-10 -16 L4 -18 L15 -10 L13 -4 L3 -7 L-7 -4 L-9 5Z",
    );
    if (style === "bun") disc(hair, -7, -21, 10);
    if (style === "high") path(hair, "M-12 -6 L-14 -25 L12 -26 L12 -8Z");
    if (style === "curls")
      for (let j = 0; j <= 6; j++)
        disc(hair, 14 * Math.cos(j * 0.52), -6 - 10 * Math.sin(j * 0.52), 8);
    if (style === "cap")
      path(color, "M-15 -4 Q-18 -24 2 -20 Q14 -19 15 -9 L24 -7 L24 -4Z");
    for (const s of [-1, 1]) {
      c.save();
      c.scale(s, 1);
      const [ex, ey, hx, hy] =
        pose === "sign"
          ? [37, -1, 34, -36]
          : pose === "both" || (pose === "wave" && s > 0)
            ? [40, -1, 34, -31]
            : pose === "hip"
              ? [39, 49, 22, 65]
              : pose === "fold"
                ? [26, 66, -14, 53]
                : pose === "phone" && s === 1
                  ? [37, 41, 29, 11]
                  : [29, 56, 25, 83];
      line(ink, 15, 21, 29, ex, ey, hx, hy);
      line(skin, 11, 21, 29, ex, ey, hx, hy);
      line(shade, 4, 20, 29, ex - 3, ey, hx - 3, hy);
      if (outfit !== "jersey") {
        const t = outfit === "shirt" ? 0.49 : 1;
        line(color, 15, 20, 29, 20 + (ex - 20) * t, 29 + (ey - 29) * t);
      }
      disc(skin, hx, hy, 7);
      if (pose === "phone" && s === 1) {
        line(ink, 10, hx, hy, hx, hy - 13);
        disc("#fff9a9", hx, hy - 11, 3);
      }
      c.restore();
    }
    c.restore();
    if (placard) {
      c.rotate(random() * 0.16 - 0.08);
      c.fillStyle = pick([gold, cream, "#ea75a1"]);
      c.fillRect(-47, -70, 94, 37);
      c.fillStyle = ink;
      c.font = "italic 900 26px sans-serif";
      c.fillText(placard, 0, -43);
    }
  }
  const strips = [];
  for (let row = 0; row < (soccer ? 4 : 2); row++) {
    for (let section = 0; section < 2; section++) {
      const map = paint(3072, 352, (c, w, h) => {
        c.scale(w / 2400, h / 275);
        for (let i = section; i < 27; i += 2) {
          if (soccer && Math.abs(i - 13) < 5) continue;
          const label = row
            ? (soccer
                ? { 4: "SOL", 23: "TIDE" }
                : { 4: "VOLT", 17: "3!", 23: "FIRE" })[i]
            : null;
          if (
            !label &&
            (row
              ? [2, 7, 8, 11, 12, 16, 20, 21, 25]
              : [1, 5, 6, 9, 13, 14, 18, 22, 24]
            ).includes(i)
          )
            continue;
          c.save();
          c.translate(
            1200 + (i - 13) * 79 + (row ? 17 : -17) + random() * 10,
            116 + random() * 22 + (random() < 0.26 && !label ? 35 : 0),
          );
          const scale = 0.8 + random() * 0.23;
          c.scale(scale, scale);
          c.transform(1, 0, (random() - 0.5) * 0.33, 1, 0, 0);
          supporter(c, i > 13, label, (17 * i + row * 7) % 39);
          c.restore();
        }
      });
      const panel = new T.Mesh(
        new T.PlaneGeometry(24, 2.75),
        new T.MeshBasicMaterial({
          map,
          alphaTest: 0.38,
          color: soccer ? "#ffffff" : row ? "#ce9ed4" : "#e1badc",
        }),
      );
      panel.position.set(
        0,
        1.47 + row * 0.61,
        -7.56 - row * 1.24 - section * 0.14,
      );
      scene.add(panel);
      strips.push(panel);
    }
  }
  return (time) =>
    strips.forEach((mesh, i) => {
      const beat = time * (3.6 + 0.42 * i) + i * 2.1;
      mesh.position.y =
        1.47 +
        Math.floor(i / 2) * 0.61 +
        0.12 * Math.max(0, Math.sin(beat)) ** 2;
      mesh.position.x = 0.028 * Math.cos(beat * 0.5);
    });
}
