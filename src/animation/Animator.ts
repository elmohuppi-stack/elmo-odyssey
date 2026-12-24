import type { AnimationsConfig, LocomotionStateName, Pose } from '../data/schemas';
import { clamp01 } from '../core/math';
import { blendPose, sampleClip } from './ClipSampler';

/**
 * Spielt den Clip zum Bewegungszustand ab und blendet beim Wechsel über `blendSeconds`.
 * Beim Wechsel wird die aktuelle Pose eingefroren und zur neuen Clip-Pose überblendet.
 */
export class Animator {
  private clipName: string;
  private time = 0;
  private from: Pose | null = null;
  private blendElapsed = 0;
  private token: unknown = null;

  constructor(private readonly config: AnimationsConfig) {
    this.clipName = config.stateClips.idle;
  }

  get currentClip(): string {
    return this.clipName;
  }

  setState(state: LocomotionStateName): void {
    this.setClip(this.config.stateClips[state]);
  }

  /** Spielt einen beliebigen Clip ab (z. B. Angriff). Gleicher Clip startet nicht neu. */
  setClip(name: string): void {
    if (name === this.clipName) return;
    this.play(name);
  }

  /** Startet den Clip von vorn, auch wenn er schon läuft (z. B. zweiter Treffer). Blendet aus der aktuellen Pose. */
  play(name: string): void {
    if (!(name in this.config.clips)) throw new Error(`Unbekannter Clip: ${name}`);
    this.from = this.pose();
    this.clipName = name;
    this.time = 0;
    this.blendElapsed = 0;
    this.token = null;
  }

  /**
   * Spielt einen Clip, der einem Vorgang (`token`) gehört. Ein neuer Vorgang startet den Clip neu.
   * `time` setzt die Clip-Zeit fest, damit Angriffe genau der Simulation folgen.
   */
  follow(name: string, token: unknown, time: number | null = null): void {
    if (token !== this.token || name !== this.clipName) this.play(name);
    this.token = token;
    if (time !== null) this.time = time;
  }

  /** Clip ist bis zum Ende gelaufen (nur für Clips ohne Schleife aussagekräftig). */
  get finished(): boolean {
    const clip = this.config.clips[this.clipName];
    return clip !== undefined && !clip.loop && this.time >= clip.duration;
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
    return blendPose(this.from, sampled, clamp01(this.blendElapsed / blend));
  }
}
