import { describe, expect, it } from 'vitest';
import { WeaponStance } from '../../src/player/WeaponStance';

describe('WeaponStance', () => {
  it('beginnt verstaut und wird mit der Taste umgeschaltet', () => {
    const stance = new WeaponStance();
    expect(stance.drawn).toBe(false);
    stance.update(true, false, false);
    expect(stance.drawn).toBe(true);
    stance.update(true, false, false);
    expect(stance.drawn).toBe(false);
  });

  it('zieht bei einem Kampfbefehl, auch wenn gleichzeitig umgeschaltet wird', () => {
    const stance = new WeaponStance();
    stance.update(true, true, false);
    expect(stance.drawn).toBe(true);
  });

  it('steckt mitten im Kampf nicht weg', () => {
    const stance = new WeaponStance();
    stance.update(false, true, false);
    stance.update(true, false, true);
    expect(stance.drawn).toBe(true);
  });

  it('ist nach dem Neustart wieder verstaut', () => {
    const stance = new WeaponStance();
    stance.update(true, false, false);
    stance.reset();
    expect(stance.drawn).toBe(false);
  });
});
