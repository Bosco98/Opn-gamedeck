import { Vector3, MathUtils } from "three";
import { joint } from "./motion.js";
export const forms = [
  {
    thigh: 0.713,
    shin: 0.687,
    arm: 0.421,
    forearm: 0.406,
    waist: 1.315,
    shoulder: 0.72,
    width: 0.251,
    neck: 1.068,
    shoe: 0.109,
    stance: 0.552,
  },
  {
    thigh: 0.747,
    shin: 0.716,
    arm: 0.458,
    forearm: 0.432,
    waist: 1.374,
    shoulder: 0.79,
    width: 0.32,
    neck: 1.16,
    shoe: 0.125,
    stance: 0.602,
  },
];
// Construct the hinge plane from the direction to the shoe. A fixed world
// pole can cross the shin mid-kick and turn the knee inside out.
export function hinge(root, tip, side, leg, form, fall = 0) {
  const d = tip.clone().sub(root);
  const upper = leg ? form.thigh : form.arm;
  const lower = leg ? form.shin : form.forearm;
  const angle = MathUtils.degToRad(leg ? 49 : 42);
  const minimum = Math.sqrt(upper * upper + lower * lower - 2 * upper * lower * Math.cos(angle));
  if (d.lengthSq() < 1e-8) d.set(0.1, leg ? -1 : 0.2, 0);
  if (d.length() < minimum) tip.copy(root).addScaledVector(d.normalize(), minimum);
  const pole = leg
    ? new Vector3(-d.y, d.x, 0).normalize().add(new Vector3(0, 0, side * 0.22))
    : new Vector3(-0.56, -1, side * 0.42);
  pole.lerp(leg ? new Vector3(0, 1, side * 0.3) : new Vector3(0, 0.08, side), fall);
  return joint(root, tip, pole, upper, lower);
}
