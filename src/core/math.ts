/** Kleine Mathe-Helfer ohne Abhängigkeiten. Alle Funktionen sind rein. */

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export const DEG_TO_RAD = Math.PI / 180;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function clamp01(value: number): number {
  return clamp(value, 0, 1);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Bewegt `current` höchstens um `maxDelta` in Richtung `target`. */
export function approach(current: number, target: number, maxDelta: number): number {
  if (current < target) return Math.min(current + maxDelta, target);
  return Math.max(current - maxDelta, target);
}

/** Frame-unabhängige Glättung: `rate` ist die Reaktionsstärke (größer = schneller). */
export function smoothTowards(current: number, target: number, rate: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-rate * dt));
}

/** Winkel auf den Bereich (−π, π] normalisieren. */
export function wrapAngle(angle: number): number {
  const twoPi = Math.PI * 2;
  let a = (angle + Math.PI) % twoPi;
  if (a < 0) a += twoPi;
  return a - Math.PI;
}

/** Kürzester Winkelweg von `from` nach `to`, begrenzt auf `maxDelta`. */
export function approachAngle(from: number, to: number, maxDelta: number): number {
  const diff = wrapAngle(to - from);
  if (Math.abs(diff) <= maxDelta) return to;
  return from + Math.sign(diff) * maxDelta;
}
