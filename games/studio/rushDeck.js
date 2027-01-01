import * as T from "three";
import { cy, bank } from "./rushRide.js";

// Individual planks curve across each bank. The player rides the same
// cross-section used to place the boards, including the roll-in and runout.
export function boardwalks(scene, cx) {
  const positions = [],
    colors = [],
    uv = [];
  const palette = [0xb48a61, 0x906745, 0x976d49, 0x9e7855, 0xaf815a].map(
    (c) => new T.Color(c),
  );
  const timber = document.createElement("canvas");
  timber.width = 512;
  timber.height = 64;
  const ctx = timber.getContext("2d");
  ctx.fillStyle = "#f3e5ce";
  ctx.fillRect(0, 0, 512, 64);
  let seed = 31;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 380; i++) {
    ctx.fillStyle = random() < 0.5 ? "#13090618" : "#fff8cb40";
    ctx.fillRect(random() * 512, random() * 64, random() * 150, random() * 1.2);
  }
  for (const x of [12, 500, 124, 388])
    for (const y of [12, 52]) {
      ctx.fillStyle = "#271913";
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  ctx.fillStyle = "#381c0d";
  ctx.fillRect(0, 0, 512, 3);
  const map = new T.CanvasTexture(timber);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  for (const [start, end] of [
    [-8, 14],
    [285, 313],
    [907, 934],
  ]) {
    for (let s = start; s < end; s += 0.25) {
      const c = palette[Math.floor(random() * palette.length)];
      function point(x, q) {
        positions.push(cx(q) + x, cy(q) + 0.042 + bank(x, q), -q);
        colors.push(c.r, c.g, c.b);
        uv.push((x + 5) / 10, (q - s) * 4);
      }
      for (let i = -10; i < 10; i++) {
        const a = i / 2,
          b = a + 0.5;
        point(a, s);
        point(b, s);
        point(a, s + 0.25);
        point(a, s + 0.25);
        point(b, s);
        point(b, s + 0.25);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  const mesh = new T.Mesh(
    geo,
    new T.MeshLambertMaterial({ map, vertexColors: true }),
  );
  mesh.receiveShadow = true;
  scene.add(mesh);
}
