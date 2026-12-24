import { describe, expect, it } from 'vitest';
import { HEAVY_HOLD_MS, HoldAttack } from '../../src/input/HoldAttack';

describe('HoldAttack', () => {
  it('schlägt beim kurzen Tippen leicht, erst beim Loslassen', () => {
    const attack = new HoldAttack();
    expect(attack.update(true, 0)).toBeNull();
    expect(attack.update(false, 100)).toBe('light');
    expect(attack.update(false, 120)).toBeNull();
  });

  it('schlägt beim Halten einmal schwer', () => {
    const attack = new HoldAttack();
    attack.update(true, 0);
    expect(attack.update(true, HEAVY_HOLD_MS)).toBe('heavy');
    expect(attack.update(true, HEAVY_HOLD_MS + 500)).toBeNull();
    expect(attack.update(false, HEAVY_HOLD_MS + 600)).toBeNull();
  });
});
