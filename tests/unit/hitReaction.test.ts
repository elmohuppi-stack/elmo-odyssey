import { describe, expect, it } from 'vitest';
import {
  applyOffset,
  HitSpring,
  hitFrame,
  hitPeak,
  type HitFeelConfig,
} from '../../src/animation/HitReaction';
import type { Pose } from '../../src/data/schemas';

const feel: HitFeelConfig = {
  tiltDeg: 14,
  recoilMeters: 0.08,
  decayPerSecond: 9,
  frequencyHz: 3.5,
};

const neutral: Pose = {
  hipsY: 0,
  hipsRot: [0, 0, 0],
  root: [0, 0, 0],
  torso: [0, 0, 0],
  head: [0, 0, 0],
  armL: [0, 0, 0],
  armR: [0, 0, 0],
  legL: [0, 0, 0],
  legR: [0, 0, 0],
  elbowL: [0, 0, 0],
  elbowR: [0, 0, 0],
  wristL: [0, 0, 0],
  wristR: [0, 0, 0],
  kneeL: [0, 0, 0],
  kneeR: [0, 0, 0],
  ankleL: [0, 0, 0],
  ankleR: [0, 0, 0],
};

describe('hitFrame', () => {
  it('erkennt Stoß von vorn, hinten, links und rechts bei Yaw 0', () => {
    // Yaw 0: vorn ist −Z, rechts ist +X.
    expect(hitFrame({ x: 0, z: -1 }, 0).forward).toBeCloseTo(1, 10); // Stoß nach vorn
    expect(hitFrame({ x: 0, z: 1 }, 0).forward).toBeCloseTo(-1, 10); // Stoß von vorn, Körper geht zurück
    expect(hitFrame({ x: 1, z: 0 }, 0).side).toBeCloseTo(1, 10); // Stoß nach rechts
    expect(hitFrame({ x: -1, z: 0 }, 0).side).toBeCloseTo(-1, 10);
  });

  it('dreht die Richtung mit dem Yaw des Gegners mit', () => {
    const frame = hitFrame({ x: 0, z: -1 }, Math.PI / 2);
    // Yaw 90°: vorn zeigt nach −X, Stoß nach −Z ist also seitlich (rechts-links).
    expect(Math.abs(frame.side)).toBeCloseTo(1, 10);
    expect(Math.abs(frame.forward)).toBeCloseTo(0, 10);
  });

  it('liefert null bei Stoß ohne Richtung', () => {
    expect(hitFrame({ x: 0, z: 0 }, 0)).toEqual({ forward: 0, side: 0 });
  });
});

describe('hitPeak', () => {
  it('neigt den Körper nach hinten bei Stoß von vorn', () => {
    const peak = hitPeak({ forward: -1, side: 0 }, feel);
    expect(peak.torso[0]).toBeCloseTo(14, 10);
    expect(peak.root[2]).toBeCloseTo(0.08, 10);
  });

  it('neigt den Körper seitlich zum Stoß', () => {
    const peak = hitPeak({ forward: 0, side: 1 }, feel);
    expect(peak.torso[2]).toBeCloseTo(-14, 10);
    expect(peak.root[0]).toBeCloseTo(0.08, 10);
  });
});

describe('HitSpring', () => {
  it('startet bei voller Auslenkung und klingt ab', () => {
    const spring = new HitSpring(feel);
    spring.trigger(hitPeak({ forward: -1, side: 0 }, feel));
    expect(spring.offset()?.torso[0]).toBeCloseTo(14, 6);
    spring.update(0.5);
    expect(Math.abs(spring.offset()?.torso[0] ?? 0)).toBeLessThan(14);
  });

  it('endet nach dem Abklingen', () => {
    const spring = new HitSpring(feel);
    spring.trigger(hitPeak({ forward: -1, side: 0 }, feel));
    spring.update(3);
    expect(spring.offset()).toBeNull();
  });

  it('ohne Treffer keine Auslenkung', () => {
    expect(new HitSpring(feel).offset()).toBeNull();
  });
});

describe('applyOffset', () => {
  it('addiert die Auslenkung auf eine Kopie der Pose', () => {
    const offset = hitPeak({ forward: -1, side: 0 }, feel);
    const out = applyOffset(neutral, offset);
    expect(out.torso[0]).toBeCloseTo(14, 10);
    expect(neutral.torso[0]).toBe(0);
  });

  it('lässt die Pose ohne Auslenkung unverändert', () => {
    const out = applyOffset(neutral, null);
    expect(out).toEqual(neutral);
    expect(out).not.toBe(neutral);
  });
});
