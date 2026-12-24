import bricksJson from './bricks.json';
import structuresJson from './structures.json';
import kalosJson from './kalos.json';
import { parseData } from './loadData';
import {
  BricksConfigSchema,
  IslandSchema,
  StructuresConfigSchema,
  type BricksConfig,
  type IslandConfig,
  type StructuresConfig,
} from './worldSchemas';

export const parseBricksConfig = (raw: unknown): BricksConfig =>
  parseData(BricksConfigSchema, raw, 'bricks.json');
export const parseStructuresConfig = (raw: unknown): StructuresConfig =>
  parseData(StructuresConfigSchema, raw, 'structures.json');
export const parseIsland = (raw: unknown, source: string): IslandConfig =>
  parseData(IslandSchema, raw, source);

export const loadBricksConfig = (): BricksConfig => parseBricksConfig(bricksJson);
export const loadStructuresConfig = (): StructuresConfig => parseStructuresConfig(structuresJson);
export const loadKalos = (): IslandConfig => parseIsland(kalosJson, 'kalos.json');

/** Prüft, dass Baupläne, Bausteine, Props und Gegner einer Insel existieren. Wirft mit allen Fehlern. */
export function validateIslandReferences(
  island: IslandConfig,
  structures: StructuresConfig,
  bricks: BricksConfig,
  propTypes: readonly string[],
  enemyIds: readonly string[],
): void {
  const problems: string[] = [];
  for (const [id, plan] of Object.entries(structures.structures)) {
    for (const part of plan.parts) {
      if (part.part === 'brick' && !(part.type in bricks.types)) {
        problems.push(`Bauplan ${id}: Baustein "${part.type}" fehlt in bricks.json`);
      }
    }
  }
  for (const { id } of island.structures) {
    if (!(id in structures.structures)) problems.push(`Bauplan "${id}" fehlt in structures.json`);
  }
  for (const { type } of [...island.props, ...island.scatter]) {
    if (!propTypes.includes(type)) problems.push(`Prop-Typ "${type}" fehlt in look.json`);
  }
  for (const { type } of island.posts.enemies) {
    if (!enemyIds.includes(type)) problems.push(`Gegner "${type}" fehlt in enemies.json`);
  }
  if (problems.length > 0) {
    throw new Error(`${island.name}: Daten inkonsistent:\n  - ${problems.join('\n  - ')}`);
  }
}
