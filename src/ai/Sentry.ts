import type { Vec3 } from '../core/math';
import type { Random } from '../core/Random';
import type { StealthConfig } from '../data/stealthData';
import { heardAt, type Noise } from '../stealth/NoiseEvents';
import { Awareness } from './Awareness';
import type { NavPoint } from './NavGrid';
import { see, UNSEEN, type LineClear, type Observer, type Quarry, type Sight } from './Perception';

/** Was in diesem Schritt wahrzunehmen ist, für alle Wachen gleich. */
export interface Senses {
  readonly player: Quarry;
  readonly noises: readonly Noise[];
  readonly lineClear: LineClear;
}

/** Augen, Ohren und Wachsamkeit einer Wache. Die Sicht wird nur einige Male je Sekunde geprüft. */
export class Sentry {
  readonly awareness: Awareness;
  private sight: Sight = UNSEEN;
  private checkLeft: number;
  private quarry: Vec3 | null = null;

  constructor(
    readonly rules: StealthConfig,
    home: NavPoint,
    random: Random,
  ) {
    const { decaySeconds, waryFactor } = rules.sight;
    this.awareness = new Awareness(
      { awareness: rules.awareness, decaySeconds, waryFactor },
      home,
      random,
    );
    this.checkLeft = random() / rules.sight.checksPerSecond;
  }

  get sees(): boolean {
    return this.sight.visible;
  }

  /** Wohin sich die Wache im Kampf richtet: zum Spieler, sonst zur letzten bekannten Stelle. */
  get focus(): Vec3 {
    const known = this.awareness.lastKnown;
    const y = this.quarry?.y ?? 0;
    return this.sight.visible && this.quarry ? this.quarry : { x: known.x, y, z: known.z };
  }

  update(dt: number, self: Observer, senses: Senses): void {
    const state = this.awareness.state;
    this.checkLeft -= dt;
    if (this.checkLeft <= 0) {
      this.checkLeft += 1 / this.rules.sight.checksPerSecond;
      const fighting = state === 'combat' || state === 'alert';
      this.sight = see(this.rules.sight, self, senses.player, senses.lineClear, fighting);
    }
    this.quarry = senses.player.center;
    const heard = heardAt(senses.noises, self.center);
    this.awareness.update(dt, {
      at: self.center,
      sight: this.sight,
      seenAt: { x: senses.player.center.x, z: senses.player.center.z },
      heard,
    });
  }
}
