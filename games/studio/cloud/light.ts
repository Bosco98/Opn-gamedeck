import * as T from "three";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { createProbes, lightActors } from "./bake/probes.js";
import grid from "./art/grid.json";
import fieldURL from "./art/probes.bin?url";
import skyURL from "./art/sky.hdr?url";
import stone from "./art/stoneDiffuse.jpg";
import normal from "./art/stonenor_gl.jpg";
import arm from "./art/stonearm.jpg";
import rock from "./art/rock_face_03Diffuse.jpg";
import rockN from "./art/rock_face_03nor_gl.jpg";
import rockA from "./art/rock_face_03arm.jpg";
import weave from "./art/weave.webp";
import thread from "./art/thread.webp";
import finish from "./art/finish.webp";
import atlas from "./art/light.png";
import { cx, cy, local } from "./ride.ts";
import { loadRushBike } from "../rushBike.js";
const flags = new URLSearchParams(location.search);
const maps: T.Texture[] = [];
let sky: T.DataTexture,
  env: T.DataTexture,
  field: ReturnType<typeof createProbes>;
export async function loadPass() {
  const loader = new T.TextureLoader();
  const [hdr, bytes, textures] = await Promise.all([
    new HDRLoader().loadAsync(skyURL),
    fetch(fieldURL).then((r) => r.arrayBuffer()),
    Promise.all(
      [
        stone,
        normal,
        arm,
        rock,
        rockN,
        rockA,
        weave,
        thread,
        finish,
        atlas,
      ].map((url) => loader.loadAsync(url)),
    ),
    loadRushBike(),
  ]);
  field = createProbes(bytes, grid);
  sky = hdr;
  const src = hdr.image.data as Uint16Array,
    small = new Uint16Array(512 * 256 * 4);
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 512; x++) {
      const pos = ((y * 8 + 4) * 4096 + x * 8 + 4) * 4;
      small.set(src.subarray(pos, pos + 4), (y * 512 + x) * 4);
    }
  env = new T.DataTexture(small, 512, 256, T.RGBAFormat, T.HalfFloatType);
  env.mapping = T.EquirectangularReflectionMapping;
  env.flipY = hdr.flipY;
  env.needsUpdate = true;
  textures.forEach((map, i) => {
    if (i % 3 === 0 && i < 9) map.colorSpace = T.SRGBColorSpace;
    if (i !== 9) map.wrapS = map.wrapT = T.RepeatWrapping;
    map.anisotropy = i === 0 ? 16 : 4;
    maps.push(map);
  });
}
export function surface(i: number) {
  return new T.MeshStandardMaterial({
    map: maps[i],
    normalMap: maps[i + 1],
    roughnessMap: maps[i + 2],
    normalScale: new T.Vector2(0.68, 0.68),
  });
}
export function paving() {
  const m = surface(0);
  if (flags.has("noAtlas")) return m;
  m.onBeforeCompile = (shader) => {
    shader.uniforms.bounceMap = { value: maps[9] };
    shader.vertexShader =
      "attribute vec2 lightCoord; varying vec2 vLightCoord;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n vLightCoord=lightCoord;",
      );
    shader.fragmentShader =
      "uniform sampler2D bounceMap; varying vec2 vLightCoord;\n" +
      shader.fragmentShader.replace(
        "#include <lights_fragment_end>",
        `#include <lights_fragment_end>
 reflectedLight.indirectDiffuse+=material.diffuseColor*texture2D(bounceMap,vLightCoord).rgb*${grid.range};`,
      );
  };
  return m;
}
export function suit(root: T.Group) {
  const material = surface(6);
  material.vertexColors = true;
  material.normalScale.setScalar(0.22);
  root.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return;
    const g = obj.geometry as T.BufferGeometry;
    const pos = g.getAttribute("position"),
      n = g.getAttribute("normal"),
      uv = [];
    for (let v = 0; v < pos.count; v++) {
      const x = pos.getX(v),
        y = pos.getY(v),
        z = pos.getZ(v);
      uv.push(
        (Math.abs(n.getX(v)) > 0.65 ? z : x) * 1.7,
        (Math.abs(n.getY(v)) > 0.65 ? z : y) * 1.7,
      );
    }
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    obj.material = material;
    obj.receiveShadow = true;
  });
  // Transform world coordinates back to the repeated, unbent bake module.
  const offset = new T.Vector3();
  const probes = {
    ...field,
    uniforms: { ...field.uniforms, gridOrigin: { value: offset } },
  };
  if (!flags.has("noProbes")) lightActors(root, probes);
  return (s: number) => offset.set(cx(s) - 3, cy(s) + 0.25, -s + local(s) - 32);
}
export function lighting(scene: T.Scene) {
  const dome = new T.Mesh(
    new T.SphereGeometry(700, 72, 48),
    new T.MeshBasicMaterial({
      map: sky,
      side: T.BackSide,
      fog: false,
      color: 0xaaa5aa,
      depthWrite: false,
    }),
  );
  dome.scale.x = -1;
  dome.renderOrder = -2;
  scene.environment = env;
  scene.environmentIntensity = 0.28;
  scene.fog = new T.FogExp2(0xffdec3, 0.0062);
  const sun = new T.DirectionalLight(0xffd49a, 3.05);
  sun.castShadow = !flags.has("noShadows");
  Object.assign(sun.shadow.camera, {
    left: -23,
    right: 23,
    bottom: -22,
    top: 22,
    near: 1,
    far: 124,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.normalBias = 0.018;
  sun.shadow.bias = -0.00015;
  scene.add(
    dome,
    sun,
    sun.target,
    new T.HemisphereLight(0xe3edff, 0xffb798, 1.04),
  );
  return (s: number) => {
    dome.position.set(cx(s), cy(s), -s);
    sun.target.position.set(cx(s + 10), cy(s + 10), -s - 10);
    sun.position.set(cx(s + 10) - 42, cy(s + 10) + 39, -s - 37);
  };
}
