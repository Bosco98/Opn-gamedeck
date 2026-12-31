import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";

function paint(w, h, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d"));
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = T.RepeatWrapping;
  return map;
}

// Paint the distant coast once. Each 652 pixels spans a radian.
function panorama(rand, sky, wet) {
  return paint(4096, 1536, (c) => {
    const sun = 2220,
      y = 717;
    const grad = c.createLinearGradient(0, 300, 0, 805);
    const colors =
      sky || wet
        ? ["#293c9b", "#339dec", "#83e8ff", "#fff4dd", "#ffa4ac"]
        : ["#363793", "#6e79c6", "#fc96a0", "#ffc583", "#fff7bd"];
    colors.forEach((color, i) =>
      grad.addColorStop([0, 0.45, 0.74, 0.9, 1][i], color),
    );
    c.fillStyle = grad;
    c.fillRect(0, 0, 4096, 1536);
    function glow(radius, color) {
      const g = c.createRadialGradient(sun, y, 0, sun, y, radius);
      g.addColorStop(0, color);
      g.addColorStop(1, "#ffce6700");
      c.fillStyle = g;
      c.fillRect(sun - radius, y - radius, 2 * radius, 2 * radius);
    }
    glow(335, "#ffffab");
    function oval(x, y, w, h, col) {
      c.fillStyle = col;
      c.beginPath();
      c.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
      c.fill();
    }
    function cloud(x, y, r) {
      const puffs = [];
      for (let i = -6; i <= 6; i++) {
        const h = r * (0.12 + (0.25 + rand() * 0.65) * (1 - Math.abs(i) / 7));
        puffs.push([x + i * r * 0.45, y - h * 0.43, h * 1.35, h]);
      }
      for (const [dx, dy, w, h] of puffs) oval(dx, dy, w, h, "#fffad6");
      for (const [dx, dy, w, h] of puffs)
        oval(
          dx,
          dy + h * 0.15,
          w,
          h * 0.91,
          sky || wet ? "#fffaff" : "#ffdaae",
        );
      for (const [dx, dy, w, h] of puffs)
        oval(
          dx,
          dy + h * 0.52,
          w,
          h * 0.76,
          sky || wet ? "#cfeaff" : "#e897a5",
        );
      for (let j = 0; j < 14; j++)
        oval(
          x + (rand() - 0.5) * r * 7,
          y + rand() * r * 0.72,
          r * rand() * 1.7,
          r * 0.04,
          "#ffe9bd",
        );
    }
    for (let i = 0; i < 58; i++) {
      const x = rand() * 4096,
        h = 370 + rand() * 374;
      if (Math.abs(x - sun) > 235 || h < 605) cloud(x, h, 10 + rand() * 55);
    }
    cloud(1930, 682, 51);
    cloud(2490, 664, 74);
    glow(128, "#ffff9f");
    oval(sun, y, 35, 35, "#ffffe8");
    const sea = c.createLinearGradient(0, 800, 0, 1140);
    sea.addColorStop(0, sky ? "#ffdcdc" : wet ? "#95f9ff" : "#ffa994");
    sea.addColorStop(0.32, sky ? "#a2c7ff" : wet ? "#3fb5ed" : "#717abc");
    sea.addColorStop(1, sky ? "#414aab" : "#174d80");
    c.fillStyle = sea;
    c.fillRect(0, 800, 4096, 736);
    if (sky) {
      for (let i = 0; i < 100; i++)
        cloud(rand() * 4096, 870 + rand() * 300, 25 + rand() * 82);
      return;
    }
    for (let i = 0; i < 12000; i++) {
      const x = rand() * 4096,
        h = rand() ** 2 * 380;
      const lit = Math.abs(x - sun) < (rand() ** 3 + 0.1) * (98 + h * 0.67);
      oval(
        x,
        h + 801,
        (4 + h * 0.14) * rand(),
        0.4 + h * 0.004,
        lit ? "#fff5a4" : rand() < 0.6 ? "#ffdada65" : "#215f9633",
      );
    }
    if (wet) headlands(c, rand);
    else
      for (let i = 0; i < 30; i++) {
        const x = rand() * 4096,
          w = 40 + rand() * 200,
          base = 801 + rand() * 43;
        if (Math.abs(x - sun) < w + 43) continue;
        c.fillStyle = base < 820 ? "#b17ca1" : "#716695";
        c.beginPath();
        for (let j = -1; j <= 1; j += 0.01) {
          const k = x + j * w;
          c.lineTo(
            k,
            base -
              (1 - j * j) *
                w *
                (0.18 +
                  0.08 * Math.cos(k * 0.051) +
                  0.023 * Math.sin(k * 0.24) +
                  rand() * 0.02),
          );
        }
        c.fill();
        oval(x, base, w, 1.5, "#ffd1ab");
      }
    for (let i = 0; i < 22; i++) {
      const x = rand() * 4096,
        h = 847 + rand() * 100;
      c.fillStyle = "#fff8df";
      c.beginPath();
      c.moveTo(x, h);
      c.lineTo(x + 11, h);
      c.lineTo(x, h - 27);
      c.fill();
      oval(x + 3, h + 3, 12, 2, "#392f68");
      oval(x + 7, h + 6, 21, 0.8, "#ffdfa4");
    }
  });
}

