import { z } from 'zod';

/** Zod-Schemas der Welt: Bausteine, Baupläne und Inseln (Spezifikation: docs/specs/WORLD_KIT.md). */

const HexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const Positive = z.number().positive();
const NonNegative = z.number().nonnegative();
const Count = z.number().int().positive();
const Id = z.string().min(1);
const Point2 = z.tuple([z.number(), z.number()]);
const Point3 = z.tuple([z.number(), z.number(), z.number()]);
const Colors = z.array(HexColor).min(1);
const Range = Point2.refine(([min, max]) => max >= min, { error: 'Bereich: max muss ≥ min sein' });

// ------------------------------------------------------------- bricks.json

export const BrickShapeSchema = z.enum(['box', 'slope', 'cylinder']);

export const BrickTypeSchema = z.object({
  shape: BrickShapeSchema,
  /** Breite und Tiefe in Einheiten, Höhe in Platten. */
  size: z.tuple([Positive, Positive, Positive]),
});
export type BrickType = z.infer<typeof BrickTypeSchema>;

export const BricksConfigSchema = z.object({
  /** Kantenlänge einer Einheit in Metern. */
  unit: Positive,
  /** Höhe einer Platte in Metern. Ein Stein ist `brickPlates` Platten hoch. */
  plate: Positive,
  brickPlates: Count,
  /** Gebrochene Kante und Fuge in Metern. */
  bevel: NonNegative,
  gap: NonNegative,
  /** Farbabweichung je Stein (Anteil der Helligkeit). */
  colorJitter: z.number().min(0).max(0.5),
  types: z.record(Id, BrickTypeSchema),
});
export type BricksConfig = z.infer<typeof BricksConfigSchema>;

// --------------------------------------------------------- structures.json

const Axis = z.enum(['x', 'z']);
/** Ecke eines Teils: x und z in Einheiten ab der Mitte des Bauwerks, y in Platten. */
const At = z.object({ x: z.number(), z: z.number(), y: z.number().int().default(0) });

const OpeningSchema = z.object({
  at: z.number().int().nonnegative(),
  width: Count,
  /** Erste offene Steinreihe und Zahl der offenen Reihen. */
  from: z.number().int().nonnegative(),
  rows: Count,
});

const WallPart = At.extend({
  part: z.literal('wall'),
  axis: Axis,
  length: Count,
  rows: Count,
  color: Id,
  openings: z.array(OpeningSchema).default([]),
});
const SlabPart = At.extend({
  part: z.literal('slab'),
  w: Count,
  d: Count,
  plates: Count.default(1),
  color: Id,
});
const GablePart = At.extend({
  part: z.literal('gable'),
  /** Richtung des Firsts. */
  axis: Axis,
  w: Count,
  d: Count,
  color: Id,
  wall: Id,
});
const ColumnPart = At.extend({
  part: z.literal('column'),
  rows: Count,
  color: Id,
  /** Mit Fuß- und Kopfplatte. */
  capital: z.boolean().default(true),
});
const DoorPart = At.extend({
  part: z.literal('door'),
  axis: Axis,
  width: Count,
  rows: Count,
  color: Id,
});
const CrenelsPart = At.extend({
  part: z.literal('crenels'),
  axis: Axis,
  length: Count,
  color: Id,
});
const StairsPart = At.extend({
  part: z.literal('stairs'),
  /** Steigt in Richtung der Achse, bei `down` entgegen. */
  axis: Axis,
  down: z.boolean().default(false),
  steps: Count,
  width: Count,
  color: Id,
});
const BrickPart = At.extend({ part: z.literal('brick'), type: Id, color: Id });
/** Kletterkante: x, z liegen auf der Wandfläche, die Figur klettert in Richtung `dir`. */
const ClimbPart = At.extend({
  part: z.literal('climb'),
  dir: z.enum(['n', 'e', 's', 'w']),
  plates: Count,
  /** Weg über die Kante hinweg in Einheiten. */
  reach: Positive,
});

