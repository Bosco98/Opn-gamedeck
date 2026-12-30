import { InstancedMesh, Matrix4, MeshLambertMaterial, Float32BufferAttribute } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import markerURL from "./delineator.glb?url";

// Bake the separate Sculta parts into one vertex-colored mesh. All the
// markers on the circuit then cost one draw call per camera.
export function addMarkers(scene, positions) {
  if (!positions.length) return;
  new GLTFLoader().load(markerURL, ({ scene: model }) => {
    model.updateMatrixWorld();
    const parts = [];
    model.traverse((node) => {
      if (!node.isMesh) return;
      const geometry = node.geometry.applyMatrix4(node.matrixWorld);
      const colors = new Float32Array(geometry.attributes.position.count * 3);
      for (let i = 0; i < colors.length; i += 3) node.material.color.toArray(colors, i);
      geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
      parts.push(geometry);
    });
    const markers = new InstancedMesh(
      mergeGeometries(parts),
      new MeshLambertMaterial({ vertexColors: true }),
      positions.length,
    );
    const matrix = new Matrix4();
    positions.forEach((point, i) => markers.setMatrixAt(i, matrix.makeTranslation(point)));
    scene.add(markers);
  });
}
