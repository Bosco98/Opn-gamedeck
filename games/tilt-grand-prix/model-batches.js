import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Sculta reuses a single geometry for identical parts such as the four light
// bezels. Bake the node's transform into a private copy before merging by finish.
export function modelBatches(model) {
  model.updateMatrixWorld(true);
  const parts = new Map();
  model.traverse((o) => {
    if (!o.isMesh) return;
    const key = o.material.name;
    if (!parts.has(key)) parts.set(key, []);
    parts.get(key).push(o.geometry.clone().applyMatrix4(o.matrixWorld));
  });
  return Array.from(parts, ([key, list]) => [key, mergeGeometries(list)]);
}
