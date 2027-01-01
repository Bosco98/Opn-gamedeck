import { split } from "./rushRide.js";
import * as T from "three";
import passURL from "./rushArt/land/pass.webp";
import grainURL from "./rushArt/land/grain.webp";

import spruceURL from "./rushArt/land/spruce.webp";
let pass, grain, needles;
export async function loadLandscape() {
  const loader = new T.TextureLoader();
  [pass, grain, needles] = await Promise.all(
    [passURL, grainURL, spruceURL].map((url) => loader.loadAsync(url)),
  );
  pass.colorSpace = needles.colorSpace = T.SRGBColorSpace;
  grain.wrapS = grain.wrapT = T.RepeatWrapping;
  grain.anisotropy = 4;
}

function geometry(p, c, index, uv) {
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(c, 3));
  if (index) geo.setIndex(index);
  if (uv) geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

// Overlapping boughs use different whorls on each axis, so gaps in the
// crown reveal needles at another depth as riders go past.
function spruce(count) {
  const p = [],
    uv = [],
    idx = [],
    colors = [];
  for (let i = 0; i < count; i++) {
    const a = (i * Math.PI) / count,
      x = Math.cos(a) * 0.18,
      z = Math.sin(a) * 0.18,
      j = i * 4;
    p.push(-x, -0.045, -z, x, -0.045, z, x, 1, z, -x, 1, -z);
    const l = (i % 2) * 0.5;
    uv.push(l, 0, l + 0.5, 0, l + 0.5, 1, l, 1);
    idx.push(j, j + 1, j + 2, j, j + 2, j + 3);
    colors.push(
      0.75,
      0.73,
      0.81,
      0.75,
      0.73,
      0.81,
      1.55,
      1.51,
      1.38,
      1.55,
      1.51,
      1.38,
    );
  }
  return geometry(p, colors, idx, uv);
}

// Sun through openings in the canopy. Fade to clear before crossing
// the camera, then dissolve each shaft into the valley haze.
function sunbeams() {
  const mat = new T.ShaderMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    vertexShader: `varying vec2 v;varying float fade;
 void main(){
 v=uv;
 vec4 eye=modelViewMatrix*instanceMatrix*vec4(position,1.);
 fade=smoothstep(1.,9.,-eye.z)*(1.-smoothstep(32.,92.,-eye.z));
 gl_Position=projectionMatrix*eye;
 }`,
    fragmentShader: `varying vec2 v;varying float fade;
 void main(){
 float f=sin(3.14159*v.x)*sin(3.14159*v.y);
 float glints=.54+.22*sin(31.*v.x)+.14*sin(71.*v.x)+.1*sin(109.*v.x);
 gl_FragColor=vec4(1.,.82,.51,.18*fade*f*f*glints);
 }`,
  });
  const plane = new T.PlaneGeometry(1, 1);
  const pos = plane.attributes.position;
  for (let i = 0; i < pos.count; i++)
    pos.setX(i, pos.getX(i) + 1.35 * pos.getY(i));
  return new T.InstancedMesh(plane, mat, 7);
}
function tuft(rand, broad) {
  const p = [],
    c = [];
  // Clumps fan out from a shaded root. Broad leaves fold over at the
  // shoulder, thinner blades catch the light along a single edge.
  for (let j = 0; j < (broad ? 12 : 14); j++) {
    const angle = j * 2.4 + rand() * 0.42,
      dx = Math.sin(angle),
      dz = Math.cos(angle),
      r = 0.09 + rand() * 0.36,
      h = 1.24 - r - rand() * 0.33,
      w = broad ? 0.145 : 0.046,
      x = r * dx,
      z = r * dz,
      tip = [x * 2.1, h, z * 2.1],
      base = [x * 0.62, 0, z * 0.62];
    if (broad) {
      const left = [x * 1.4 - dz * w, h * 0.82, z * 1.4 + dx * w],
        right = [x * 1.4 + dz * w, h * 0.82, z * 1.4 - dx * w];
      p.push(...base, ...left, ...right, ...left, ...tip, ...right);
      c.push(
        0.05,
        0.09,
        0.05,
        0.48,
        0.63,
        0.38,
        0.25,
        0.4,
        0.23,
        0.48,
        0.63,
        0.38,
        1.24,
        1.08,
        0.59,
        0.25,
        0.4,
        0.23,
      );
    } else {
      p.push(x - dz * w, 0, z + dx * w, x + dz * w, 0, z - dx * w, ...tip);
      c.push(0.09, 0.15, 0.08, 0.16, 0.22, 0.12, 1.32, 1.15, 0.82);
    }
  }
  return geometry(p, c);
}

