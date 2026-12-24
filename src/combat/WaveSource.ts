import type { Vec3 } from '../core/math';
import type { ArenaConfig } from '../data/combatSchemas';
import { NO_ORDERS, type EnemyOrders, type EnemyProgress, type EnemySource } from './EnemySource';
import { WaveTracker } from './WaveTracker';

/** Wellen auf dem Spawn-Ring um den Startpunkt des Spielers, damit alle Gegner in Sichtweite beginnen. */
export class WaveSource implements EnemySource {
  private readonly tracker: WaveTracker;
  private spawned = 0;

  constructor(
    private readonly arena: ArenaConfig,
    waves: ArenaConfig['waves'],
    private readonly around: Vec3,
  ) {
    this.tracker = new WaveTracker(
      waves.map((wave) => wave.enemies),
      arena.nextWaveDelaySeconds,
    );
  }

  get progress(): EnemyProgress {
    const { waveNumber, totalWaves, finished } = this.tracker;
    return { wave: waveNumber, total: totalWaves, finished };
  }

  update(dt: number, _player: Vec3, alive: ReadonlyMap<string, Vec3>): EnemyOrders {
    const event = this.tracker.update(dt, alive.size);
    if (event?.type !== 'spawn') return NO_ORDERS;
    const { radius, anglesDeg } = this.arena.spawnRing;
    const spawn = event.enemies.map((typeId) => {
      const angle = ((anglesDeg[this.spawned % anglesDeg.length] ?? 0) * Math.PI) / 180;
      this.spawned += 1;
      return {
        key: `${typeId}-${String(this.spawned)}`,
        typeId,
        center: {
          x: this.around.x + radius * Math.sin(angle),
          y: this.around.y,
          z: this.around.z + radius * Math.cos(angle),
        },
      };
    });
    return { spawn, despawn: [] };
  }

  reset(): void {
    this.tracker.reset();
    this.spawned = 0;
  }
}
