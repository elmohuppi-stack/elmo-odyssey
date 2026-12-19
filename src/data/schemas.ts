import { z } from 'zod';

/** Zod-Schemas für alle Daten in `src/data`. Werte werden beim Laden validiert. */

const Vec3Schema = z.tuple([z.number(), z.number(), z.number()]);
const HexColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/);

export const GameConfigSchema = z.object({
  simulation: z.object({
    hz: z.number().int().positive(),
    maxFrameSeconds: z.number().positive(),
  }),
  physics: z.object({
    gravity: Vec3Schema,
  }),
  rendering: z.object({
    background: HexColorSchema,
    fov: z.number().positive().max(180),
    cameraPosition: Vec3Schema,
    cameraTarget: Vec3Schema,
  }),
  sandbox: z.object({
    ground: z.object({
      halfSize: z.number().positive(),
      thickness: z.number().positive(),
      color: HexColorSchema,
    }),
    cube: z.object({
      size: z.number().positive(),
      mass: z.number().positive(),
      startPosition: Vec3Schema,
      color: HexColorSchema,
      moveSpeed: z.number().nonnegative(),
      jumpSpeed: z.number().nonnegative(),
    }),
  }),
});
export type GameConfig = z.infer<typeof GameConfigSchema>;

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
  actions: z.record(z.string().min(1), z.array(BindingSchema).min(1)),
});
export type ControlsConfig = z.infer<typeof ControlsConfigSchema>;
