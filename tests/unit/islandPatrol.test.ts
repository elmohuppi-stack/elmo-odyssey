import { describe, expect, it } from 'vitest';
import { NavGrid, type NavPoint } from '../../src/ai/NavGrid';
import { findPath } from '../../src/ai/PathFinder';
import { loadEnemiesConfig } from '../../src/data/combatData';
import { loadGameConfig, loadPlayerConfig } from '../../src/data/loadData';
import { loadStealth } from '../../src/data/stealthData';
import { EnemyMovement } from '../../src/enemy/EnemyMovement';
import { EnemyRoute } from '../../src/enemy/EnemyRoute';
import { CharacterBody } from '../../src/physics/CharacterBody';
import { PhysicsWorld } from '../../src/physics/PhysicsWorld';
import { IslandPhysics } from '../../src/world/IslandPhysics';
import { DT, FOOT, island, layout } from '../helpers/islandWalker';

/** Wachen gehen ihre Runden und Verfolgungswege in der echten Physik. */

const stealth = loadStealth();
const config = loadPlayerConfig();
const { steering } = loadEnemiesConfig();
const grid = new NavGrid(layout.terrain, layout.solidBoxes(), stealth.nav);
const patrols = island.posts.enemies.flatMap((post) =>
  post.patrol ? [post.patrol.map(([x, z]) => ({ x, z }))] : [],
);

async function guard(start: NavPoint, points: readonly NavPoint[]) {
  const physics = await PhysicsWorld.create(loadGameConfig().physics.gravity, DT);
  const ground = new IslandPhysics(physics, layout);
  ground.settle(start.x, start.z);
  const body = new CharacterBody(physics, {
    ...config.capsule,
    spawn: { x: start.x, y: layout.terrain.heightAt(start.x, start.z) + FOOT + 0.05, z: start.z },
    controller: config.controller,
  });
  physics.step();
  return {
    physics,
    body,
    movement: new EnemyMovement(body, steering, 1),
    route: new EnemyRoute({ grid, patrol: stealth.patrol }, { points, yaw: 0 }),
  };
}

const distance = (a: NavPoint, b: NavPoint): number => Math.hypot(a.x - b.x, a.z - b.z);

describe('Wachen auf der Insel', () => {
  it('hat Patrouillen', () => {
    expect(patrols.length).toBeGreaterThan(0);
  });

  it.each(patrols.map((points, i) => ({ points, i })))(
    'Runde $i: jede Wache erreicht alle Punkte zweimal, ohne hängen zu bleiben',
    async ({ points }) => {
      const start = points[0];
      if (!start) throw new Error('leere Runde');
      const { physics, body, movement, route } = await guard(start, points);
      let next = 1;
      let reached = 0;
      let since = 0;
      for (let i = 0; i < 180 / DT && reached < points.length * 2; i++) {
        const order = route.stroll(DT, body.center, 0);
        const v =
          order && !('lookYaw' in order)
            ? { x: order.x * order.speed, z: order.z * order.speed }
            : { x: 0, z: 0 };
        movement.apply(DT, v, config.gravity, false);
        physics.step();
        since += DT;
        const target = points[next % points.length];
        if (target && distance(body.center, target) < 0.5) {
          reached += 1;
          next += 1;
          since = 0;
        }
        expect(since, `hängt bei ${String(body.center.x)}, ${String(body.center.z)}`).toBeLessThan(
          25,
        );
      }
      expect(reached).toBe(points.length * 2);
      physics.dispose();
    },
    30000,
  );

  it('verfolgt um die Mauer des Wachpostens herum', async () => {
    // Außen an der Seitenmauer, Ziel innen im Hof.
    const from = { x: -28, z: -55 };
    const to = { x: -14, z: -50 };
    expect(grid.straight(from, to)).toBe(false);
    expect(findPath(grid, from, to).at(-1)).toEqual(to);
    const { physics, body, movement, route } = await guard(from, [from]);
    let left = Infinity;
    for (let i = 0; i < 60 / DT && left > 1; i++) {
      const heading = route.chase(DT, body.center, to);
      movement.apply(
        DT,
        { x: (heading?.x ?? 0) * 2.6, z: (heading?.z ?? 0) * 2.6 },
        config.gravity,
        false,
      );
      physics.step();
      left = distance(body.center, to);
    }
    expect(left).toBeLessThanOrEqual(1);
    physics.dispose();
  }, 30000);
});
