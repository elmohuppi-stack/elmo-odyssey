import { expect } from 'vitest';
import { loadGameConfig, loadLookConfig, loadPlayerConfig } from '../../src/data/loadData';
import { loadBricksConfig, loadKalos, loadStructuresConfig } from '../../src/data/worldData';
import { PhysicsWorld } from '../../src/physics/PhysicsWorld';
import { Player } from '../../src/player/Player';
import { IslandLayout } from '../../src/world/IslandLayout';
import { IslandPhysics } from '../../src/world/IslandPhysics';

/** Die echte Figur läuft in der echten Physik über die Insel, ohne zu springen. */

export const DT = 1 / 60;
export const island = loadKalos();
export const layout = new IslandLayout(
  island,
  loadStructuresConfig(),
  loadBricksConfig(),
  loadLookConfig().props.types,
);
const config = loadPlayerConfig();
export const FOOT = config.capsule.halfHeight + config.capsule.radius;

export interface Walker {
  readonly physics: PhysicsWorld;
  readonly player: Player;
  readonly ground: IslandPhysics;
}

/** Setzt eine neue Figur in eine eigene Physik-Welt auf den Boden. */
export async function place(x: number, z: number): Promise<Walker> {
  const physics = await PhysicsWorld.create(loadGameConfig().physics.gravity, DT);
  const ground = new IslandPhysics(physics, layout);
  const player = new Player(physics, config, { depth: (x, z) => -layout.terrain.heightAt(x, z) });
  ground.settle(x, z);
  player.teleport({ x, y: layout.terrain.heightAt(x, z) + FOOT + 0.05, z });
  physics.step();
  return { physics, player, ground };
}

/** Läuft auf einen Punkt zu. Liefert den Restabstand. */
export function walkTo(walker: Walker, x: number, z: number, seconds: number): number {
  const { physics, player, ground } = walker;
  for (let i = 0; i < seconds / DT; i++) {
    const c = player.centers.current;
    const dx = x - c.x;
    const dz = z - c.z;
    if (Math.hypot(dx, dz) < 1) return 0;
    ground.update(c.x, c.z);
    player.fixedUpdate(
      { dirX: dx, dirZ: dz, intensity: 1, sprint: false, crouch: false, jumpPressed: false },
      DT,
    );
    physics.step();
  }
  const c = player.centers.current;
  return Math.hypot(x - c.x, z - c.z);
}

/** Läuft einen Weg der Insel ganz ab und zurück. */
export async function walkPath(index: number): Promise<void> {
  const points = island.terrain.paths[index]?.points ?? [];
  const first = points[0];
  if (!first) throw new Error(`Weg ${String(index)} fehlt`);
  const walker = await place(first[0], first[2]);
  let from = first;
  for (const point of [...points, ...[...points].reverse()]) {
    const length = Math.hypot(point[0] - from[0], point[2] - from[2]);
    const rest = walkTo(walker, point[0], point[2], 2 + length / 3.5);
    const c = walker.player.centers.current;
    expect(rest, `Ziel ${point.join(', ')}, steht bei ${c.x.toFixed(2)}, ${c.z.toFixed(2)}`).toBe(
      0,
    );
    from = point;
  }
  walker.physics.dispose();
}
