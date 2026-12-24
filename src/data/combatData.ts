import attacksJson from './attacks.json';
import combatJson from './combat.json';
import enemiesJson from './enemies.json';
import arenaJson from './arena.json';
import { parseData } from './loadData';
import {
  ArenaConfigSchema,
  AttacksConfigSchema,
  CombatConfigSchema,
  EnemiesConfigSchema,
  type ArenaConfig,
  type AttacksConfig,
  type CombatConfig,
  type EnemiesConfig,
} from './combatSchemas';
import type { AnimationsConfig } from './schemas';

export const parseAttacksConfig = (raw: unknown): AttacksConfig =>
  parseData(AttacksConfigSchema, raw, 'attacks.json');
export const parseCombatConfig = (raw: unknown): CombatConfig =>
  parseData(CombatConfigSchema, raw, 'combat.json');
export const parseEnemiesConfig = (raw: unknown): EnemiesConfig =>
  parseData(EnemiesConfigSchema, raw, 'enemies.json');
export const parseArenaConfig = (raw: unknown): ArenaConfig =>
  parseData(ArenaConfigSchema, raw, 'arena.json');

export const loadAttacksConfig = (): AttacksConfig => parseAttacksConfig(attacksJson);
export const loadCombatConfig = (): CombatConfig => parseCombatConfig(combatJson);
export const loadEnemiesConfig = (): EnemiesConfig => parseEnemiesConfig(enemiesJson);
export const loadArenaConfig = (): ArenaConfig => parseArenaConfig(arenaJson);

/**
 * Prüft die Querverweise zwischen den Kampfdaten: Angriffe, Clips, Gegnertypen und Wellen.
 * Wirft einen Fehler mit allen gefundenen Problemen.
 */
export function validateCombatReferences(
  attacks: AttacksConfig,
  combat: CombatConfig,
  enemies: EnemiesConfig,
  arena: ArenaConfig,
  animations: AnimationsConfig,
): void {
  const attackIds = new Set(attacks.attacks.map((a) => a.id));
  const enemyIds = new Set(enemies.enemies.map((e) => e.id));
  const problems: string[] = [];

  const checkAttack = (id: string, where: string): void => {
    if (!attackIds.has(id)) problems.push(`${where}: Angriff "${id}" fehlt in attacks.json`);
  };
  for (const id of combat.player.lightChain) checkAttack(id, 'combat.player.lightChain');
  checkAttack(combat.player.heavyAttack, 'combat.player.heavyAttack');
  checkAttack(combat.player.finisher, 'combat.player.finisher');
  for (const rule of combat.player.moves) checkAttack(rule.attack, 'combat.player.moves');
  for (const enemy of enemies.enemies) {
    for (const option of enemy.attacks) checkAttack(option.id, `enemies.${enemy.id}.attacks`);
  }
  const { stance, dodge } = combat.player;
  for (const clip of [...Object.values(stance.clips), ...Object.values(dodge.clips)]) {
    if (!(clip in animations.clips)) problems.push(`combat.player: Clip "${clip}" fehlt`);
  }

  const allAttackIds = new Set(attacks.attacks.map((a) => a.id));
  for (const attack of attacks.attacks) {
    if (attack.followUp !== undefined && !allAttackIds.has(attack.followUp)) {
      problems.push(`attacks.${attack.id}.followUp: Angriff "${attack.followUp}" unbekannt`);
    }
    if (!(attack.pose in animations.clips)) {
      problems.push(`attacks.${attack.id}.pose: Clip "${attack.pose}" fehlt in animations.json`);
    }
    if (!(attack.reaction in animations.clips)) {
      problems.push(
        `attacks.${attack.id}.reaction: Clip "${attack.reaction}" fehlt in animations.json`,
      );
    }
  }
  for (const [i, wave] of [...arena.waves, ...arena.duel.waves].entries()) {
    for (const id of wave.enemies) {
      if (!enemyIds.has(id)) problems.push(`arena.waves[${String(i)}]: Gegner "${id}" unbekannt`);
    }
  }
  if (problems.length > 0) {
    throw new Error(`Kampfdaten inkonsistent:\n  - ${problems.join('\n  - ')}`);
  }
}
