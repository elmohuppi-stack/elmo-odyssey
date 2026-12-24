import { lerp } from '../core/math';
import { mixDegrees } from '../core/quat';
import type { AnimationClip, AnyClip, BakedClip, Pose } from '../data/schemas';
import { applyEase } from './Easing';

const JOINTS = [
  'hipsRot',
  'torso',
  'head',
  'armL',
  'armR',
  'legL',
  'legR',
  'elbowL',
  'elbowR',
  'wristL',
  'wristR',
  'kneeL',
  'kneeR',
  'ankleL',
  'ankleR',
] as const;

/** Neue, unabhängige Kopie einer Pose (Winkel werden nicht geteilt). */
export function clonePose(pose: Pose): Pose {
  return {
    hipsY: pose.hipsY,
    hipsRot: [...pose.hipsRot],
    root: [...pose.root],
    torso: [...pose.torso],
    head: [...pose.head],
    armL: [...pose.armL],
    armR: [...pose.armR],
    legL: [...pose.legL],
    legR: [...pose.legR],
    elbowL: [...pose.elbowL],
    elbowR: [...pose.elbowR],
    wristL: [...pose.wristL],
    wristR: [...pose.wristR],
    kneeL: [...pose.kneeL],
    kneeR: [...pose.kneeR],
    ankleL: [...pose.ankleL],
    ankleR: [...pose.ankleR],
  };
}

/**
 * Mischung zweier Posen. `t` = 0 ergibt `a`, `t` = 1 ergibt `b`.
 * Bei `overshoot` darf `t` über 1 liegen; die Werte schwingen dann über das Ziel.
 */
export function lerpPose(a: Pose, b: Pose, t: number): Pose {
  const out = clonePose(a);
  out.hipsY = lerp(a.hipsY, b.hipsY, t);
  out.root = lerpVec(a.root, b.root, t);
  for (const joint of JOINTS) {
    out[joint] = lerpVec(a[joint], b[joint], t);
  }
  return out;
}

/**
 * Wie `lerpPose`, dreht die Gelenke aber auf dem kürzesten Weg. Nötig für übertragene Bewegungen und
 * für Überblendungen zwischen Clips, weil gleiche Haltungen dort verschiedene Winkel haben können.
 */
export function blendPose(a: Pose, b: Pose, t: number): Pose {
  const out = clonePose(a);
  out.hipsY = lerp(a.hipsY, b.hipsY, t);
  out.root = lerpVec(a.root, b.root, t);
  for (const joint of JOINTS) out[joint] = mixDegrees(a[joint], b[joint], t);
  return out;
}

function lerpVec(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  t: number,
): [number, number, number] {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

/**
 * Pose eines Clips zur Zeit `time` (Sekunden).
 * Zyklische Clips wiederholen sich und blenden vom letzten zum ersten Keyframe.
 * Nicht zyklische Clips halten ihren letzten Keyframe.
 */
export function sampleClip(clip: AnyClip, time: number): Pose {
  return 'frames' in clip ? sampleFrames(clip, time) : sampleKeys(clip, time);
}

function sampleFrames(clip: BakedClip, time: number): Pose {
  const { frames, fps, loop } = clip;
  const count = frames.length;
  const position = loop
    ? positiveModulo(time * fps, count)
    : Math.min(Math.max(time * fps, 0), count - 1);
  const index = Math.floor(position);
  const a = frames[index];
  const b = frames[loop ? (index + 1) % count : Math.min(index + 1, count - 1)];
  if (!a || !b) throw new Error('Clip ohne Bilder');
  return blendPose(a, b, position - index);
}

function sampleKeys(clip: AnimationClip, time: number): Pose {
  const keys = clip.keys;
  const last = keys[keys.length - 1];
  const first = keys[0];
  if (!first || !last) throw new Error('Clip ohne Keyframes');
  if (keys.length === 1) return clonePose(first);

  const t = clip.loop
    ? positiveModulo(time, clip.duration)
    : Math.min(Math.max(time, 0), clip.duration);

  let index = 0;
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    if (key && key.t <= t) index = i;
  }
  const current = keys[index];
  if (!current) throw new Error('Keyframe fehlt');

  const nextIndex = index + 1;
  if (nextIndex < keys.length) {
    const next = keys[nextIndex];
    if (!next) throw new Error('Keyframe fehlt');
    const span = next.t - current.t;
    const fraction = span > 0 ? (t - current.t) / span : 0;
    return lerpPose(current, next, applyEase(current.ease, fraction));
  }

  if (clip.loop) {
    const span = clip.duration - current.t + first.t;
    const local = t - current.t;
    const fraction = span > 0 ? local / span : 0;
    return lerpPose(current, first, applyEase(current.ease, fraction));
  }
  return clonePose(current);
}

function positiveModulo(value: number, modulus: number): number {
  return ((value % modulus) + modulus) % modulus;
}
