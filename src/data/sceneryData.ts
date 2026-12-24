import { z } from 'zod';
import raw from './scenery.json';
import { parseData } from './loadData';
import { LookConfigSchema } from './lookSchemas';
import { SurfaceSchema } from './worldSchemas';

/** Belebung der Insel (docs/specs/LIVING_WORLD.md): nur Darstellung. */

const HexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const Positive = z.number().positive();
const NonNegative = z.number().nonnegative();
const Count = z.number().int().positive();
const Share = z.number().min(0).max(1);
const Range = z
  .tuple([NonNegative, NonNegative])
  .refine(([min, max]) => max >= min, { error: 'Bereich: max muss ≥ min sein' });
const Colors = z.array(HexColor).min(1);

const PatchSchema = z
  .object({
    surface: SurfaceSchema,
    color: HexColor,
    /** Größe der Flecken in Metern. */
    scale: Positive,
    /** Rauschwerte, zwischen denen der Fleck einblendet. */
    from: Share,
    to: Share,
    strength: Share,
    seed: z.number().int(),
  })
  .refine((p) => p.to > p.from, { error: 'to muss größer als from sein' });

const SwaySchema = z.object({ strength: NonNegative, base: NonNegative });

export const ScenerySchema = z.object({
  ground: z.object({
    seed: z.number().int(),
    /** Gebrochene Kante an Stufen in Metern. */
    bevel: NonNegative,
    /** Helligkeit der Fuge zwischen gleich hohen Kacheln. */
    seam: Share,
    /** Wie stark die Flanken kleiner Stufen wie Oberseiten beleuchtet werden. */
    stepSoftness: NonNegative,
    /** Helligkeitsstreuung je Kachel. */
    jitter: Share,
    /** Größe der Übergänge zwischen den Grundfarben einer Oberfläche. */
    baseScale: Positive,
    patches: z.array(PatchSchema),
  }),
  meadow: z.object({
    seed: z.number().int(),
    chunk: Positive,
    spacing: Positive,
    /** Abstand zur Kamera, zwischen dem das Gras wegschrumpft. */
    fade: Range,
    perFrame: Count,
    /** Abstand zu Bauwerken in Metern. */
    clearance: NonNegative,
    /** Bewuchs je Oberfläche: Wahrscheinlichkeit je Rasterplatz und Größenfaktor. */
    cover: z.partialRecord(
      SurfaceSchema,
      /** `color` ersetzt die Bodenfarbe (dürres Gras). */
      z.object({ chance: Share, scale: Positive, color: HexColor.optional() }),
    ),
    /** Unter `threshold` im Rauschen wächst nur der Anteil `sparse`. */
    lush: z.object({ scale: Positive, threshold: Share, sparse: Share }),
    tuft: z.object({
      blades: Count,
      height: Range,
      width: Positive,
      spread: Positive,
      /** Helligkeit am Fuß und an der Spitze. */
      base: Positive,
      tip: Positive,
    }),
    size: Range,
    flowers: z.object({
      scale: Positive,
      threshold: Share,
      chance: Share,
      radius: Positive,
      height: Positive,
      size: Range,
      colors: Colors,
    }),
    pebbles: z.object({
      chance: z.partialRecord(SurfaceSchema, Share),
      radius: Positive,
      size: Range,
      color: HexColor,
    }),
    wind: z.object({ grass: NonNegative, flower: NonNegative }),
  }),
  /** Schwanken je Prop-Typ: Ausschlag und Höhe, ab der es wirkt. */
  sway: z.record(z.string(), SwaySchema),
  lights: LookConfigSchema.shape.lights,
  wildlife: z.object({
    gulls: z.object({
      color: HexColor,
      flocks: z.array(
        z.object({
          x: z.number(),
          z: z.number(),
          height: Positive,
          radius: Positive,
          count: Count,
        }),
      ),
    }),
    birds: z.object({ color: HexColor, count: Count, height: Positive, radius: Positive }),
    butterflies: z.object({ count: Count, around: Positive, colors: Colors }),
    smoke: z.object({
      color: HexColor,
      opacity: Share,
      puffs: Count,
      rise: Positive,
      drift: NonNegative,
      /** Öffnung je Bauplan, in Metern ab dessen Mitte. */
      sources: z.array(
        z.object({ structure: z.string().min(1), x: z.number(), y: z.number(), z: z.number() }),
      ),
    }),
  }),
  /** Ab diesem Abstand zur Küste ist die Brandung nicht mehr zu hören. */
  surfRange: Positive,
});
export type SceneryConfig = z.infer<typeof ScenerySchema>;

export const loadScenery = (): SceneryConfig => parseData(ScenerySchema, raw, 'scenery.json');
