// Adapted from The Lost Storm (MIT), 44ccbdc8c. See motion/LICENSE.
const SAMPLE = {
  lag: 0.029,
  cut: 0.85,
  settle: 0.0002,
  still: 0.026,
};
export function strideSample() {
  let seeded = false;
  let lastX = 0;
  let lastZ = 0;
  let x = 0;
  let z = 0;
  return (pose, dt, active, shared) => {
    const tracking = seeded && active;
    const travelX = pose.pos.x - lastX;
    const travelZ = pose.pos.z - lastZ;
    lastX = pose.pos.x;
    lastZ = pose.pos.z;
    seeded = active;
    const dx = pose.pos.x - x;
    const dz = pose.pos.z - z;
    if (
      !tracking ||
      dt <= 0 ||
      (dx === 0 &&
        dz === 0 &&
        pose.gait === 0 &&
        travelX === 0 &&
        travelZ === 0) ||
      Math.hypot(dx, dz) > SAMPLE.cut
    ) {
      x = pose.pos.x;
      z = pose.pos.z;
      return pose;
    }
    const span = dt / SAMPLE.lag;
    const blend = -Math.expm1(-span);
    const carry = 1 - blend / span - blend;
    const stepX = dx * blend + travelX * carry;
    const stepZ = dz * blend + travelZ * carry;
    x += stepX;
    z += stepZ;
    if (
      pose.gait === 0 &&
      Math.hypot(x - pose.pos.x, z - pose.pos.z) < SAMPLE.settle
    ) {
      x = pose.pos.x;
      z = pose.pos.z;
      return pose;
    }
    const speed = Math.hypot(stepX, stepZ) / dt;
    return {
      ...pose,
      ...(shared === true && pose.gait === 0
        ? {
            stoppingIn: 0,
          }
        : {}),
      pos: {
        x,
        z,
      },
      gait: speed < SAMPLE.still ? 0 : speed,
    };
  };
}
