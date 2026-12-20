import type { EaseName } from '../data/schemas';

/** Überschwingen von `overshoot` (Standardwert der Back-Kurve). */
const OVERSHOOT = 1.70158;

/**
 * Bildet den Fortschritt `t` (0 bis 1) auf die Kurve `name` ab. Ergebnis 0 bei `t` = 0, 1 bei `t` = 1.
 * `overshoot` schießt über 1 hinaus und landet dann, für schnelle Schläge mit Nachschwung.
 */
export function applyEase(name: EaseName, t: number): number {
  const x = Math.min(Math.max(t, 0), 1);
  switch (name) {
    case 'linear':
      return x;
    case 'easeIn':
      return x * x * x;
    case 'easeOut':
      return 1 - (1 - x) ** 3;
    case 'easeInOut':
      return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
    case 'overshoot': {
      const u = x - 1;
      return 1 + (OVERSHOOT + 1) * u * u * u + OVERSHOOT * u * u;
    }
  }
}
