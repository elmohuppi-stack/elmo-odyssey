import { describe, expect, it } from 'vitest';
import animations from '../../src/data/animations.json';
import { CrouchToggle } from '../../src/player/CrouchToggle';

describe('Schleichen', () => {
  it('schaltet beim Tippen um und endet beim Sprinten oder Springen', () => {
    const toggle = new CrouchToggle();
    toggle.update(true, false);
    toggle.update(false, false);
    expect(toggle.active).toBe(true);
    toggle.update(true, false);
    expect(toggle.active).toBe(false);
    toggle.update(true, false);
    toggle.update(false, true);
    expect(toggle.active).toBe(false);
  });

  // Vorne ist −Z: Vorbeugen ist ein negativer Rumpfwinkel, ein Knie beugt sich nur negativ.
  it('beugt Oberkörper und Knie der Spielfigur richtig herum', () => {
    const clips: Record<string, { keys: ReadonlyArray<Record<string, unknown>> }> =
      animations.clips;
    for (const name of ['sneak', 'crouch', 'sprint', 'jump', 'fall', 'land']) {
      for (const key of clips[name]?.keys ?? []) {
        for (const joint of ['torso', 'kneeL', 'kneeR']) {
          const angle = (key[joint] as number[] | undefined)?.[0] ?? 0;
          expect(angle, `${name}.${joint}`).toBeLessThanOrEqual(0);
        }
      }
    }
  });
});
