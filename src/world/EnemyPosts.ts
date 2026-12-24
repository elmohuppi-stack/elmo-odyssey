import type { EnemyOrders, EnemyProgress, EnemySource, EnemySpawn } from '../combat/EnemySource';
import type { Vec3 } from '../core/math';

export interface PostRules {
  readonly spawnDistance: number;
  readonly despawnDistance: number;
}

/**
 * Gegner an festen Posten (WORLD_KIT.md §7). Sie erscheinen beim Näherkommen und verschwinden mit
 * Abstand, damit nur nahe Gegner rechnen. Besiegte Posten bleiben bis zum Neustart leer.
 */
export class EnemyPosts implements EnemySource {
  readonly progress: EnemyProgress = { wave: 0, total: 0, finished: false };
  private readonly active = new Set<string>();
  private readonly fallen = new Set<string>();

  constructor(
    private readonly posts: readonly EnemySpawn[],
    private readonly rules: PostRules,
  ) {}

  update(_dt: number, player: Vec3, alive: ReadonlyMap<string, Vec3>): EnemyOrders {
    const spawn: EnemySpawn[] = [];
    const despawn: string[] = [];
    for (const post of this.posts) {
      if (this.fallen.has(post.key)) continue;
      const center = alive.get(post.key);
      if (this.active.has(post.key)) {
        if (!center) {
          this.active.delete(post.key);
          this.fallen.add(post.key);
        } else if (flatDistance(center, player) > this.rules.despawnDistance) {
          this.active.delete(post.key);
          despawn.push(post.key);
        }
      } else if (flatDistance(post.center, player) < this.rules.spawnDistance) {
        this.active.add(post.key);
        spawn.push(post);
      }
    }
    return { spawn, despawn };
  }

  reset(): void {
    this.active.clear();
    this.fallen.clear();
  }
}

function flatDistance(a: Vec3, b: Vec3): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}
