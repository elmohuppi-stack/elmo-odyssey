import type { Vec3 } from '../core/math';
import type { AttackDef } from '../data/combatSchemas';
import type { Capsule } from './HitGeometry';

/** Waffe beginnt so weit vor der Körpermitte (m) und auf Höhe der Hand. */
const WEAPON_START = 0.2;
const WEAPON_HEIGHT = 0.1;

/**
 * Trefferform eines Angriffs. Normal: Kapsel vor der Brust in Blickrichtung (0 zeigt nach −Z).
 * Rundum-Angriffe: Kugel um die Körpermitte.
 */
export function weaponCapsule(center: Vec3, yaw: number, def: AttackDef): Capsule {
  const start = def.radial ? 0 : WEAPON_START;
  const length = def.radial ? 0 : def.reach.length;
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  const y = center.y + WEAPON_HEIGHT;
  const a = { x: center.x + fx * start, y, z: center.z + fz * start };
  const b = { x: a.x + fx * length, y, z: a.z + fz * length };
  return { a, b, radius: def.reach.radius };
}

/** Waagerechte Einheitsrichtung von `from` nach `to`. */
export function horizontalDirection(from: Vec3, to: Vec3): { x: number; z: number } {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const len = Math.hypot(dx, dz);
  if (len < 1e-6) return { x: 0, z: 0 };
  return { x: dx / len, z: dz / len };
}
