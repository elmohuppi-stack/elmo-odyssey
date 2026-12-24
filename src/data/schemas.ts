import { z } from 'zod';

/** Zod-Schemas für alle Daten in `src/data`. Werte werden beim Laden validiert. */

export const Vec3Schema = z.tuple([z.number(), z.number(), z.number()]);
const HexColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const NonNegative = z.number().nonnegative();
const Positive = z.number().positive();

// ---------------------------------------------------------------- config.json

export const GameConfigSchema = z.object({
  simulation: z.object({
    hz: z.number().int().positive(),
    maxFrameSeconds: Positive,
  }),
  physics: z.object({
    gravity: Vec3Schema,
  }),
  rendering: z.object({
    fov: z.number().positive().max(180),
  }),
});
export type GameConfig = z.infer<typeof GameConfigSchema>;

// ------------------------------------------------------------- controls.json

const BindingSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('key'), code: z.string().min(1) }),
  z.object({ type: z.literal('mouse'), button: z.number().int().min(0) }),
  z.object({ type: z.literal('pad'), button: z.number().int().min(0) }),
  z.object({
    type: z.literal('padAxis'),
    axis: z.number().int().min(0),
    sign: z.union([z.literal(1), z.literal(-1)]),
  }),
]);
export type Binding = z.infer<typeof BindingSchema>;

export const ControlsConfigSchema = z.object({
  deadzone: z.number().min(0).max(1),
  /** Wie lange die Startnotiz mit den wichtigsten Tasten sichtbar bleibt. */
  menuHintSeconds: z.number().positive(),
  actions: z.record(z.string().min(1), z.array(BindingSchema).min(1)),
});
export type ControlsConfig = z.infer<typeof ControlsConfigSchema>;

// ------------------------------------------------------------- player.json

export const PlayerConfigSchema = z.object({
  capsule: z.object({ halfHeight: Positive, radius: Positive }),
  spawn: Vec3Schema,
  speeds: z.object({ walk: Positive, run: Positive, sprint: Positive, crouch: Positive }),
  acceleration: z.object({ ground: Positive, air: Positive }),
  gravity: Positive,
  jump: z.object({ height: Positive, coyoteTime: NonNegative, bufferTime: NonNegative }),
  intensity: z.object({ run: z.number().min(0.05).max(0.95), idleSpeed: NonNegative }),
  landTime: NonNegative,
  turnSpeedDeg: Positive,
  swim: z.object({
    /** Ab dieser Wassertiefe treibt die Figur; so tief liegen dabei die Füße. */
    depth: Positive,
    speed: Positive,
    sprintSpeed: Positive,
    /** Wie schnell sie zur Schwimmhöhe zurückkehrt und wie weit sie vorausschaut. */
    buoyancy: Positive,
    lookAhead: Positive,
  }),
  controller: z.object({
    offset: NonNegative,
    stepHeight: NonNegative,
    stepMinWidth: NonNegative,
    maxSlopeClimbDeg: z.number().min(0).max(89),
    minSlopeSlideDeg: z.number().min(0).max(89),
    snapToGround: NonNegative,
  }),
});
export type PlayerConfig = z.infer<typeof PlayerConfigSchema>;

// ------------------------------------------------------------- camera.json

const CameraModeSchema = z.object({
  distance: Positive,
  height: NonNegative,
  shoulder: z.number(),
});

