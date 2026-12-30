import lampUrl from "./pagoda.glb?url";
import wokUrl from "./wok.glb?url";
import stoolUrl from "./stool.glb?url";
import { wetStreet } from "./street.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import steamerUrl from "./steamer.glb?url";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const scene = new T.Scene();
scene.background = new T.Color(0x0a1c37);
scene.fog = new T.FogExp2(0x0d1e35, 0.062);
const ambient = new T.HemisphereLight(0xeddbce, 0x7c6272, 0.96);
scene.add(ambient);
for (const [x, y, z, color, intensity] of [
  [4, 7, 6, 0xffe4c7, 2.65],
  [-3, 4, -6, 0xffac59, 11.4],
  [5, 3, -6, 0x54eaff, 6],
]) {
  const l = new T.DirectionalLight(color, intensity);
  l.position.set(x, y, z);
  scene.add(l);
}
const box = new T.BoxGeometry(),
  sphere = new T.SphereGeometry(0.5, 10, 8),
  tube = new T.CylinderGeometry(0.5, 0.5, 1, 12);
const mats = new Map();
export function mesh(parent, geometry, c, x, y, z, w, h, d, lit = true) {
  const key = String(c) + lit;
  if (!mats.has(key))
    mats.set(
      key,
      lit
        ? new T.MeshPhongMaterial({ color: c, flatShading: false, shininess: 26, specular: 0x27202a })
        : new T.MeshBasicMaterial({ color: c }),
    );
  const obj = new T.Mesh(geometry, mats.get(key));
  obj.position.set(x, y, z);
  obj.scale.set(w, h, d);
  parent.add(obj);
  return obj;
}
export const ball = (p, ...args) => mesh(p, sphere, ...args);
export const block = (p, ...args) => mesh(p, box, ...args);
const canvas = document.createElement("canvas");
canvas.width = canvas.height = 128;
const ctx = canvas.getContext("2d");
const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
for (const [t, a] of [
  [0, 1],
  [0.22, 0.55],
  [0.55, 0.13],
  [1, 0],
])
  gradient.addColorStop(t, "rgba(255,255,255," + a + ")");
