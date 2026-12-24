import { z } from 'zod';
import raw from './exploration.json';

/** Werte der Erkundung (WORLD_KIT.md §9). */
const Positive = z.number().positive();

export const ExplorationSchema = z.object({
  climb: z.object({
    speed: Positive,
    /** Abstand der Figur zur Wand beim Klettern. */
    standoff: Positive,
    /** Wie weit daneben und wie viel höher oder tiefer der Einstieg noch greift. */
    reachSide: Positive,
    reachHeight: Positive,
    /** Erlaubte Abweichung der Blickrichtung zur Wand. */
    facingDeg: Positive.max(180),
  }),
  interactRadius: Positive,
  bannerSeconds: Positive,
  /** Ein Ort gilt erst als verlassen ab `radius × leaveFactor`. */
  leaveFactor: z.number().min(1),
  compass: z.object({ fovDeg: Positive.max(360) }),
  flight: z.object({
    seconds: Positive,
    radius: Positive,
    height: Positive,
    sweepDeg: z.number(),
    lookAhead: Positive,
    /** Anteil am Anfang und Ende, in dem die Fahrt anläuft und ausläuft. */
    ease: z.number().min(0).max(0.5),
  }),
  travelBlockedRadius: Positive,
  /** Abstand zwischen zwei automatischen Spielständen. */
  autosaveSeconds: Positive,
});
export type ExplorationConfig = z.infer<typeof ExplorationSchema>;

export function loadExploration(): ExplorationConfig {
  return ExplorationSchema.parse(raw);
}