function pavement(rand, sky, wet) {
  const map = paint(512, 1024, (c) => {
    c.fillStyle = sky ? "#485587" : wet ? "#292e45" : "#525069";
    c.fillRect(0, 0, 512, 1024);
    for (let i = 0; i < 85000; i++) {
      c.fillStyle = rand() < 0.5 ? "#17193233" : "#ffddd92b";
      c.fillRect(rand() * 512, rand() * 1024, rand() * 3, rand() * 4);
    }
    for (let i = 0; i < 440; i++) {
      c.fillStyle = rand() < 0.5 ? "#19173713" : "#ffd1c610";
      c.fillRect(rand() * 512, rand() * 1024, rand() * 4, rand() * 210);
    }
    for (const x of [0, 492]) {
      c.fillStyle = "#312d4f";
      c.fillRect(x, 0, 20, 1024);
      c.fillStyle = "#fff6e2";
      c.fillRect(x === 0 ? 12 : 492, 0, 8, 1024);
      for (let i = 0; i < 16; i++) {
        c.fillStyle = i % 2 ? "#ff6650" : "#fbdec1";
        c.fillRect(x === 0 ? 0 : 504, i * 64, 8, 64);
      }
    }
    c.fillStyle = sky ? "#95fcfc" : "#ffc669";
    for (let i = 0; i < 4; i++) c.fillRect(252, i * 256, 8, 116);
  });
  map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

export function sunsetWorld(
  scene,
  { cx, cy, length, width, sky, wet = false },
) {
  let seed = 79415;
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const fogColor = sky || wet ? 0xc6e6ff : 0xffc3a1;
  scene.background = new T.Color(fogColor);
  scene.fog = new T.Fog(fogColor, 42, 244);
  scene.add(
    new T.HemisphereLight(sky || wet ? 0xecfaff : 0xffeeef, 0xab97c4, 1.95),
  );
  const sun = new T.DirectionalLight(sky || wet ? 0xfffcdf : 0xffd399, 2.35);
  sun.position.set(8, 6, -4);
  scene.add(sun);
  const globe = new T.SphereGeometry(450, 96, 48, Math.PI / 2);
  // Sphere UVs span the whole sky. Stretch the central band vertically
  // to preserve the solar disc's aspect ratio.
  const uv = globe.attributes.uv;
  for (let i = 0; i < uv.count; i++)
    uv.setY(i, (wet ? 0.445 : 0.5) + ((uv.getY(i) - 0.5) * 2048) / 1536);
  const dome = new T.Mesh(
    globe,
    new T.MeshBasicMaterial({
      map: panorama(rand, sky, wet),
      side: T.BackSide,
      fog: false,
      depthWrite: false,
    }),
  );
  dome.scale.x = -1;
  dome.renderOrder = -100;
  scene.add(dome);

  function ribbon(left, right, material) {
    const vertices = [],
      indices = [],
      uv = [];
    for (let s = -50; s <= length + 180; s++) {
      const i = vertices.length / 3;
      for (const [x, y] of [left, right])
        vertices.push(cx(s) + x, cy(s) + y, -s);
      uv.push(0, s / 22, 1, s / 22);
      if (i) indices.push(i - 2, i - 1, i, i, i - 1, i + 1);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    scene.add(new T.Mesh(g, material));
  }
  ribbon(
    [-width, 0],
    [width, 0],
    new T.MeshBasicMaterial({ map: pavement(rand, sky, wet) }),
  );
  const updateWater = wet ? reflections(scene, cx, cy, width, rand) : null;
  const stone = new T.MeshLambertMaterial({
    color: 0x695673,
    side: T.DoubleSide,
  });
  for (const side of [-1, 1])
    ribbon([side * width, 0], [side * width, -1], stone);
  if (!sky)
    ribbon(
      [-65, 12],
      [-width - 1, -1.8],
      new T.MeshLambertMaterial({ color: 0x456653 }),
    );

  const card = new T.PlaneGeometry();
  const canopy = wet ? foliage(rand, false) : null;
  const grass = wet ? foliage(rand, true) : null;
  if (wet) {
    const turf = paint(256, 1024, (c) => {
      c.fillStyle = "#648d2e";
      c.fillRect(0, 0, 256, 1024);
      for (let i = 0; i < 28000; i++) {
        c.fillStyle = rand() > 0.5 ? "#d2e34d6b" : "#24461c6b";
        c.fillRect(rand() * 256, rand() * 1024, 1 + rand() * 3, 1 + rand() * 9);
      }
    });
    turf.wrapT = T.RepeatWrapping;
    const verge = new T.MeshBasicMaterial({ map: turf, side: T.DoubleSide });
    ribbon([-width - 8, 2.3], [-width, -0.05], verge);
    ribbon([width, -0.05], [width + 5, -0.7], verge);
  }
  const cube = new T.BoxGeometry(),
    crown = new T.IcosahedronGeometry(1, 0);
  const matte = new T.MeshLambertMaterial({ flatShading: true });
  const obj = new T.Object3D();
  const sections = [],
    balloons = [];
  const envelope = sky ? balloonEnvelope() : null;
  const balloonPaint = new T.MeshLambertMaterial({
    vertexColors: true,
    flatShading: true,
  });
  for (let start = -48; start < length + 164; start += 96) {
    const group = new T.Group();
    sections.push({ start, group });
    scene.add(group);
    const boxes = [],
      leaves = [],
      meadow = [];
    function add(x, y, z, w, h, d, color, roll = 0, yaw = 0, batch = boxes) {
      obj.position.set(x, y, z);
      obj.rotation.set(0, yaw, roll);
      obj.scale.set(w, h, d);
      obj.updateMatrix();
      batch.push([obj.matrix.clone(), color]);
    }
    const rail = 0xfff4da,
      iron = 0x41364c;
    for (let s = start; s < start + 96; s += 6) {
      for (const side of [-1, 1]) {
        const x = cx(s) + side * (width + 0.29),
          y = cy(s);
        add(x, y - 0.09, -s, 0.14, 1.78, 0.14, rail);
        add(x, y + 0.66, -s, 0.17, 0.18, 0.17, sky ? 0x5bffff : 0xfc4923);
      }
      const bend = cx(s + 10) + cx(s - 10) - 2 * cx(s);
      if (Math.abs(bend) > 0.71 && s % 12 === 0) {
        const side = Math.sign(bend),
          x = cx(s) - side * (width + 0.69),
          y = cy(s);
        add(x, y + 0.77, -s, 0.1, 2, 0.1, iron);
        add(x, y + 1.68, -s, 1.14, 1.2, 0.12, 0xffb51b);
        for (const sign of [-1, 1])
          add(
            x,
            y + 1.68 + sign * 0.2,
            -s + 0.08,
            0.68,
            0.22,
            0.05,
            iron,
            -side * sign * 0.73,
          );
      }
    }
    function tree(s, side, distance, size) {
      const x = cx(s) + side * distance,
        y = cy(s) + size * 0.67 - 1.5;
      add(
        x,
        y - size * 1.8,
        -s,
        0.19 * size,
        size * 3.7,
        0.21 * size,
        0x603f43,
      );
      if (wet) {
        for (let i = 0; i < 5; i++) {
          const a = i * 2.4;
          add(
            x + size * 0.59 * Math.cos(a),
            y + i * size * 0.3,
            -s + size * 0.59 * Math.sin(a),
            size * 2.19,
            size * 2.25,
            1,
            i < 2 ? 0xaac9bf : 0xffffff,
            (rand() - 0.5) * 0.6,
            -side * (0.25 + rand() * 0.8),
            leaves,
          );
        }
        return;
      }
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4;
        const color = [
          0x185a55, 0x216452, 0x38773b, 0x69a33f, 0x95b940, 0xcbcf45, 0xa8c649,
        ][i];
        add(
          x + size * 0.51 * Math.cos(a),
          y + i * size * 0.21,
          -s + size * 0.52 * Math.sin(a),
          0.82 * size,
          0.73 * size,
          0.83 * size,
          color,
          a,
          a,
          leaves,
        );
      }
    }
    if (sky) {
      for (let i = 0; i < 2; i++) {
        const s = start + 21 + 48 * i;
        const balloon = new T.Group();
        const bag = new T.Mesh(envelope, balloonPaint);
        bag.rotation.y = rand() * Math.PI;
        balloon.add(bag);
        const basket = new T.Mesh(
          cube,
          new T.MeshLambertMaterial({ color: 0x994127 }),
        );
        basket.scale.set(1.65, 1.1, 1.65);
        basket.position.y = -7;
        balloon.add(basket);
        for (const side of [-1, 1]) {
          const rope = new T.Mesh(cube, matte);
          rope.position.set(side * 0.72, -5.6, 0);
          rope.scale.set(0.08, 2, 0.08);
          balloon.add(rope);
        }
        const y = cy(s) + rand() * 25 - 8;
        balloon.position.set(
          cx(s) + (i === 0 ? 1 : -1) * (19 + rand() * 32),
          y,
          -s,
        );
        balloon.scale.setScalar(0.7 + rand() * 1.05);
        group.add(balloon);
        balloons.push({ balloon, y, s });
      }
    } else {
      const cable = [];
      for (let s = start; s < start + 96; s += 24) {
        const x = cx(s) + width + 1.48,
          y = cy(s);
        add(x, y + 3.18, -s, 0.21, 8.64, 0.21, 0x634651);
        if (wet)
          for (let j = 0; j < 5; j++)
            add(
              x,
              y + 0.8 + j * 0.19,
              -s,
              0.24,
              0.19,
              0.24,
              j % 2 ? 0x2b2948 : 0xffb132,
            );
        add(x, y + 7, -s, 2.45, 0.14, 0.14, iron);
        add(x, y + 5.92, -s, 0.65, 0.93, 0.65, 0x657285);
        for (const offset of [-1, 0, 1]) {
          add(x + offset, y + 7.23, -s, 0.14, 0.4, 0.14, rail);
          const point = (u) => [
            T.MathUtils.lerp(cx(s), cx(s + 24), u) + width + 1.48 + offset,
            T.MathUtils.lerp(y, cy(s + 24), u) +
              7.42 -
              (3 + offset) * u * (1 - u),
            -s - u * 24,
          ];
          for (let j = 0; j < 8; j++)
            cable.push(...point(j / 8), ...point((j + 1) / 8));
        }
      }
      const wires = new T.BufferGeometry();
      wires.setAttribute("position", new T.Float32BufferAttribute(cable, 3));
      group.add(
        new T.LineSegments(wires, new T.LineBasicMaterial({ color: iron })),
      );
      if (wet) {
        for (let s = start; s < start + 96; s += 0.75) {
          for (const side of [-1, 1]) {
            const x = cx(s) + side * (width + 0.86),
              y = cy(s);
            add(
              x,
              y + (side === 1 ? 0.08 : 0.43),
              -s,
              1.9,
              0.72 + rand() * 0.88,
              1,
              rand() > 0.5 ? 0xfff8c4 : 0xd3f797,
              0,
              -side * (0.65 + rand()),
              meadow,
            );
            if (side === -1) {
              add(
                x - 1.9,
                y + 0.98,
                -s,
                2.7,
                1.13 + rand(),
                1,
                0xd3f797,
                0,
                0.7 + rand(),
                meadow,
              );
            }
            if (rand() < 0.56) {
              const size = 1.7 + rand() * 2.2;
              add(
                x + side * 1.41,
                y + (side === 1 ? -0.23 : 0.87),
                -s,
                size,
                size * 0.83,
                1,
                rand() > 0.5 ? 0xedffe0 : 0xbdefbb,
                0,
                -side * (0.3 + rand()),
                leaves,
              );
            }
          }
        }
      } else
        for (let s = start; s < start + 96; s += 2) {
          for (const side of [-1, 1]) {
            const x = cx(s) + side * (width + 1.67),
              y = cy(s) - 0.52;
            add(
              x,
              y,
              -s,
              1.43,
              0.63 + rand() * 0.8,
              1.73,
              0x397235,
              0,
              rand(),
              leaves,
            );
            for (let j = 0; j < 4; j++) {
              add(
                x + rand() - 0.5,
                y + 0.64 + rand() * 0.32,
                -s + rand() * 2,
                0.57,
                0.38,
                0.58,
                j === 0 ? 0xffbb57 : rand() > 0.5 ? 0x8eaf27 : 0x62a62f,
                rand(),
                rand(),
                leaves,
              );
            }
          }
        }
      for (let s = start; s < start + 96; s += 12) {
        if (wet && s % 48 !== 36) {
          tree(s, -1, width + 7, 3 + rand() * 2);
          tree(s + 4, -1, width + 16, 6 + rand() * 4);
          if (rand() < 0.24) tree(s + 6, 1, width + 6, 2 + rand());
          continue;
        }
        const x = cx(s) - width - 9,
          y = cy(s),
          h = 5 + Math.floor(rand() * 4) * 3;
        const roof = [0x3d6680, 0xc7513c, 0x414970, 0x1f806d][
          Math.floor(rand() * 4)
        ];
        const wall = [0xffdea8, 0xffb291, 0xaececd, 0xffefd0][
          Math.floor(rand() * 4)
        ];
        add(x, y + h / 2 - 2, -s, 7, h + 4, 8.6, wall);
        for (const sign of [-1, 1])
          add(
            x + sign * 1.91,
            y + h + 0.62,
            -s,
            4.42,
            0.27,
            9.4,
            roof,
            -sign * 0.34,
          );
        add(x, y + h + 0.32, -s, 4, 1, 8.6, wall);
        add(x - 2, y + h + 1, -s - 2, 0.7, 2, 0.8, wall);
        for (let floor = 1.8; floor < h; floor += 3) {
          for (const z of [-2.45, 0, 2.45]) {
            add(x + 3.52, y + floor, -s + z, 0.11, 1.72, 1.68, rail);
            add(
              x + 3.61,
              y + floor,
              -s + z,
              0.1,
              1.46,
              1.46,
              rand() < 0.26 ? 0xffb441 : 0x344567,
            );
            add(x + 3.7, y + floor, -s + z, 0.06, 1.46, 0.07, rail);
            add(x + z, y + floor, -s + 4.3, 1.46, 1.64, 0.16, rail);
            add(x + z, y + floor, -s + 4.4, 1.31, 1.45, 0.1, 0x344567);
            add(x + z, y + floor, -s + 4.48, 0.08, 1.45, 0.08, rail);
            add(x + z, y + floor + 0.84, -s + 4.48, 1.84, 0.14, 0.63, roof);
          }
          add(x + 3.9, y + floor - 0.91, -s, 1, 0.18, 8, roof);
          add(x + 4.3, y + floor - 0.11, -s, 0.08, 0.08, 8, iron);
          for (let j = -4; j <= 4; j++)
            add(x + 4.3, y + floor - 0.5, -s + j, 0.055, 0.8, 0.055, iron);
        }
        tree(s + 5, -1, width + 3.7, 1.65 + rand() * 1.17);
        if (rand() < 0.26) tree(s, 1, width + 4.8, 1.6 + rand() * 1.7);
        for (let j = 0; j < 3; j++)
          tree(s + 4 * j, -1, width + 18 + rand() * 15, 5 + rand() * 6);
      }
    }
    for (const [batch, geometry, material] of [
      [boxes, cube, matte],
      [leaves, wet ? card : crown, wet ? canopy : matte],
      [meadow, card, grass],
    ]) {
      if (!batch.length) continue;
      const mesh = new T.InstancedMesh(geometry, material, batch.length);
      batch.forEach(([matrix, color], i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, new T.Color(color));
      });
      group.add(mesh);
    }
  }
  if (!sky) {
    const tower = new T.Group();
    tower.position.set(cx(length) + 18, cy(length) - 3, -length);
    scene.add(tower);
    for (let i = 0; i < 7; i++) {
      const radius = 3.7 - 0.26 * i;
      const part = new T.Mesh(
        new T.CylinderGeometry(radius - 0.26, radius, 3.5, 16),
        new T.MeshLambertMaterial({ color: i % 2 ? 0xce362d : 0xfff1d2 }),
      );
      part.position.y = i * 3.5;
      tower.add(part);
    }
    for (const [y, top, base, height, color] of [
      [23, 3, 3, 0.55, 0x2e3b57],
      [24.7, 1.86, 1.86, 3, 0xffee83],
      [27, 0.1, 2.8, 2, 0xc73730],
    ]) {
      const part = new T.Mesh(
        new T.CylinderGeometry(top, base, height, 16),
        new T.MeshBasicMaterial({ color }),
      );
      part.position.y = y;
      tower.add(part);
    }
  }
  return function update(t, s) {
    for (const b of balloons) {
      b.balloon.position.y = b.y + 1.5 * Math.sin(t * 0.65 + b.s);
      b.balloon.rotation.y = t * 0.09;
    }
    updateWater?.(s);
    dome.position.set(cx(s), cy(s) + 3, -s);
    for (const { start, group } of sections)
      group.visible = start < s + 245 && start > s - 120;
  };
}

