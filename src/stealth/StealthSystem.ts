import type { LineClear } from '../ai/Perception';
import type { Senses, Sentry } from '../ai/Sentry';
import type { Vec3 } from '../core/math';
import type { LocomotionStateName } from '../data/schemas';
import type { StealthConfig } from '../data/stealthData';
import { Hiding, type Hideout } from './Hiding';
import { NoiseEvents, type Noise } from './NoiseEvents';

/** Was das System von einer Wache wissen muss. */
export interface Guard {
  readonly center: Vec3;
  readonly isDead: boolean;
  readonly sentry: Sentry | null;
}

/** Geräusche, Versteck und die gemeinsame Wahrnehmungslage eines Schritts. */
export class StealthSystem {
  readonly noises: NoiseEvents;
  private readonly hiding: Hiding;
  private recent: readonly Noise[] = [];

  constructor(
    readonly rules: StealthConfig,
    hideouts: readonly Hideout[],
  ) {
    this.noises = new NoiseEvents(rules.hearing);
    this.hiding = new Hiding(hideouts);
  }

  get hidden(): boolean {
    return this.hiding.hidden;
  }

  /** Zuletzt wirksame Geräusche, für die Debug-Anzeige. */
  get lastNoises(): readonly Noise[] {
    return this.recent;
  }

  step(
    dt: number,
    player: { readonly center: Vec3; readonly state: LocomotionStateName },
    guards: readonly Guard[],
    lineClear: LineClear,
  ): Senses {
    // Wer den Spieler im letzten Schritt sah, sieht ihn auch ins Versteck gehen.
    const seen = guards.some((g) => !g.isDead && g.sentry?.sees);
    const crouched = player.state === 'crouch';
    this.hiding.update(player.center, crouched, seen);
    this.noises.movement(dt, player.state, player.center);
    const noises = this.noises.drain();
    if (noises.length > 0) this.recent = noises;
    return {
      player: { center: player.center, crouched, hidden: this.hiding.hidden },
      noises,
      lineClear,
    };
  }

  /** Wer gerufen hat, alarmiert die Wachen in der Nähe. */
  relayCalls(guards: readonly Guard[]): void {
    const radius = this.rules.awareness.callRadius;
    for (const caller of guards) {
      if (caller.isDead || !caller.sentry?.awareness.takeCall()) continue;
      const at = caller.sentry.awareness.lastKnown;
      for (const other of guards) {
        const dx = other.center.x - caller.center.x;
        const dz = other.center.z - caller.center.z;
        if (other !== caller && Math.hypot(dx, dz) <= radius) other.sentry?.awareness.alarm(at);
      }
    }
  }

  reset(): void {
    this.hiding.reset();
    this.noises.drain();
    this.recent = [];
  }
}
