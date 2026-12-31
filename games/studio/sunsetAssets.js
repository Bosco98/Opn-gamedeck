import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { TextureLoader, SRGBColorSpace, RepeatWrapping } from "three";
import bayUrl from "./sunsetArt/bay.webp";
import sunsetUrl from "./sunsetArt/ember.webp";
import {
  Group,
  Mesh,
  MeshStandardMaterial,
  Float32BufferAttribute,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
export let horizon, evening;

// Collapse static colour blocks to one draw per repeated prop.
function bakeProp(model) {
  model.updateMatrixWorld(true);
  const parts = [];
  model.traverse((child) => {
    if (!child.isMesh) return;
    const geo = child.geometry.clone().applyMatrix4(child.matrixWorld);
    const colors = new Float32Array(geo.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3)
      child.material.color.toArray(colors, i);
    geo.setAttribute("color", new Float32BufferAttribute(colors, 3));
    parts.push(geo);
  });
  const result = new Group();
  result.add(
    new Mesh(
      mergeGeometries(parts),
      new MeshStandardMaterial({ vertexColors: true, roughness: 0.78 }),
    ),
  );
  return result;
}
const models = new Map();
const files = import.meta.glob("./sunsetArt/*.glb", {
  query: "?url",
  import: "default",
  eager: true,
});
export async function loadSunsetModels() {
  const loader = new GLTFLoader();
  const panoramas = Promise.all(
    [bayUrl, sunsetUrl].map((url) => new TextureLoader().loadAsync(url)),
  );
  const meshes = Promise.all(
    Object.entries(files).map(async ([path, url]) => {
      const name = path.split("/").pop().slice(0, -4);
      const { scene } = await loader.loadAsync(url);
      models.set(
        name,
        ["pole", "house"].includes(name) ? bakeProp(scene) : scene,
      );
    }),
  );
  [[horizon, evening]] = await Promise.all([panoramas, meshes]);
  evening.colorSpace = SRGBColorSpace;
  evening.wrapS = RepeatWrapping;
  horizon.colorSpace = SRGBColorSpace;
  horizon.wrapS = RepeatWrapping;
}
export function piece(name) {
  const model = models.get(name);
  if (!model) throw Error("Missing Sculta model " + name);
  const clone = model.clone();
  clone.traverse((part) => {
    if (!part.isMesh) return;
    part.castShadow = true;
    part.receiveShadow = true;
  });
  return clone;
}
