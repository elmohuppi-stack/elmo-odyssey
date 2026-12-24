import type { Vec3 } from '../core/math';

/** So viel näher (m) wirkt ein Gegner, der genau in der gedrückten Richtung steht. */
const DIRECTION_BONUS = 3;

/**
 * Bestes Ziel im Umkreis: der nächste Gegner, bevorzugt in der gedrückten Richtung.
 * `wish` ist die Bewegungsrichtung in Weltkoordinaten (0/0 = keine).
 */
export function pickTarget<T extends { readonly center: Vec3 }>(
  candidates: readonly T[],
  from: Vec3,
  range: number,
  wish: { readonly x: number; readonly z: number },
): T | null {
  const length = Math.hypot(wish.x, wish.z);
  let best: T | null = null;
  let bestScore = Infinity;
  for (const candidate of candidates) {
    const dx = candidate.center.x - from.x;
    const dz = candidate.center.z - from.z;
    const distance = Math.hypot(dx, dz);
    if (distance > range) continue;
    const alignment =
      length > 1e-6 && distance > 1e-6 ? (dx * wish.x + dz * wish.z) / (distance * length) : 0;
    const score = distance - alignment * DIRECTION_BONUS;
    if (score < bestScore) {
      bestScore = score;
      best = candidate;
    }
  }
  return best;
}
