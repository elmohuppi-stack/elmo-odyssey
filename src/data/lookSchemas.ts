import { z } from 'zod';
import { ProportionsSchema } from './motionSchemas';

/** Zod-Schemas für `look.json`: Licht, Himmel, Dunst und Figuren-Outfits (ART_PASS.md §4). */

const HexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const Positive = z.number().positive();
const NonNegative = z.number().nonnegative();
const Vec3 = z.tuple([z.number(), z.number(), z.number()]);

export const HelmetStyleSchema = z.enum(['crestLong', 'crestCross', 'plain']);
export type HelmetStyle = z.infer<typeof HelmetStyleSchema>;
export const WeaponKindSchema = z.enum(['spear', 'sword', 'club', 'none']);
export type WeaponKind = z.infer<typeof WeaponKindSchema>;
export const ExpressionSchema = z.enum(['cheerful', 'grim']);
export type FaceExpression = z.infer<typeof ExpressionSchema>;

/** Metall für Helm, Panzer, Beinschienen und Schildrand. */
const MetalSchema = z.object({
  color: HexColor,
  metalness: z.number().min(0).max(1),
  roughness: z.number().min(0).max(1),
});

const SurfaceSchema = z.object({
  metalness: z.number().min(0).max(1),
  roughness: z.number().min(0).max(1),
});

/** Modellierte Figur (`src/assets/*.glb`): Gelenkmaße in Metern und Glanz je Oberfläche. */
export const FigureModelLookSchema = z.object({
  /** Schultergelenk: seitlich von der Mitte und über dem Becken. */
  shoulderX: Positive,
  shoulderY: Positive,
  /** Kopfgelenk über dem Becken. */
  headY: Positive,
  hipWidth: Positive,
  /** So weit liegt die Faust unter dem Handgelenk; dort sitzt die Waffe. */
  gripDrop: NonNegative,
  surfaces: z.object({ matt: SurfaceSchema, metall: SurfaceSchema }),
});
export type FigureModelLook = z.infer<typeof FigureModelLookSchema>;

/** Namen der Modelle in `src/assets/`. */
export const ModelNameSchema = z.enum(['hero', 'soldier', 'captain', 'heavy']);
export type ModelName = z.infer<typeof ModelNameSchema>;

export const OutfitSchema = z.object({
  /** Modellierte Figur statt Klötzchenteilen. */
  model: ModelNameSchema.optional(),
  expression: ExpressionSchema,
  /** Sichtbare Größe; die Kollisionskapsel bleibt gleich. */
  scale: z.number().min(0.5).max(2),
  tunic: HexColor,
  trim: HexColor,
  legs: HexColor,
  sandals: HexColor,
  metal: MetalSchema,
  helmet: HelmetStyleSchema,
  crest: HexColor,
  armor: z.boolean(),
  greaves: z.boolean(),
  cape: HexColor.nullable(),
  beard: HexColor.nullable(),
  weapon: WeaponKindSchema,
  shield: z
    .object({
      face: HexColor,
      emblem: HexColor,
    })
    .nullable(),
});
export type Outfit = z.infer<typeof OutfitSchema>;

const Range = z
  .tuple([NonNegative, NonNegative])
  .refine(([min, max]) => max >= min, { error: 'Bereich: max muss ≥ min sein' });

/** Bodenzone bis zu einem Abstand von der Mitte (Maximum von |x| und |z|). */
export const GroundZoneSchema = z.object({
  name: z.string().min(1),
  maxDistance: Positive,
  colors: z.array(HexColor).min(1),
  /** Wahrscheinlichkeit für ein Grasbüschel pro Kachel (0–1). */
  tuftChance: z.number().min(0).max(1),
});
export type GroundZone = z.infer<typeof GroundZoneSchema>;

export const GroundLookSchema = z.object({
  seed: z.number().int(),
  /** Halbe Kantenlänge der gekachelten Fläche (wie der Boden-Quader). */
  halfSize: Positive,
  tileSize: Positive,
  /** Fugenbreite zwischen den Kacheln. */
  gap: NonNegative,
  tileHeight: Positive,
  /** Kachel-Oberkante über dem Boden (gegen Z-Fighting mit dem Boden-Quader). */
  lift: NonNegative,
  heightJitter: NonNegative,
  /** Zonen aufsteigend nach `maxDistance`. */
  zones: z
    .array(GroundZoneSchema)
    .min(1)
    .refine(
      (zones) => zones.every((z, i) => i === 0 || z.maxDistance > (zones[i - 1]?.maxDistance ?? 0)),
      {
        error: 'Zonen müssen nach maxDistance aufsteigend sortiert sein',
      },
    ),
  tufts: z.object({
    color: HexColor,
    height: Positive,
  }),
});
export type GroundLook = z.infer<typeof GroundLookSchema>;

