import type { Random } from '../core/Random';
import type { EnemyAttackOption } from '../data/combatSchemas';

/**
 * Plant den nächsten Angriff eines Gegners: gewichtete Wahl, nie zweimal hintereinander derselbe,
 * solange es Alternativen gibt. Der Plan bleibt, bis er ausgeführt oder verworfen wird.
 */
export class AttackPlan {
  private current: EnemyAttackOption;

  constructor(
    private readonly options: readonly EnemyAttackOption[],
    private readonly random: Random,
  ) {
    this.current = this.pick(options);
  }

  get next(): EnemyAttackOption {
    return this.current;
  }

  /** Ob der geplante Angriff aus dieser Entfernung trifft. */
  inRange(distance: number): boolean {
    return distance >= this.current.minRange && distance <= this.current.maxRange;
  }

  /** Neuer Plan. `distance`: nur Angriffe, für die der Spieler nicht schon zu nah ist. */
  advance(distance: number): void {
    const usable = this.options.filter((o) => distance >= o.minRange);
    const fresh = usable.filter((o) => o.id !== this.current.id);
    this.current = this.pick(fresh.length > 0 ? fresh : usable.length > 0 ? usable : this.options);
  }

  private pick(options: readonly EnemyAttackOption[]): EnemyAttackOption {
    const total = options.reduce((sum, o) => sum + o.weight, 0);
    let roll = this.random() * total;
    for (const option of options) {
      roll -= option.weight;
      if (roll < 0) return option;
    }
    const last = options[options.length - 1];
    if (!last) throw new Error('Gegner ohne Angriffe');
    return last;
  }
}
