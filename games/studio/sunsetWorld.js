import { period, poolMask } from "./sunsetSurface.js";
import { horizon, evening, piece } from "./sunsetAssets.js";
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

// The high route sits above the cloud line. Fold the cloud layer
// across the horizon to hide the headlands below the rider.
function cloudSea() {
  return paint(4096, 1536, (c) => {
    c.drawImage(horizon.image, 0, 0, 4096, 740, 0, 0, 4096, 800);
    c.save();
    c.translate(4096, 1536);
    c.scale(-1, -1);
    c.drawImage(horizon.image, 0, 428, 4096, 365, 0, 0, 4096, 740);
    c.restore();
    const glow = c.createLinearGradient(0, 592, 0, 1100);
    glow.addColorStop(0, "#fff9e000");
    glow.addColorStop(0.4, "#fff0cb");
    glow.addColorStop(1, "#ffdcde44");
    c.fillStyle = glow;
    c.fillRect(0, 592, 4096, 944);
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
    // Match the joint and repair strip in the wheel contact model.
    c.fillStyle = "#161726a0";
    c.fillRect(0, 766, 512, 4);
    c.fillStyle = "#eee3d548";
    c.fillRect(0, 770, 512, 1);
    c.fillStyle = "#1d223b4d";
    c.fillRect(0, 372, 233, 140);
    for (let i = 0; i < 900; i++) {
      c.fillStyle = i % 2 ? "#e6dcce50" : "#19192955";
      c.fillRect((i * 37.31) % 233, 372 + ((i * 13.7) % 140), 2, 3);
    }
    for (const x of [0, 492]) {
      c.fillStyle = wet ? "#554f4c" : "#312d4f";
      c.fillRect(x, 0, 20, 1024);
      c.fillStyle = wet ? "#ced3cb" : "#fff6e2";
      c.fillRect(x === 0 ? 12 : 492, 0, 8, 1024);
      if (wet) continue;
      for (let i = 0; i < 16; i++) {
        c.fillStyle = i % 2 ? "#ff6650" : "#fbdec1";
        c.fillRect(x === 0 ? 0 : 504, i * 64, 8, 64);
      }
    }
    c.fillStyle = sky ? "#95fcfc" : wet ? "#ebbe6e" : "#ffc669";
    for (let i = 0; i < 4; i++) c.fillRect(251, i * 256, 10, 128);
    if (wet) {
      for (let i = 0; i < 26000; i++) {
        const edge = rand() < 0.5;
        const x = edge
          ? (rand() < 0.5 ? 0 : 512) + (rand() - 0.5) * 54
          : rand() * 512;
        c.fillStyle = rand() < 0.33 ? "#d2d9ca56" : "#191c296b";
        c.fillRect(x, rand() * 1024, rand() * 1.7, rand() * 3);
      }
      for (const x of [0, 502]) {
        for (let i = 0; i < 32; i++) {
          c.fillStyle = rand() < 0.5 ? "#837e7290" : "#756e698c";
          c.fillRect(x, 32 * i, 10, 31);
        }
      }
    }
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
  const fogColor = sky ? 0xc6e6ff : 0xf9a394;
  scene.background = new T.Color(fogColor);
  scene.fog = new T.Fog(fogColor, 42, 244);
  scene.add(new T.HemisphereLight(sky ? 0xecfaff : 0xffddcf, 0x8878aa, 1.95));
  const sun = new T.DirectionalLight(sky ? 0xfffcdf : 0xffbd78, 2.35);
  sun.position.set(8, 6, -4);
  scene.add(sun);
  const globe = new T.SphereGeometry(450, 96, 48, Math.PI / 2);
  // Sphere UVs span the whole sky. Stretch the central band vertically
  // to preserve the solar disc's aspect ratio.
  const uv = globe.attributes.uv;
  for (let i = 0; i < uv.count; i++)
    uv.setY(i, (sky ? 0.5 : 0.445) + ((uv.getY(i) - 0.5) * 2048) / 1536);
  const dome = new T.Mesh(
    globe,
    new T.MeshBasicMaterial({
      map: sky ? cloudSea() : evening.clone(),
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
    const mesh = new T.Mesh(g, material);
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
  const road = new T.MeshLambertMaterial({ map: pavement(rand, sky, wet) });
  if (!sky)
    road.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
      vec2 lampDelta = vec2((vMapUv.x-.79)*11.,mod(vMapUv.y*22.+12.,24.)-12.);
      float pool = exp(-dot(lampDelta,lampDelta)*.088);
      float grain=texture2D(map,vMapUv).g;
      float glint=pow(max(0.,dot(normalize(vViewPosition),normal)),.5);
      outgoingLight += vec3(1.,.48,.135)*pool*(.036+grain*1.5);
      outgoingLight += vec3(1.,.33,.17)*(.009+grain*.34)*(1.-glint);
      #include <opaque_fragment>
    `,
      );
    };
  ribbon([-width, 0], [width, 0], road);
  const updateWater = wet ? reflections(scene, cx, cy, width, rand) : null;
  const stone = new T.MeshLambertMaterial({
    color: 0x695673,
    side: T.DoubleSide,
  });
  for (const side of [-1, 1])
    ribbon([side * width, 0], [side * width, -1], stone);
  const card = new T.PlaneGeometry();
  const canopy = !sky ? foliage(rand, false) : null;
  if (canopy) canopy.color.setHex(0xffb78f);
  const grass = !sky ? foliage(rand, true) : null;
  if (grass) grass.color.setHex(0xffbe8e);
  const flowers = !sky ? hydrangeas(rand) : null;
  const cliff = !sky ? stoneMap(rand) : null;
  if (!sky) {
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

    ribbon([width, -0.05], [width + 5, -0.7], verge);
  }
  const cube = new T.BoxGeometry();
  const matte = new T.MeshLambertMaterial({ flatShading: true });
  const obj = new T.Object3D();
  const glow = sky
    ? null
    : new T.SpriteMaterial({
        map: paint(128, 128, (c) => {
          const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
          g.addColorStop(0, "#ffffda");
          g.addColorStop(0.09, "#ffdb96dc");
          g.addColorStop(0.32, "#ff984550");
          g.addColorStop(1, "#ff672000");
          c.fillStyle = g;
          c.fillRect(0, 0, 128, 128);
        }),
        blending: T.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      });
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
    if (!sky) hillside(group, start, cx, cy, width, cliff);
    scene.add(group);
    const boxes = [],
      leaves = [],
      blossoms = [],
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
        const pole = piece("pole");
        pole.position.set(x, y, -s - 0.12);
        group.add(pole);
        add(x - 1.32, y + 5.04, -s, 2.78, 0.085, 0.095, iron);
        add(x - 2.65, y + 4.98, -s, 0.79, 0.15, 0.38, iron);
        const bulb = new T.Sprite(glow);
        bulb.position.set(x - 2.65, y + 4.82, -s);
        bulb.scale.set(3.8, 3.3, 1);
        group.add(bulb);
        for (const offset of [-1, 0, 1]) {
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
      for (let s = start; s < start + 96; s += 4) {
        const side = Math.sin(s * 0.25) > 0.2 ? 1 : -1;
        for (let j = 0; j < 3; j++) {
          const along = s + j * 0.47;
          const size = 0.76 + rand() * 0.93;
          add(
            cx(along) + side * (width + 1.68 + rand()),
            cy(along) + (side === 1 ? 0.28 : 0.92),
            -along,
            size,
            size * 0.91,
            1,
            Math.sin(s * 0.51) > 0 ? 0xceb4ff : 0xffcef0,
            0,
            -side * (0.51 + rand()),
            blossoms,
          );
        }
      }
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
          if (rand() < 0.34) {
            const size = 1.15 + rand() * 2.18;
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
      for (let s = start; s < start + 96; s += 12) {
        if (s % 96 === 24 || s % 96 === 60) {
          const home = piece("house");
          home.position.set(cx(s + 5) - width - 10, cy(s + 5) + 2.8, -s - 5);
          home.rotation.y = s % 96 === 24 ? 0.88 : 0.49;
          home.scale.setScalar(s % 96 === 24 ? 0.83 : 0.68);
          group.add(home);
          continue;
        }
        if (s % 96 !== 84) {
          tree(s, -1, width + 19 + rand() * 9, 2.4 + rand() * 2);
          for (let i = 0; i < 5; i++) {
            const d = 5 + rand() * 11;
            add(
              cx(s) - width - d,
              cy(s) + 2.4 + rand(),
              -s - rand() * 10,
              3 + rand() * 3,
              2 + rand() * 3,
              1,
              0xc5e6ac,
              0,
              rand(),
              leaves,
            );
          }
          if (s > 50 && s % 96 === 72) tree(s, 1, width + 8, 2.7);
          continue;
        }
        const x = cx(s) - width - 9,
          y = cy(s),
          h = 5 + Math.floor(rand() * (wet ? 2 : 4)) * 3;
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
        tree(s + 5, -1, width + 3.7, wet ? 1.37 : 1.65 + rand() * 1.17);
        if (rand() < 0.26 && !wet) tree(s, 1, width + 4.8, 1.6 + rand() * 1.7);
        for (let j = 0; j < 3; j++)
          tree(
            s + 4 * j,
            -1,
            width + 18 + rand() * 15,
            wet ? 3 + rand() * 3 : 5 + rand() * 6,
          );
      }
    }
    for (const [batch, geometry, material] of [
      [boxes, cube, matte],
      [leaves, card, canopy],
      [meadow, card, grass],
      [blossoms, card, flowers],
    ]) {
      if (!batch.length) continue;
      const mesh = new T.InstancedMesh(geometry, material, batch.length);
      batch.forEach(([matrix, color], i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, new T.Color(color));
      });
      if (batch === boxes) mesh.castShadow = mesh.receiveShadow = true;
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
  return function update(t, s, riders = []) {
    for (const b of balloons) {
      b.balloon.position.y = b.y + 1.5 * Math.sin(t * 0.65 + b.s);
      b.balloon.rotation.y = t * 0.09;
    }
    updateWater?.(s, t, riders);
    dome.position.set(cx(s), cy(s) + 3, -s);
    for (const { start, group } of sections)
      group.visible = start < s + 245 && start > s - 120;
  };
}

// The mirror's local XY plane tracks the tangent at the rider. Warp its
// outline back onto the road so reflections fade out before the next crest.
function reflections(scene, cx, cy, width, rand) {
  const mask = poolMask();
  const strip = new T.PlaneGeometry(1, 1, 1, 54);
  const mirror = new Reflector(strip, {
    textureWidth: 512,
    textureHeight: 288,
    multisample: 0,
    shader: {
      uniforms: {
        ...Reflector.ReflectorShader.uniforms,
        mask: { value: null },
        trails: { value: [new T.Vector4(), new T.Vector4()] },
        elapsed: { value: 0 },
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
      uniform vec4 trails[2];
      uniform float elapsed;
      varying vec4 vMirror;
      varying vec2 vMask;
      void main(){
        float wet=texture2D(mask,vec2(vMask.x,vMask.y*22./${period}.0)).r;
        vec2 p=vMirror.xy/vMirror.w;
        if(wet<.03)discard;
        float grain=sin(vMask.y*460.)*.2+.4;
        float ripple=0.;
        vec2 road=vec2((vMask.x-.5)*10.1,vMask.y*22.);
        for(int i=0;i<2;i++){
          vec4 wheel=trails[i];
          float back=wheel.y-road.y;
          if(back>0. && back<3. && wheel.w>0.){
            float x=abs(road.x-wheel.x+wheel.z*back);
            float r=x-.115-back*.14;
            ripple+=sin(74.*r+back*6.-elapsed*12.)*exp(-19.*abs(r)-back*1.4)*wheel.w;
          }
        }
        float roughness=1.-wet;
        p.y+=.006*(wet-.4)+.009*roughness*(grain-.4)+.012*ripple;
        float amount=(.7*wet)*(1.-smoothstep(14.,45.,vMirror.w));
        vec2 blur=vec2(.001,.007)*roughness;
        vec3 reflection=.5*texture2D(tDiffuse,p).rgb+
           .25*(texture2D(tDiffuse,p+blur).rgb+texture2D(tDiffuse,p-blur).rgb);
        gl_FragColor=vec4(reflection+vec3(.41,.68,.81)*max(0.,ripple),amount);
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
  return (s, t, riders) => {
    const u = mirror.material.uniforms;
    u.elapsed.value = t;
    u.trails.value.forEach((track, i) => {
      const q = riders[i];
      if (q && q.inWater && q.h < 0.03 && !q.fall)
        track.set(
          q.x,
          q.s - 0.32,
          q.vx / Math.max(1, q.v),
          Math.min(1, q.v / 27) + q.slide * 0.5,
        );
      else track.w = 0;
    });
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
        c.fillStyle = ["#fffef0", "#ffacdc", "#e9c2ff", "#ffe169"][
          Math.floor(rand() * 4)
        ];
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
      for (let i = 0; i < 214; i++) {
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
          2 + rand() * 7,
          1.7 + rand() * 3,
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

// Vertical outcrops, grass terraces and worn stone on the uphill shoulder.
// Build one section per culling group with deterministic heights at seams.
function hillside(group, start, cx, cy, width, material) {
  const xyz = [],
    uv = [],
    colors = [],
    indices = [];
  const distances = [
    0, 0.75, 1.8, 3.5, 5.5, 8, 12, 16, 20, 24, 27, 30, 33, 36, 40, 45, 51, 59,
    68,
  ];
  const n = distances.length;
  for (let s = start; s <= start + 96; s += 2) {
    distances.forEach((d, j) => {
      const relief =
        Math.sin(s * 0.18 + d * 0.76) * 0.4 +
        Math.sin(s * 0.37 + d * 0.5) * 0.25;
      const shelf = 2.3 + Math.sin(0.12 * s) * 0.77;
      const meadow = Math.min(
        d * 0.4 + relief * Math.min(1, d * 0.32),
        shelf + relief,
      );
      const rise = Math.max(0, d - 11);
      const cliff =
        rise *
          (0.53 +
            0.24 * Math.sin(s * 0.057) +
            0.09 * Math.sin(s * 0.17 + d * 0.33)) +
        Math.min(1, rise * 0.07) *
          (2 * Math.sin(d * 0.49 + s * 0.14) + 1.18 * Math.cos(s * 2 + d));
      const id = xyz.length / 3;
      xyz.push(cx(s) - width - d, cy(s) + meadow + cliff - 0.047, -s);
      uv.push((d + cliff * 0.48) / 10, s / 15);
      const shade = 0.88 + relief * 0.18 + 0.11 * Math.cos(s * 0.39 + d);
      const face = new T.Color(0x95b144)
        .lerp(new T.Color(0x918c76), Math.min(1, rise * 0.064))
        .multiplyScalar(shade);
      colors.push(...face.toArray());
      if (s > start && j)
        indices.push(id - n, id - n - 1, id - 1, id - 1, id, id - n);
    });
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new T.Mesh(geo, material);
  mesh.receiveShadow = true;
  group.add(mesh);
}

function stoneMap(rand) {
  const texture = paint(512, 512, (c) => {
    c.fillStyle = "#dfdfdf";
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 600; i++) {
      const x = rand() * 512,
        y = rand() * 512,
        w = 4 + 32 * rand();
      c.fillStyle = rand() > 0.4 ? "#39393922" : "#ffffff55";
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + w * 0.33, y - 24);
      c.lineTo(x + w, y - 43);
      c.lineTo(x + w * 0.65, y + rand() * 55);
      c.fill();
    }
    for (let i = 0; i < 47000; i++) {
      c.fillStyle = rand() < 0.5 ? "#00000042" : "#ffffff94";
      c.fillRect(rand() * 512, rand() * 512, rand() * 4, rand() * 7);
    }
  });
  texture.wrapT = T.RepeatWrapping;
  return new T.MeshLambertMaterial({
    map: texture,
    vertexColors: true,
    side: T.DoubleSide,
  });
}

// Seaside hydrangeas. Each cluster contains darker florets under the rim.
function hydrangeas(rand) {
  const map = paint(256, 256, (c) => {
    for (let i = 0; i < 285; i++) {
      const a = rand() * Math.PI * 2,
        r = Math.sqrt(rand()) * 91;
      c.fillStyle = ["#194f36", "#376730", "#44953f", "#76a33b"][i % 4];
      c.beginPath();
      c.ellipse(
        128 + r * Math.sin(a),
        143 + r * Math.cos(a) * 0.83,
        24,
        9,
        a,
        0,
        Math.PI * 2,
      );
      c.fill();
    }
    for (let i = 0; i < 14; i++) {
      const x = 40 + rand() * 175,
        y = 51 + rand() * 98;
      for (let j = 0; j < 87; j++) {
        const t = rand() * Math.PI * 2,
          r = rand() * 27,
          dy = r * Math.sin(t);
        c.fillStyle =
          dy > 10
            ? "#8a7394"
            : dy > 0
              ? "#c9beda"
              : rand() > 0.5
                ? "#f5eeff"
                : "#ffffff";
        c.beginPath();
        c.ellipse(x + r * Math.cos(t), y + dy, 5, 3.8, t, 0, Math.PI * 2);
        c.fill();
      }
    }
  });
  return new T.MeshBasicMaterial({ map, alphaTest: 0.5, side: T.DoubleSide });
}
