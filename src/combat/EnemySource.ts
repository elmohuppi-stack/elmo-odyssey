import type { Vec3 } from '../core/math';

/** Auftrag, einen Gegner in die Welt zu setzen. */
export interface EnemySpawn {
  /** Eindeutig unter den lebenden Gegnern. */
  readonly key: string;
  readonly typeId: string;
  /** Mitte der Kapsel. */
  readonly center: Vec3;
  /** Blickrichtung. Ohne Angabe: zum Spieler. */
  readonly yaw?: number;
  /** Route. Ohne Angabe: Standposten am Startpunkt. */
  readonly patrol?: ReadonlyArray<{ readonly x: number; readonly z: number }>;
}

export interface EnemyOrders {
  readonly spawn: readonly EnemySpawn[];
  /** Schlüssel lebender Gegner, die ohne Kampf verschwinden. */
  readonly despawn: readonly string[];
}

export const NO_ORDERS: EnemyOrders = { spawn: [], despawn: [] };

/** Stand für das HUD. `total` 0 = keine Wellen. */
export interface EnemyProgress {
  readonly wave: number;
  readonly total: number;
  readonly finished: boolean;
}

/**
 * Woher die Gegner kommen (BAU §8.4): Wellen in der Arena, feste Posten auf der Insel.
 * `alive` nennt Schlüssel und Position aller lebenden Gegner.
 */
export interface EnemySource {
  readonly progress: EnemyProgress;
  update(dt: number, player: Vec3, alive: ReadonlyMap<string, Vec3>): EnemyOrders;
  reset(): void;
}
