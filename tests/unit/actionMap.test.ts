import { describe, expect, it } from 'vitest';
import { ActionMap, applyDeadzone, type RawInput } from '../../src/input/ActionMap';
import { parseControlsConfig } from '../../src/data/loadData';
import controlsJson from '../../src/data/controls.json';

const controls = parseControlsConfig({
  deadzone: 0.2,
  menuHintSeconds: 15,
  actions: {
    moveRight: [
      { type: 'key', code: 'KeyD' },
      { type: 'padAxis', axis: 0, sign: 1 },
    ],
    jump: [
      { type: 'key', code: 'Space' },
      { type: 'pad', button: 0 },
      { type: 'mouse', button: 0 },
    ],
  },
});

function input(partial: Partial<RawInput> = {}): RawInput {
  return {
    keys: new Set(),
    mouseButtons: new Set(),
    pad: null,
    ...partial,
  };
}

describe('ActionMap', () => {
  it('liefert 0 ohne Eingabe', () => {
    const map = new ActionMap(controls);
    expect(map.value('jump', input())).toBe(0);
  });

  it('erkennt Tasten', () => {
    const map = new ActionMap(controls);
    expect(map.value('moveRight', input({ keys: new Set(['KeyD']) }))).toBe(1);
    expect(map.value('jump', input({ keys: new Set(['Space']) }))).toBe(1);
  });

  it('erkennt Maustasten und Gamepad-Tasten', () => {
    const map = new ActionMap(controls);
    expect(map.value('jump', input({ mouseButtons: new Set([0]) }))).toBe(1);
    expect(map.value('jump', input({ pad: { buttons: [true], axes: [] } }))).toBe(1);
  });

  it('nimmt den höchsten Wert über alle Bindungen', () => {
    const map = new ActionMap(controls);
    const value = map.value('moveRight', input({ pad: { buttons: [], axes: [0.6] } }));
    expect(value).toBeGreaterThan(0);
    expect(value).toBeLessThan(1);
  });

  it('wirft bei unbekannter Aktion', () => {
    const map = new ActionMap(controls);
    expect(() => map.value('gibtsNicht', input())).toThrow('Unbekannte Aktion');
  });

  it('sammelt alle Tastencodes für preventDefault', () => {
    const map = new ActionMap(controls);
    expect([...map.boundKeyCodes()].sort()).toEqual(['KeyD', 'Space']);
  });

  it('kennt alle Aktionen aus controls.json', () => {
    const parsed = parseControlsConfig(controlsJson);
    const names = new ActionMap(parsed).actionNames();
    expect(names).toContain('jump');
    expect(names).toContain('debugOverlay');
  });
});

describe('applyDeadzone', () => {
  it('unterdrückt Werte innerhalb der Totzone', () => {
    expect(applyDeadzone(0.1, 0.2)).toBe(0);
    expect(applyDeadzone(-0.15, 0.2)).toBe(0);
  });

  it('skaliert Werte außerhalb der Totzone auf 0..1', () => {
    expect(applyDeadzone(1, 0.2)).toBeCloseTo(1, 10);
    expect(applyDeadzone(0.6, 0.2)).toBeCloseTo(0.5, 10);
    expect(applyDeadzone(-1, 0.2)).toBeCloseTo(1, 10);
  });
});
