import type { LocomotionStateName } from '../data/schemas';
import type { StealthConfig } from '../data/stealthData';

export interface Noise {
  readonly x: number;
  readonly z: number;
  readonly radius: number;
}

export type NoiseKind = 'land' | 'breaking' | 'combat';

/** Sammelt die Geräusche eines Schritts (STEALTH.md §4). Schleichen macht keine. Reine Logik. */
export class NoiseEvents {
  private pending: Noise[] = [];
  private stepLeft = 0;
  private previous: LocomotionStateName = 'idle';

  constructor(private readonly rules: StealthConfig['hearing']) {}

  emit(at: { readonly x: number; readonly z: number }, kind: NoiseKind): void {
    this.pending.push({ x: at.x, z: at.z, radius: this.rules[kind] });
  }

  /** Schritte und Landung der Spielfigur. */
  movement(
    dt: number,
    state: LocomotionStateName,
    at: { readonly x: number; readonly z: number },
  ): void {
    if (state === 'land' && this.previous !== 'land') this.emit(at, 'land');
    this.previous = state;
    this.stepLeft = Math.max(0, this.stepLeft - dt);
    if (state !== 'walk' && state !== 'run' && state !== 'sprint') return;
    if (this.stepLeft > 0) return;
    this.stepLeft = this.rules.stepSeconds;
    this.pending.push({ x: at.x, z: at.z, radius: this.rules[state] });
  }

  /** Liefert die gesammelten Geräusche und leert den Speicher. */
  drain(): readonly Noise[] {
    const noises = this.pending;
    this.pending = [];
    return noises;
  }
}

/** Das nächste hörbare Geräusch, sonst `null`. Wände dämpfen nicht. */
export function heardAt(
  noises: readonly Noise[],
  at: { readonly x: number; readonly z: number },
): Noise | null {
  let best: Noise | null = null;
  let near = Infinity;
  for (const noise of noises) {
    const distance = Math.hypot(noise.x - at.x, noise.z - at.z);
    if (distance > noise.radius || distance >= near) continue;
    best = noise;
    near = distance;
  }
  return best;
}
