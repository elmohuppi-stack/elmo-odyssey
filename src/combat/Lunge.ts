import type { AttackDef } from '../data/combatSchemas';

/** Schrittweite eines Angriffs: endet `gap` vor dem Ziel, ohne Ziel gilt die volle Strecke. */
export function lungeTravel(def: AttackDef, targetDistance: number | null, gap: number): number {
  if (!def.lunge) return 0;
  if (targetDistance === null) return def.lunge.distance;
  return Math.min(def.lunge.distance, Math.max(0, targetDistance - gap));
}

/** Geschwindigkeit (m/s) in Blickrichtung zur Zeit `elapsed`, wenn insgesamt `travel` Meter anfallen. */
export function lungeSpeed(def: AttackDef, elapsed: number, travel: number): number {
  if (!def.lunge) return 0;
  const { from, to } = def.lunge;
  return elapsed >= from && elapsed < to ? travel / (to - from) : 0;
}
