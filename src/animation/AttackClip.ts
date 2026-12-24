import type { AttackDef } from '../data/combatSchemas';

/**
 * Clip-Zeit zu einem Zeitpunkt des Angriffs. Der Ausschnitt `from … to` wird so gestaucht, dass
 * `hit` genau auf den Beginn der Trefferzeit fällt. Ohne Ausschnitt laufen Clip und Angriff gleich schnell.
 */
export function attackClipTime(def: AttackDef, elapsed: number): number {
  if (!def.clip) return elapsed;
  const { from, hit, to } = def.clip;
  if (elapsed < def.windup) {
    return from + (hit - from) * (elapsed / def.windup);
  }
  const rest = def.active + def.recovery;
  const progress = rest > 0 ? Math.min(1, (elapsed - def.windup) / rest) : 1;
  return hit + (to - hit) * progress;
}
