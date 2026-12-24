/** Zufallsquelle mit festem Seed (Mulberry32). Gleicher Seed → gleiche Folge, z. B. für vergleichbare Screenshots. */
export type Random = () => number;

export function seededRandom(seed: number): Random {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Zufallszahl in [min, max). */
export function randomRange(random: Random, min: number, max: number): number {
  return min + (max - min) * random();
}

/** Fester Zufallswert in [0, 1) zu einer Gitterstelle. */
export function hash2(seed: number, x: number, z: number): number {
  let h = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ Math.imul(x | 0, 0x27d4eb2d), 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15) ^ Math.imul(z | 0, 0x165667b1), 0x85ebca6b);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

/** Weiches Rauschen in [0, 1): zwischen Gitterwerten geglättet überblendet. */
export function valueNoise(seed: number, x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const u = fx * fx * (3 - 2 * fx);
  const v = fz * fz * (3 - 2 * fz);
  const near = hash2(seed, ix, iz) * (1 - u) + hash2(seed, ix + 1, iz) * u;
  const far = hash2(seed, ix, iz + 1) * (1 - u) + hash2(seed, ix + 1, iz + 1) * u;
  return near * (1 - v) + far * v;
}
