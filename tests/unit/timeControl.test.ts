import { describe, expect, it } from 'vitest';
import { TimeControl } from '../../src/core/TimeControl';

describe('TimeControl', () => {
  it('skaliert die Frame-Zeit mit der Zeitlupe', () => {
    const time = new TimeControl();
    time.setScale(0.5);
    expect(time.scaledFrameSeconds(0.1)).toBeCloseTo(0.05, 10);
  });

  it('liefert bei Pause keine Zeit', () => {
    const time = new TimeControl();
    time.setPaused(true);
    expect(time.scaledFrameSeconds(0.1)).toBe(0);
  });

  it('begrenzt die Zeitlupe auf den Bereich 0..1', () => {
    const time = new TimeControl();
    time.setScale(5);
    expect(time.scale).toBe(1);
    time.setScale(-2);
    expect(time.scale).toBe(0);
  });

  it('verbraucht einen angeforderten Einzelschritt genau einmal', () => {
    const time = new TimeControl();
    time.setPaused(true);
    time.requestSingleStep();

    expect(time.takeSingleStep()).toBe(true);
    expect(time.takeSingleStep()).toBe(false);
  });

  it('togglePaused wechselt den Zustand', () => {
    const time = new TimeControl();
    expect(time.togglePaused()).toBe(true);
    expect(time.togglePaused()).toBe(false);
  });
});
