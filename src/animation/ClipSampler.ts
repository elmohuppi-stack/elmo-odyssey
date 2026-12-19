import { lerp } from '../core/math';
import type { AnimationClip, Pose } from '../data/schemas';

const JOINTS = ['torso', 'head', 'armL', 'armR', 'legL', 'legR'] as const;

/** Neue, unabhängige Kopie einer Pose (Winkel werden nicht geteilt). */
export function clonePose(pose: Pose): Pose {
  return {
    hipsY: pose.hipsY,
    torso: [...pose.torso],
    head: [...pose.head],
    armL: [...pose.armL],
    armR: [...pose.armR],
    legL: [...pose.legL],
    legR: [...pose.legR],
  };
}

/** Lineare Mischung zweier Posen. `t` = 0 ergibt `a`, `t` = 1 ergibt `b`. */
export function lerpPose(a: Pose, b: Pose, t: number): Pose {
  const out = clonePose(a);
  out.hipsY = lerp(a.hipsY, b.hipsY, t);
  for (const joint of JOINTS) {
    out[joint] = lerpAngles(a[joint], b[joint], t);
  }
  return out;
}

function lerpAngles(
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
export function sampleClip(clip: AnimationClip, time: number): Pose {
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
    return lerpPose(current, next, span > 0 ? (t - current.t) / span : 0);
  }

  if (clip.loop) {
    const span = clip.duration - current.t + first.t;
    const local = t - current.t;
    return lerpPose(current, first, span > 0 ? local / span : 0);
  }
  return clonePose(current);
}

function positiveModulo(value: number, modulus: number): number {
  return ((value % modulus) + modulus) % modulus;
}