export const CameraConfigSchema = z
  .object({
    startYawDeg: z.number(),
    startPitchDeg: z.number(),
    pitchLimitsDeg: z.tuple([z.number(), z.number()]),
    lookSpeed: z.object({ mouse: Positive, stick: Positive }),
    smoothing: z.object({
      follow: Positive,
      zoomIn: Positive,
      zoomOut: Positive,
      /** Höhenstufen ab `minStep` (m) gleiten mit `rate` (1/s) nach. */
      steps: z.object({ minStep: NonNegative, rate: Positive }),
    }),
    collision: z.object({ radius: Positive, margin: NonNegative, minDistance: Positive }),
    /** Kamera folgt dem Gegner im Kampf, außer kurz nach eigener Kamerabewegung. */
    combatFollow: z.object({
      /** Winkel zwischen Blick und Gegner: darunter verdeckt ihn die Figur, darüber fehlt er im Bild. */
      minDeg: NonNegative,
      maxDeg: NonNegative,
      rate: NonNegative,
      pauseSeconds: NonNegative,
    }),
    transitionSeconds: NonNegative,
    modes: z.object({
      explore: CameraModeSchema,
      combat: CameraModeSchema,
      climb: CameraModeSchema,
      ship: CameraModeSchema,
      assassination: CameraModeSchema,
    }),
  })
  .refine((c) => c.pitchLimitsDeg[0] < c.pitchLimitsDeg[1], {
    error: 'pitchLimitsDeg: Minimum muss kleiner als Maximum sein',
    path: ['pitchLimitsDeg'],
  });
export type CameraConfig = z.infer<typeof CameraConfigSchema>;
export type CameraModeName = keyof CameraConfig['modes'];

// -------------------------------------------------------- animations.json

const JointSchema = z.tuple([z.number(), z.number(), z.number()]).default([0, 0, 0]);

/** Übergangskurven zwischen zwei Keyframes (siehe animation/Easing.ts). */
export const EASE_NAMES = ['linear', 'easeIn', 'easeOut', 'easeInOut', 'overshoot'] as const;
export type EaseName = (typeof EASE_NAMES)[number];

/**
 * Eine Pose: Hüfthöhe, Becken-Neigung und Root-Versatz plus Euler-Winkel (Grad) je Gelenk.
 * Fehlende Felder sind 0. `root` ist ein Versatz der ganzen Figur in Metern (nur Darstellung).
 * `hipsRot` neigt das Becken; Beine und Oberkörper hängen daran.
 */
export const PoseSchema = z.object({
  hipsY: z.number().default(0),
  hipsRot: JointSchema,
  root: z.tuple([z.number(), z.number(), z.number()]).default([0, 0, 0]),
  torso: JointSchema,
  head: JointSchema,
  armL: JointSchema,
  armR: JointSchema,
  legL: JointSchema,
  legR: JointSchema,
  /** Zwischengelenke: Ellbogen (Arm), Handgelenk (Waffe/Schild), Knie (Bein). Standard 0. */
  elbowL: JointSchema,
  elbowR: JointSchema,
  wristL: JointSchema,
  wristR: JointSchema,
  kneeL: JointSchema,
  kneeR: JointSchema,
  /** Fußgelenke. Standard 0. */
  ankleL: JointSchema,
  ankleR: JointSchema,
});
export type Pose = z.infer<typeof PoseSchema>;

/** Keyframe: Zeitpunkt, Pose und die Kurve, mit der bis zum nächsten Keyframe gemischt wird. */
const KeyframeSchema = PoseSchema.extend({
  t: NonNegative,
  ease: z.enum(EASE_NAMES).default('linear'),
});

const ClipSchema = z
  .object({
    loop: z.boolean(),
    duration: Positive,
    keys: z.array(KeyframeSchema).min(1),
  })
  .superRefine((clip, ctx) => {
    const first = clip.keys[0];
    if (first && first.t !== 0) {
      ctx.addIssue({ code: 'custom', message: 'erster Keyframe muss t = 0 haben', path: ['keys'] });
    }
    for (let i = 1; i < clip.keys.length; i++) {
      const prev = clip.keys[i - 1];
      const cur = clip.keys[i];
      if (prev && cur && cur.t <= prev.t) {
        ctx.addIssue({
          code: 'custom',
          message: `Keyframes müssen aufsteigend sortiert sein (Index ${String(i)})`,
          path: ['keys', i, 't'],
        });
      }
    }
    const last = clip.keys[clip.keys.length - 1];
    if (last && last.t > clip.duration) {
      ctx.addIssue({ code: 'custom', message: 'Keyframe liegt nach der Dauer', path: ['keys'] });
    }
  });

