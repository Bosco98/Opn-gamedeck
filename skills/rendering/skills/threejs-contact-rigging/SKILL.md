---
name: threejs-contact-rigging
description: Keep one or both hands on a moving object in Three.js. Use for lifting, carrying, stacking, tools or controls when a posed grip slides, floats or penetrates the prop. Solve two-bone arm IK and measure the rendered palm against a surface target.
---

# Three.js contact rigging

Use the [contact runtime](assets/contact.js) on an existing animated skeleton. It rotates a shoulder, elbow and wrist for each hand. Locomotion, finger poses, torso lean and prop dynamics remain in the game. For a mechanic that needs grip forces or joint limits, enforce them in the simulation.

## Calibrate once per rig and prop

1. **Choose who drives the object.** Let gameplay or physics own the load. For a two-handed tool driven by the dominant hand, solve just the support hand against the tool. Parenting the target beneath a solved arm creates a feedback loop.
2. **Pick a contact patch.** Raycast the actual prop from outside the intended grip and save the hit in prop space. Check the outward normal. A crate rib can sit several millimetres beyond its recessed panel. Locate a vertex on the skinned glove with most of its weight on the matching hand. Save the mesh name and vertex index for this export. Refit them after remeshing, compression that reorders vertices or an outfit change.
3. **Pose by eye.** Fit fingers and orient the palm to the surface. Record the wrist's world quaternion relative to the prop and choose a prop-local elbow pole that points away from the torso. Check both arms throughout the reach. Move the feet, shoulder or prop to resolve overreach.
4. **Check transforms.** Use a direct shoulder → elbow → wrist bone chain with positive uniform scale, independent arms and current world matrices. Bake axis or scale corrections at import where needed. Rigs with intervening twist or helper bones need their own chain adapter.

This calibration uses a regular mesh hit with a face normal and an already posed wrist. Update the object's world matrix before casting. For instanced props include the instance transform in the target frame.

```js
import { Matrix3, Matrix4, Quaternion } from "three";
import { createGrip, sampleContact } from "./contact.js";

function calibrate(prop, hit, { shoulder, elbow, wrist, mesh, vertex, pole }) {
  prop.updateWorldMatrix(true, false);
  const inverse = prop.matrixWorld.clone().invert();
  const instance = new Matrix4();
  if (hit.instanceId !== undefined) hit.object.getMatrixAt(hit.instanceId, instance);
  const toProp = inverse.clone().multiply(hit.object.matrixWorld).multiply(instance);
  const point = hit.point.clone().applyMatrix4(inverse);
  const normal = hit.face.normal.clone()
    .applyNormalMatrix(new Matrix3().getNormalMatrix(toProp));
  const orientation = prop.getWorldQuaternion(new Quaternion()).invert()
    .multiply(wrist.getWorldQuaternion(new Quaternion())).normalize();
  return { shoulder, elbow, wrist, mesh, vertex, pole, point, normal, orientation };
}

const grip = createGrip([leftHand, rightHand]); // calibrated records
```

## Apply once per displayed pose

If using `characterMotion` from `threejs-skills/motion`, replace `mixer.update(dt)` below with `motion.update(dt, movement)` so gait and foot planting finish before the arms solve. The two updates would otherwise advance the same mixer twice.

Copy [contact.js](assets/contact.js) into your project with Three.js r180, or import the same names from `threejs-skills/contact` when installed. Positions use scene units. The following sequence assumes metres.

```js
function pose(dt, prop, weight) {
  grip.restore();
  mixer.update(dt);
  // Set interpolated actor and prop transforms, torso lean and finger curl here.
  const metrics = grip.apply(prop, weight);
  if (weight === 1) recordHold(metrics);
}
```

- Restore before the next mixer sample, including cancellation, scrubbing and final release. A mixer may skip an unchanged track. Restore custom spine and finger overrides separately.
- Ease `weight` from 0 to 1 while the load rests on its support. Keep it at 1 through lifting, turning, lowering and contact with the destination. Ease it back to 0 while leaving the load on the destination. To clear a raised rim, stage the hand farther outward during the approach. Continue an interrupted blend from its current weight.
- `apply` returns one result per hand, or an empty array at zero weight. `clamp` reports the wrist distance beyond the arm's reach in the full solve. Use the other fields to judge the final blended pose. For a separate audit, call `sampleContact(prop, leftHand)` after all pose changes.
- `offset` is the 3D distance from the deformed vertex to the saved hit. Along the surface normal, `gap` measures outward separation and `penetration` inward overlap. `slip` is tangential distance. Multiply by 1,000 to report millimetres in a metre-scale scene.

## Verify the hold

Run the [synthetic checks](scripts/contact.test.js) with `node --test scripts/contact.test.js` from this skill folder in a checkout with Three.js installed. They exercise a mixed-weight glove, a moving parent, interrupt and restore, scale, unreachable targets and invalid chains.

Then replay the same gameplay motion with and without tracking. Report duration, pose count, sample rate, worst error per hand, reach clamps and the largest visible overlap. Inspect the palm neighbourhood, fingertips, cuffs and torso from the gameplay camera and a close side view, including between keyframes. A clean vertex sample cannot rule out a triangle intersection. Start playtests muted.

[Conceptual Smooth Rigging](https://github.com/gokayfem/conceptual-smooth-rigging) inspired the use of scene contacts as a motion check. The runtime and synthetic fixtures here are independently implemented in Three.js.
