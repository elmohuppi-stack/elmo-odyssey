import type { Director } from '../combat/Director';
import type { Random } from '../core/Random';
import type { AttackDef, CombatConfig } from '../data/combatSchemas';
import type { AnimationsConfig, PlayerConfig } from '../data/schemas';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import type { Steering } from './EnemyMovement';
import type { Navigation } from './EnemyRoute';

/** Folge eines Treffers am Gegner. */
export type EnemyHitResult = 'none' | 'blocked' | 'stunned' | 'dead';

export interface EnemyDependencies {
  readonly physics: PhysicsWorld;
  readonly player: PlayerConfig;
  readonly combat: CombatConfig;
  readonly attacks: ReadonlyMap<string, AttackDef>;
  readonly animations: AnimationsConfig;
  readonly director: Director;
  readonly steering: Steering;
  /** Wege und Patrouillen (Insel). `null` in Arena und Duell. */
  readonly navigation: Navigation | null;
  readonly random: Random;
}