export function rushLandscape(scene, { cx, cy, width, length }) {
  let seed = 4983;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  scene.background = new T.Color(0x8ac8de);
  scene.fog = new T.FogExp2(0xb3c9d7, 0.0074);
  scene.add(new T.HemisphereLight(0xdbeaff, 0x978773, 1.21));
  const sun = new T.DirectionalLight(0xffebc8, 3.34);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    near: 1,
    far: 106,
    left: -24,
    right: 24,
    bottom: -24,
    top: 24,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.normalBias = 0.024;
  sun.shadow.bias = -0.00017;
  scene.add(sun, sun.target);
  const globe = new T.SphereGeometry(740, 96, 48, Math.PI / 2);
  const uv = globe.attributes.uv;
  for (let i = 0; i < uv.count; i++)
    uv.setY(i, 0.5 + ((uv.getY(i) - 0.5) * 2048) / 1536);
  const sky = new T.Mesh(
    globe,
    new T.MeshBasicMaterial({
      map: pass,
      side: T.BackSide,
      fog: false,
      depthWrite: false,
    }),
  );
  sky.scale.x = -1;
  sky.renderOrder = -100;
  scene.add(sky);

  const forest = spruce(3),
    canopy = spruce(2),
    grass = tuft(rand, false),
    brush = tuft(rand, true);
  const pineMat = new T.MeshBasicMaterial({
    map: needles,
    side: T.DoubleSide,
    vertexColors: true,
    alphaTest: 0.43,
  });
  // Light the branch tips on the sunward side in world space. Card normals
  // would light entire sheets and show the intersections between whorls.
  pineMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <color_vertex>",
      `#include <color_vertex>
       vec3 branch = mat3(instanceMatrix) * vec3(position.x, 0., position.z);
       float facing = dot(normalize(branch), vec3(.91, 0., -.414));
       vColor.rgb *= mix(vec3(.22,.31,.44),vec3(1.93,1.61,1.04),.5+.5*facing);`,
    );
  };
  const rays = sunbeams();
  scene.add(rays);
  const granite = new T.DodecahedronGeometry(1, 0);
  const pos = granite.attributes.position;
  const rockUV = granite.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    pos.setXYZ(i, x + 0.18 * y, Math.min(0.68 + x * 0.27, y) + z * 0.15, z);
  }
  granite.computeVertexNormals();
  // Project each facet along its dominant normal to keep grain sharp on ledges.
  const normal = granite.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(normal.getX(i)),
      ny = Math.abs(normal.getY(i)),
      nz = Math.abs(normal.getZ(i));
    rockUV.setXY(
      i,
      nx > Math.max(ny, nz) ? pos.getZ(i) : pos.getX(i),
      ny > Math.max(nx, nz) ? pos.getZ(i) : pos.getY(i),
    );
  }
  const lit = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  const earth = new T.MeshLambertMaterial({ vertexColors: true, map: grain });
  const rock = new T.MeshLambertMaterial({ map: grain });
  const chunks = [],
    stamp = new T.Object3D();
  // Alternate exposed traverses with pockets of woodland on the high bank.
  function height(s, d, side) {
    const bank =
      0.23 +
      0.32 * side * Math.cos(s * 0.023) +
      0.18 * Math.sin(0.047 * s + side);
    return (
      cy(s) -
      0.04 +
      Math.min(d, 30) * bank +
      Math.min(d * 0.21, 1) *
        (Math.sin(0.16 * s + 0.35 * d) + 0.38 * Math.sin(0.49 * s - 0.75 * d)) -
      0.34 * Math.max(0, d - 31)
    );
  }
  const offsets = [
    -0.16, 0, 0.38, 0.85, 1.45, 2.3, 3.6, 5, 7, 10, 14, 19, 26, 35, 53, 91, 158,
  ];
  for (let start = -48; start < length + 166; start += 48) {
    const g = new T.Group();
    scene.add(g);

    const p = [],
      c = [],
      uvs = [],
      idx = [],
      trees = [],
      grove = [],
      rocks = [],
      tufts = [],
      shrubs = [];
    for (const side of [-1, 1]) {
      for (let s = start; s <= start + 48; s++) {
        for (let k = 0; k < offsets.length; k++) {
          const d = offsets[k],
            x = cx(s) + side * (width + split(s) + d);
          const i = p.length / 3;
          p.push(x, height(s, Math.max(0, d), side), -s);
          uvs.push(x * 0.23, s * 0.23);
          const tint = new T.Color(0x18372a).lerp(
            new T.Color(0x87913b),
            0.36 + 0.27 * Math.sin(0.31 * s + d * 0.87) + 0.31 * rand(),
          );
          if (k < 4) tint.lerp(new T.Color(0xb48750), 1 - k / 4);
          if (d > 10)
            tint.lerp(new T.Color(0x234f3b), Math.min((d - 10) / 24, 1));
          c.push(...tint.toArray());
          if (k && s > start) {
            const a = i - 1,
              b = i - offsets.length;
            if (side > 0) idx.push(b - 1, b, a, a, b, i);
            else idx.push(b - 1, a, b, b, a, i);
          }
        }
      }
      function scatter(dest, s, d, w, h, l, color, dy = 0) {
        const obj = stamp;
        obj.position.set(
          cx(s) + side * (width + split(s) + d),
          height(s, d, side) + dy,
          -s,
        );
        obj.scale.set(w, h, l);
        obj.rotation.y = 6.28 * rand();
        if (
          (dest === trees || dest === rocks) &&
          d + width < 10.5 &&
          [2, 7, 14, 22, 148, 298, 540, 698, 1006, 1168].some(
            (n) => Math.abs(s - n) < 6,
          )
        )
          return;
        obj.updateMatrix();
        if (dest === trees || dest === grove) {
          // Slight wind lean and occasional crooked trunks.
          obj.matrix.elements[4] += h * 0.047 * Math.sin(s * 37);
          obj.matrix.elements[6] += h * 0.031 * Math.cos(d * 13);
        }
        dest.push([obj.matrix.clone(), new T.Color(color)]);
      }
      for (let j = 0; j < 84; j++) {
        const s = start + 48 * rand(),
          d = 2.6 + rand() ** 1.35 * 52,
          h =
            4 +
            (13 + 6 * Math.sin(s / 11 + side)) * rand() +
            (j % 11 === 0 ? 6 : 0);
        if (d < 17 && Math.sin(s / 16 + side * 2.1) > 0.24) continue;
        const w = Math.min(d * 5, h * (0.54 + 0.73 * rand()));
        scatter(
          d > 21 ? grove : trees,
          s,
          d,
          w,
          h,
          w,
          [0xacc2cc, 0xc6dbbc, 0xffebb1, 0x8ca7ac][j % 4],
        );
      }
      for (let j = 0; j < 86; j++) {
        const s = start + 48 * rand(),
          r = j < 15 ? 0.65 + rand() * 3.9 : 0.08 + 0.75 * rand() ** 3;
        const d = r * 1.36 + rand() ** 2 * (j < 15 ? 16 : 5);
        scatter(
          rocks,
          s,
          d,
          r,
          r * (0.72 + rand() * 1.1),
          r * (0.68 + 0.61 * rand()),
          [0xa29c92, 0x807979, 0xb6a99a, 0x877f73][j % 4],
          -0.24 * r,
        );
      }
      // Group plants by species and shelter, leaving bare soil between patches.
      for (let j = 0; j < 66; j++) {
        const s = start + rand() * 48,
          d = 0.39 + rand() ** 2 * 5.4,
          shrub = j % 5 === 0,
          h = shrub ? 0.59 + rand() * 0.49 : 0.22 + rand() * 0.39,
          color = shrub
            ? [0x699634, 0x478452, 0x92ad35][j % 3]
            : [0xa4ae48, 0xcebc66, 0x668532, 0x899c39][j % 4];
        for (let k = 0; k < 5; k++) {
          const size = h * (1 - k * 0.11);
          scatter(
            shrub ? shrubs : tufts,
            s + (rand() - 0.5) * 1.9,
            Math.max(0.24, d + rand() - 0.5),
            size * 1.35,
            size,
            size * 1.35,
            color,
            -0.067,
          );
        }
      }
    }
    // The island between the two trails widens and narrows with each bend.
    for (let s = start; s <= start + 48; s++) {
      const extent = split(s) - width + 0.18;
      for (let k = -2; k <= 2; k++) {
        const x = cx(s) + (extent * k) / 2,
          y = cy(s) - 0.08 + 0.54 * (1 - k * k * 0.25);
        const i = p.length / 3;
        p.push(x, y, -s);
        uvs.push(x * 0.23, s * 0.23);
        c.push(0.13, 0.215, 0.047);
        if (k > -2 && s > start) idx.push(i - 6, i - 5, i - 1, i - 1, i - 5, i);
      }
      if (s >= start + 48) continue;
      for (let j = 0; j < 10; j++) {
        const h = rand() * 0.51 + 0.27,
          t = (rand() - 0.5) * 1.82,
          along = s + rand();
        stamp.position.set(
          cx(along) + extent * t,
          cy(along) + 0.34 - 0.54 * t * t,
          -along,
        );
        stamp.rotation.y = j * 2.4;
        stamp.scale.set(h * 1.5, h, h * 1.5);
        stamp.updateMatrix();
        const shrub = j === 0 || (s % 5 === 0 && j < 4);
        (shrub ? shrubs : tufts).push([
          stamp.matrix.clone(),
          new T.Color(shrub ? 0x60912e : j % 2 ? 0xbcb250 : 0x7b9e37),
        ]);
      }
      if (s > 26 && s % 8 === 0 && rand() > 0.32) {
        stamp.position.set(cx(s), cy(s) + 0.25, -s);
        stamp.scale.set(4 + rand() * 2, 6 + rand() * 10, 4);
        stamp.updateMatrix();
        trees.push([stamp.matrix.clone(), new T.Color(0xe7efca)]);
      }
    }
    // Frame the start from outside each lane. The lower branches cast
    // broken shadows across the boards before the first gate.
    if (start === 0) {
      for (const x of [0, split(3) + width + 3.1]) {
        stamp.position.set(cx(3) + x, x ? height(3, 3.1, 1) : cy(3), -3);
        stamp.rotation.y = x * 0.5;
        stamp.scale.set(12, 14, 11);
        stamp.updateMatrix();
        trees.push([stamp.matrix.clone(), new T.Color(0xc4d6be)]);
      }
    }
    const slope = new T.Mesh(geometry(p, c, idx, uvs), earth);
    slope.receiveShadow = true;
    g.add(slope);
    function batch(geo, mat, items, cast) {
      const mesh = new T.InstancedMesh(geo, mat, items.length);
      items.forEach(([matrix, color], i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, color);
      });
      mesh.castShadow = cast;
      mesh.receiveShadow = true;
      g.add(mesh);
      return mesh;
    }
    const pines = batch(forest, pineMat, trees, true);
    batch(canopy, pineMat, grove, false);
    const stones = batch(granite, rock, rocks, true);
    const herbs = batch(grass, lit, tufts, false);
    const bushes = batch(brush, lit, shrubs, false);
    chunks.push({ g, start, pines, herbs, bushes, stones });
  }
  const light = new T.Vector3(39, 39, -18);
  function update(s) {
    sky.position.set(cx(s), cy(s), -s);
    for (let i = 0; i < 7; i++) {
      const k = Math.floor(s / 14) + i,
        d = k * 14;
      stamp.position.set(cx(d) + Math.sin(k * 21.3) * 9, cy(d) + 6, -d);
      stamp.scale.set(10 + Math.sin(k) * 4, 20, 1);
      stamp.rotation.y = 0;
      stamp.updateMatrix();
      rays.setMatrixAt(i, stamp.matrix);
    }
    rays.instanceMatrix.needsUpdate = true;
    rays.frustumCulled = false;
    sun.target.position.set(cx(s + 10), cy(s + 10), -s - 10);
    sun.position.copy(sun.target.position).add(light);
    for (const { g, start, pines, herbs, bushes, stones } of chunks) {
      g.visible = start < s + 242 && start + 48 > s - 32;
      stones.visible = start < s + 133;
      pines.geometry = start < s + 78 ? forest : canopy;
      herbs.visible = bushes.visible = start < s + 65;
    }
  }
  update(0);
  return update;
}
