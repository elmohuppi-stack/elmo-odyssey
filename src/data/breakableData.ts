import { z } from 'zod';
import raw from './breakables.json';

/** Zerstörbare Dinge (WORLD_KIT.md §11). `gate` sind Tore, die übrigen Namen Prop-Typen. */
const Positive = z.number().positive();
const HexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);

const BreakableTypeSchema = z.object({
  health: Positive,
  /** Zahl und Kantenlänge der Steine, in die es zerfällt. */
  pieces: z.number().int().positive(),
  pieceSize: Positive,
  colors: z.array(HexColor).min(1),
});
export type BreakableType = z.infer<typeof BreakableTypeSchema>;

export const BreakablesSchema = z.object({
  types: z.record(z.string().min(1), BreakableTypeSchema).refine((types) => 'gate' in types, {
    error: 'Typ "gate" fehlt',
  }),
  gateThickness: Positive,
  /** Zuschlag auf den Waffenradius: Dinge zu treffen soll leichter sein als Gegner. */
  strikeMargin: z.number().nonnegative(),
});
export type BreakablesConfig = z.infer<typeof BreakablesSchema>;

export function loadBreakables(): BreakablesConfig {
  return BreakablesSchema.parse(raw);
}
