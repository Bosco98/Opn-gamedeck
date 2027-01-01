import * as T from "three";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { optics, loadProbes, lightActors, wetGround } from "../src/index.js";

// Silent by construction. This example has no audio code or audio assets.
const canvas = document.querySelector("canvas");
const output = document.querySelector("output");
async function run() {
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(44, 1, 0.01, 60);
  const view = optics(canvas, scene, camera);
  view.renderer.debug.onShaderError = () => {
    throw new Error("Shader failed to compile");
  };
  const grid = await (await fetch("grid.json")).json();
  const loader = new T.TextureLoader();
  const [probes, light, hdr, map, normalMap, roughnessMap] = await Promise.all([
    loadProbes("crossing.bin", grid),
    loader.loadAsync("light.jpg"),
    new HDRLoader().loadAsync("sky.hdr"),
    ...["Diffuse", "nor_gl", "arm"].map((k) => loader.loadAsync(k + ".jpg")),
  ]);
  scene.environment = scene.background = hdr;
  hdr.mapping = T.EquirectangularReflectionMapping;
  scene.backgroundRotation.y = scene.environmentRotation.y = 2.58;
  scene.environmentIntensity = 0.56;
  scene.backgroundBlurriness = 0.18;
  scene.fog = new T.FogExp2(0xa8bad1, 0.28);
  const key = new T.DirectionalLight(0xffdfb2, 2.15);
  key.position.set(-0.58, 0.73, -0.9);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, {
    left: -1.5,
    right: 1.5,
    top: 1.5,
    bottom: -1.5,
    near: 0.01,
    far: 5,
  });
  key.shadow.normalBias = 0.00085;
  scene.add(key, new T.HemisphereLight(0xb6d6ff, 0xbba094, 0.59));
  map.colorSpace = T.SRGBColorSpace;
  for (const t of [map, normalMap, roughnessMap]) {
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(12, 12);
    t.anisotropy = Math.min(16, view.renderer.capabilities.getMaxAnisotropy());
  }
  const surface = wetGround({
    crossingGrade: true,
    material: new T.MeshStandardMaterial({
      map,
      normalMap,
      roughnessMap,
      roughness: 0.74,
    }),
    reflection: view.reflection,
    light,
    grid,
    pools: [
      [0, 0.19, 0.63, 0.37],
      [-0.8, -0.4, 0.35, 0.25],
    ],
  });
  const ground = new T.Mesh(new T.PlaneGeometry(12, 12), surface.material);
  ground.rotation.x = -Math.PI / 2;
  ground.position.z = -3;
  ground.receiveShadow = true;
  scene.add(ground);
  const actors = new T.Group();
  scene.add(actors);
  function ball(x, z, r, color, metalness, roughness) {
    const mesh = new T.Mesh(
      new T.SphereGeometry(r, 96, 64),
      new T.MeshStandardMaterial({ color, metalness, roughness }),
    );
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.position.set(x, r, z);
    actors.add(mesh);
    return mesh;
  }
  const copper = ball(-0.084, -0.13, 0.154, 0xf07738, 0.84, 0.21);
  ball(0.15, -0.045, 0.092, 0x123e4b, 0.48, 0.12);
  ball(0.25, -0.15, 0.054, 0xffedc9, 0.08, 0.37);
  lightActors(actors, probes, { crossingGrade: true });
  const clock = new T.Clock(),
    ray = new T.Raycaster();
  let orbit = true,
    phase = 0,
    time = 0;
  function resize() {
    view.resize();
    const { width, height, samples } = view.target;
    output.textContent =
      grid.counts.reduce((a, b) => a * b).toLocaleString("en-US") +
      " probes · " +
      width +
      " × " +
      height +
      " · " +
      (samples ? "4× MSAA" : "2× supersampling");
  }
  resize();
  window.addEventListener("resize", resize);
  document.querySelector("#motion").onclick = (e) => {
    orbit = !orbit;
    e.currentTarget.textContent = orbit ? "Pause orbit" : "Resume orbit";
  };
  document.querySelector("#splash").onclick = () =>
    surface.splash(0, 0.2, time, true);
  canvas.onpointerdown = (e) => {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(
        ((e.clientX - r.left) * 2) / r.width - 1,
        1 - ((e.clientY - r.top) * 2) / r.height,
      ),
      camera,
    );
    const hit = ray.intersectObject(ground)[0]?.point;
    if (hit && surface.wet(hit.x, hit.z))
      surface.splash(hit.x, hit.z, time, true);
  };
  const center = new T.Vector3(0, 0.104, 0);
  function frame() {
    const dt = clock.getDelta();
    time += dt;
    if (orbit) phase += dt;
    camera.position.set(
      0.25 * Math.sin(phase * 0.36),
      0.29,
      Math.max(0.85, 0.78 / camera.aspect),
    );
    camera.lookAt(center);
    copper.position.x = -0.105 + 0.026 * Math.sin(phase * 0.7);
    surface.update(time);
    view.draw(ground, camera.position.distanceTo(center));
    requestAnimationFrame(frame);
  }
  frame();
}
run().catch((error) => {
  output.textContent = error.message;
  console.error(error);
});
