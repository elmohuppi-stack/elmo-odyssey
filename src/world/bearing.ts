import { wrapAngle } from '../core/math';

/** Gierwinkel von einem Punkt zum anderen (Figurenkonvention: 0 = nach −Z, das ist Norden). */
export function yawTowards(
  from: { readonly x: number; readonly z: number },
  to: { readonly x: number; readonly z: number },
): number {
  return Math.atan2(-(to.x - from.x), -(to.z - from.z));
}

/**
 * Lage eines Ziels auf dem Kompassband: −1 linker Rand, 0 Blickrichtung, 1 rechter Rand.
 * `null`, wenn es außerhalb liegt.
 */
export function compassOffset(viewYaw: number, targetYaw: number, fov: number): number | null {
  // Gieren nach links ist positiv, auf dem Band liegt links im Negativen.
  const offset = -wrapAngle(targetYaw - viewYaw) / (fov / 2);
  return Math.abs(offset) <= 1 ? offset : null;
}
