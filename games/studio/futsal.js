import * as T from "three";
import { goalFrame } from "./pitch.js";

// An enclosed neighborhood quadra. Layer the homes up the slope, with
// shaded porches, roof tanks, utility lines and pennants above the fence.
export function quadra({
  scene,
  block,
  piece,
  lit,
  paint,
  mapped,
  nets,
  random,
}) {
  const iron = "#132942",
    plane = new T.PlaneGeometry(),
    lime = "#ffdb36";
  const walls = [
    "#fb995f",
    "#f47259",
    "#f7c656",
    "#43a699",
    "#f1b18d",
    "#ac5355",
    "#7396d3",
    "#efd7af",
  ];
  const pick = (a) => a[Math.floor(random() * a.length)];
  block("#c46946", 0, -0.61, 0, 66, 1.18, 46);
  for (let row = 0; row < 6; row++) {
    const z = -14 - row * 3.7;
    for (let i = -10; i <= 10; i++) {
      const x = i * 3.45 + random() * 0.8;
      const y =
        2 + row * 1.46 + random() * 3.1 + Math.min(5, Math.abs(x - 4) * 0.24);
      const w = 2.83 + random() * 0.77;
      block(pick(walls), x, y * 0.5, z, w, y, 3.4);
      block("#ffcb91", x, y, z, w + 0.27, 0.17, 3.56);
      block("#7a3b46", x, y - 0.21, z + 1.7, w, 0.21, 0.09);
      for (let j = 0; j < 2; j++)
        for (const s of [-1, 1]) {
          block(
            "#402b4b",
            x + s * 0.82,
            y - 1.19 - 1.88 * j,
            z + 1.73,
            0.85,
            1,
            0.065,
          );
          block(
            random() < 0.28 ? "#ffcd68" : "#3c556e",
            x + s * 0.82,
            y - 1.13 - 1.88 * j,
            z + 1.77,
            0.66,
            0.74,
            0.062,
          );
          block(
            "#f9dca9",
            x + s * 0.82,
            y - 1.71 - 1.88 * j,
            z + 1.8,
            0.94,
            0.073,
            0.14,
          );
        }
      if (random() < 0.42) {
        block("#325481", x + 0.57, y + 0.44, z, 1.03, 0.88, 1.05);
        block(iron, x + 0.57, y + 0.89, z, 1.14, 0.1, 1.14);
      }
      if (random() < 0.26)
        block(iron, x - 0.87, y + 0.9, z, 0.046, 2.23, 0.046);
    }
  }
  const mural = mapped(
    paint(3072, 160, (c, w, h) => {
      c.fillStyle = "#11438a";
      c.fillRect(0, 0, w, h);
      for (let j = 0; j < 12; j++) {
        c.fillStyle = j % 2 ? "#148156" : "#00af89";
        c.beginPath();
        c.arc(j * 280, 175, 139, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = lime;
        c.lineWidth = 16;
        c.stroke();
        c.fillStyle = "#143460";
        c.beginPath();
        c.arc(j * 280, 176, 84, 0, Math.PI * 2);
        c.fill();
      }
      c.textAlign = "center";
      c.font = "italic 900 94px sans-serif";
      c.lineWidth = 15;
      c.strokeStyle = "#112850";
      for (const [i, word] of [
        "SOL FC",
        "★  ★  ★",
        "RIO FUTSAL",
        "★  ★  ★",
        "TIDE FC",
      ].entries()) {
        c.fillStyle = i % 2 ? lime : "#fff7d2";
        c.strokeText(word, 306 + i * 614, 111);
        c.fillText(word, 306 + i * 614, 111);
      }
      for (let i = 0; i < 10000; i++) {
        c.fillStyle = "#0919482c";
        c.fillRect(random() * w, random() * h, random() * 7, 2);
      }
    }),
  );
  block(iron, 0, 0.54, -7, 24, 1.08, 0.12);
  piece(scene, mural, 0, 0.54, -6.9, 24, 1.08, 1, plane);
  const wire = mapped(
    paint(512, 256, (c, w, h) => {
      c.lineWidth = 1.6;
      c.strokeStyle = "#142642";
      c.beginPath();
      for (let j = -256; j <= 768; j += 17) {
        c.moveTo(j, 0);
        c.lineTo(j + h, h);
        c.moveTo(j, 0);
        c.lineTo(j - h, h);
      }
      c.stroke();
    }),
  );
  wire.transparent = true;
  wire.opacity = 0.44;
  wire.depthWrite = false;
  wire.map.wrapS = T.RepeatWrapping;
  wire.map.repeat.x = 2;
  for (const side of [-1, 1]) {
    nets.push(goalFrame(side, block, piece, scene, paint));
    block("#1b5775", side * 12, 0.4, 0, 0.15, 0.8, 14);
    block(lime, side * 12, 0.82, 0, 0.17, 0.06, 14);
    piece(scene, wire, side * 12, 2.13, 0, 14, 2.8, 1, plane).rotation.y =
      Math.PI / 2;
    for (let j = -2; j <= 2; j++)
      block(iron, side * 12, 1.76, j * 3.48, 0.066, 3.52, 0.066);
    block(iron, side * 12, 3.52, 0, 0.082, 0.082, 14);
    piece(scene, wire, side * 6, 2.31, -6.97, 12, 2.55, 1, plane);
    for (let j = 1; j <= 3; j++)
      block("#ca775c", side * 14, 0.29 * j, 5 - j * 4, 4, 0.58 * j, 4);
  }
  block(iron, 0, 3.57, -7, 24, 0.074, 0.074);
  for (let j = -3; j <= 3; j++)
    block(iron, j * 3.98, 1.79, -7, 0.077, 3.58, 0.077);
  for (let j = 0; j < 3; j++)
    block(
      "#c7795d",
      0,
      0.25 + j * 0.31,
      -7.86 - j * 1.27,
      24,
      0.5 + 0.62 * j,
      1.25,
    );
  const bunting = mapped(
    paint(3072, 512, (c, w, h) => {
      for (let row = 0; row < 3; row++) {
        const y = (x) =>
          row * 90 +
          55 +
          107 * Math.abs(Math.sin((x / w) * Math.PI * 2 + row * 0.31));
        c.strokeStyle = "#192543";
        c.lineWidth = 4;
        c.beginPath();
        for (let x = 0; x <= w; x += 4) c.lineTo(x, y(x));
        c.stroke();
        if (row === 1) continue;
        for (let x = 0; x < w; x += 78) {
          c.fillStyle = pick([
            "#04be83",
            lime,
            "#ff6637",
            "#1271c2",
            "#fff3c6",
          ]);
          c.beginPath();
          c.moveTo(x, y(x));
          c.lineTo(x + 62, y(x + 62));
          c.lineTo(x + 48, y(x) + 86);
          c.lineTo(x + 30, y(x) + 60);
          c.lineTo(x + 2, y(x) + 87);
          c.fill();
        }
      }
    }),
  );
  bunting.alphaTest = 0.5;
  piece(scene, bunting, 0, 4.91, -8.67, 26, 3.9, 1, plane);
  for (const s of [-1, 1]) {
    block(iron, s * 10.2, 3.33, -7.6, 0.118, 6.66, 0.118);
    block(iron, s * 10.2, 6.5, -7.6, 2, 0.68, 0.18);
    for (let j = -2; j <= 2; j++)
      block(
        lit("#ffedbc"),
        s * 10.2 + j * 0.367,
        6.5,
        -7.48,
        0.301,
        0.43,
        0.096,
      );
  }
}
