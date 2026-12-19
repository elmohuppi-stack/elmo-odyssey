import { describe, expect, it } from 'vitest';
import { JumpBuffer } from '../../src/player/JumpBuffer';

const DT = 1 / 60;

describe('JumpBuffer (Coyote-Time und Sprungpuffer)', () => {
  it('erlaubt den Sprung am Boden, wenn er angefordert wird', () => {
    const jumps = new JumpBuffer(0.12, 0.12);
    jumps.update(DT, true);
    jumps.request();
    expect(jumps.consume()).toBe(true);
  });

  it('erlaubt den Sprung noch kurz nach dem Verlassen des Bodens (Coyote-Time)', () => {
    const jumps = new JumpBuffer(0.12, 0.12);
    jumps.update(DT, true);
    for (let i = 0; i < 4; i++) jumps.update(DT, false); // ca. 67 ms in der Luft
    jumps.request();
    expect(jumps.consume()).toBe(true);
  });

  it('verweigert den Sprung nach Ablauf der Coyote-Time', () => {
    const jumps = new JumpBuffer(0.12, 0.12);
    jumps.update(DT, true);
    for (let i = 0; i < 20; i++) jumps.update(DT, false); // ca. 333 ms in der Luft
    jumps.request();
    expect(jumps.consume()).toBe(false);
  });

  it('speichert einen Sprungwunsch kurz vor der Landung (Puffer)', () => {
    const jumps = new JumpBuffer(0.12, 0.12);
    jumps.update(DT, false);
    jumps.request(); // Taste kurz vor dem Aufkommen gedrückt
    for (let i = 0; i < 3; i++) jumps.update(DT, false);
    jumps.update(DT, true); // gelandet
    expect(jumps.consume()).toBe(true);
  });

  it('lässt einen alten Sprungwunsch nach Ablauf des Puffers verfallen', () => {
    const jumps = new JumpBuffer(0.12, 0.12);
    jumps.update(DT, true);
    jumps.request();
    for (let i = 0; i < 20; i++) jumps.update(DT, true);
    expect(jumps.consume()).toBe(false);
  });

  it('verbraucht Wunsch und Coyote-Zeit beim Sprung (kein Doppelsprung)', () => {
    const jumps = new JumpBuffer(0.12, 0.12);
    jumps.update(DT, true);
    jumps.request();
    expect(jumps.consume()).toBe(true);
    jumps.request();
    expect(jumps.consume()).toBe(false);
  });
});
