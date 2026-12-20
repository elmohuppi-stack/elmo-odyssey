import { z } from 'zod';
import { BoxSchema } from './schemas';

/** Zod-Schemas für Kampfdaten: Angriffe, Spielerwerte, Gegner und Arena (Spezifikation: docs/specs/COMBAT_ARENA.md). */

const NonNegative = z.number().nonnegative();
const Positive = z.number().positive();
const Fraction = z.number().min(0).max(1);

// ------------------------------------------------------------ attacks.json

export const AttackSchema = z.object({
  id: z.string().min(1),
  windup: NonNegative,
  active: Positive,
  recovery: NonNegative,
  /** Anteil des Nachlaufs (0–1), ab dem ein Cancel in diese Aktion möglich ist. */
  cancelInto: z.object({ dodge: Fraction, light: Fraction }),
  damage: NonNegative,
  stanceDamage: NonNegative,
  reach: z.object({ radius: Positive, length: NonNegative }),
  /** true = weiß (parierbar), false = rot (nur Ausweichen). */
  parryable: z.boolean(),
  knockback: NonNegative,
  hitStop: NonNegative,
  /** Name eines Clips in animations.json. */
  pose: z.string().min(1),
  /** Reaktions-Clip des Getroffenen (animations.json). Standard: leichter Treffer. */
  reaction: z.string().min(1).default('hitLight'),
});
export type AttackDef = z.infer<typeof AttackSchema>;

export const AttacksConfigSchema = z
  .object({ attacks: z.array(AttackSchema).min(1) })
  .superRefine((config, ctx) => {
    const ids = new Set<string>();
    for (const [i, attack] of config.attacks.entries()) {
      if (ids.has(attack.id)) {
        ctx.addIssue({
          code: 'custom',
          message: `Doppelte Angriffs-ID "${attack.id}"`,
          path: ['attacks', i, 'id'],
        });
      }
      ids.add(attack.id);
    }
  });
export type AttacksConfig = z.infer<typeof AttacksConfigSchema>;

// -------------------------------------------------------------- combat.json

const TimedSchema = z.object({
  duration: Positive,
  invulnerable: NonNegative,
  distance: Positive,
  perfectWindow: NonNegative,
  slowMotionSeconds: NonNegative,
  slowMotionScale: z.number().gt(0).max(1),
});

export const CombatConfigSchema = z.object({
  player: z.object({
    maxHealth: Positive,
    maxStance: Positive,
    stanceRegenPerSecond: NonNegative,
    stanceRegenDelay: NonNegative,
    stanceBreakSeconds: NonNegative,
    hurtSeconds: NonNegative,
    lightChain: z.array(z.string().min(1)).min(1),
    heavyAttack: z.string().min(1),
    comboTimeout: NonNegative,
    adrenaline: z.object({
      segments: z.number().int().positive(),
      perHit: NonNegative,
      perParry: NonNegative,
      perPerfectDodge: NonNegative,
      perKill: NonNegative,
    }),
    dodge: TimedSchema,
    parry: z.object({
      window: Positive,
      staggerSeconds: NonNegative,
      counterWindow: NonNegative,
      counterMultiplier: Positive,
    }),
    block: z.object({
      holdSeconds: NonNegative,
      damageFactor: Fraction,
      stanceCost: NonNegative,
    }),
    lockOnRange: Positive,
  }),
  feedback: z.object({
    cameraShakeAmplitude: NonNegative,
    cameraShakeSeconds: NonNegative,
    enemyFlashSeconds: NonNegative,
    hitSparkCount: z.number().int().min(0),
    hitSparkSeconds: NonNegative,
    hitRingSeconds: NonNegative,
    /** Rückstoß-Geschwindigkeit je Rückstoß-Einheit des Angriffs (m/s). */
    knockbackSpeedScale: NonNegative,
  }),
});
export type CombatConfig = z.infer<typeof CombatConfigSchema>;

// ------------------------------------------------------------ enemies.json

export const EnemyTypeSchema = z.object({
  id: z.string().min(1),
  maxHealth: Positive,
  /** 0 = keine Haltungsleiste. */
  maxStance: NonNegative,
  moveSpeed: Positive,
  detectRange: Positive,
  attackRange: Positive,
  /** Pause nach einem Angriff, bevor ein neuer möglich ist. */
  cooldownSeconds: NonNegative,
  staggerSeconds: NonNegative,
  attack: z.string().min(1),
});
export type EnemyType = z.infer<typeof EnemyTypeSchema>;

export const EnemiesConfigSchema = z
  .object({
    enemies: z.array(EnemyTypeSchema).min(1),
    /** Umgehung bei Hindernissen (ohne Navmesh, bis Phase 3). */
    steering: z.object({
      avoidSeconds: NonNegative,
      avoidAngleDeg: z.number().min(0).max(180),
    }),
  })
  .superRefine((config, ctx) => {
    const ids = new Set<string>();
    for (const [i, enemy] of config.enemies.entries()) {
      if (ids.has(enemy.id)) {
        ctx.addIssue({
          code: 'custom',
          message: `Doppelte Gegner-ID "${enemy.id}"`,
          path: ['enemies', i, 'id'],
        });
      }
      ids.add(enemy.id);
    }
  });
export type EnemiesConfig = z.infer<typeof EnemiesConfigSchema>;

// ------------------------------------------------------------- arena.json

export const ArenaConfigSchema = z.object({
  walls: z.array(BoxSchema),
  spawnRing: z.object({
    radius: Positive,
    anglesDeg: z.array(z.number()).min(1),
  }),
  maxAttackers: z.number().int().positive(),
  nextWaveDelaySeconds: NonNegative,
  waves: z.array(z.object({ enemies: z.array(z.string().min(1)).min(1) })).min(1),
});
export type ArenaConfig = z.infer<typeof ArenaConfigSchema>;