// The mirror's local XY plane tracks the tangent at the rider. Warp its
// outline back onto the road so reflections fade out before the next crest.
function reflections(scene, cx, cy, width, rand) {
  const mask = paint(256, 512, (c) => {
    c.fillStyle = "#343434";
    c.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 29; i++) {
      const x = rand() * 256,
        y = rand() * 512,
        r = 8 + rand() * 26;
      for (let j = 0; j < 16; j++) {
        c.fillStyle = "#e2e2e2";
        c.beginPath();
        c.ellipse(
          x + (rand() - 0.5) * r * 2,
          y + (rand() - 0.5) * r,
          r * 0.66,
          r * 0.35,
          0,
          0,
          Math.PI * 2,
        );
        c.fill();
      }
    }
    for (let i = 0; i < 27000; i++) {
      c.fillStyle = "#14142131";
      c.fillRect(rand() * 256, rand() * 512, rand() * 6, 1);
    }
  });
  mask.wrapT = T.RepeatWrapping;
  const strip = new T.PlaneGeometry(1, 1, 1, 54);
  const mirror = new Reflector(strip, {
    textureWidth: 384,
    textureHeight: 216,
    multisample: 0,
    shader: {
      uniforms: {
        ...Reflector.ReflectorShader.uniforms,
        mask: { value: null },
      },
      vertexShader: `
      uniform mat4 textureMatrix;
      varying vec4 vMirror;
      varying vec2 vMask;
      void main() {
        vMask=uv;
        vMirror=textureMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform sampler2D mask;
      varying vec4 vMirror;
      varying vec2 vMask;
      void main(){
        float wet=texture2D(mask,vMask).r;
        vec2 p=vMirror.xy/vMirror.w;
        p.y+=.009*(wet-.4);
        float amount=(.20+.65*wet)*(1.-smoothstep(14.,45.,vMirror.w));
        gl_FragColor=vec4(texture2D(tDiffuse,p).rgb,amount);
        #include <colorspace_fragment>
      }`,
    },
  });
  mirror.material.uniforms.mask.value = mask;
  mirror.material.transparent = true;
  mirror.material.depthWrite = false;
  mirror.material.side = T.DoubleSide;
  mirror.material.forceSinglePass = true;
  mirror.frustumCulled = false;
  scene.add(mirror);
  const v = new T.Vector3();
  return (s) => {
    const grade = (cy(s + 4) - cy(s - 4)) / 8;
    mirror.position.set(cx(s), cy(s), -s);
    mirror.rotation.x = -Math.PI / 2 + Math.atan(grade);
    mirror.updateMatrixWorld();
    const inverse = mirror.matrixWorld.clone().invert();
    const { position, uv } = strip.attributes;
    for (let i = 0; i <= 54; i++) {
      const z = Math.floor(s) + 44 - i;
      for (let j = 0; j < 2; j++) {
        v.set(
          cx(z) + (2 * j - 1) * (width - 0.45),
          cy(z) + 0.009,
          -z,
        ).applyMatrix4(inverse);
        position.setXYZ(2 * i + j, v.x, v.y, v.z);
        uv.setXY(2 * i + j, j, z / 22);
      }
    }
    position.needsUpdate = uv.needsUpdate = true;
  };
}

