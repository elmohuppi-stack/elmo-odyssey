import { describe, expect, it } from 'vitest';
import { Awareness, type Percept } from '../../src/ai/Awareness';
import { see, UNSEEN, type Quarry } from '../../src/ai/Perception';
import { seededRandom } from '../../src/core/Random';
import { loadStealth } from '../../src/data/stealthData';
import { heardAt, NoiseEvents } from '../../src/stealth/NoiseEvents';

const rules = loadStealth();
const { sight, awareness, hearing } = rules;
const clear = (): boolean => true;
const guard = { center: { x: 0, y: 1, z: 0 }, yaw: 0 };
const quarry = (z: number, extra: Partial<Quarry> = {}): Quarry => ({
  center: { x: 0, y: 1, z },
  crouched: false,
  hidden: false,
  ...extra,
});

describe('Sicht', () => {
  it('sieht nach vorn, nicht nach hinten, im Kampf rundum', () => {
    expect(see(sight, guard, quarry(-5), clear, false).visible).toBe(true);
    expect(see(sight, guard, quarry(5), clear, false).visible).toBe(false);
    expect(see(sight, guard, quarry(5), clear, true).visible).toBe(true);
  });

  it('erkennt nahe schneller als ferne', () => {
    const near = see(sight, guard, quarry(-3), clear, false).rate;
    const far = see(sight, guard, quarry(-19), clear, false).rate;
    expect(1 / near).toBeCloseTo(sight.nearSeconds);
    expect(far).toBeLessThan(near / 3);
  });

  it('wird durch Mauern, Ducken und Verstecke begrenzt', () => {
    expect(see(sight, guard, quarry(-5), () => false, false).visible).toBe(false);
    expect(see(sight, guard, quarry(-15, { crouched: true }), clear, false).visible).toBe(false);
    expect(see(sight, guard, quarry(-5, { hidden: true }), clear, false).visible).toBe(false);
  });
});

describe('Geräusche', () => {
  it('Schleichen ist lautlos, Laufen trägt weit', () => {
    const noises = new NoiseEvents(hearing);
    noises.movement(0.1, 'crouch', { x: 0, z: 0 });
    expect(noises.drain()).toEqual([]);
    noises.movement(0.1, 'run', { x: 0, z: 0 });
    const heard = noises.drain();
    expect(heardAt(heard, { x: hearing.run - 0.5, z: 0 })).not.toBeNull();
    expect(heardAt(heard, { x: hearing.run + 0.5, z: 0 })).toBeNull();
  });

  it('meldet eine Landung einmal', () => {
    const noises = new NoiseEvents(hearing);
    noises.movement(0.1, 'land', { x: 0, z: 0 });
    noises.movement(0.1, 'land', { x: 0, z: 0 });
    expect(noises.drain()).toHaveLength(1);
  });
});

describe('Wachsamkeit', () => {
  const home = { x: 0, z: 0 };
  const stimulus = { x: 8, z: 0 };
  const create = (): Awareness =>
    new Awareness(
      { awareness, decaySeconds: sight.decaySeconds, waryFactor: sight.waryFactor },
      home,
      seededRandom(1),
    );
  const quiet: Percept = { at: home, sight: UNSEEN, seenAt: stimulus, heard: null };
  const seeing: Percept = { ...quiet, sight: { visible: true, rate: 1 } };
  const run = (a: Awareness, percept: Percept, seconds: number): void => {
    for (let i = 0; i < Math.round(seconds * 20); i++) a.update(0.05, percept);
  };

  it('schöpft Verdacht, ruft und kämpft', () => {
    const a = create();
    run(a, seeing, 0.6);
    expect(a.state).toBe('suspicious');
    run(a, seeing, 0.6);
    expect(a.state).toBe('alert');
    run(a, seeing, awareness.alertSeconds + 0.1);
    expect(a.state).toBe('combat');
    expect(a.takeCall()).toBe(true);
    expect(a.takeCall()).toBe(false);
  });

  it('beruhigt sich nach einem kurzen Blick', () => {
    const a = create();
    run(a, seeing, 0.6);
    run(a, quiet, awareness.calmSeconds + 0.1);
    expect(a.state).toBe('patrol');
  });

  it('sucht dort, wo sie den Spieler zuletzt wahrnahm, und kehrt dann zurück', () => {
    const a = create();
    a.struck(stimulus);
    a.struck(stimulus);
    expect(a.state).toBe('combat');
    run(a, { ...quiet, seenAt: { x: 99, z: 99 } }, awareness.loseSeconds + 0.1);
    expect(a.state).toBe('search');
    expect(a.goal).toEqual(stimulus);
    run(a, { ...quiet, at: { x: 5, z: 0 } }, awareness.searchSeconds + 0.1);
    expect(a.state).toBe('return');
    run(a, quiet, 0.1);
    expect(a.state).toBe('patrol');
  });

  it('geht einem zweiten Geräusch nach', () => {
    const a = create();
    run(a, { ...quiet, heard: stimulus }, 0.05);
    expect(a.state).toBe('suspicious');
    run(a, { ...quiet, heard: stimulus }, awareness.reactSeconds + 0.1);
    expect(a.state).toBe('search');
  });

  it('ein Ruf schickt andere direkt in den Kampf, ohne dass sie rufen', () => {
    const a = create();
    a.alarm(stimulus);
    expect(a.state).toBe('combat');
    expect(a.takeCall()).toBe(false);
  });
});
