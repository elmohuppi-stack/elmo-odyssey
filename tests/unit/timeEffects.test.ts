import { describe, expect, it } from 'vitest';
import { TimeEffects } from '../../src/combat/TimeEffects';

describe('TimeEffects', () => {
  it('meldet Zeitlupe, solange der Effekt läuft', () => {
    const time = new TimeEffects();
    expect(time.slowed).toBe(false);
    time.addSlowMotion(0.5, 0.35);
    expect(time.slowed).toBe(true);
    time.advance(0.6);
    expect(time.slowed).toBe(false);
  });

  it('zeigt keine Zeitlupe während eines Hit-Stopps', () => {
    const time = new TimeEffects();
    time.addSlowMotion(0.5, 0.35);
    time.addHitStop(0.1);
    expect(time.slowed).toBe(false);
  });
});