export const StructurePartSchema = z.discriminatedUnion('part', [
  WallPart,
  SlabPart,
  GablePart,
  ColumnPart,
  DoorPart,
  CrenelsPart,
  StairsPart,
  BrickPart,
  ClimbPart,
]);
export type StructurePart = z.infer<typeof StructurePartSchema>;
export type WallPartData = z.infer<typeof WallPart>;

export const StructuresConfigSchema = z
  .object({
    colors: z.record(Id, HexColor),
    structures: z.record(
      Id,
      z.object({
        /** Halbe Grundfläche in Metern: muss auf ebenem Grund stehen. `null` = darf überstehen (Steg). */
        footprint: Point2.nullable(),
        parts: z.array(StructurePartSchema).min(1),
      }),
    ),
  })
  .superRefine((config, ctx) => {
    for (const [id, structure] of Object.entries(config.structures)) {
      structure.parts.forEach((part, i) => {
        if (part.part === 'climb') return;
        const used = part.part === 'gable' ? [part.color, part.wall] : [part.color];
        for (const color of used) {
          if (!(color in config.colors)) {
            ctx.addIssue({
              code: 'custom',
              message: `Farbe "${color}" fehlt in colors`,
              path: ['structures', id, 'parts', i],
            });
          }
        }
      });
    }
  });
export type StructuresConfig = z.infer<typeof StructuresConfigSchema>;

// ------------------------------------------------------------- <insel>.json

export const SurfaceNames = ['seabed', 'sand', 'grass', 'rock', 'path', 'plaza'] as const;
export const SurfaceSchema = z.enum(SurfaceNames);
export type Surface = z.infer<typeof SurfaceSchema>;

export const TerrainSchema = z.object({
  seed: z.number().int(),
  /** Zellen je Chunk-Kante und Chunks je Seite; die Insel liegt mittig um den Nullpunkt. */
  cell: Positive,
  chunkCells: Count,
  chunks: Count,
  /** Küstenlinie: [x, z]-Punkte, aufsteigend nach x. Land liegt nördlich (kleineres z). */
  coast: z
    .array(Point2)
    .min(2)
    .refine((pts) => pts.every((p, i) => i === 0 || p[0] > (pts[i - 1]?.[0] ?? 0)), {
      error: 'coast muss nach x aufsteigen',
    }),
  /** Höhe über dem Abstand landeinwärts: [Abstand, Höhe], aufsteigend. */
  profile: z
    .array(Point2)
    .min(2)
    .refine((pts) => pts.every((p, i) => i === 0 || p[0] > (pts[i - 1]?.[0] ?? 0)), {
      error: 'profile muss nach Abstand aufsteigen',
    }),
  noise: z.object({ amplitude: NonNegative, scale: Positive }),
  hills: z.array(z.object({ x: z.number(), z: z.number(), radius: Positive, height: z.number() })),
  /** Ebene Plätze: Mitte, halbe Maße, Höhe, Übergangsbreite. */
  pads: z.array(
    z.object({
      x: z.number(),
      z: z.number(),
      half: z.tuple([Positive, Positive]),
      height: z.number(),
      blend: Positive,
      surface: SurfaceSchema.nullable(),
    }),
  ),
  /** Wege: Punkte [x, Höhe, z]. */
  paths: z.array(z.object({ width: Positive, blend: Positive, points: z.array(Point3).min(2) })),
  /** Hügel und Rand steigen in Absätzen dieser Höhe; `edge` ist der steile Anteil je Absatz. */
  terraces: z.object({ height: Positive, edge: z.number().min(0.01).max(1) }),
  /** Klippe am Kartenrand (nur an Land). */
  rim: z.object({ width: Positive, height: NonNegative }),
  /** Bis zu dieser Wassertiefe kann die Figur waten. */
  wadeDepth: Positive,
  /** Flächen über tiefem Wasser, die ein Steg begehbar macht. */
  openWater: z.array(
    z.object({ x: z.number(), z: z.number(), half: z.tuple([Positive, Positive]) }),
  ),
  sandBelow: z.number(),
  /** Größter Höhenunterschied zum Nachbarn in Platten, außer in den Randbergen. */
  maxRise: Count.positive(),
  /** Höhenunterschied zum Nachbarn in Platten, ab dem die Kante Fels ist. */
  rockFrom: Count,
  /** Anteil der Zellen über einer Felskante, deren Oberseite auch Fels ist. */
  rockTop: z.number().min(0).max(1),
});
export type TerrainConfig = z.infer<typeof TerrainSchema>;

