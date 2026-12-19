import { describe, expect, it } from 'vitest';
import { jumpVelocity, normalizeDirection, targetSpeed } from '../../src/player/Locomotion';
import {
  LocomotionState,
  type LocomotionInput,
  type LocomotionRules,
} from '../../src/player/LocomotionState';

const SPEEDS = { walk: 3, run: 5.5, sprint: 8, crouch: 1.8 };
const THRESHOLD = 0.6;

const RULES: LocomotionRules = { landTime: 0.18, idleSpeed: 0.2, runThreshold: THRESHOLD };

function input(partial: Partial<LocomotionInput> = {}): LocomotionInput {
  return {
    grounded: true,
    verticalVelocity: 0,
    horizontalSpeed: 0,
    intensity: 0,
    sprint: false,
    crouch: false,
    jumpStarted: false,
    ...partial,
  };
}

describe('targetSpeed', () => {
  it('ist 0 ohne Eingabe', () => {
    expect(targetSpeed(0, false, false, SPEEDS, THRESHOLD)).toBe(0);
  });

  it('geht langsam bei kleiner Eingabe und stetig bis zur Laufschwelle', () => {
    expect(targetSpeed(THRESHOLD, false, false, SPEEDS, THRESHOLD)).toBeCloseTo(3, 10);
    expect(targetSpeed(0.3, false, false, SPEEDS, THRESHOLD)).toBeCloseTo(1.5, 10);
  });

  it('läuft bei voller Eingabe mit Laufgeschwindigkeit', () => {
    expect(targetSpeed(1, false, false, SPEEDS, THRESHOLD)).toBeCloseTo(5.5, 10);
  });

  it('sprintet nur bei gehaltener Sprint-Taste über der Laufschwelle', () => {
    expect(targetSpeed(1, true, false, SPEEDS, THRESHOLD)).toBeCloseTo(8, 10);
    expect(targetSpeed(0.3, true, false, SPEEDS, THRESHOLD)).toBeCloseTo(1.5, 10);
  });

  it('nutzt die Ducken-Geschwindigkeit beim Ducken', () => {
    expect(targetSpeed(1, true, true, SPEEDS, THRESHOLD)).toBeCloseTo(1.8, 10);
  });

  it('ist stetig über die Laufschwelle hinweg', () => {
    const below = targetSpeed(THRESHOLD - 1e-6, false, false, SPEEDS, THRESHOLD);
    const above = targetSpeed(THRESHOLD + 1e-6, false, false, SPEEDS, THRESHOLD);
    expect(Math.abs(above - below)).toBeLessThan(1e-3);
  });
});

describe('jumpVelocity', () => {
  it('erreicht die gewünschte Höhe (v² = 2 g h)', () => {
    const g = 22;
    const h = 1.3;
    const v = jumpVelocity(h, g);
    expect(v * v).toBeCloseTo(2 * g * h, 10);
  });
});

describe('normalizeDirection', () => {
  it('liefert einen Einheitsvektor', () => {
    const d = normalizeDirection(3, 4);
    expect(Math.hypot(d.x, d.z)).toBeCloseTo(1, 10);
  });

  it('liefert Null bei Nullvektor', () => {
    expect(normalizeDirection(0, 0)).toEqual({ x: 0, z: 0 });
  });
});

describe('LocomotionState', () => {
  it('ist im Stand idle', () => {
    const state = new LocomotionState();
    expect(state.update(input(), RULES, 1 / 60)).toBe('idle');
  });

  it('geht bei leichter Eingabe und läuft bei voller', () => {
    const state = new LocomotionState();
    expect(state.update(input({ intensity: 0.3, horizontalSpeed: 1 }), RULES, 1 / 60)).toBe('walk');
    expect(state.update(input({ intensity: 1, horizontalSpeed: 5 }), RULES, 1 / 60)).toBe('run');
    expect(
      state.update(input({ intensity: 1, horizontalSpeed: 8, sprint: true }), RULES, 1 / 60),
    ).toBe('sprint');
  });

  it('wechselt beim Sprung in jump und danach in fall, sobald die Figur sinkt', () => {
    const state = new LocomotionState();
    expect(
      state.update(
        input({ grounded: false, jumpStarted: true, verticalVelocity: 7 }),
        RULES,
        1 / 60,
      ),
    ).toBe('jump');
    expect(state.update(input({ grounded: false, verticalVelocity: -1 }), RULES, 1 / 60)).toBe(
      'fall',
    );
  });

  it('landet nach dem Fallen für die Landezeit, dann wieder am Boden', () => {
    const state = new LocomotionState();
    state.update(input({ grounded: false, verticalVelocity: -3 }), RULES, 1 / 60);
    expect(state.update(input({ grounded: true }), RULES, 1 / 60)).toBe('land');
    expect(state.update(input({ grounded: true }), RULES, 0.1)).toBe('land');
    expect(state.update(input({ grounded: true }), RULES, 0.1)).toBe('idle');
  });

  it('ducken hat Vorrang vor der Bewegung am Boden', () => {
    const state = new LocomotionState();
    expect(
      state.update(input({ crouch: true, intensity: 1, horizontalSpeed: 2 }), RULES, 1 / 60),
    ).toBe('crouch');
  });
});
