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
