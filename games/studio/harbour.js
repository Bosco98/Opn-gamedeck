import * as T from "three";
import { clubColors } from "./palette.js";
import { goalFrame } from "./pitch.js";

export function harbour({
  scene,
  block,
  piece,
  lit,
  paint,
  mapped,
  nets,
  random,
}) {
  const steel = "#203754",
    concrete = "#839da4",
    ivory = "#fffef4",
    lamp = lit("#fffce7"),
    plane = new T.PlaneGeometry();
  const sea = lit("#3daeb8");
  block(sea, 0, -0.98, -31, 170, 0.24, 85);
  block("#427741", 0, -0.15, 0, 29, 0.24, 16);
  for (let i = 0; i < 240; i++)
    block(
      i % 4 ? "#86dada" : ivory,
      random() * 86 - 43,
      -0.85,
      -10 - random() * 43,
      0.5 + random() * 3,
      0.01,
      0.065,
    );
  for (let i = 0; i < 28; i++) {
    const hill = piece(
      scene,
      i % 2 ? "#77a5ac" : "#6594a6",
      i * 5 - 66,
      -3,
      -57 - random() * 13,
      7 + random() * 9,
      4 + random() * 9,
      7,
      new T.ConeGeometry(1, 1, 7),
    );
    hill.rotation.z = random() * 0.36;
  }
  for (let i = 0; i < 10; i++) {
    const x = i * 7 - 31,
      z = -20 - random() * 20;
    block(steel, x, -0.66, z, 3.2, 0.42, 0.87);
    block(ivory, x, 1.32, z, 0.058, 4, 0.07);
    const shape = new T.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(1.63, 0.09);
    shape.lineTo(0, 3.5);
    shape.closePath();
    piece(
      scene,
      i % 3 ? lamp : lit("#faaf42"),
      x + 0.08,
      -0.29,
      z,
      1,
      1,
      1,
      new T.ShapeGeometry(shape),
    );
  }
  const towerX = 6;
  for (let i = 0; i < 5; i++)
    piece(
      scene,
      i % 2 ? "#e74731" : ivory,
      towerX,
      i * 1.32,
      -32,
      1,
      1,
      1,
      new T.CylinderGeometry(1.2 - i * 0.11, 1.31 - i * 0.11, 1.32, 14),
    );
  block(steel, towerX, 6.1, -32, 2.14, 0.22, 2.14);
  block(lamp, towerX, 6.69, -32, 1.26, 1, 1.26);
  piece(
    scene,
    "#d44129",
    towerX,
    7.52,
    -32,
    1,
    1,
    1,
    new T.ConeGeometry(1.12, 0.88, 10),
  );
  const board = paint(3072, 128, (c, w, h) => {
    c.textAlign = "center";
    c.font = "italic 900 79px sans-serif";
    for (let i = 0; i < 6; i++) {
      c.fillStyle = i % 2 ? "#132858" : clubColors[+(i > 2)];
      c.fillRect(i * 512, 0, 512, h);
      c.fillStyle = i % 2 ? "#fffbea" : "#101f48";
      c.fillText(
        ["SOL FC", "HARBOR", "✦   ✦   ✦", "✦   ✦   ✦", "PARK", "TIDE FC"][i],
        256 + i * 512,
        94,
      );
    }
  });
  piece(scene, mapped(board), 0, 0.478, -6.92, 24, 0.95, 1, plane);
  block(steel, 0, 0.45, -7, 24, 0.94, 0.12);
  // The pier supports the back of the terraces above the water.
  block("#364665", 0, -0.61, -9.9, 30, 1.18, 7);
  for (let i = -7; i <= 7; i++)
    block("#e1e5d9", i * 2, 0.46, -13, 0.08, 0.94, 0.08);
  block("#e1e5d9", 0, 0.92, -13, 28, 0.07, 0.07);

  for (const side of [-1, 1]) {
    const tint = clubColors[+(side > 0)];
    nets.push(goalFrame(side, block, piece, scene, paint));
    block(steel, side * 12.04, 0.35, 0, 0.15, 0.7, 14);
    block(tint, side * 12.04, 0.72, 0, 0.16, 0.08, 14);
    for (const z of [-6.57, 6.57]) {
      block(ivory, side * 10.7, 0.54, z, 0.045, 1.08, 0.045);
      block(tint, side * 10.88, 0.945, z, 0.36, 0.25, 0.04);
    }
    // Two cantilevered grandstands leave the centre open to the harbour.
    const x = side * 9;
    for (let j = 0; j < 5; j++) {
      block(
        concrete,
        x,
        0.27 + j * 0.31,
        -7.91 - j * 1.07,
        10,
        0.61 + j * 0.62,
        1.1,
      );
      for (let i = -6; i <= 6; i++)
        block(
          (i + j) % 3 ? steel : tint,
          x + i * 0.741,
          0.83 + j * 0.618,
          -8.13 - j * 1.07,
          0.67,
          0.68,
          0.23,
        );
    }
    block(steel, x, 5.11, -9.78, 10.9, 0.21, 6.32);
    block(tint, x, 5.08, -6.55, 10.93, 0.43, 0.16);
    block(lamp, x, 4.82, -6.68, 10.77, 0.084, 0.11);
    for (let i = -2; i <= 2; i++) {
      block(steel, x + i * 2.4, 2.6, -11.2, 0.125, 5.2, 0.13);
      block(concrete, x + i * 2.4, 4.87, -9.83, 0.127, 0.22, 6.42);
    }
    for (const z of [-9, 3]) {
      const pole = side * (z < 0 ? 5 : 14);
      block(steel, pole, 3.58, z, 0.145, 7.16, 0.15);
      block(steel, pole, 7.23, z, 2.52, 1.15, 0.23);
      for (let r = -1; r <= 1; r++)
        for (let i = -3; i <= 3; i++)
          block(
            lamp,
            pole + i * 0.333,
            7.23 + r * 0.326,
            z + 0.137,
            0.285,
            0.265,
            0.058,
          );
    }
    for (let j = 0; j < 4; j++) {
      const pole = side * (1.2 + j * 0.62);
      block(steel, pole, 1.53, -10, 0.026, 3.92, 0.033);
      block(
        j % 2 ? tint : ivory,
        pole + 0.24,
        3.02 + j * 0.11,
        -10,
        0.48,
        0.55,
        0.033,
      );
    }
  }
}
