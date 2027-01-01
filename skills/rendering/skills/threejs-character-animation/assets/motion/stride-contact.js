// Adapted from The Lost Storm (MIT), 44ccbdc8c. See motion/LICENSE.
import { Quaternion, Vector3 } from "three";
import { easeInOut } from "./motion-blend.js";
const CONTACT = {
  maleFloor: 0.055,
  femaleFloor: 0.018,
  roll: 0.038,
  reach: 0.085,
  legReach: 0.14,
  support: 0.62,
  release: 0.045,
  flight: 0.96,
  soften: 0.63,
};
function legOf(joint) {
  let leg = joint.parent;
  while (
    leg !== null &&
    !["thigh_l", "thigh_r", "DEF-thighL", "DEF-thighR"].includes(leg.name)
  )
    leg = leg.parent;
  return leg;
}
function adjustment(joint, sample, height, hip, scale, upper) {
  const original = new Vector3();
  const at = new Vector3();
  const anchor = new Vector3();
  const correction = new Vector3();
  const target = new Vector3();
  const thigh = hip ? null : (upper ?? legOf(joint));
  const rotation = new Quaternion();
  const swing = new Quaternion();
  const start = new Vector3();
  let planted = false;
  let applied = false;
  return {
    restore() {
      if (applied) {
        joint.position.copy(original);
        thigh?.quaternion.copy(rotation);
      }
      applied = false;
    },
    apply(floor, dt, weight, releasing) {
      const parent = joint.parent;
      if (parent === null || weight <= 0) {
        planted = false;
        correction.setScalar(0);
        return;
      }
      sample.getWorldPosition(at);
      const rise = at.y - floor - height * scale;
      if (releasing) {
        planted = false;
      } else if (hip) {
        correction.set(0, -Math.max(0, rise) * CONTACT.soften, 0);
      } else {
        const support = 1 - easeInOut(rise / (CONTACT.roll * scale));
        if (support > CONTACT.support && !planted)
          anchor.copy(at).add(correction);
        planted = support > CONTACT.support;
        target
          .subVectors(anchor, at)
          .setY(0)
          .clampLength(
            0,
            (thigh === null ? CONTACT.reach : CONTACT.legReach) * scale,
          );
        if (planted) anchor.copy(at).add(target);
        else target.setScalar(0);
        correction.lerp(
          target,
          planted ? 1 : -Math.expm1(-dt / CONTACT.release),
        );
      }
      original.copy(joint.position);
      if (thigh !== null && thigh.parent !== null) {
        rotation.copy(thigh.quaternion);
        thigh.parent
          .worldToLocal(target.copy(at).addScaledVector(correction, weight))
          .sub(thigh.position)
          .normalize();
        thigh.parent
          .worldToLocal(start.copy(at))
          .sub(thigh.position)
          .normalize();
        swing.setFromUnitVectors(start, target);
        thigh.quaternion.premultiply(swing);
        applied = true;
        return;
      }
      joint.getWorldPosition(target).addScaledVector(correction, weight);
      joint.position.copy(parent.worldToLocal(target));
      applied = true;
    },
  };
}

const defaults = [
  { foot: "foot_l", toe: "ball_l", height: CONTACT.maleFloor },
  { foot: "foot_r", toe: "ball_r", height: CONTACT.maleFloor },
  { foot: "DEF-footL", toe: "DEF-toeL", height: CONTACT.femaleFloor },
  { foot: "DEF-footR", toe: "DEF-toeR", height: CONTACT.femaleFloor },
];
function ancestor(node, parent) {
  for (let p = node.parent; p; p = p.parent) if (p === parent) return true;
  return false;
}
export function strideContact(root, scale = 1, options = {}) {
  if (!Number.isFinite(scale) || scale <= 0)
    throw new RangeError("Expected a positive scale");
  const feet = [];
  for (const { foot, toe, height, thigh } of options.feet ?? defaults) {
    const ankle = root.getObjectByName(foot),
      tip = root.getObjectByName(toe);
    if (!options.feet && (!ankle || !tip)) continue;
    const upper = thigh ? root.getObjectByName(thigh) : undefined;
    if (
      !ankle ||
      !tip ||
      !ancestor(tip, ankle) ||
      !Number.isFinite(height) ||
      (thigh && (!upper || !upper.parent || !ancestor(ankle, upper)))
    )
      throw new Error("Check contact chain and height for " + foot);
    feet.push(adjustment(ankle, tip, height, false, scale, upper));
  }
  if (!feet.length)
    throw new Error("No feet found. Supply options.feet for this skeleton.");
  const { pelvis = "pelvis", flight = CONTACT.flight } = options;
  const hip = pelvis ? root.getObjectByName(pelvis) : null;
  if (options.pelvis && !hip) throw new Error("Missing pelvis " + pelvis);
  const lift = hip ? adjustment(hip, hip, flight, true, scale) : null;
  return {
    restore() {
      lift?.restore();
      for (const foot of feet) foot.restore();
    },
    apply(floor, dt, weight, jog = 0, releasing = false) {
      lift?.apply(floor, dt, jog, releasing);
      for (const foot of feet) foot.apply(floor, dt, weight, releasing);
    },
  };
}
