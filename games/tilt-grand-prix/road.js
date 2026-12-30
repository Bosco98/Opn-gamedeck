// Dimensions in metres. Extend each verge together with its barriers and scenery.
export const extra = 2;
export const asphalt = 6 + extra;
export const laneLimit = asphalt - 0.09;
export const roadOffset = (x) => x + Math.sign(x) * extra;
