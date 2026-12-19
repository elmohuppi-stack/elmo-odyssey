import { describe, expect, it } from 'vitest';
import { approach, approachAngle, wrapAngle } from '../../src/core/math';

describe('math helpers', () => {
  it('approach bewegt höchstens um maxDelta und stoppt am Ziel', () => {
    expect(approach(0, 10, 3)).toBe(3);
    expect(approach(9, 10, 3)).toBe(10);
    expect(approach(5, 0, 2)).toBe(3);
  });

  it('wrapAngle liefert Werte in [−π, π) und ändert die Richtung nicht', () => {
    for (const x of [Math.PI * 3, -Math.PI * 3, 0.5, -2.2, 7]) {
      const w = wrapAngle(x);
      expect(w).toBeGreaterThanOrEqual(-Math.PI);
      expect(w).toBeLessThan(Math.PI);
      expect(Math.cos(w)).toBeCloseTo(Math.cos(x), 10);
      expect(Math.sin(w)).toBeCloseTo(Math.sin(x), 10);
    }
  });

  it('approachAngle nimmt den kürzesten Weg über den Umbruch', () => {
    const from = Math.PI - 0.1;
    const to = -Math.PI + 0.1;
    const next = approachAngle(from, to, 0.05);
    expect(Math.abs(wrapAngle(next - from))).toBeCloseTo(0.05, 10);
  });
});
