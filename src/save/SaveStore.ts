/** Automatischer Spielstand der Insel (BAU §9, Vorstufe). Reine Logik über einem `Storage`. */
import { z } from 'zod';

const KEY = 'pelagos.save';

const SaveSchema = z.object({
  version: z.literal(1),
  savedAt: z.string(),
  /** Fußposition. */
  feet: z.object({ x: z.number(), y: z.number(), z: z.number() }),
  facing: z.number(),
  known: z.array(z.string()),
  visited: z.array(z.string()),
});

export type SaveGame = z.infer<typeof SaveSchema>;

/** Der gespeicherte Stand oder `null`, wenn keiner da oder er unlesbar ist. */
export function loadSave(storage: Storage | null): SaveGame | null {
  try {
    const text = storage?.getItem(KEY);
    if (!text) return null;
    const result = SaveSchema.safeParse(JSON.parse(text));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

export function writeSave(storage: Storage | null, save: SaveGame): void {
  try {
    storage?.setItem(KEY, JSON.stringify(save));
  } catch {
    // Voller oder gesperrter Speicher: Das Spiel läuft ohne Spielstand weiter.
  }
}
