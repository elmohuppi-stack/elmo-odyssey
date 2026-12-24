import { z } from 'zod';
import raw from './grotto.json';

/** Die Grotte: ein eigener Raum unter der Insel (WORLD_KIT.md §10). */
const Positive = z.number().positive();
const HexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const Point2 = z.tuple([z.number(), z.number()]);
const Spot = z.object({ x: z.number(), z: z.number() });

export const GrottoSchema = z.object({
  /** Ort der Insel, unter dem die Grotte liegt. */
  place: z.string().min(1),
  /** Nullpunkt des Rasters in der Welt; `y` ist die Höhe des Bodens. */
  origin: z.object({ x: z.number(), y: z.number(), z: z.number() }),
  cell: Positive,
  height: Positive,
  /** Räume als [x, z, Breite, Tiefe] in Zellen ab dem Nullpunkt. */
  rooms: z
    .array(z.tuple([z.number().int(), z.number().int(), Positive.int(), Positive.int()]))
    .min(1),
  /** Eingang draußen: Standort der Füße. */
  entrance: z.object({ x: z.number(), y: z.number(), z: z.number() }),
  /** Ankunft drinnen und Stelle zum Hinausgehen. */
  inside: Spot,
  exit: Spot,
  /** Erhöhtes Rund für den Mini-Boss. */
  dais: Spot.extend({ radius: Positive, height: Positive }),
  torches: z.array(Point2),
  stalactites: z.number().int().nonnegative(),
  seed: z.number().int(),
  colors: z.object({
    floor: z.array(HexColor).min(1),
    wall: z.array(HexColor).min(1),
    ceiling: HexColor,
    dais: HexColor,
    wood: HexColor,
    flame: HexColor,
  }),
  light: z.object({ color: HexColor, intensity: Positive, distance: Positive }),
  ambience: z.object({
    background: HexColor,
    fogNear: Positive,
    fogFar: Positive,
    /** Anteil von Sonne und Himmelslicht, der drinnen bleibt. */
    sun: z.number().min(0).max(1),
    sky: z.number().min(0).max(1),
  }),
});
export type GrottoConfig = z.infer<typeof GrottoSchema>;

export function loadGrotto(): GrottoConfig {
  return GrottoSchema.parse(raw);
}
