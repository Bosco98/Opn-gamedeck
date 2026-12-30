import * as T from "three";
import { kit, group, dark, cream, cos, sin, PI } from "./models.js";
import { path, hill, width, pads, hoop } from "./rules.js";
const palette = {
  gt: [0x395fab, 0xffc183, 0xffdd87, 0x414456, 0xff4d44],
  kart: [0x45b0e7, 0xffefbb, 0xffef54, 0xe29c62, 0xff684b],
  jet: [0x0b0527, 0x951c84, 0xff696f, 0x292242, 0x30f9ff],
  ski: [0x23549a, 0xbeedff, 0xfff9e3, 0xe4f4ff, 0x2383de],
  bike: [0x2e8aa1, 0xffe083, 0xffbf67, 0xaf6b43, 0xffb628],
  deck: [0x675aab, 0xffad94, 0xffe296, 0x79607c, 0xffc27d],
  wall: [0xa23346, 0xffc375, 0xffe19a, 0xb98264, 0xff4c26],
  ink: [0x402779, 0xff7086, 0xffe570, 0x372b5d, 0xffb356],
  court: [0x071232, 0xcc4b75, 0xff9449, 0x613f58, 0xffcc8c],
  isle: [0x0c1b46, 0x6561af, 0xffd8ad, 0x278c83, 0x5bffe7],
};
function sky(scene, id) {
  const [top, bottom, sun] = palette[id];
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 512;
  const ctx = c.getContext("2d"),
    g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, "#" + new T.Color(top).getHexString());
  g.addColorStop(0.72, "#" + new T.Color(bottom).getHexString());
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 512);
  scene.background = new T.CanvasTexture(c);
  scene.background.colorSpace = T.SRGBColorSpace;
  scene.fog = new T.FogExp2(bottom, ["ink", "court", "isle"].includes(id) ? 0.012 : 0.008);
  const daylight = new T.DirectionalLight(sun, 2.1);
  daylight.position.set(-22, 36, -19);
  scene.add(daylight, new T.HemisphereLight(0xfffaff, 0x786790, 1.76));
  const orb = new T.Mesh(
    new T.SphereGeometry(11, 40, 24),
    new T.MeshBasicMaterial({ color: sun, fog: false }),
  );
  scene.add(orb);
  return orb;
}
function tree(k, x, y, z, r, id) {
  const pine = ["ski", "bike", "wall"].includes(id);
  k.drum(0x573737, x, y + 1.28 * r, z, 0.43 * r, 2.55 * r, 0.43 * r);
  if (pine)
    for (let i = 0; i < 3; i++) {
      const w = (3.45 - i * 0.66) * r;
      k.cone(
        i === 2 && id === "ski" ? 0xe2f5ff : i === 0 ? 0x143f42 : 0x24736a,
        x,
        y + (2.55 + i * 1.35) * r,
        z,
        w,
        3.7 * r,
        w,
      );
    }
  else
    for (let i = 0; i < 3; i++)
      k.ball(
        id === "deck"
          ? [0xff729c, 0xffb4b3, 0xff91bb][i]
          : id === "isle"
            ? [0x184465, 0x1a928c, 0x52e7aa][i]
            : [0x337454, 0x95cf43, 0x59ab53][i],
        x + (i - 1) * r,
        y + (i === 1 ? 4 : 3.1) * r,
        z,
        3.4 * r,
        3.21 * r,
        3 * r,
      );
}
function skyline(k, x, z, h, id) {
  k.box(id === "deck" ? 0x9d7594 : 0x262341, x, h * 0.5 - 6, z, 6, h + 12, 6);
  for (let i = 0; i < h; i += 2.6)
    for (let j = -1; j <= 1; j++) {
      if (sin(x * i + j) < -0.15) continue;
      const c = j === 0 ? 0xffbb88 : 0x78dbea;
      k.box(c, x + j * 1.6, i, z + 3.03, 0.85, 0.74, 0.1, 0, 0, 0, true);
      k.box(c, x - Math.sign(x) * 3.03, i, z + j * 1.6, 0.1, 0.74, 0.85, 0, 0, 0, true);
    }
}
function strip(root, id, start, end, l, r, y, color) {
  const pos = [],
    idx = [];
  for (let d = start; d <= end; d += 2) {
    const n = pos.length / 3;
    for (const offset of [l, r]) pos.push(path(d, id) + offset, hill(d, id) + y, -d);
    if (n) idx.push(n - 2, n - 1, n, n, n - 1, n + 1);
  }
  const geom = new T.BufferGeometry();
  geom.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geom.setIndex(idx);
  geom.computeVertexNormals();
  root.add(new T.Mesh(geom, new T.MeshStandardMaterial({ color, flatShading: true })));
}
function landscape(scene, g) {
  const { id, len } = g,
    w = width(id),
    [, , , road, edge] = palette[id];
  const asphalt = id === "gt" || id === "deck" || id === "jet";
  const chunks = [];
  for (let start = -64; start < len + 170; start += 96) {
    const end = start + 96,
      root = group(scene),
      k = kit(root);
    chunks.push({ root, start });
    strip(root, id, start, end, -w, w, 0, road);
    if (!["jet", "wall"].includes(id))
      strip(
        root,
        id,
        start,
        end,
        -110,
        110,
        -0.24,
        id === "ski" ? 0xcaddf4 : id === "gt" ? 0x189cb1 : id === "deck" ? 0x754768 : 0x739043,
      );
    for (const a of [-1, 1]) {
      strip(root, id, start, end, a * w - 0.18, a * w + 0.18, 0.03, edge);
      for (let s = start; s < end; s += 4) {
        const x = path(s, id),
          y = hill(s, id),
          z = -s;
        const yaw = -Math.atan((path(s + 2, id) - path(s - 2, id)) / 4),
          run = 4 / cos(yaw) + 0.1;
        const h = hill(s + 2, id) - hill(s - 2, id);
        if (id === "wall") {
          k.box(0x724441, x + a * w, y - 5, z, 0.55, 11, run, h / run, yaw);
          k.box(0xaf6150, x + a * w, y + 0.79, z, 0.7, 0.75, 1.68, 0, yaw);
          k.box(0x4a2833, x, y - 9, z, w * 2, 17.94, run, h / run, yaw);
          if (s % 56 === 0) {
            k.box(0x85382c, x + a * (w + 2), y + 1, z, 4, 6, 5);
            k.cone(0x293041, x + a * (w + 2), y + 5, z, 8, 3.6, 8);
            k.ball(0xff8637, x + a * (w - 0.7), y + 2, z, 0.92, 1.43, 0.92, 0, 0, 0, true);
          }
        } else if (asphalt || id === "kart") {
          k.box(
            s % 8 ? edge : cream,
            x + a * w,
            y + 0.34,
            z,
            0.4,
            0.58,
            run,
            h / run,
            yaw,
            0,
            id === "jet",
          );
          if (s % 12 === 0 && id !== "kart")
            k.box(cream, x + a * w * 0.5, y + 0.05, z, 0.13, 0.05, 3, h / run, yaw);
        }
        const v = (sin(s * 765.32 + a * 16) + 1) * 0.5;
        if (s % 8 === 0) {
          const tx = x + a * (w + 2.5 + v * 7);
          if (id === "jet" || id === "deck" || (id === "gt" && a < 0))
            skyline(k, x + a * (w + 13 + v * 10), z, 6 + v * 18, id);
          if (id === "gt" && a > 0) {
            k.drum(dark, x + w + 0.5, y + 2, z, 0.13, 4, 0.13);
            k.box(cream, x + w + 0.5, y + 4, z, 0.58, 0.47, 0.58, 0, 0, 0, true);
            if (s % 32 === 0) {
              k.ball(cream, tx + 10, y, z, 2, 1, 6);
              k.cone(cream, tx + 10, y + 2, z, 2, 5, 1);
            }
          }
          if (!["jet", "wall", "gt"].includes(id)) tree(k, tx, y - 0.4, z, 0.74 + v * 1.3, id);
          if (id === "kart") k.ball(0xff5556, tx, y + 4, z + 1.6, 1);
          if (id === "jet" && s % 32 === 0)
            k.box(edge, x + a * w, y + 3, z, 0.26, 6, 0.3, 0, 0, a * 0.28, true);
          if (id === "ski" || id === "bike")
            k.ball(id === "ski" ? 0x849dbe : 0x506150, tx, y, z + 2, 3 * v + 1, 2 * v + 1, 3);
        }
        if (s % 24 === 0) {
          const xx = x + a * (40 + v * 41),
            size = 20 + v * 48;
          k.cone(
            id === "ski" ? 0x7193c3 : id === "wall" ? 0x814356 : 0x345068,
            xx,
            -6,
            z,
            size,
            size,
            size,
          );
          if (id === "ski")
            k.cone(cream, xx, size * 0.35 - 6, z, size * 0.32, size * 0.32, size * 0.32);
        }
        if (s % 16 === 0 && ["kart", "bike", "ski"].includes(id)) {
          k.drum(dark, x + w * a, y + 1, z, 0.13, 2, 0.13);
          k.box(edge, x + (w + 0.64) * a, y + 1.8, z, 1.42, 0.68, 0.11);
        }
      }
    }
    for (const o of g.objects.filter((o) => o.s >= start && o.s < end)) {
      const x = path(o.s, id) + o.x,
        y = hill(o.s, id),
        z = -o.s;
      if (o.kind === "gate")
        for (const a of [-1, 1]) {
          k.drum(0xff233b, x + a * 2.7, y + 1.5, z, 0.16, 3, 0.16);
          k.box(0xff2441, x + a * 3.4, y + 2.55, z, 1.5, 0.95, 0.1);
        }
      else if (o.kind === "beam") k.box(0xff1748, x, y + 1, z, 5.4, 2, 0.32, 0, 0, 0, true);
      else if (o.kind === "gap") {
        k.box(0x211323, x, y + 0.1, z, w * 2 - 0.2, 0.19, 2);
        for (const side of [-1, 1])
          for (let j = 0; j < 3; j++)
            k.box(
              0xffb737,
              x + side * 0.95,
              hill(o.s - 3 - j * 2, id) + 0.09,
              z + 3 + j * 2,
              2.36,
              0.06,
              0.39,
              0,
              -side * 0.5,
              0,
              true,
            );
      } else if (o.kind === "ramp" || o.kind === "apex") {
        for (let i = 0; i < 4; i++)
          k.box(
            i % 2 ? 0xff9c18 : cream,
            x,
            y + 0.09 + i * (o.kind === "ramp" ? 0.18 : 0),
            z + 3 - i,
            5,
            0.15,
            1.02,
          );
      } else if (o.kind === "rail") {
        for (let i = 0; i < 20; i++) {
          const sx = path(o.s + i, id) + o.x,
            sy = hill(o.s + i, id);
          k.box(
            0xe14aff,
            sx,
            sy + 0.8,
            z - i,
            0.38,
            0.16,
            1.42,
            0,
            -Math.atan(path(o.s + i + 1, id) - path(o.s + i, id)),
            0,
            true,
          );
          if (i % 4 === 0) k.box(dark, sx, sy + 0.4, z - i, 0.17, 0.8, 0.17);
        }
      } else if (o.kind === "crate") {
        k.box(0xff9a12, x, y + 1.23, z, 1.75, 1.75, 1.75, 0.2, 0.4);
        k.box(cream, x, y + 1.23, z, 0.38, 1.83, 1.83, 0.2, 0.4);
      } else {
        if (o.kind === "lantern") {
          k.ball(0xff6925, x, y + 1.46, z, 1.48, 1.88, 1.48, 0, 0, 0, true);
          for (const dy of [-0.8, 0.8]) k.drum(dark, x, y + 1.46 + dy, z, 1, 0.24, 1);
          k.drum(0xffc742, x, y + 1.46, z, 1.53, 0.41, 1.53, 0, 0, 0, true);
          continue;
        }
        const size = o.kind === "ring" ? 5 : 1.86;
        k.ring(0xffdf45, x, y + size * 0.52, z, size, size, size, 0, 0, 0, true);
      }
    }
    for (const s of [len])
      if (s >= start && s < end) {
        const x = path(s, id),
          y = hill(s, id);
        for (const a of [-1, 1]) k.box(dark, x + w * a, y + 2.7, -s, 0.55, 5.6, 0.55);
        for (let i = 0; i < 20; i++)
          for (let j = 0; j < 2; j++)
            k.box(
              (i + j) % 2 ? dark : cream,
              x - w + (w * (i + 0.5)) / 10,
              y + 5.28 + j * 0.63,
              -s,
              w * 0.101,
              0.65,
              0.52,
            );
      }
    k.bake();
  }
  return (s) => {
    for (const c of chunks) c.root.visible = c.start > s - 130 && c.start < s + 175;
  };
}
function arena(scene, id) {
  const k = kit(scene);
  if (id === "isle") {
    k.box(0x145887, 0, -1.9, 0, 120, 0.45, 120);
    for (let i = 0; i < 350; i++)
      k.box(
        0x32bcbe,
        30 * sin(35 * i),
        -1.64,
        26 * cos(111 * i),
        0.3 + Math.abs(cos(i * 4)),
        0.02,
        0.1,
      );
    for (const { x, z, y, r } of pads) {
      k.drum(0x263851, x, y - 2, z, 2 * r, 3.9, 2 * r);
      k.drum(0x398074, x, y - 0.15, z, 2 * r, 0.3, 2 * r);
      if (x) tree(k, x + Math.sign(x) * r * 0.56, y, z + 0.9, 0.81, "isle");
      for (let j = 0; j < 15; j++)
        k.ball(
          j % 2 ? 0xffbb58 : 0x89ffe1,
          x + r * 0.82 * sin(j),
          y + 0.2,
          z + r * 0.82 * cos(j),
          0.17,
          0.34,
          0.17,
          0,
          0,
          0,
          true,
        );
    }
    tree(k, 0, 0, -1, 1.18, "deck");
    k.ring(0xffb342, 0, 0.05, 0, 4, 4, 4, PI / 2, 0, 0, true);
    for (let j = 0; j < 36; j++) k.cone(0x283567, 33 * cos(j), 0, 33 * sin(j), 8, 10 + sin(j) * 6, 9);
  } else {
    k.box(dark, 0, -1, 0, 19.4, 1.9, 12.6);
    for (let i = 0; i < 36; i++)
      skyline(k, 24 * sin(i * 2.37), 22 * cos(i * 2.37) - 5, 3 + 6 * (1 + sin(i * 3)), id);
    for (const a of [-1, 1]) {
      k.box(cream, 0, 0.06, a * 5.43, 17.96, 0.06, 0.09);
      k.box(cream, a * 8.92, 0.06, 0, 0.09, 0.06, 10.94);
      for (let i = -9; i <= 9; i++)
        k.box(i % 2 ? 0xe54c71 : 0x45cbff, i, 0.22, a * 5.96, 0.88, 0.34, 0.29, 0, 0, 0, true);
    }
    if (id === "court") {
      for (let j = 0; j < 44; j++)
        k.box(j % 2 ? 0xa56040 : 0xb9734e, 0, 0, -5.375 + j * 0.25, 18, 0.1, 0.25);
      k.box(cream, 0, 0.071, 0, 0.1, 0.04, 11);
      for (let j = 0; j < 64; j++)
        k.box(
          cream,
          1.54 * sin((j * PI) / 32),
          0.08,
          1.54 * cos((j * PI) / 32),
          0.11,
          0.04,
          0.18,
          0,
          (j * PI) / 32 + PI / 2,
        );
      for (const a of [-1, 1]) {
        const x = -a * hoop(0).x;
        k.box(a === 1 ? 0x197f9b : 0xbe405e, x + a, 0.065, 0, 4.6, 0.025, 3.72);
        for (let j = -30; j <= 30; j++)
          k.box(
            cream,
            x + a * 5 * cos((j * PI) / 60),
            0.09,
            5 * sin((j * PI) / 60),
            0.1,
            0.04,
            0.33,
            0,
            (-a * j * PI) / 60,
          );
        k.box(dark, x - a * 1.7, 1.7, 0, 0.24, 3.4, 0.28);
        k.box(cream, x - a * 0.81, 3.24, 0, 0.16, 1.51, 2.25);
        k.ring(0xff4925, x, 2.84, 0, 1.36, 1.36, 1.36, PI / 2);
        for (let j = 0; j < 12; j++)
          k.box(cream, x + 0.48 * cos((j * PI) / 6), 2.49, 0.48 * sin((j * PI) / 6), 0.04, 0.65, 0.04);
      }
    }
  }
  k.bake();
}
export function build(scene, g) {
  const sun = sky(scene, g.id);
  if (!g.road) arena(scene, g.id);
  const show = g.road ? landscape(scene, g) : null;
  return (s, x, y) => {
    sun.position.set(x + 34, y + 26, -s - 139);
    show?.(s);
  };
}
