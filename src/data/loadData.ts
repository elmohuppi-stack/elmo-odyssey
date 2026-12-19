import { z } from 'zod';
import configJson from './config.json';
import controlsJson from './controls.json';
import {
  ControlsConfigSchema,
  GameConfigSchema,
  type ControlsConfig,
  type GameConfig,
} from './schemas';

/** Validiert rohe Daten gegen ein Schema und wirft bei Fehlern eine lesbare Meldung. */
export function parseData<T>(schema: z.ZodType<T>, raw: unknown, source: string): T {
  const result = schema.safeParse(raw);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('\n');
    throw new Error(`Ungültige Daten in ${source}:\n${issues}`);
  }
  return result.data;
}

export function parseGameConfig(raw: unknown): GameConfig {
  return parseData(GameConfigSchema, raw, 'config.json');
}

export function parseControlsConfig(raw: unknown): ControlsConfig {
  return parseData(ControlsConfigSchema, raw, 'controls.json');
}

export function loadGameConfig(): GameConfig {
  return parseGameConfig(configJson);
}

export function loadControlsConfig(): ControlsConfig {
  return parseControlsConfig(controlsJson);
}
