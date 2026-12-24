import { z } from 'zod';
import configJson from './config.json';
import controlsJson from './controls.json';
import playerJson from './player.json';
import cameraJson from './camera.json';
import animationsJson from './animations.json';
import testWorldJson from './testWorld.json';
import lookJson from './look.json';
import motionsJson from './motions.json';
import { bakedClips, MotionsSchema, type Motions } from './motionSchemas';
import { LookConfigSchema, type LookConfig } from './lookSchemas';
import {
  AnimationsConfigSchema,
  CameraConfigSchema,
  ControlsConfigSchema,
  GameConfigSchema,
  PlayerConfigSchema,
  TestWorldSchema,
  type AnimationsConfig,
  type CameraConfig,
  type ControlsConfig,
  type GameConfig,
  type KeyedAnimations,
  type PlayerConfig,
  type TestWorld,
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

export const parseGameConfig = (raw: unknown): GameConfig =>
  parseData(GameConfigSchema, raw, 'config.json');
export const parseControlsConfig = (raw: unknown): ControlsConfig =>
  parseData(ControlsConfigSchema, raw, 'controls.json');
export const parsePlayerConfig = (raw: unknown): PlayerConfig =>
  parseData(PlayerConfigSchema, raw, 'player.json');
export const parseCameraConfig = (raw: unknown): CameraConfig =>
  parseData(CameraConfigSchema, raw, 'camera.json');
export const parseAnimationsConfig = (raw: unknown): KeyedAnimations =>
  parseData(AnimationsConfigSchema, raw, 'animations.json');
export const parseTestWorld = (raw: unknown): TestWorld =>
  parseData(TestWorldSchema, raw, 'testWorld.json');

export const loadGameConfig = (): GameConfig => parseGameConfig(configJson);
export const loadControlsConfig = (): ControlsConfig => parseControlsConfig(controlsJson);
export const loadPlayerConfig = (): PlayerConfig => parsePlayerConfig(playerJson);
export const loadCameraConfig = (): CameraConfig => parseCameraConfig(cameraJson);
export const parseMotions = (raw: unknown): Motions =>
  parseData(MotionsSchema, raw, 'motions.json');
export const loadMotions = (): Motions => parseMotions(motionsJson);
/** Handgesetzte Clips plus übertragene Bewegungen. Gleicher Name: die übertragene Bewegung gewinnt. */
export const loadAnimationsConfig = (): AnimationsConfig => {
  const keyed = parseAnimationsConfig(animationsJson);
  return { ...keyed, clips: { ...keyed.clips, ...bakedClips(loadMotions()) } };
};
export const loadTestWorld = (): TestWorld => parseTestWorld(testWorldJson);
export const parseLookConfig = (raw: unknown): LookConfig =>
  parseData(LookConfigSchema, raw, 'look.json');
export const loadLookConfig = (): LookConfig => parseLookConfig(lookJson);
