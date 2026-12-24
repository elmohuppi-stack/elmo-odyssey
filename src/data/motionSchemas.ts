import { z } from 'zod';
import type { BakedClip, Pose } from './schemas';

/** Gelenke eines Bildes in fester Reihenfolge, wie `tools/retarget.js` sie schreibt. */
export const MOTION_JOINTS = [
  'hipsRot',
  'torso',
  'head',
  'armL',
  'elbowL',
  'wristL',
  'armR',
  'elbowR',
  'wristR',
  'legL',
  'kneeL',
  'ankleL',
  'legR',
  'kneeR',
  'ankleR',
] as const;

/** Drei Werte Versatz (x, Beckenhöhe, z) und drei Winkel je Gelenk. */
const FRAME_LENGTH = 3 + MOTION_JOINTS.length * 3;

/** Körpermaße der Figur. Der Umrechner stellt damit die Füße auf den Boden. */
export const ProportionsSchema = z.object({
  legLength: z.number().positive(),
  armLength: z.number().positive(),
  headScale: z.number().positive(),
  hipWidth: z.number().positive(),
  /** Abstand Fußgelenk–Sohle und Lage von Ferse und Spitze (vorn ist −Z). */
  soleDrop: z.number().positive(),
  heelZ: z.number(),
  toeZ: z.number(),
});
export type Proportions = z.infer<typeof ProportionsSchema>;

/** `motions.json`: übertragene Bewegungen aus den CC0-Paketen, ein Bild je 1/fps Sekunden. */
export const MotionsSchema = z.object({
  fps: z.number().positive(),
  joints: z.tuple(MOTION_JOINTS.map((name) => z.literal(name)) as [z.ZodLiteral]),
  body: ProportionsSchema,
  clips: z.record(
    z.string().min(1),
    z.object({
      loop: z.boolean(),
      frames: z.array(z.array(z.number()).length(FRAME_LENGTH)).min(1),
    }),
  ),
});
export type Motions = z.infer<typeof MotionsSchema>;

/** Wandelt die kompakten Bilder in Posen um. */
export function bakedClips(motions: Motions): Record<string, BakedClip> {
  return Object.fromEntries(
    Object.entries(motions.clips).map(([name, clip]) => {
      const count = clip.loop ? clip.frames.length : clip.frames.length - 1;
      const baked: BakedClip = {
        loop: clip.loop,
        duration: Math.max(count, 1) / motions.fps,
        fps: motions.fps,
        frames: clip.frames.map(frameToPose),
      };
      return [name, baked];
    }),
  );
}

function frameToPose(values: readonly number[]): Pose {
  const triple = (i: number): [number, number, number] => [
    values[i] ?? 0,
    values[i + 1] ?? 0,
    values[i + 2] ?? 0,
  ];
  const joints = Object.fromEntries(
    MOTION_JOINTS.map((name, i) => [name, triple(3 + i * 3)]),
  ) as Pick<Pose, (typeof MOTION_JOINTS)[number]>;
  return { ...joints, hipsY: values[1] ?? 0, root: [values[0] ?? 0, 0, values[2] ?? 0] };
}
