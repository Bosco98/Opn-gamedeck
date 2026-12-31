// One cycle per leg. At midstance the planted shoe moves back at court speed.
// Increase both cadence and step length as the player accelerates.
export function cadence(speed) {
  return Math.min(9 + speed * 0.59, speed * 5);
}

// Eight samples from support through toe-off, recovery and the next landing.
// Distances are in metres for a 3.2 m cycle. Pitch is in radians.
const travel = [0, -0.4, -0.68, -0.63, -0.31, 0.13, 0.49, 0.4];
const height = [0, 0.057, 0.3, 0.48, 0.45, 0.316, 0.15, 0.012];
const pitch = [0, 0.19, 0.97, 1.24, 1.02, 0.55, 0.08, -0.015];

function sample(keys, i, t) {
  const a = keys[i];
  const b = keys[(i + 1) % 8];
  // Hold a constant backward speed across the three contact samples.
  const start =
    keys === travel && (i === 7 || i <= 1) ? -0.4 : (b - keys[(i + 7) % 8]) / 2;
  const end =
    keys === travel && (i >= 6 || i === 0) ? -0.4 : (keys[(i + 2) % 8] - a) / 2;
  return (
    a +
    t *
      (start +
        t * (3 * (b - a) - 2 * start - end + t * (2 * (a - b) + start + end)))
  );
}

export function runFoot(phase, speed, out) {
  const cycle = ((phase * 4) / Math.PI) % 8;
  const i = Math.floor(cycle);
  const t = cycle - i;
  const length = (speed * 2 * Math.PI) / Math.max(5, cadence(speed));
  const power =
    Math.min(1, speed / 4) * (0.44 + 0.56 * Math.min(1, speed / 6.5));
  const lift = Math.max(0, sample(height, i, t));
  out.z = (sample(travel, i, t) * length) / 3.2;
  out.y = lift * power;
  out.pitch = sample(pitch, i, t) * power;
}