const PlacementSchema = z.object({
  x: z.number(),
  z: z.number(),
  yawDeg: z.number().default(0),
});

const AreaSchema = z.object({ x: z.number(), z: z.number(), radius: Positive });

export const IslandScatterSchema = z.object({
  type: Id,
  count: Count,
  surfaces: z.array(SurfaceSchema).min(1),
  /** Nur in diesem Gebiet. Ohne Angabe: ganze Insel. */
  area: AreaSchema.optional(),
  scale: Range,
  minSpacing: NonNegative,
  /** Abstand zu Wegen, Plätzen und Bauwerken. */
  clearance: NonNegative,
  /** Halbe Breite des Hindernisses oder null (nur Bild). */
  collider: Positive.nullable(),
  seed: z.number().int(),
});
export type IslandScatter = z.infer<typeof IslandScatterSchema>;

export const IslandSchema = z.object({
  name: Id,
  spawn: z.object({ x: z.number(), z: z.number() }),
  terrain: TerrainSchema,
  surfaces: z.record(SurfaceSchema, z.object({ top: Colors, side: HexColor })),
  places: z
    .array(
      AreaSchema.extend({
        id: Id,
        name: Id,
        /** Standhöhe, wenn der Ort auf einem Bauwerk liegt (Steg). */
        y: z.number().optional(),
        /** Nur schwimmend zu erreichen. */
        byWater: z.boolean().optional(),
        /** Ankunft bei Schnellreise und `?ort=`, wenn die Mitte des Orts bewacht ist. */
        start: z.object({ x: z.number(), z: z.number() }).optional(),
        /** Aussichtspunkt: Standfläche, von der aus die Kamerafahrt startet. */
        vista: z.object({ x: z.number(), y: z.number(), z: z.number() }).optional(),
      }),
    )
    .min(1),
  structures: z.array(PlacementSchema.extend({ id: Id, y: z.number().optional() })),
  props: z.array(
    PlacementSchema.extend({
      type: Id,
      scale: Positive.default(1),
      collider: Positive.nullable().default(null),
    }),
  ),
  scatter: z.array(IslandScatterSchema),
  /** Zerstörbare Holztore: Mitte am Boden, Breite und Höhe in Metern. */
  gates: z.array(PlacementSchema.extend({ width: Positive, height: Positive })).default([]),
  /** Verstecke: hohes Gras und Heuhaufen (STEALTH.md §6). */
  hideouts: z
    .array(PlacementSchema.extend({ radius: Positive, kind: z.enum(['grass', 'hay']) }))
    .default([]),
  posts: z.object({
    /** Gegner erscheinen unter diesem Abstand zum Spieler und verschwinden über dem zweiten. */
    spawnDistance: Positive,
    despawnDistance: Positive,
    enemies: z.array(
      PlacementSchema.extend({
        type: Id,
        /** Runde als Punkte [x, z]. Ohne Angabe steht die Wache am Posten. */
        patrol: z
          .array(z.tuple([z.number(), z.number()]))
          .min(2)
          .optional(),
      }),
    ),
  }),
  streaming: z.object({
    /** Radien in Chunks um den Chunk des Spielers. */
    physics: Count,
    detail: Count,
    props: Count,
  }),
  water: z.object({
    shallow: HexColor,
    deep: HexColor,
    foam: HexColor,
    deepAt: Positive,
    /** Bewegung des Wassers (Darstellung). */
    waveSpeed: NonNegative,
  }),
  fog: z
    .object({ color: HexColor, near: NonNegative, far: Positive })
    .refine((fog) => fog.far > fog.near, { error: 'far muss größer als near sein' }),
});
export type IslandConfig = z.infer<typeof IslandSchema>;
