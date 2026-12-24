import { describe, expect, it } from 'vitest';
import { Animator } from '../../src/animation/Animator';
import { lerpPose, sampleClip } from '../../src/animation/ClipSampler';
import { parseAnimationsConfig } from '../../src/data/loadData';
import type { AnimationClip } from '../../src/data/schemas';
import animationsJson from '../../src/data/animations.json';

const loopClip: AnimationClip = {
  loop: true,
  duration: 1,
  keys: [
    {
      t: 0,
      hipsY: 0,
      hipsRot: [0, 0, 0],
      root: [0, 0, 0],
      ease: 'linear',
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
    },
    {
      t: 0.5,
      hipsY: 0.2,
      hipsRot: [0, 0, 0],
      root: [0, 0, 0],
      ease: 'linear',
      torso: [10, 0, 0],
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
    },
  ],
};

const onceClip: AnimationClip = { ...loopClip, loop: false };

describe('sampleClip', () => {
  it('interpoliert linear zwischen Keyframes', () => {
    const pose = sampleClip(loopClip, 0.25);
    expect(pose.hipsY).toBeCloseTo(0.1, 10);
    expect(pose.torso[0]).toBeCloseTo(5, 10);
  });

  it('wiederholt zyklische Clips', () => {
    const a = sampleClip(loopClip, 0.25);
    const b = sampleClip(loopClip, 1.25);
    expect(b.hipsY).toBeCloseTo(a.hipsY, 10);
  });

  it('hält den letzten Keyframe bei nicht zyklischen Clips', () => {
    const pose = sampleClip(onceClip, 5);
    expect(pose.hipsY).toBeCloseTo(0.2, 10);
    expect(pose.torso[0]).toBeCloseTo(10, 10);
  });

  it('gibt eine unabhängige Kopie zurück', () => {
    const pose = sampleClip(loopClip, 0);
    pose.torso[0] = 99;
    expect(loopClip.keys[0]?.torso[0]).toBe(0);
  });
});

describe('lerpPose', () => {
  it('mischt Gelenkwinkel komponentenweise', () => {
    const a = sampleClip(loopClip, 0);
    const b = sampleClip(loopClip, 0.5);
    const mid = lerpPose(a, b, 0.5);
    expect(mid.torso[0]).toBeCloseTo(5, 10);
  });
});

describe('Animator', () => {
  const config = parseAnimationsConfig(animationsJson);

  it('wählt den Clip zum Zustand', () => {
    const animator = new Animator(config);
    animator.setState('run');
    expect(animator.currentClip).toBe('run');
  });

  it('blendet nach einem Zustandswechsel aus der alten Pose', () => {
    const animator = new Animator(config);
    const before = animator.pose();
    animator.setState('jump');
    const atStart = animator.pose();
    // Direkt nach dem Wechsel liegt die Pose noch nahe der alten.
    expect(atStart.legL[0]).toBeCloseTo(before.legL[0], 6);
    animator.update(0.2);
    const done = animator.pose();
    expect(done.armL[0]).toBeCloseTo(52.5, 6);
  });
});

describe('Animator.play', () => {
  const config = parseAnimationsConfig(animationsJson);

  it('startet einen laufenden Clip von vorn neu', () => {
    const animator = new Animator(config);
    animator.play('hitLight');
    animator.update(0.2);
    animator.play('hitLight');
    expect(animator.currentClip).toBe('hitLight');
    expect(animator.finished).toBe(false);
  });

  it('meldet das Ende eines Reaktions-Clips', () => {
    const animator = new Animator(config);
    animator.play('hitLight');
    animator.update(0.5);
    expect(animator.finished).toBe(true);
  });

  it('kennt die Reaktions-Clips als nicht zyklisch', () => {
    for (const name of ['hitLight', 'hitHeavy', 'stagger']) {
      expect(config.clips[name]?.loop).toBe(false);
    }
  });
});
