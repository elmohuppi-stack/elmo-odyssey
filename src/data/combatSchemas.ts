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
  /** Ausschnitt des Clips (s). `hit` fällt auf den Beginn der Trefferzeit. Ohne Angabe: ganzer Clip. */
  clip: z
    .object({ from: NonNegative, hit: Positive, to: Positive })
    .refine((c) => c.from < c.hit && c.hit < c.to, { error: 'clip: from < hit < to nötig' })
    .optional(),
  /** Schritt in Blickrichtung zwischen `from` und `to` (s ab Angriffsbeginn). */
  lunge: z
    .object({ from: NonNegative, to: Positive, distance: Positive })
    .refine((l) => l.from < l.to, { error: 'lunge: from < to nötig' })
    .optional(),
  /** Folgeangriff eines Gegners ohne Pause (Kombo). */
  followUp: z.string().min(1).optional(),
  /** Trifft rundum statt nur nach vorn. */
  radial: z.boolean().default(false),
  /** Durchbricht einen Block und öffnet das Ziel für einen Konter. */
  guardBreak: z.boolean().default(false),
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

/** Regel der Angriffswahl: Alle genannten Bedingungen müssen zutreffen (Spezifikation COMBAT_MOVES §4). */
const MoveRuleSchema = z.object({
  inputs: z.array(z.enum(['light', 'heavy'])).min(1),
  attack: z.string().min(1),
  when: z.object({
    minRange: NonNegative.optional(),
    maxRange: Positive.optional(),
    enemiesNear: z.number().int().positive().optional(),
    targetDown: z.boolean().optional(),
    targetOpen: z.boolean().optional(),
    targetGuarding: z.boolean().optional(),
    guarding: z.boolean().optional(),
    afterDodge: z.boolean().optional(),
  }),
});
export type MoveRule = z.infer<typeof MoveRuleSchema>;

const ClipName = z.string().min(1);

const TimedSchema = z.object({
  duration: Positive,
  invulnerable: NonNegative,
  distance: Positive,
  perfectWindow: NonNegative,
  slowMotionSeconds: NonNegative,
  slowMotionScale: z.number().gt(0).max(1),
  /** Ab dieser Zeit darf ein Angriff das Ausweichen abbrechen, danach gilt er noch `followUpSeconds`. */
  attackFrom: NonNegative,
  followUpSeconds: NonNegative,
  clips: z.object({ forward: ClipName, back: ClipName, left: ClipName, right: ClipName }),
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
    moves: z.array(MoveRuleSchema),
    /** Gegner in diesem Umkreis zählen als „nah“ (Drehhieb). */
    nearRange: Positive,
    /** Tastendrücke gelten so lange weiter, bis sie wirken. */
    inputBufferSeconds: NonNegative,
    /** Abstand zum Ziel, an dem der Schritt eines Angriffs endet. */
    lungeGap: Positive,
    /** Angriff mit naher Kamera. */
    finisher: z.string().min(1),
    /** Kampfstellung: Blick zum Gegner, solange einer im Umkreis ist. */
    stance: z.object({
      range: Positive,
      speedScale: z.number().gt(0).max(1),
      /** Tempo mit gehobenem Schild. */
      guardSpeedScale: z.number().gt(0).max(1),
      clips: z.object({
        idle: ClipName,
        forward: ClipName,
        back: ClipName,
        left: ClipName,
        right: ClipName,
      }),
    }),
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

const EnemyAttackSchema = z
  .object({ id: z.string().min(1), weight: Positive, minRange: NonNegative, maxRange: Positive })
  .refine((a) => a.minRange < a.maxRange, { error: 'minRange muss kleiner als maxRange sein' });
export type EnemyAttackOption = z.infer<typeof EnemyAttackSchema>;

export const EnemyTypeSchema = z.object({
  id: z.string().min(1),
  maxHealth: Positive,
  /** 0 = keine Haltungsleiste. */
  maxStance: NonNegative,
  moveSpeed: Positive,
  detectRange: Positive,
  /** Pause nach einem Angriff, bevor ein neuer möglich ist. */
  cooldownSeconds: NonNegative,
  staggerSeconds: NonNegative,
  /** Kurze Pause nach einem Treffer. */
  hitStunSeconds: NonNegative,
  /** Angriffe mit Gewicht und Entfernungsbereich. */
  attacks: z.array(EnemyAttackSchema).min(1),
  /** Anteil angetäuschter Angriffe. */
  feintChance: Fraction,
  /** Block gegen Angriffe des Spielers. */
  guard: z.object({ chance: Fraction, seconds: NonNegative }),
  footwork: z.object({
    ringDistance: Positive,
    tolerance: Positive,
    speed: NonNegative,
    switchSeconds: z.tuple([Positive, Positive]),
    restChance: Fraction,
  }),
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

const WavesSchema = z.array(z.object({ enemies: z.array(z.string().min(1)).min(1) })).min(1);

export const ArenaConfigSchema = z.object({
  walls: z.array(BoxSchema),
  spawnRing: z.object({
    radius: Positive,
    anglesDeg: z.array(z.number()).min(1),
  }),
  maxAttackers: z.number().int().positive(),
  nextWaveDelaySeconds: NonNegative,
  waves: WavesSchema,
  /** Runden im Modus „Duell“ (COMBAT_MOVES.md). */
  duel: z.object({
    waves: WavesSchema,
    /** Quader der Testwelt, die im Duell stehen bleiben. Alles andere wäre im Weg. */
    keepBoxes: z.array(z.string().min(1)),
  }),
});
export type ArenaConfig = z.infer<typeof ArenaConfigSchema>;