// Alternating stitched gores follow the envelope from throat to crown.
function balloonEnvelope() {
  const profile = [
    [0.8, -4.65],
    [1, -4.3],
    [2.4, -2.65],
    [3.4, -0.5],
    [3.6, 1],
    [3.22, 2.5],
    [2.3, 3.65],
    [1, 4.3],
    [0.01, 4.4],
  ].map(([r, y]) => new T.Vector2(r, y));
  const bag = new T.LatheGeometry(profile, 24).toNonIndexed();
  const colors = [];
  for (let i = 0; i < 24; i++) {
    for (let j = 0; j < profile.length - 1; j++) {
      const color = new T.Color(
        j === 1 || j === 6
          ? 0xffb32b
          : [0xec3b42, 0xfff2c9, 0x14689e, 0xfff2c9][i % 4],
      );
      for (let k = 0; k < 6; k++) colors.push(...color.toArray());
    }
  }
  bag.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  return bag;
}

// Paint clumps at leaf scale once, then scatter cutouts in depth. This keeps
// the ragged outlines and clusters of sunlit leaves even in the mirror.
function foliage(rand, meadow) {
  const map = paint(512, 512, (c) => {
    if (meadow) {
      for (let i = 0; i < 2500; i++) {
        const x = rand() * 512,
          y = 260 + i / 10;
        const tip = x + rand() * 105 - 40,
          top = y - 45 - rand() * 175;
        c.fillStyle = [
          "#316135",
          "#569333",
          "#8ac446",
          "#c6db48",
          "#669f28",
          "#b3d969",
        ][Math.floor(rand() * 6)];
        c.beginPath();
        c.moveTo(x - 5, y);
        c.quadraticCurveTo(x + 2, y - 57, tip, top);
        c.quadraticCurveTo(x + 6, y - 36, x + 4, y);
        c.fill();
      }
      for (let i = 0; i < 28; i++) {
        const x = rand() * 512,
          y = rand() * 174 + 73;
        c.strokeStyle = "#537524";
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x - 13, y + 180);
        c.stroke();
        c.fillStyle = rand() < 0.5 ? "#fffef0" : "#ffacdc";
        for (let j = 0; j < 6; j++) {
          c.beginPath();
          c.arc(x + Math.cos(j) * 6, y + Math.sin(j) * 6, 5, 0, Math.PI * 2);
          c.fill();
        }
        c.fillStyle = "#ffe242";
        c.fillRect(x - 4, y - 4, 8, 8);
      }
      return;
    }
    const palette = [
      "#0c4443",
      "#115245",
      "#196548",
      "#357e40",
      "#4f982e",
      "#7eb63c",
      "#a9cd4d",
      "#d7eb69",
    ];
    for (let j = 0; j < 120; j++) {
      const a = rand() * Math.PI * 2,
        r = Math.sqrt(rand()) * 175;
      const x = 256 + r * Math.cos(a),
        y = 256 + r * Math.sin(a);
      const shade = 1 + (410 - y + x * 0.35) / 115 + rand() * 1.4;
      c.fillStyle = palette[Math.max(0, Math.floor(shade - 2))];
      c.beginPath();
      c.arc(x, y, 43, 0, Math.PI * 2);
      c.fill();
      for (let i = 0; i < 155; i++) {
        const t = rand() * Math.PI * 2,
          u = Math.sqrt(rand()) * 59;
        const dx = u * Math.cos(t),
          dy = u * Math.sin(t);
        c.fillStyle =
          palette[
            Math.max(
              0,
              Math.min(
                7,
                Math.floor(shade + rand() * 2 - 1.5 - dy * 0.025 + dx * 0.007),
              ),
            )
          ];
        c.beginPath();
        c.ellipse(
          x + dx,
          y + dy,
          4 + rand() * 9,
          3 + rand() * 4,
          t + 0.25,
          0,
          Math.PI * 2,
        );
        c.fill();
      }
    }
  });
  return new T.MeshBasicMaterial({ map, alphaTest: 0.45, side: T.DoubleSide });
}

