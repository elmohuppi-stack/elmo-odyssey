import { randomRange, type Random } from '../core/Random';
import type { EnemyType } from '../data/combatSchemas';

/** Bewegung relativ zum Spieler (m/s): `toward` > 0 auf ihn zu, `around` > 0 im Uhrzeigersinn. */
export interface FootworkStep {
  readonly toward: number;
  readonly around: number;
}

/**
 * Beinarbeit eines wartenden Gegners: hält Abstand auf einem Ring um den Spieler, umkreist ihn und
 * wechselt nach zufälliger Zeit die Richtung oder bleibt kurz stehen.
 */
export class Footwork {
  private side = 1;
  private left = 0;

  constructor(
    private readonly rules: EnemyType['footwork'],
    private readonly random: Random,
  ) {}

  update(dt: number, distance: number): FootworkStep {
    this.left -= dt;
    if (this.left <= 0) {
      const [min, max] = this.rules.switchSeconds;
      this.left = randomRange(this.random, min, max);
      const roll = this.random();
      this.side =
        roll < this.rules.restChance ? 0 : roll < (1 + this.rules.restChance) / 2 ? 1 : -1;
    }
    const error = distance - this.rules.ringDistance;
    const tooFar = Math.abs(error) > this.rules.tolerance;
    return {
      toward: tooFar ? Math.sign(error) * this.rules.speed : 0,
      around: this.side * this.rules.speed,
    };
  }
}
