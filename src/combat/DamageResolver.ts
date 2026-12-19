import type { AttackDef } from '../data/combatSchemas';

/** Was das Ziel im Moment des Treffers tut. Vom Aufrufer aus Zustandsmaschinen gelesen. */
export interface DefenderState {
  readonly invulnerable: boolean;
  readonly perfectDodge: boolean;
  readonly parryOpen: boolean;
  readonly parryable: boolean;
  readonly blocking: boolean;
  readonly blockDamageFactor: number;
  readonly blockStanceCost: number;
}

export interface DamageOptions {
  /** Multiplikator (z. B. 2,5 für einen Konter). */
  readonly damageMultiplier: number;
}

export type HitOutcome =
  | { readonly kind: 'dodged'; readonly perfect: boolean }
  | { readonly kind: 'parried' }
  | {
      readonly kind: 'blocked';
      readonly damage: number;
      readonly stanceDamage: number;
    }
  | {
      readonly kind: 'hit';
      readonly damage: number;
      readonly stanceDamage: number;
      readonly knockback: number;
    };

/**
 * Entscheidet über einen Treffer in der Reihenfolge aus Spezifikation §5.3:
 * Ausweichen (I-Frames) → Parade (Paradefenster offen, Angriff parierbar) → Block → Treffer.
 */
export function resolveHit(
  attack: AttackDef,
  defender: DefenderState,
  options: DamageOptions = { damageMultiplier: 1 },
): HitOutcome {
  if (defender.invulnerable) {
    return { kind: 'dodged', perfect: defender.perfectDodge };
  }
  if (attack.parryable && defender.parryable && defender.parryOpen) {
    return { kind: 'parried' };
  }
  const damage = attack.damage * options.damageMultiplier;
  const stanceDamage = attack.stanceDamage * options.damageMultiplier;
  if (defender.blocking) {
    return {
      kind: 'blocked',
      damage: damage * defender.blockDamageFactor,
      stanceDamage: defender.blockStanceCost,
    };
  }
  return { kind: 'hit', damage, stanceDamage, knockback: attack.knockback };
}
