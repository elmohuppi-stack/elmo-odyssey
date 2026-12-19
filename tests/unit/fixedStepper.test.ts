import { describe, expect, it } from 'vitest';
import { FixedStepper } from '../../src/core/FixedStepper';

const STEP = 1 / 60;

describe('FixedStepper', () => {
  it('liefert bei exakt einem Takt genau einen Schritt', () => {
    const stepper = new FixedStepper(STEP, 0.25);
    expect(stepper.consume(STEP)).toBe(1);
  });

  it('sammelt kleine Frame-Zeiten im Akkumulator', () => {
    const stepper = new FixedStepper(STEP, 0.25);
    expect(stepper.consume(STEP / 2)).toBe(0);
    expect(stepper.consume(STEP / 2)).toBe(1);
  });

  it('begrenzt die Frame-Zeit, damit kein Spiral entsteht', () => {
    const stepper = new FixedStepper(STEP, 0.25);
    // 10 Sekunden Hänger werden auf 0.25 s gekappt → 15 Schritte.
    expect(stepper.consume(10)).toBe(15);
  });

  it('liefert alpha im Bereich 0..1 für die Interpolation', () => {
    const stepper = new FixedStepper(STEP, 0.25);
    stepper.consume(STEP * 1.5);
    expect(stepper.alpha).toBeCloseTo(0.5, 5);
  });

  it('ignoriert negative Zeiten', () => {
    const stepper = new FixedStepper(STEP, 0.25);
    expect(stepper.consume(-1)).toBe(0);
    expect(stepper.alpha).toBe(0);
  });

  it('reset verwirft den Rest', () => {
    const stepper = new FixedStepper(STEP, 0.25);
    stepper.consume(STEP * 0.9);
    stepper.reset();
    expect(stepper.consume(STEP * 0.2)).toBe(0);
  });

  it('wirft bei ungültigen Werten', () => {
    expect(() => new FixedStepper(0, 0.25)).toThrow();
    expect(() => new FixedStepper(STEP, 0)).toThrow();
  });
});
