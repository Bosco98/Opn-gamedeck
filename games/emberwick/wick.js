import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import wickURL from "./wick.glb?url";

// Sculta parts share their origin with the joint they rotate about.
function build(model, slot) {
  function group(parent, x, y, z, ...names) {
    const joint = new T.Group();
    joint.position.set(x, y, z);
    parent.add(joint);
    for (const name of names) {
      const part = model.getObjectByName(name).clone();
      const silk = name === "neck" || name === "knot";
      const color = silk && slot ? 0x26dfff : part.material.color;
      part.material = new T.MeshLambertMaterial({
        color,
        emissive: silk ? color : 0,
        emissiveIntensity: 0.48,
      });
      joint.add(part);
    }
    return joint;
  }
  const root = new T.Group();
  const body = group(root, 0, 0.68, 0, "tunic", "belt", "buckle", "neck", "knot");
  const sides = [-1, 1].map((d) => {
    const hip = group(body, 0, 0, d * 0.09, "thigh");
    const knee = group(hip, 0, -0.31, 0, "shin", "boot", "cuff");
    const shoulder = group(body, 0, 0.3, d * 0.21, "sleeve");
    const elbow = group(shoulder, 0, -0.215, 0, "wrist", "hand");
    return { d, hip, knee, shoulder, elbow };
  });
  const neck = new T.Vector3();
  function animate(p, t) {
    root.visible = !!p;
    if (!p) return;
    const running = Math.min(1, Math.abs(p.vx) / 8);
    root.position.set(p.x, p.y, 0);
    root.scale.x = p.face;
    body.position.y = 0.68 + (p.floor ? Math.abs(Math.sin(t * 16)) * 0.055 * running : 0);
    body.rotation.z = p.dash ? -0.75 : -0.19 * running;
    for (const { d, hip, knee, shoulder, elbow } of sides) {
      const swing = p.floor ? Math.sin(t * 16) * running : 1.17;
      hip.rotation.z = 0.17 * d + d * swing * 0.84 + 0.25 * running;
      knee.rotation.z = p.floor ? -0.12 - running * Math.max(0.1, d * Math.cos(t * 16)) : -0.45;
      shoulder.rotation.z = 0.18 * d - 0.45 - d * swing * 0.99;
      elbow.rotation.z = 0.45 + 0.83 * running;
    }
    body.localToWorld(neck.set(0, 0.77, 0));
  }
  return { root, animate, neck };
}
export function loadWicks(scene) {
  const wicks = [];
  new GLTFLoader().load(wickURL, ({ scene: model }) => {
    for (let slot = 0; slot < 2; slot++) {
      const wick = build(model, slot);
      scene.add(wick.root);
      wicks.push(wick);
    }
  });
  return wicks;
}
