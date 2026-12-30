// Metres from road centre to the start of standing water. Bake this same
// shape into the track mesh and sample it at the physical tire positions.
import { extra, asphalt } from "./road.js";
import { length, routeIndex } from "./circuit.js";
export function waterline(s, side) {
  const t = (s * 2 * Math.PI) / length;
  return (
    extra + (routeIndex === 1 ? 3.6 : routeIndex === 2 ? 3.85 : 4.18) +
    0.81 * Math.sin(t * 21 + side * 1.2) +
    0.74 * Math.cos(t * 49 + side * 0.4) +
    0.24 * Math.sin(t * 95)
  );
}
export function onWater(s, x) {
  return Math.abs(x) < asphalt - 0.19 && Math.abs(x) > waterline(s, Math.sign(x));
}
