/** Deterministic hash of (seed, channel, index) to [-1, 1). */
export function hash(seed: number, channel: number, i: number): number {
  let h = (seed ^ Math.imul(i | 0, 0x27d4eb2d) ^ Math.imul(channel + 1, 0x165667b1)) | 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 0x80000000 - 1;
}

/** Smooth 1D value noise in [-1, 1]. */
export function noise(seed: number, channel: number, x: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * f * (f * (f * 6 - 15) + 10);
  const a = hash(seed, channel, i);
  return a + (hash(seed, channel, i + 1) - a) * u;
}

export function randomSeed(): number {
  return Math.floor(Math.random() * 0x7fffffff);
}