ctx.fillStyle = gradient;
ctx.fillRect(0, 0, 128, 128);
const map = new T.CanvasTexture(canvas);
export function glow(x, y, z, c, w, h, opacity, ground = false) {
  const params = {
    map,
    color: c,
    opacity,
    transparent: true,
    depthWrite: false,
    blending: c ? T.AdditiveBlending : T.NormalBlending,
  };
  const o = ground
    ? new T.Mesh(new T.PlaneGeometry(), new T.MeshBasicMaterial(params))
    : new T.Sprite(new T.SpriteMaterial(params));
  if (ground) o.rotation.x = -Math.PI / 2;
  o.position.set(x, y, z);
  o.scale.set(w, h, 1);
  scene.add(o);
  return o;
}
let street;
const streetTime = { value: 0 };
export function groundHit(x, power) {
  street?.hit(x, power);
}
export function advanceMarket(dt) {
  streetTime.value += dt;
  street?.update(dt);
}
export function market() {
  const g = new T.Group();
  const baskets = [],
    lamps = [];
  const stools = [],
    woks = [];
  function loadProp(url, instances) {
    new GLTFLoader().load(url, ({ scene: model }) => {
      model.updateMatrixWorld();
      // Bake the lacquer, wood and brass parts into a shared vertex-color mesh.
      const parts = [],
        lightPanels = [];
      model.traverse((part) => {
        if (!part.isMesh) return;
        const source = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();
        source.applyMatrix4(part.matrixWorld);
        const colors = new Float32Array(source.attributes.position.count * 3);
        for (let i = 0; i < colors.length; i += 3) part.material.color.toArray(colors, i);
        source.setAttribute("color", new T.BufferAttribute(colors, 3));
        if (part.material.emissive?.r > 0) lightPanels.push(source);
        else parts.push(source);
      });
      const display = new T.InstancedMesh(
        mergeGeometries(parts),
        new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.39, metalness: 0.08 }),
        instances.length,
      );
      instances.forEach((matrix, i) => display.setMatrixAt(i, matrix));
      scene.add(display);
      if (lightPanels.length) {
        const panels = new T.InstancedMesh(
          mergeGeometries(lightPanels),
          new T.MeshBasicMaterial({ color: new T.Color(2.12, 0.713, 0.135) }),
          instances.length,
        );
        instances.forEach((matrix, i) => panels.setMatrixAt(i, matrix));
        scene.add(panels);
      }
    });
  }
  let seed = 777;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const dark = 0x170f1b,
    wood = 0x582331,
    gold = 0xffbf58;
  street = wetStreet(scene);
  // Generate paper lanterns and diffuse smoke without a full-screen effect.
  const sheet = (w, h, paint) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    paint(c.getContext("2d"), w, h);
    const texture = new T.CanvasTexture(c);
    texture.colorSpace = T.SRGBColorSpace;
    return texture;
  };
  const smoke = sheet(256, 256, (c) => {
    for (let i = 0; i < 400; i++) {
      const x = 90 + (rand() - 0.5) * 82,
        y = 65 + rand() * 180;
      const r = 5 + rand() * (1 - y / 260) * 49;
      const a = c.createRadialGradient(
        x + Math.cos(y * 0.051) * 23,
        y,
        0,
        x + Math.cos(y * 0.051) * 23,
        y,
        r,
      );
      a.addColorStop(0, "#fff6de27");
      a.addColorStop(1, "#fff1cb00");
      c.fillStyle = a;
      c.fillRect(0, 0, 256, 256);
    }
  });
  function vapor(x, y, z, w, h, tint, opacity) {
    const o = new T.Sprite(
      new T.SpriteMaterial({
        map: smoke,
        color: tint,
        transparent: true,
        opacity,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    o.position.set(x, y, z);
    o.scale.set(w, h, 1);
    if (z > -3) {
      // Steam responds to the rising heat above each wok.
      o.onBeforeRender = () => {
        const t = performance.now() * 0.002 + x * 13;
        o.material.rotation = 0.09 * Math.sin(t);
        o.material.opacity = opacity * (0.86 + 0.14 * Math.sin(t * 1.69));
      };
    }
    scene.add(o);
    return o;
  }
  // Thin atmospheric cones projected from actual lamp positions. The
  // optical path through their cross-section fades softly at grazing angles.
  function beam(origin, end, top, bottom, tint, energy) {
    const direction = end.clone().sub(origin);
    const cone = new T.Mesh(
      new T.CylinderGeometry(top, bottom, direction.length(), 28, 1, true),
      new T.ShaderMaterial({
        uniforms: {
          clock: streetTime,
          tint: { value: new T.Color(tint) },
          energy: { value: energy },
          axis: { value: direction.clone().normalize() },
        },
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexShader: `
          varying vec3 P;
          varying float height;
          void main(){
            P=(modelMatrix*vec4(position,1.)).xyz;
            height=uv.y;
            gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
          }
        `,
        fragmentShader: `
          varying vec3 P;
          varying float height;
          uniform vec3 tint,axis;
          uniform float clock,energy;
          void main(){
            vec3 direction=normalize(cameraPosition-P);
            vec3 normal=normalize(cross(dFdx(P),dFdy(P)));
            float facing=abs(dot(direction,normal));
            float cloud=.448+.184*sin(dot(P,vec3(4.,.7,2.))+.421*clock)
                           +.17*sin(dot(P,vec3(1.17,5.,-1.))-.17*clock)
                           +.11*sin(17.*P.x+P.y*4.+.25*clock);
            float deep=pow(facing,2.9)*mix(.44,1.,height)*smoothstep(.0,.13,height);
            float shaft=energy*deep*(.47+cloud)*(.72+.42*abs(dot(axis,direction)));
            gl_FragColor=vec4(tint,shaft);
            #include <colorspace_fragment>
          }`,
      }),
    );
    cone.position.lerpVectors(origin, end, 0.5);
    cone.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), direction.normalize());
    scene.add(cone);
  }
  // Moonlight between the tiled roofs. Break up the cone with two
  // thinner bands at slightly different depths, behind the spectators.
  for (const [x, z, size, power] of [
    [-1.42, -11.2, 2.42, 0.36],
    [-0.79, -8.4, 0.544, 0.217],
    [-2.01, -9.4, 0.249, 0.235],
  ]) {
    beam(
      new T.Vector3(x, 5.64, z),
      new T.Vector3(x + 3.151, -0.23, z + 3.4),
      size * 0.22,
      size,
      0x5ed7ff,
      power,
    );
  }
  // Radial gradient on a distant disc, with scattered lunar maria.
  const moon = new T.Mesh(
    new T.CircleGeometry(2.06, 64),
    new T.MeshBasicMaterial({
      fog: false,
      map: sheet(384, 384, (c) => {
        c.fillStyle = "#e3d9b9";
        c.fillRect(0, 0, 384, 384);
        for (let i = 0; i < 42; i++) {
          const x = rand() * 384,
            y = rand() * 384;
          c.fillStyle = "#38658322";
          for (let j = 0; j < 23; j++) {
            c.beginPath();
            c.arc(x + rand() * 66 - 33, y + rand() * 62 - 31, rand() * 19, 0, Math.PI * 2);
            c.fill();
          }
        }
      }),
    }),
  );
  moon.position.set(-1.4, 8.65, -26);
  scene.add(moon);
  glow(-1.4, 8.65, -25, 0x579dda, 16, 17, 0.47);
  glow(0, 4.2, -20, 0x117fc5, 28, 22, 0.62);
  for (let j = -2; j <= 2; j++) vapor(j * 3, 4.3, -17, 10, 6, 0x49c2ff, 0.19);
  const paper = sheet(256, 256, (c) => {
    const a = c.createLinearGradient(0, 0, 0, 256);
    for (const [t, col] of [
      [0, "#570506"],
      [0.25, "#dd1711"],
      [0.56, "#ff6a19"],
      [0.65, "#ffbc36"],
      [1, "#a20709"],
    ])
      a.addColorStop(t, col);
    c.fillStyle = a;
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = "#64040179";
    for (let i = 0; i < 24; i++) c.fillRect(0, i * 11, 256, 2);
    for (let i = 0; i < 14; i++) c.fillRect(i * 19, 0, 2, 256);
    c.fillStyle = "#ffdc7240";
    for (let i = 0; i < 5000; i++) c.fillRect(rand() * 256, rand() * 256, 2, 2);
  });
  const lanterns = [];
  // A rolled binding follows the individual folds in the canvas awning.
  // Adjacent vertices share their normals across each fold.
  function awning(x, y, z, k) {
    const canvas = new T.PlaneGeometry(0.505, 0.302, 18, 6);
    const positions = canvas.attributes.position;
    const path = [];
    for (let i = 0; i < positions.count; i++) {
      const u = positions.getX(i),
        v = positions.getY(i),
        t = 0.5 - v / 0.302;
      const ripple = Math.sin(u * 29 + k) * 0.019 + Math.sin(u * 14) * 0.024;
      const dy = v + t * (0.77 * u * u - 0.064);
      const dz = 0.02 + ripple * t + 0.044 * t * t;
      positions.setXYZ(i, u, dy, dz);
      if (t > 0.99) path.push(new T.Vector3(u, dy, dz + 0.006));
    }
    canvas.computeVertexNormals();
    mesh(g, canvas, k % 2 ? 0x8e0f1c : 0xa31724, x, y, z, 1, 1, 1);
    const binding = new T.TubeGeometry(new T.CatmullRomCurve3(path), 18, 0.009, 5);
    mesh(g, binding, 0xd58a3d, x, y, z, 1, 1, 1);
    for (const delta of [-1, 1]) {
      const stud = mesh(g, tube, 0xb4702f, x + delta * 0.194, y + 0.102, z + 0.04, 0.037, 0.012, 0.037);
      stud.rotation.x = Math.PI * 0.5;
    }
  }
  function lantern(x, y, z, r) {
    lanterns.push(new T.Matrix4().makeScale(r, r * 1.14, r).setPosition(x, y, z));
    for (const sy of [-1, 1])
      mesh(g, tube, 0x4c2115, x, y + r * 0.49 * sy, z, r * 0.41, r * 0.132, r * 0.41);
    mesh(g, tube, 0xffa32a, x, y - r * 0.74, z, r * 0.097, r * 0.34, r * 0.097, false);
    glow(x, y, z + r * 0.49, 0xff5713, r * 4.05, r * 4.05, 0.76);
  }
  function sign(x, y, z, words, red) {
    const paper = sheet(100, 360, (c) => {
      c.fillStyle = red ? "#b62012" : "#00333e";
      c.fillRect(0, 0, 100, 360);
      c.strokeStyle = c.fillStyle = red ? "#ffdb78" : "#6dffff";
      c.lineWidth = 3;
      c.strokeRect(6, 6, 88, 348);
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = "bold 72px serif";
      c.shadowColor = red ? "#ff8501" : "#02d9dd";
      c.shadowBlur = 9;
      [...words].forEach((ch, i) => c.fillText(ch, 50, ((i + 0.5) * 336) / words.length + 12));
    });
    const panel = new T.Mesh(new T.PlaneGeometry(0.64, 2.22), new T.MeshBasicMaterial({ map: paper }));
    panel.position.set(x, y, z);
    scene.add(panel);
    glow(x, y, z + 0.16, red ? 0xff5a22 : 0x10ecd9, 1.7, 3.9, 0.37);
  }
  for (const side of [-1, 1]) {
    // Receding alley with pitched, curved eaves and lit lattice windows.
    for (let i = 0; i < 7; i++) {
      const z = -7.6 - i * 3.4,
        x = side * (4.5 + rand() * 0.85);
      const floors = i === 3 || i === 5 ? 4 : 2 + Math.floor(rand() * 2);
      block(g, 0x171c2c, x + side * 1.3, floors * 1.2, z, 3, 2.4 * floors, 3.6);
      for (let j = 0; j < floors; j++) {
        const y = j * 2.4;
        for (let a = -2; a <= 2; a++) {
          const fz = z + a * 0.65;
          block(
            g,
            rand() < 0.36 ? 0xff9730 : 0x184259,
            x - 0.24 * side,
            y + 1.15,
            fz,
            0.09,
            1.65,
            0.54,
            false,
          );
          for (const dy of [0.5, 0.8, 1.59]) block(g, wood, x - 0.29 * side, y + dy, fz, 0.035, 0.038, 0.6);
        }
        for (let a = -7; a <= 7; a++) {
          const eave = block(
            g,
            0x142535,
            x - 0.51 * side,
            y + 2.32 + 0.0049 * a * a,
            z + a * 0.242,
            2.4,
            0.125,
            0.246,
          );
          eave.rotation.z = side * 0.36;
          block(g, 0xb25a21, x - 1.66 * side, y + 1.92 + 0.0049 * a * a, z + a * 0.242, 0.09, 0.062, 0.24);
        }
        block(g, wood, x - 0.53 * side, y + 1.9, z, 1.87, 0.12, 3.55);
      }
      if (i < 6) {
        sign(
          side * (3.87 - rand() * 0.75),
          3.48 + rand() * 1.3,
          z + 1.9,
          ["夜市", "熱炒", "豆花", "牛肉麵", "茶樓", "小籠包"][i],
          (i + side * 2) % 3 !== 1,
        );
        lantern(x - 1.21 * side, 2.79, z + 1.13, 0.53);
      }
    }
    // Vendors lean over their woks beneath sloped red awnings.
    const sx = 4.64 * side;
    for (let k = -3; k <= 3; k++) {
      const x = sx + k * 0.49;
      block(g, k % 2 ? 0x63101a : 0x54111b, x, 0.61, -2.71, 0.488, 1.21, 0.13);
      block(g, 0x351a21, x, 1.16, -3.12, 0.5, 0.15, 0.9);
      block(g, 0xc65a24, x, 1.25, -3.12, 0.498, 0.053, 0.945);
      block(g, 0xffb343, x, 1.22, -2.65, 0.483, 0.02, 0.035, false);
      block(g, 0x2b1520, x, 2, -4.26, 0.49, 2.42, 0.18);
      block(g, k % 2 ? 0xbc4811 : 0xe06d19, x, 2.18, -4.15, 0.42, 1.76, 0.07, false);
      for (const y of [1.38, 1.71, 2.38, 2.87]) block(g, wood, x, y, -4.1, 0.5, 0.053, 0.04);
      if (k === 3 * side || k === -3 * side) mesh(g, tube, 0x442018, x, 1.78, -2.68, 0.087, 3.55, 0.087);
      block(g, k % 2 ? 0x9d1421 : 0xc52521, x, 3.51 + 0.017 * k * k, -3.37, 0.51, 0.07, 2.9).rotation.x =
        0.29;
      awning(x, 3.05 + 0.017 * k * k, -1.998, k);

      ball(g, 0xffdb8e, x, 2.77 + 0.017 * k * k, -2, 0.077, 0.111, 0.077, false);
      glow(x, 2.77 + 0.017 * k * k, -1.95, 0xff8214, 0.75, 0.75, 0.76);
    }
    // Counter slats, copper trim and the glow of a charcoal brazier.
    for (let i = -12; i <= 12; i++) {
      const x = sx + i * 0.135;
      block(g, 0x330e13, x, 0.59, -2.632, 0.019, 1.1, 0.015);
      block(g, 0xe59a39, x, 0.998, -2.622, 0.073, 0.014, 0.014, false);
      block(g, 0x6f2820, x, 0.24, -2.622, 0.115, 0.13, 0.02);
    }
    for (const k of [-1, 1]) {
      block(g, 0xb36234, sx + k * 1.63, 0.64, -2.58, 0.084, 1.25, 0.13);
      mesh(g, tube, 0xe98f41, sx + k * 1.47, 2.69, -2.66, 0.132, 0.084, 0.132);
      block(g, 0x5c2012, sx + k * 1.25, 2.81, -2.65, 0.064, 0.76, 0.061).rotation.z = k * 0.72;
    }
    glow(sx, 0.015, -2.56, 0, 5.35, 3.4, 0.88, true);
    const chef = sx - side * 0.59;
    ball(g, 0xd6b597, chef, 1.72, -3.58, 0.78, 1.15, 0.46).rotation.z = 0.22 * side;
    ball(g, 0xa05334, chef - 0.11 * side, 2.36, -3.51, 0.4, 0.53, 0.44);
    ball(g, dark, chef - 0.06 * side, 2.53, -3.52, 0.46, 0.35, 0.46);
    mesh(g, tube, 0xddbf9d, chef - 0.09 * side, 2.52, -3.51, 0.48, 0.074, 0.47);
    for (const d of [-1, 1]) {
      ball(g, dark, chef - 0.11 * side + d * 0.096, 2.36, -3.3, 0.064, 0.026, 0.037);
      ball(g, 0xa56347, chef + d * 0.38, 1.74, -3.25, 0.19, 0.68, 0.22).rotation.x = -0.66;
      ball(g, 0xd8bda4, chef + d * 0.34, 1.97, -3.45, 0.31, 0.43, 0.36);
    }
    for (let k = 0; k < 2; k++) {
      const x = sx + side * (0.54 + k * 0.55);
      baskets.push([x, -2.97]);
      if (k === 0) baskets.push([x, -2.97, 1.78]);
    }
    for (let j = 0; j < 6; j++) {
      const x = sx + (0.3 + j * 0.17) * side;
      mesh(g, tube, j % 2 ? 0xa44517 : 0x253531, x, 1.46, -2.76, 0.125, 0.37, 0.125);
      mesh(g, tube, gold, x, 1.68, -2.76, 0.07, 0.094, 0.07);
    }
    woks.push(
      new T.Matrix4().makeRotationY(side > 0 ? 0.52 : Math.PI - 0.52).setPosition(chef, 1.278, -2.97),
    );
    mesh(g, tube, 0xff5822, chef, 1.34, -2.97, 0.497, 0.068, 0.497, false);
    glow(chef, 1.354, -2.681, 0xff4921, 1.04, 0.376, 0.96);
    mesh(g, tube, 0xffca54, chef, 1.536, -2.97, 0.63, 0.011, 0.63, false);
    // Latticework catches the light behind a moving plume of steam.
    for (let i = -3; i <= 3; i++) {
      block(g, 0x642113, chef + i * 0.23, 2.03, -4.05, 0.022, 1.51, 0.045);
    }
    for (const dx of [-1, 1]) {
      const foot = chef + 0.263 * dx;
      block(g, 0x862224, foot, 1.7, -3.334, 0.136, 0.744, 0.065).rotation.z = dx * 0.093;
      ball(g, 0xc09164, foot, 1.56, -3.104, 0.201, 0.128, 0.198);
      ball(g, 0x5a2816, chef + dx * 0.036, 2.258, -3.311, 0.069, 0.022, 0.022);
    }
    block(g, 0x711621, chef, 1.629, -3.302, 0.543, 0.582, 0.087);
    block(g, 0x361d16, chef + side * 0.152, 1.708, -2.955, 0.031, 0.49, 0.038).rotation.z = -side * 0.503;
    ball(g, 0x715d4b, chef + side * 0.049, 1.568, -2.931, 0.142, 0.081, 0.13);
    for (let i = 0; i < 3; i++)
      vapor(chef + rand() * 0.34, 2.12 + rand() * 0.28, -2.74, 1.2, 2.1, 0xffd9b4, 0.24);
    for (let k = 0; k < 2; k++) {
      const x = sx + (0.25 - k * 1.3) * side;
      const z = -1.97 + 0.19 * k;
      stools.push(new T.Matrix4().makeRotationY(0.21 + 0.46 * k).setPosition(x, 0, z));
      glow(x, 0.011, z, 0, 1.35, 0.97, 0.96, true);
      for (const sign of [-1, 1]) glow(x + sign * 0.18, 0.012, z, 0.0, 0.5, 0.83, 0.71, true);
    }
    // The awning lamp throws light towards the edge of the arena.
    const fixture = new T.Vector3(3.17 * side, 2.94, -1.88);
    beam(fixture, new T.Vector3(side * 2.03, -0.18, -0.54), 0.092, 1.147, 0xff9d37, 0.44);
    beam(fixture, new T.Vector3(side * 2.43, -0.19, -0.29), 0.035, 0.312, 0xffc962, 0.214);
    mesh(g, tube, 0x361c21, fixture.x, 2.984, fixture.z, 0.261, 0.11, 0.261);
    ball(g, 0xffde94, fixture.x, 2.907, fixture.z, 0.171, 0.179, 0.171, false);
    glow(fixture.x, 2.89, -1.717, 0xff992e, 1.335, 1.449, 1.28);
    // Lanterns stand clear of the fighting lane and project through their iron ribs.
    const lx = side * 2.93,
      lz = -1.34;
    lamps.push(new T.Matrix4().makeRotationY(0.46 * side).setPosition(lx, 0.001, lz));
    glow(lx, 0.421, lz + 0.21, 0xff8517, 1.89, 1.59, 0.736);
    glow(lx, 0.412, lz + 0.223, 0xffc335, 0.693, 0.655, 0.63);
    glow(lx, 0.009, lz, 0, 1.031, 0.773, 0.93, true);
    glow(lx, 0.018, lz + 0.32, 0xff6514, 0.957, 0.894, 0.37, true);
    const light = new T.PointLight(0xff8b28, 3.8, 2.17, 1.6);
    light.position.set(lx, 0.557, lz + 0.345);
    scene.add(light);
    // Richer lateral pools frame the crowd behind the players.
    vapor(3.27 * side, 1.67, -2.21, 2.7, 3.47, 0xff953c, 0.318);
    glow(3.6 * side, 1.38, -2.44, 0xff6a12, 3.52, 1.75, 0.34);
    glow(chef, 1.82, -2.57, 0xff8819, 3.5, 3.12, 0.36);
    glow(sx, 2.52, -3.42, 0xff9923, 4.2, 2.7, 0.4);
    glow(side * 3.4, 1.5, -5.21, 0xff6a24, 2, 4, 0.67);
    lantern(sx - 0.85 * side, 3.74, -1.74, 0.77);
  }
  loadProp(lampUrl, lamps);
  loadProp(wokUrl, woks);
  loadProp(stoolUrl, stools);
  loadProp(
    steamerUrl,
    baskets.map(([x, z, y = 1.27]) => new T.Matrix4().makeTranslation(x, y, z)),
  );
  for (let row = 0; row < 4; row++) {
    const z = -4.3 - row * 3.6;
    let previous;
    for (let j = -6; j <= 6; j++) {
      const x = j * 0.83,
        y = 4.0 + row * 0.26 + x * x * 0.05 + Math.sin(row * 3.7 + x * 0.4) * 0.4;
      const p = new T.Vector3(x, y + 0.47, z);
      if (previous) {
        const delta = p.clone().sub(previous);
        block(g, dark, x - 0.415, (p.y + previous.y) * 0.5, z, delta.length(), 0.03, 0.03).rotation.z =
          Math.atan2(delta.y, delta.x);
      }
      previous = p;
      if (j === 0 || (j % 2 !== 0 && row % 2 === 0)) continue;
      mesh(g, tube, dark, x, y + 0.32, z, 0.024, 0.32, 0.024);
      lantern(x, y, z, 0.38 + rand() * 0.16);
    }
  }
  const bulbs = new T.InstancedMesh(
    new T.SphereGeometry(0.5, 20, 16),
    new T.MeshBasicMaterial({ map: paper }),
    lanterns.length,
  );
  lanterns.forEach((matrix, i) => bulbs.setMatrixAt(i, matrix));
  scene.add(bulbs);
  for (let i = -6; i <= 6; i++) {
    const x = i * 0.74;
    block(g, i % 3 ? 0xff8633 : 0xffca92, x, 1.64, -15, 0.69, 2.64, 0.26, false);
    block(g, wood, x, 1.63, -14.86, 0.047, 2.92, 0.05);
    for (let j = 0; j < 3; j++) block(g, wood, x, 0.62 + j * 0.87, -14.84, 0.72, 0.057, 0.061);
    glow(x, 2.3, -14, 0xff7c28, 1.95, 3.4, 0.57);
  }
  glow(0, 3.47, -10, 0x099ed9, 10, 3, 0.29);
  // Backlit steamy air gathers near the crowd and softens the distant architecture.
  for (let i = -5; i <= 5; i++) {
    const x = i * 0.81;
    vapor(x, 2.17 + rand() * 0.31, -7.5 + rand(), 2.9, 4.6, i % 2 ? 0xf4621d : 0x5394b1, 0.19);
    glow(x, 2.4, -11.35, 0xff7024, 1.77, 3.71, 0.18);
    glow(x, 2.97, -12.28, 0xff8f26, 0.42, 0.42, 1);
    glow(x, 0.01, -7.5, 0, 2.65, 2.1, 0.52, true);
  }
  // Traditional tiled gables behind the alley.
  for (const dir of [-1, 1]) {
    for (let j = 0; j < 2; j++) {
      const x = dir * (4.2 + j * 0.66),
        z = -20 - j * 3;
      block(g, 0x112334, x, 3.78, z, 2.3, 3.1, 1.1);
      for (let i = -5; i <= 5; i++) {
        const px = x + i * 0.348;
        block(g, 0x0e2135, px, 5.87 + 0.038 * i * i, z, 0.39, 0.29, 1.99).rotation.z = i * 0.22;
        if (i % 2 === 0) block(g, i % 3 ? 0xe5832c : 0xfdbf53, px, 4.7, z + 0.62, 0.22, 0.85, 0.08, false);
      }
    }
  }

  for (let n = 0; n < 24; n++) {
    const first = g.children.length;
    const x = ((n % 12) - 5.5) * 0.87 + (n < 12 ? 0.28 : 0),
      z = n < 12 ? -9.75 + rand() * 1.85 : -12.7 + rand();
    const y = 1.89 + rand() * 0.46,
      skin = [0x5b342d, 0x452722, 0x7b443d][n % 3];
    const cloth = [0x3d1f1b, 0x142a37, 0x302540, dark, 0x1a2430][n % 5];
    ball(g, skin, x, y, z, 0.359, 0.49, 0.4);
    ball(g, dark, x, y + 0.125, z - 0.049, 0.435, 0.358, 0.439);
    ball(g, skin, x, y - 0.247, z, 0.205, 0.206, 0.214);
    ball(g, cloth, x, y - 0.469, z, 0.725, 0.426, 0.479);
    mesh(g, tube, cloth, x, y - 0.737, z, 0.586, 0.778, 0.419);
    for (const s of [-1, 1]) {
      ball(g, dark, x + 0.077 * s, y + 0.003, z + 0.178, 0.043, 0.024, 0.025);
      mesh(g, tube, dark, x + 0.15 * s, (y - 1.121) * 0.5, z, 0.231, y - 1.1, 0.303).rotation.z = 0.084 * s;
      const cheering = rand() > 0.63;
      const elbow = y - (cheering ? 0.187 : 0.832);
      ball(g, cloth, x + 0.363 * s, y - 0.59 + (cheering ? 0.28 : 0), z, 0.206, 0.49, 0.226).rotation.z =
        s * (cheering ? -0.566 : 0.29);
      mesh(
        g,
        tube,
        skin,
        x + 0.415 * s,
        elbow + (cheering ? 0.15 : -0.127),
        z + 0.084,
        0.123,
        0.44,
        0.154,
      ).rotation.z = s * (cheering ? 0.14 : -0.293);
      ball(
        g,
        skin,
        x + (cheering ? 0.389 : 0.354) * s,
        elbow + (cheering ? 0.387 : -0.336),
        z + 0.096,
        0.146,
        0.19,
        0.155,
      );
      ball(g, 0x100e1a, x + s * 0.18, 0.053, z + 0.052, 0.214, 0.117, 0.379);
    }
    ball(g, dark, x, y - 0.079, z + 0.183, 0.084, 0.025, 0.027);
    if (n % 3 === 0) ball(g, cloth, x - 0.088, y + 0.22, z + 0.059, 0.61, 0.146, 0.52);
    if (n % 4 === 0) ball(g, dark, x + 0.126, y + 0.257, z, 0.182, 0.248, 0.172);
    for (let j = first; j < g.children.length; j++) g.children[j].userData.crowd = n + 1;
  }
  for (const side of [-1, 1]) {
    vapor(side * 1.45, 1.92, -5.08, 4, 3.4, 0xff995a, 0.22);
    glow(side * 1.78, 1.92, -5, 0xff8a52, 6, 4, 0.082);
    glow(side * 2.43, 0.015, 0.6, 0xff7827, 0.86, 11, 0.41, true);
    glow(side * 0.92, 0.015, 0.8, 0xff7233, 0.68, 9, 0.42, true);
    glow(side * 3.75, 0.015, 0.9, 0xffb54f, 0.6, 10, 0.56, true);
    glow(side * 0.21, 0.015, -0.4, 0x279bc2, 0.58, 9, 0.44, true);
  }
  // Move a small number of sparks through the hot air. The same clock also
  // drives the crowd and the floor, even during a mirrored render.
  const ash = new T.BufferGeometry();
  const seeds = [];
  for (let i = 0; i < 680; i++) seeds.push(rand() * 12 - 6, rand() * 5.4, -rand() * 5 - 0.19);
  ash.setAttribute("position", new T.Float32BufferAttribute(seeds, 3));
  const cinders = new T.Points(
    ash,
    new T.ShaderMaterial({
      uniforms: { time: streetTime },
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      vertexShader: `
      uniform float time;
      varying float intensity; varying float cool;
      void main(){
        vec3 p=position;
        p.y=mod(p.y+time*(.231-.078*p.z),5.4);
        p.x+=.25*sin(1.1*time+p.y*2.+p.z);
        vec4 view=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        float seed=fract(sin(position.x*83.4+position.z*3.)*432.76);
        gl_PointSize=clamp((25.+68.*seed*seed)/-view.z,1.58,11.8);
        cool=1.-smoothstep(-3.,-1.5,position.z);
        float lit=1.-smoothstep(.1,1.3,abs(abs(p.x)-2.31-.284*p.y));
        intensity=sin(.58*p.y)*(.33+.79*lit)*(.79+.46*cos(time*2.41+p.x*3.));
      }`,
      fragmentShader: `
      varying float intensity; varying float cool;
      void main(){
        float r=length((gl_PointCoord-.5)*vec2(1.21,.926));float a=exp(-23.*r*r);
        gl_FragColor=vec4(mix(vec3(1.,.672,.264),vec3(.313,.714,1.),cool),a*intensity);
      }`,
    }),
  );
  scene.add(cinders);
  // Bake a shared phase into each spectator. Keep their feet fixed while
  // their shoulders follow the fight.
  // Batch fixed geometry by shader to avoid draw calls per roof tile or lantern rib.
  for (const lit of [false, true]) {
    const pieces = g.children
      .filter((m) => !!m.material.isMeshPhongMaterial === lit)
      .map((m) => {
        m.updateMatrix();
        const shape = m.geometry.clone().applyMatrix4(m.matrix);
        const colors = new Float32Array(shape.attributes.position.count * 3);
        for (let i = 0; i < colors.length; i += 3) m.material.color.toArray(colors, i);
        const crowd = new Float32Array(shape.attributes.position.count);
        if (m.userData.crowd) crowd.fill(m.userData.crowd);
        shape.setAttribute("phase", new T.BufferAttribute(crowd, 1));
        shape.setAttribute("color", new T.BufferAttribute(colors, 3));
        return shape;
      });
    const mat = lit
      ? new T.MeshLambertMaterial({ vertexColors: true })
      : new T.MeshBasicMaterial({ vertexColors: true });
    // One shared grain field gives timber, roof tiles and fabrics an uneven finish.
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.streetTime = streetTime;
      shader.vertexShader =
        "attribute float phase; uniform float streetTime; varying vec3 localP;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
           if(phase>0.){
             float sway=smoothstep(.18,2.28,position.y);
             transformed.y+=sway*(.061+.042*cos(phase))*sin(streetTime*5.+phase*3.91);
             transformed.x+=sway*.086*cos(streetTime*2.1+phase*1.7);
           }
           localP=position;`,
        );
      shader.fragmentShader =
        `varying vec3 localP;
      float patina(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1,.103,.097));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      ` +
        shader.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
       vec2 local=localP.xy+localP.z*vec2(.58,.16);
       float dust=patina(floor(local*127.));
       float grain=patina(floor(local*vec2(8.,41.)));
       float shade=.58+.31*dust+.23*grain;
       // Vertical surfaces close to the ground collect dirt. The counter
       // edges and sun-bleached canvas show mottled wear.
       float stain=patina(floor(local*vec2(19.,2.)));
       shade*=mix(.47+.34*stain,1.,smoothstep(.08,.63,localP.y));
       if(localP.z>-4.4&&localP.z< -1.8&&(localP.y<1.28||localP.y>2.8)){
         float wear=step(.87,grain)*step(.52,dust);
         diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.52,.241,.099),.16*wear);
       }
       diffuseColor.rgb*=shade;
      `,
        );
    };
    scene.add(new T.Mesh(mergeGeometries(pieces), mat));
  }
}
