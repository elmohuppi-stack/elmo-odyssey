import type { AnimationsConfig, LocomotionStateName, Pose } from '../data/schemas';
import { clamp01 } from '../core/math';
import { lerpPose, sampleClip } from './ClipSampler';

/**
 * Spielt den Clip zum Bewegungszustand ab und blendet beim Wechsel über `blendSeconds`.
 * Beim Wechsel wird die aktuelle Pose eingefroren und zur neuen Clip-Pose überblendet.
 */
export class Animator {
  private clipName: string;
  private time = 0;
  private from: Pose | null = null;
  private blendElapsed = 0;

  constructor(private readonly config: AnimationsConfig) {
    this.clipName = config.stateClips.idle;
  }

  get currentClip(): string {
    return this.clipName;
  }

  setState(state: LocomotionStateName): void {
    const nextClip = this.config.stateClips[state];
    if (nextClip === this.clipName) return;
    this.from = this.pose();
    this.clipName = nextClip;
    this.time = 0;
    this.blendElapsed = 0;
  }

  update(dt: number): void {
    this.time += dt;
    this.blendElapsed += dt;
  }

  /** Aktuelle Pose inklusive Überblendung. */
  pose(): Pose {
    const clip = this.config.clips[this.clipName];
    if (!clip) throw new Error(`Unbekannter Clip: ${this.clipName}`);
    const sampled = sampleClip(clip, this.time);
    if (!this.from) return sampled;

    const blend = this.config.blendSeconds;
    if (blend <= 0 || this.blendElapsed >= blend) {
      this.from = null;
      return sampled;
    }
    return lerpPose(this.from, sampled, clamp01(this.blendElapsed / blend));
  }
}
