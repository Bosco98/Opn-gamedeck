// Adapted from The Lost Storm (MIT), 44ccbdc8c. See motion/LICENSE.
export const GAIT = {
  minSpeed: 0.15,
  switchMargin: 0.25,
  hurryCost: 1.5,
};
function misfit(gait, scale, speed) {
  const stretch = Math.log(speed / (gait.groundSpeed * scale));
  return stretch > 0 ? stretch * GAIT.hurryCost : -stretch;
}
export function chooseGait(gaits, scale, speed, current) {
  if (speed < GAIT.minSpeed || gaits.length === 0) return null;
  let best = 0;
  for (let index = 0; index < gaits.length; index += 1) {
    const gait = gaits[index];
    const leader = gaits[best];
    if (
      gait !== undefined &&
      leader !== undefined &&
      misfit(gait, scale, speed) < misfit(leader, scale, speed)
    )
      best = index;
  }
  const held = gaits[current];
  const bestGait = gaits[best];
  const index =
    held !== undefined &&
    bestGait !== undefined &&
    misfit(held, scale, speed) - misfit(bestGait, scale, speed) <
      GAIT.switchMargin
      ? current
      : best;
  const chosen = gaits[index];
  return chosen === undefined
    ? null
    : {
        index,
        rate: speed / (chosen.groundSpeed * scale),
      };
}
