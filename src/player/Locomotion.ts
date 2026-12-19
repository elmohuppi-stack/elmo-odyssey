import { clamp01 } from '../core/math';
import type { PlayerConfig } from '../data/schemas';

export type Speeds = PlayerConfig['speeds'];

/**
 * Zielgeschwindigkeit (m/s) aus Eingabestärke und Modus.
 * Unter der Laufschwelle geht die Figur, darüber läuft sie und sprintet bei gehaltener Taste.
 * Der Übergang ist stetig: an der Schwelle gilt die Gehgeschwindigkeit.
 */
export function targetSpeed(
  intensity: number,
  sprint: boolean,
  crouch: boolean,
  speeds: Speeds,
  runThreshold: number,
): number {
  const i = clamp01(intensity);
  if (i === 0) return 0;
  if (crouch) return speeds.crouch * Math.min(1, i / runThreshold);
  if (i < runThreshold) return speeds.walk * (i / runThreshold);
  const top = sprint ? speeds.sprint : speeds.run;
  const t = (i - runThreshold) / (1 - runThreshold);
  return speeds.walk + (top - speeds.walk) * t;
}

/** Anfangsgeschwindigkeit nach oben, damit die Figur `height` Meter hoch springt. */
export function jumpVelocity(height: number, gravity: number): number {
  return Math.sqrt(2 * gravity * height);
}

/** Richtung eines Eingabevektors normalisieren. Liefert `{0,0}` bei Nullvektor. */
export function normalizeDirection(x: number, z: number): { x: number; z: number } {
  const len = Math.hypot(x, z);
  if (len < 1e-9) return { x: 0, z: 0 };
  return { x: x / len, z: z / len };
}