// A bank of sunlit cumulus above three overlapping coastal ridges.
function headlands(c, rand) {
  const sky = c.createLinearGradient(0, 330, 0, 800);
  sky.addColorStop(0, "#14489b");
  sky.addColorStop(0.6, "#268fe4");
  sky.addColorStop(1, "#acf2fa");
  c.fillStyle = sky;
  c.fillRect(0, 0, 4096, 800);
  for (let x = 0; x < 4096; x += 17) {
    const height =
      46 + 131 * Math.pow(Math.abs(Math.sin(x * 0.009)), 8) + rand() * 36;
    for (let i = 0; i < height; i += 22) {
      const px = x + rand() * 38,
        py = 761 - i;
      const radius = 22 + rand() * 27;
      const light = c.createLinearGradient(px, py - radius, px, py + radius);
      light.addColorStop(0, "#fffbeb");
      light.addColorStop(0.42, "#ffe9e9");
      light.addColorStop(1, "#a3bce3");
      c.fillStyle = light;
      c.beginPath();
      for (let k = 0; k < 28; k++) {
        const a = Math.PI * 2 * rand(),
          r = rand() * radius * 0.79;
        const dx = px + r * Math.cos(a),
          dy = py + r * Math.sin(a);
        c.moveTo(dx, dy);
        c.arc(dx, dy, radius * (0.18 + rand() * 0.28), 0, Math.PI * 2);
      }
      c.fill();
    }
  }
  const haze = c.createLinearGradient(0, 615, 0, 801);
  haze.addColorStop(0, "#aac7ef00");
  haze.addColorStop(1, "#9cd2f7");
  c.fillStyle = haze;
  c.fillRect(0, 615, 4096, 188);
  for (let layer = 0; layer < 3; layer++) {
    const base = 800 + layer * 8;
    const rock = c.createLinearGradient(0, 685, 0, base);
    rock.addColorStop(0, ["#688ebd", "#4185a5", "#327f83"][layer]);
    rock.addColorStop(1, ["#9dd4f7", "#87c8df", "#5dafc2"][layer]);
    c.fillStyle = rock;
    c.beginPath();
    c.moveTo(0, base);
    for (let x = 0; x <= 4096; x++) {
      const t = x + 273 * layer;
      const height =
        (0.6 + 0.4 * Math.sin(t * 0.015)) *
        (78 -
          layer * 22 +
          18 * Math.cos(t * 0.042) +
          8 * Math.sin(t * 0.117) +
          5 * Math.sin(t * 0.27) +
          rand() * 6);
      c.lineTo(x, base - height);
    }
    c.lineTo(4096, base);
    c.fill();
  }
}
