import { clamp01 } from '../core/math';
import { mixDegrees } from '../core/quat';
import type { AnimationsConfig, Pose } from '../data/schemas';
import { sampleClip } from './ClipSampler';

/** Nur die Arme folgen der Zieh-Bewegung, Beine und Rumpf laufen weiter. */
const ARM_JOINTS = ['armL', 'armR', 'elbowL', 'elbowR', 'wristL', 'wristR'] as const;

/** Bewegung beim Ziehen und Wegstecken, als Schicht über der laufenden Pose. Nur Darstellung. */
export class WeaponSwap {
  /** Ob Waffe und Schild gerade in den Händen zu sehen sind. */
  armed = false;
  private wanted = false;
  private time: number | null = null;

  constructor(private readonly config: AnimationsConfig) {}

  /** `instant`: ohne Bewegung umhängen (Angriff, Block, Neustart). */
  update(seconds: number, drawn: boolean, instant: boolean): void {
    if (drawn !== this.wanted) {
      this.wanted = drawn;
      this.time = 0;
    } else if (this.time !== null) {
      this.time += seconds;
    }
    if (instant) this.time = null;
    if (this.time === null) {
      this.armed = this.wanted;
      return;
    }
    const { drawAt, sheatheAt } = this.config.weaponSwap;
    if (this.time >= (this.wanted ? drawAt : sheatheAt)) this.armed = this.wanted;
    if (this.time >= this.clip().duration) this.time = null;
  }

  apply(pose: Pose): Pose {
    if (this.time === null) return pose;
    const clip = this.clip();
    const arms = sampleClip(clip, this.time);
    const { fadeSeconds } = this.config.weaponSwap;
    const weight = clamp01(Math.min(this.time, clip.duration - this.time) / fadeSeconds);
    const out = { ...pose };
    for (const joint of ARM_JOINTS) out[joint] = mixDegrees(pose[joint], arms[joint], weight);
    return out;
  }

  private clip(): AnimationsConfig['clips'][string] {
    const name = this.wanted ? 'draw' : 'sheathe';
    const clip = this.config.clips[name];
    if (!clip) throw new Error(`Clip "${name}" fehlt`);
    return clip;
  }
}
