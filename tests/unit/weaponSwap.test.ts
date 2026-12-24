import { describe, expect, it } from 'vitest';
import { WeaponSwap } from '../../src/animation/WeaponSwap';
import { loadAnimationsConfig } from '../../src/data/loadData';

const config = loadAnimationsConfig();
const { drawAt } = config.weaponSwap;

describe('WeaponSwap', () => {
  it('hängt die Waffen erst im Verlauf der Bewegung um', () => {
    const swap = new WeaponSwap(config);
    swap.update(0, true, false);
    expect(swap.armed).toBe(false);
    swap.update(drawAt, true, false);
    expect(swap.armed).toBe(true);
  });

  it('zieht beim Angriff sofort', () => {
    const swap = new WeaponSwap(config);
    swap.update(0, true, true);
    expect(swap.armed).toBe(true);
  });

  it('lässt die Pose nach dem Ende unverändert', () => {
    const swap = new WeaponSwap(config);
    const clip = config.clips['idle'];
    expect(clip).toBeDefined();
    swap.update(0, true, false);
    swap.update(10, true, false);
    const pose = {} as Parameters<WeaponSwap['apply']>[0];
    expect(swap.apply(pose)).toBe(pose);
  });
});