export const PropShapeSchema = z.enum([
  'amphora',
  'column',
  'brokenColumn',
  'olive',
  'cypress',
  'bush',
  'rock',
  'crate',
  'pine',
  'flower',
]);
export type PropShape = z.infer<typeof PropShapeSchema>;

export const PropTypeSchema = z.object({
  shape: PropShapeSchema,
  primary: HexColor,
  secondary: HexColor,
  /** Höhe in Metern bei Maßstab 1. */
  height: Positive,
  radius: Positive,
});
export type PropType = z.infer<typeof PropTypeSchema>;

/** Streuregel: `count` Props eines Typs in einem Band um die Mitte (Maximum von |x| und |z|). */
export const ScatterRuleSchema = z.object({
  type: z.string().min(1),
  count: z.number().int().nonnegative(),
  band: Range,
  scale: Range,
  /** Mindestabstand zwischen Props derselben Regel. */
  minSpacing: NonNegative,
  seed: z.number().int(),
});
export type ScatterRule = z.infer<typeof ScatterRuleSchema>;

export const PropsLookSchema = z
  .object({
    types: z.record(z.string(), PropTypeSchema),
    scatter: z.array(ScatterRuleSchema),
  })
  .refine((props) => props.scatter.every((rule) => rule.type in props.types), {
    error: 'Streuregel verweist auf einen unbekannten Prop-Typ',
  });
export type PropsLook = z.infer<typeof PropsLookSchema>;

export const LookConfigSchema = z.object({
  renderer: z.object({
    toneMappingExposure: Positive,
  }),
  sky: z.object({
    zenith: HexColor,
    horizon: HexColor,
    /** Höhe des Farbübergangs: 0 = sofort Zenitfarbe, 1 = erst ganz oben. */
    blend: z.number().min(0.01).max(1),
    clouds: z.object({
      color: HexColor,
      /** Schwelle im Rauschen: größer = weniger Wolken. */
      cover: z.number().min(0).max(1),
      softness: z.number().min(0.01).max(1),
      speed: NonNegative,
      opacity: z.number().min(0).max(1),
    }),
    /** `size` ist der Kosinus des halben Sonnenwinkels, `glow` die Stärke des Scheins. */
    sun: z.object({ color: HexColor, size: z.number().min(0.9).max(1), glow: NonNegative }),
    /** Ferne Inseln als Silhouetten. */
    ridges: z.object({
      color: HexColor,
      layers: z.array(
        z.object({
          radius: Positive,
          height: Positive,
          /** Anteil der Ketten- an der Horizontfarbe. */
          tint: z.number().min(0).max(1),
          seed: z.number().int(),
        }),
      ),
    }),
  }),
  fog: z
    .object({
      color: HexColor,
      near: NonNegative,
      far: Positive,
    })
    .refine((fog) => fog.far > fog.near, { error: 'far muss größer als near sein' }),
  lights: z.object({
    sun: z.object({
      color: HexColor,
      intensity: NonNegative,
      /** Richtung zur Sonne (wird normiert). */
      direction: Vec3,
      shadowRange: Positive,
      shadowMapSize: z.number().int().positive(),
    }),
    hemisphere: z.object({
      sky: HexColor,
      ground: HexColor,
      intensity: NonNegative,
    }),
  }),
  figures: z.object({
    models: z.record(ModelNameSchema, FigureModelLookSchema),
    skin: HexColor,
    eye: HexColor,
    /** Körpermaße. Nach einer Änderung `npm run bake:motions` ausführen. */
    proportions: ProportionsSchema,
    /** Glanz des Kunststoffs (0 = Spiegel, 1 = matt). */
    plasticRoughness: z.number().min(0).max(1),
    /** Nebenbewegung: Umhang schwingt nach (Feder) und Kontur angreifender Gegner. */
    secondary: z.object({
      capeStiffness: NonNegative,
      capeDamping: NonNegative,
      capeLagSeconds: NonNegative,
      capeMaxDeg: NonNegative,
      outlineScale: z.number().min(1),
      outlineColor: HexColor,
    }),
    player: OutfitSchema,
    /** Outfit je Gegner-ID aus `enemies.json`. */
    enemies: z.record(z.string(), OutfitSchema),
  }),
  ground: GroundLookSchema,
  sea: z.object({
    color: HexColor,
    y: z.number(),
    size: Positive,
  }),
  props: PropsLookSchema,
});
export type LookConfig = z.infer<typeof LookConfigSchema>;

/** Jeder Gegnertyp braucht ein Outfit. Wirft mit den fehlenden IDs. */
export function validateLookReferences(look: LookConfig, enemyIds: readonly string[]): void {
  const missing = enemyIds.filter((id) => !(id in look.figures.enemies));
  if (missing.length > 0) {
    throw new Error(`look.json: kein Outfit für Gegner ${missing.join(', ')}`);
  }
}
