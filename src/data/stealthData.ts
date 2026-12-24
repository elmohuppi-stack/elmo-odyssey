import { z } from 'zod';
import stealthJson from './stealth.json';
import { parseData } from './loadData';

const Positive = z.number().positive();
const Count = z.number().int().positive();

/** KI und Stealth (specs/STEALTH.md). */
export const StealthConfigSchema = z.object({
  nav: z.object({
    /** Knoten je Geländezelle und Richtung. */
    nodesPerCell: Count,
    agentRadius: Positive,
    headroom: Positive,
    /** Höchster Schritt hinauf und tiefster hinab, in Platten. */
    maxStepPlates: Count,
    maxDropPlates: Count,
    /** Obergrenze der Suche; danach gilt der beste Teilweg. */
    maxExpansions: Count,
    replanSeconds: Positive,
    /** So nah gilt ein Wegpunkt als erreicht (m). */
    waypointRadius: Positive,
  }),
  patrol: z.object({
    speed: Positive,
    waitSeconds: z.number().nonnegative(),
    /** Umschauen beim Warten: Ausschlag und Dauer einer Schwingung. */
    lookDegrees: z.number().nonnegative(),
    lookSeconds: Positive,
  }),
});

export type StealthConfig = z.infer<typeof StealthConfigSchema>;

export const loadStealth = (): StealthConfig =>
  parseData(StealthConfigSchema, stealthJson, 'stealth.json');
