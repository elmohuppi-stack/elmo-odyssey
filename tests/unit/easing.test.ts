import { describe, expect, it } from 'vitest';
import { applyEase } from '../../src/animation/Easing';
import { lerpPose, sampleClip } from '../../src/animation/ClipSampler';
import { parseAnimationsConfig } from '../../src/data/loadData';
import type { AnimationClip, Pose } from '../../src/data/schemas';
import animationsJson from '../../src/data/animations.json';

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

describe('applyEase', () => {
  it('lässt Anfang und Ende fest', () => {
    for (const name of ['linear', 'easeIn', 'easeOut', 'easeInOut', 'overshoot'] as const) {
      expect(applyEase(name, 0)).toBeCloseTo(0, 10);
      expect(applyEase(name, 1)).toBeCloseTo(1, 10);
    }
  });

  it('easeIn startet langsam, easeOut endet langsam', () => {
    expect(applyEase('easeIn', 0.5)).toBeLessThan(0.5);
    expect(applyEase('easeOut', 0.5)).toBeGreaterThan(0.5);
  });

  it('easeInOut ist in der Mitte bei 0,5', () => {
    expect(applyEase('easeInOut', 0.5)).toBeCloseTo(0.5, 10);
  });

  it('overshoot schießt über 1 hinaus', () => {
    let peak = 0;
    for (let i = 0; i <= 100; i++) peak = Math.max(peak, applyEase('overshoot', i / 100));
    expect(peak).toBeGreaterThan(1);
  });

  it('klemmt den Eingabewert auf 0 bis 1', () => {
    expect(applyEase('linear', -1)).toBe(0);
    expect(applyEase('linear', 2)).toBe(1);
  });
});

describe('Pose mit Becken und Root', () => {
  it('mischt Becken-Neigung und Root-Versatz', () => {
    const a = {
      ...neutral,
      hipsRot: [0, 0, 0] as [number, number, number],
      root: [0, 0, 0] as [number, number, number],
    };
    const b = {
      ...neutral,
      hipsRot: [20, 0, -10] as [number, number, number],
      root: [0, 0.2, 0.4] as [number, number, number],
    };
    const mid = lerpPose(a, b, 0.5);
    expect(mid.hipsRot[0]).toBeCloseTo(10, 10);
    expect(mid.hipsRot[2]).toBeCloseTo(-5, 10);
    expect(mid.root[1]).toBeCloseTo(0.1, 10);
    expect(mid.root[2]).toBeCloseTo(0.2, 10);
  });

  it('gibt Becken und Root als unabhängige Kopien zurück', () => {
    const clip: AnimationClip = {
      loop: false,
      duration: 1,
      keys: [{ ...neutral, t: 0, ease: 'linear' }],
    };
    const pose = sampleClip(clip, 0);
    pose.root[0] = 9;
    pose.hipsRot[0] = 9;
    expect(clip.keys[0]?.root[0]).toBe(0);
    expect(clip.keys[0]?.hipsRot[0]).toBe(0);
  });
});

describe('Easing in Clips', () => {
  it('nutzt die Kurve des Keyframes für den Abschnitt bis zum nächsten', () => {
    const clip: AnimationClip = {
      loop: false,
      duration: 1,
      keys: [
        { ...neutral, t: 0, ease: 'easeIn' },
        { ...neutral, t: 1, torso: [100, 0, 0], ease: 'linear' },
      ],
    };
    const linearMid = 50;
    expect(sampleClip(clip, 0.5).torso[0]).toBeLessThan(linearMid);
  });

  it('bestehende Clips bleiben linear (Standardwert)', () => {
    const config = parseAnimationsConfig(animationsJson);
    const walk = config.clips.walk;
    expect(walk?.keys.every((key) => key.ease === 'linear')).toBe(true);
    expect(walk?.keys.every((key) => key.root.every((v) => v === 0))).toBe(true);
  });
});