const LocomotionStateNames = [
  'idle',
  'walk',
  'run',
  'sprint',
  'crouch',
  'jump',
  'fall',
  'land',
  'climb',
  'swim',
  'tread',
] as const;

export const AnimationsConfigSchema = z
  .object({
    blendSeconds: NonNegative,
    /** Treffer-Feder: Neigung und Rückstoß je Treffer, Abklingen und Schwingfrequenz. */
    hitReaction: z.object({
      tiltDeg: NonNegative,
      recoilMeters: NonNegative,
      decayPerSecond: NonNegative,
      frequencyHz: Positive,
    }),
    /** Zerfall gefallener Gegner: Wurf, Schwerkraft, Abprall und Lebensdauer. */
    shatter: z.object({
      pushSpeed: NonNegative,
      upSpeed: NonNegative,
      gravity: NonNegative,
      bounce: z.number().min(0).max(1),
      lifetimeSeconds: Positive,
      shrinkSeconds: NonNegative,
      /** So lange fällt die Figur, bevor sie zerfällt. */
      delaySeconds: NonNegative,
    }),
    stateClips: z.object(
      Object.fromEntries(LocomotionStateNames.map((name) => [name, z.string().min(1)])) as Record<
        (typeof LocomotionStateNames)[number],
        z.ZodString
      >,
    ),
    /** Ziehen und Wegstecken: ab wann die Waffen umgehängt sind und wie weich die Arme einblenden. */
    weaponSwap: z.object({ drawAt: NonNegative, sheatheAt: NonNegative, fadeSeconds: Positive }),
    clips: z.record(z.string().min(1), ClipSchema),
  })
  .superRefine((config, ctx) => {
    for (const [state, clipName] of Object.entries(config.stateClips)) {
      if (!(clipName in config.clips)) {
        ctx.addIssue({
          code: 'custom',
          message: `Clip "${clipName}" für Zustand "${state}" fehlt in clips`,
          path: ['stateClips', state],
        });
      }
    }
  });
export type KeyedAnimations = z.infer<typeof AnimationsConfigSchema>;
/** Alle Clips: handgesetzte Keyframes (`animations.json`) und übertragene Bewegungen (`motions.json`). */
export type AnimationsConfig = Omit<KeyedAnimations, 'clips'> & {
  readonly clips: Readonly<Record<string, AnyClip>>;
};
export type LocomotionStateName = (typeof LocomotionStateNames)[number];
export { LocomotionStateNames };
export type AnimationClip = z.infer<typeof ClipSchema>;
/** Übertragener Clip: ein Bild je 1/fps Sekunden (siehe motionSchemas.ts). */
export interface BakedClip {
  readonly loop: boolean;
  readonly duration: number;
  readonly fps: number;
  readonly frames: readonly Pose[];
}
export type AnyClip = AnimationClip | BakedClip;

// -------------------------------------------------------- testWorld.json

export const BoxSchema = z.object({
  id: z.string().min(1),
  center: Vec3Schema,
  halfExtents: Vec3Schema,
  rotationXDeg: z.number().default(0),
  color: HexColorSchema,
});

const CylinderSchema = z.object({
  id: z.string().min(1),
  center: Vec3Schema,
  radius: Positive,
  halfHeight: Positive,
  color: HexColorSchema,
});

export const TestWorldSchema = z.object({
  boxes: z.array(BoxSchema),
  cylinders: z.array(CylinderSchema),
});
export type TestWorld = z.infer<typeof TestWorldSchema>;
export type WorldBox = z.infer<typeof BoxSchema>;
export type WorldCylinder = z.infer<typeof CylinderSchema>;
