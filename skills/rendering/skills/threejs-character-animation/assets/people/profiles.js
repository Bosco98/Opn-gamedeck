const base = {
  name: 'Miles',
  skin: 0xbb8060,
  hairStyle: 'wave',
  hairColor: 0x24191a,
  beard: true,
  faceWidth: 1,
  jawWidth: 1,
  noseScale: 1,
  lips: 1,
  eyes: 0x4a2f1c,
  // For a face without a beard: 0 is freshly shaved, 1 two days later.
  shave: 0,
  build: 1,
  legs: 1,
  // 0 has broad shoulders and narrow hips, 1 the other way round.
  figure: 0,
  muscle: 1,
  weight: 1,
  freckles: 0,
  // Clothes: the cut of the shirt, how wide it is, and the colours.
  design: 'chest',
  loose: 1,
  jersey: 0xd9482b,
  trim: 0x23262b,
  accent: 0xf0ece2,
  shorts: 0x23262b,
  seed: 12,
  // The speeds this character likes, in m/s, for the game to steer it with. The
  // movement itself follows whatever speed it is given.
  walk: 1.32,
  run: 3.62,
  gait: {},
};
export const profiles = Object.freeze({
  miles: Object.freeze(base),
  sam: Object.freeze({
    ...base,
    name: 'Sam',
    skin: 0x7b4f3c,
    lips: 1.12,
    hairStyle: 'bun',
    hairColor: 0x20191b,
    beard: false,
    faceWidth: 0.93,
    jawWidth: 0.86,
    noseScale: 0.92,
    build: 0.9,
    legs: 0.89,
    figure: 1,
    muscle: 0.9,
    design: 'panel',
    jersey: 0x1d8f8a,
    trim: 0x1f2f33,
    accent: 0xf3c04b,
    shorts: 0x1f2426,
    seed: 48,
    walk: 1.21,
    run: 3.36,
  }),
  kit: Object.freeze({
    ...base,
    name: 'Kit',
    skin: 0xdca585,
    eyes: 0x4f6b78,
    shave: 0.7,
    hairStyle: 'crop',
    hairColor: 0x6b3120,
    beard: false,
    faceWidth: 1.06,
    jawWidth: 1.08,
    noseScale: 1.07,
    build: 1.095,
    legs: 1.1,
    muscle: 1.06,
    design: 'split',
    jersey: 0xe9e6de,
    trim: 0x3d5a80,
    accent: 0xd9482b,
    shorts: 0x2b3440,
    seed: 95,
    walk: 1.45,
    run: 3.92,
  }),
  ada: Object.freeze({
    ...base,
    name: 'Ada',
    skin: 0xe6b598,
    eyes: 0x5c7a55,
    hairStyle: 'bun',
    hairColor: 0x9a4a22,
    beard: false,
    faceWidth: 0.94,
    jawWidth: 0.85,
    noseScale: 0.88,
    build: 0.92,
    legs: 1.03,
    figure: 1,
    muscle: 0.86,
    freckles: 1,
    design: 'plain',
    jersey: 0xe2a72e,
    trim: 0x2a2a2c,
    accent: 0xf3efe6,
    shorts: 0x2a2a2c,
    seed: 31,
    walk: 1.4,
    run: 3.75,
  }),
  noor: Object.freeze({
    ...base,
    name: 'Noor',
    skin: 0x93664a,
    hairStyle: 'crop',
    hairColor: 0x17120f,
    faceWidth: 1.05,
    jawWidth: 1.1,
    noseScale: 1.1,
    build: 1.12,
    legs: 0.94,
    weight: 1.05,
    design: 'hoops',
    jersey: 0x2f6b4a,
    trim: 0xdcd6c6,
    accent: 0xdcd6c6,
    shorts: 0x26292a,
    seed: 73,
    walk: 1.25,
    run: 3.4,
  }),
});

export function resolveProfile(options) {
  const p = { ...base, ...options };
  for (const key of Object.keys(p))
    if (!Object.hasOwn(base, key)) throw new Error('Unknown character property ' + key);
  for (const [key, min, max] of [
    ['build', 0.88, 1.12],
    ['legs', 0.88, 1.12],
    ['faceWidth', 0.9, 1.1],
    ['jawWidth', 0.83, 1.17],
    ['noseScale', 0.8, 1.2],
    ['lips', 0.7, 1.3],
    ['shave', 0, 1],
    ['figure', 0, 1],
    ['muscle', 0.7, 1.25],
    ['weight', 0.9, 1.25],
    ['freckles', 0, 1],
    ['loose', 0.4, 1.5],
    ['walk', 0.8, 1.65],
    ['run', 2.8, 4.2],
  ]) {
    if (!Number.isFinite(p[key]) || p[key] < min || p[key] > max)
      throw new RangeError(key + ' must be in [' + min + ', ' + max + ']');
  }
  for (const key of ['skin', 'hairColor', 'jersey', 'trim', 'accent', 'shorts', 'eyes', 'seed']) {
    if (!Number.isInteger(p[key]) || p[key] < 0 || p[key] > 0xffffff)
      throw new RangeError('Invalid ' + key);
  }
  if (
    typeof p.beard !== 'boolean' ||
    typeof p.name !== 'string' ||
    !p.name.trim()
  )
    throw new TypeError('Invalid character name or beard flag');
  if (!p.gait || typeof p.gait !== 'object') throw new TypeError('gait must be a style object');
  if (!['wave', 'crop', 'bun'].includes(p.hairStyle)) throw new RangeError('Invalid hairStyle');
  if (!['plain', 'chest', 'panel', 'hoops', 'split'].includes(p.design)) throw new RangeError('Invalid design');
  return Object.freeze(p);
}
