import { clamp01, lerp } from '../core/math';
import type { CameraConfig, CameraModeName } from '../data/schemas';

export interface ModeParams {
  readonly distance: number;
  readonly height: number;
  readonly shoulder: number;
}

/**
 * Kameramodi als Datenzeilen (camera.json). Moduswechsel blenden die Parameter
 * über `transitionSeconds` weich ineinander. Phase 1 nutzt nur „explore".
 */
export class CameraModes {
  private from: ModeParams;
  private to: ModeParams;
  private modeName: CameraModeName;
  private elapsed = 0;
  private blended: ModeParams;

  constructor(
    private readonly config: CameraConfig,
    initial: CameraModeName = 'explore',
  ) {
    this.modeName = initial;
    this.from = config.modes[initial];
    this.to = config.modes[initial];
    this.blended = config.modes[initial];
  }

  get mode(): CameraModeName {
    return this.modeName;
  }

  /** Aktuelle, gerade überblendete Parameter. */
  get params(): ModeParams {
    return this.blended;
  }

  setMode(name: CameraModeName): void {
    if (name === this.modeName) return;
    this.from = this.blended;
    this.to = this.config.modes[name];
    this.modeName = name;
    this.elapsed = 0;
  }

  update(dt: number): void {
    const duration = this.config.transitionSeconds;
    this.elapsed += dt;
    const t = duration <= 0 ? 1 : clamp01(this.elapsed / duration);
    this.blended = {
      distance: lerp(this.from.distance, this.to.distance, t),
      height: lerp(this.from.height, this.to.height, t),
      shoulder: lerp(this.from.shoulder, this.to.shoulder, t),
    };
  }
}
