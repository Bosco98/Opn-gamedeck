import * as T from "three";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { lightActors, createProbes } from "./probes.js";
import grid from "./art/grid.json";
import url from "./art/probes.bin?url";
import panorama from "./art/sky.hdr?url";
import atlas from "./art/light.png";
import crust from "./art/crust.webp";
import rough from "./art/rough.webp";
import grain from "./art/grain.webp";
import weave from "./art/weave.webp";
import thread from "./art/thread.webp";
import finish from "./art/finish.webp";
const flags = new URLSearchParams(location.search);
const loader = new T.TextureLoader();
const maps = [crust, grain, rough, weave, thread, finish, atlas].map(
  (src, i) => {
    const t = loader.load(src);
    if (i === 0 || i === 3) t.colorSpace = T.SRGBColorSpace;
    if (i !== 6) t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = i === 0 ? 8 : 2;
    return t;
  },
);
export function fabric(color: number) {
  return new T.MeshStandardMaterial({
    color,
    map: maps[3],
    normalMap: maps[4],
    roughnessMap: maps[5],
    normalScale: new T.Vector2(0.22, 0.22),
  });
}
export function snow() {
  const m = new T.MeshStandardMaterial({
    vertexColors: true,
    map: maps[0],
    normalMap: maps[1],
    roughnessMap: maps[2],
    normalScale: new T.Vector2(0.48, 0.48),
  });
  if (!flags.has("noAtlas"))
    m.onBeforeCompile = (s) => {
      s.uniforms.bounce = { value: maps[6] };
      s.vertexShader =
        "attribute vec2 gateUV; varying vec2 lightUV;\n" +
        s.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nlightUV=gateUV;",
        );
      s.fragmentShader =
        "uniform sampler2D bounce; varying vec2 lightUV;\n" +
        s.fragmentShader.replace(
          "#include <lights_fragment_end>",
          `#include <lights_fragment_end>
 reflectedLight.indirectDiffuse += material.diffuseColor * texture2D(bounce,lightUV).rgb * ${grid.range};`,
        );
    };
  return m;
}
export function alpine(scene: T.Scene, models: T.Group[]) {
  const dome = new T.Mesh(
    new T.SphereGeometry(530, 64, 36),
    new T.MeshBasicMaterial({
      side: T.BackSide,
      fog: false,
      depthWrite: false,
      color: 0xc8a3a4,
    }),
  );
  dome.rotation.x = -0.68;
  dome.scale.x = -1;
  dome.visible = false;
  dome.renderOrder = -5;
  const sun = new T.DirectionalLight(0xffcb9b, 1.82);
  sun.castShadow = !flags.has("noShadows");
  sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, {
    left: -34,
    right: 34,
    bottom: -30,
    top: 30,
    near: 1,
    far: 200,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.045;
  sun.shadow.bias = -0.00023;
  scene.add(
    sun,
    sun.target,
    dome,
    new T.HemisphereLight(0xa6ceff, 0xffdddd, 0.98),
  );
  scene.fog = new T.FogExp2(0xefd6db, 0.0056);
  const origins = models.map(() => new T.Vector3());
  const loading = Promise.all([
    new HDRLoader().loadAsync(panorama),
    fetch(url).then((r) => r.arrayBuffer()),
  ]).then(([sky, data]) => {
    dome.material.map = sky;
    dome.material.needsUpdate = true;
    dome.visible = true;
    const src = sky.image.data as Uint16Array,
      pixels = new Uint16Array(512 * 256 * 4);
    for (let y = 0; y < 256; y++)
      for (let x = 0; x < 512; x++) {
        const off = ((8 * y + 4) * 4096 + x * 8 + 4) * 4;
        pixels.set(src.subarray(off, off + 4), (512 * y + x) * 4);
      }
    const env = new T.DataTexture(
      pixels,
      512,
      256,
      T.RGBAFormat,
      T.HalfFloatType,
    );
    env.flipY = sky.flipY;
    env.mapping = T.EquirectangularReflectionMapping;
    env.needsUpdate = true;
    scene.environment = env;
    scene.environmentIntensity = 0.3;
    const probes = createProbes(data, grid);
    if (!flags.has("noProbes"))
      models.forEach((root, i) =>
        lightActors(root, {
          ...probes,
          uniforms: { ...probes.uniforms, gridOrigin: { value: origins[i] } },
        }),
      );
  });
  return {
    origins,
    loading,
    view(x: number, y: number, s: number) {
      dome.rotation.x = -0.72 + Math.max(0, s - 380) * 0.00063;
      dome.position.set(x, y, -s);
      sun.target.position.set(x, y - 6, -s - 12);
      sun.position.set(x - 48, y + 50, -s - 38);
    },
  };
}
