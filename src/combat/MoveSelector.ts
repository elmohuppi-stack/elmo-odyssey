import type { MoveRule } from '../data/combatSchemas';

/** Situation des Spielers beim Tastendruck. Alles, was die Regeln abfragen können. */
export interface MoveContext {
  /** Abstand zum anvisierten Gegner (m) oder null, wenn keiner da ist. */
  readonly distance: number | null;
  /** Gegner in unmittelbarer Nähe. */
  readonly enemiesNear: number;
  /** Ziel liegt mit gebrochener Haltung am Boden. */
  readonly targetDown: boolean;
  /** Ziel ist nach Parade oder Blockbruch offen für einen Konter. */
  readonly targetOpen: boolean;
  readonly targetGuarding: boolean;
  readonly guarding: boolean;
  readonly afterDodge: boolean;
}

export const NO_CONTEXT: MoveContext = {
  distance: null,
  enemiesNear: 0,
  targetDown: false,
  targetOpen: false,
  targetGuarding: false,
  guarding: false,
  afterDodge: false,
};

/** Erster Angriff, dessen Bedingungen zur Situation passen. null: normale Kombo bzw. schwerer Hieb. */
export function selectMove(
  rules: readonly MoveRule[],
  input: 'light' | 'heavy',
  context: MoveContext,
): string | null {
  const rule = rules.find((r) => r.inputs.includes(input) && matches(r.when, context));
  return rule ? rule.attack : null;
}

function matches(when: MoveRule['when'], c: MoveContext): boolean {
  if (when.minRange !== undefined && (c.distance === null || c.distance < when.minRange)) {
    return false;
  }
  if (when.maxRange !== undefined && (c.distance === null || c.distance > when.maxRange)) {
    return false;
  }
  if (when.enemiesNear !== undefined && c.enemiesNear < when.enemiesNear) return false;
  const flags = ['targetDown', 'targetOpen', 'targetGuarding', 'guarding', 'afterDodge'] as const;
  return flags.every((flag) => when[flag] === undefined || when[flag] === c[flag]);
}
