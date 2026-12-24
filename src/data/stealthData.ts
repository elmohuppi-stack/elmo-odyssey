import { z } from 'zod';
import stealthJson from './stealth.json';
import { parseData } from './loadData';

const Positive = z.number().positive();
const Count = z.number().int().positive();

const Blades = z.object({
  color: z.string(),
  height: Positive,
  width: Positive,
  bladesPerM2: Positive,
  /** Größte Neigung eines Halms (Bogenmaß). */
  lean: z.number().nonnegative(),
});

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
  sight: z.object({
    /** Im Versteck sieht man den Spieler erst aus dieser Nähe. */
    hiddenRange: Positive,
    coneDeg: Positive,
    range: Positive,
    /** Bis hierher füllt sich die Erkennung in `nearSeconds`, am Rand in `farSeconds`. */
    nearDistance: Positive,
    nearSeconds: Positive,
    farSeconds: Positive,
    /** Am Rand des Kegels dauert es so viel länger. */
    edgeFactor: Positive,
    /** Anteil der Reichweite gegen einen Geduckten. */
    crouchRange: Positive,
    checksPerSecond: Positive,
    decaySeconds: Positive,
    waryFactor: Positive,
    /** Höhen über der Körpermitte: Auge der Wache und geprüfte Punkte am Spieler. */
    eyeHeight: z.number(),
    targetHeights: z.array(z.number()).min(1),
    crouchTargetHeights: z.array(z.number()).min(1),
  }),
  /** Hörweiten in Metern. */
  hearing: z.object({
    walk: Positive,
    run: Positive,
    sprint: Positive,
    land: Positive,
    breaking: Positive,
    combat: Positive,
    stepSeconds: Positive,
  }),
  awareness: z.object({
    suspicion: Positive,
    reactSeconds: Positive,
    calmSeconds: Positive,
    alertSeconds: Positive,
    callRadius: Positive,
    loseSeconds: Positive,
    searchSeconds: Positive,
    searchPoints: Count,
    searchRadius: Positive,
    lookSeconds: Positive,
    travelSeconds: Positive,
    searchSpeed: Positive,
    arriveRadius: Positive,
  }),
  /** Aussehen der Verstecke (Darstellung). */
  hideoutLook: z.object({ grass: Blades, hay: Blades }),
});

export type StealthConfig = z.infer<typeof StealthConfigSchema>;

export const loadStealth = (): StealthConfig =>
  parseData(StealthConfigSchema, stealthJson, 'stealth.json');
