import type { AnimationsConfig, Pose } from '../data/schemas';
import { clonePose } from './ClipSampler';

type Joint = readonly [number, number, number];

/** Zusätzliche Winkel (Grad) und Versatz (m), die auf eine Pose addiert werden. */
export interface HitOffset {
  readonly torso: Joint;
  readonly head: Joint;
  readonly hipsRot: Joint;
  readonly root: Joint;
}

export type HitFeelConfig = AnimationsConfig['hitReaction'];

/**
 * Richtung eines Stoßes in der Blickrichtung des Gegners. `forward` > 0: nach vorn (−Z der Figur),
 * `side` > 0: nach rechts. Die Werte sind unabhängig von der Stärke (Einheitsvektor).
 */
export interface HitFrame {
  readonly forward: number;
  readonly side: number;
}

/** Weltrichtung (x, z) in die Blickrichtung des Gegners umrechnen. Vorwärts ist −Z bei Yaw 0. */
export function hitFrame(push: { readonly x: number; readonly z: number }, yaw: number): HitFrame {
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  const forward = -push.x * sin - push.z * cos;
  const side = push.x * cos - push.z * sin;
  const len = Math.hypot(forward, side);
  if (len < 1e-9) return { forward: 0, side: 0 };
  return { forward: forward / len, side: side / len };
}

/**
 * Auslenkung am Treffer-Höhepunkt. Der Oberkörper neigt sich in die Stoßrichtung und die Figur
 * wird um `recoilMeters` mitgeschoben. Stoß von vorn (`forward` < 0): Der Körper neigt sich nach hinten.
 */
export function hitPeak(frame: HitFrame, feel: HitFeelConfig): HitOffset {
  const tiltX = -frame.forward * feel.tiltDeg;
  const tiltZ = -frame.side * feel.tiltDeg;
  const recoil = feel.recoilMeters;
  return {
    torso: [tiltX, 0, tiltZ],
    head: [tiltX * 0.6, 0, tiltZ * 0.6],
    hipsRot: [tiltX * 0.4, 0, tiltZ * 0.3],
    root: [frame.side * recoil, 0, -frame.forward * recoil],
  };
}

/**
 * Federschicht über den Treffer: Auslenkung klingt exponentiell ab und schwingt dabei.
 * Liefert am Ende `null`, dann ist die Figur wieder frei.
 */
export class HitSpring {
  private peak: HitOffset | null = null;
  private elapsed = 0;

  constructor(private readonly feel: HitFeelConfig) {}

  trigger(peak: HitOffset): void {
    this.peak = peak;
    this.elapsed = 0;
  }

  update(dt: number): void {
    if (this.peak) this.elapsed += dt;
  }

  /** Aktuelle Auslenkung oder `null`, wenn nichts mehr schwingt. */
  offset(): HitOffset | null {
    if (!this.peak) return null;
    const factor = this.factor();
    if (Math.abs(factor) < 1e-3 && this.elapsed > 0) {
      this.peak = null;
      return null;
    }
    return scaleOffset(this.peak, factor);
  }

  /** Faktor zur Zeit `elapsed`: 1 beim Treffer, dann schwingend und abklingend. */
  factor(): number {
    return (
      Math.exp(-this.feel.decayPerSecond * this.elapsed) *
      Math.cos(2 * Math.PI * this.feel.frequencyHz * this.elapsed)
    );
  }
}

/** Addiert eine Auslenkung auf eine Pose (neue Kopie). `null` lässt die Pose unverändert. */
export function applyOffset(pose: Pose, offset: HitOffset | null): Pose {
  const out = clonePose(pose);
  if (!offset) return out;
  addInto(out.torso, offset.torso);
  addInto(out.head, offset.head);
  addInto(out.hipsRot, offset.hipsRot);
  addInto(out.root, offset.root);
  return out;
}

function scaleOffset(offset: HitOffset, k: number): HitOffset {
  const s = (j: Joint): Joint => [j[0] * k, j[1] * k, j[2] * k];
  return {
    torso: s(offset.torso),
    head: s(offset.head),
    hipsRot: s(offset.hipsRot),
    root: s(offset.root),
  };
}

function addInto(target: number[], add: Joint): void {
  target[0] = (target[0] ?? 0) + add[0];
  target[1] = (target[1] ?? 0) + add[1];
  target[2] = (target[2] ?? 0) + add[2];
}
