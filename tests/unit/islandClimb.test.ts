import { describe, expect, it } from 'vitest';
import { loadExploration } from '../../src/data/exploreData';
import { climbRoute } from '../../src/world/Climbs';
import { DT, FOOT, layout, place, type Walker } from '../helpers/islandWalker';

const { climb } = loadExploration();

/** Klettert die Kante, die `x, z` am nächsten liegt, und lässt die Figur zur Ruhe kommen. */
async function climbNear(x: number, z: number): Promise<{ walker: Walker; top: number }> {
  const distance = (face: { x: number; z: number }): number => Math.hypot(face.x - x, face.z - z);
  const link = [...layout.climbs].sort((a, b) => distance(a.face) - distance(b.face))[0];
  if (!link || distance(link.face) > 6) throw new Error('keine Kletterkante dort');
  const route = climbRoute(link, climb.standoff);
  const walker = await place(route.bottom.x, route.bottom.z);
  const { player, physics, ground } = walker;
  player.teleport({ ...route.bottom, y: route.bottom.y + FOOT + 0.02 });
  player.startClimb(route, climb.speed);
  const idle = {
    dirX: 0,
    dirZ: 0,
    intensity: 0,
    sprint: false,
    crouch: false,
    jumpPressed: false,
  };
  for (let i = 0; i < 8 / DT; i++) {
    ground.update(player.centers.current.x, player.centers.current.z);
    player.fixedUpdate(idle, DT);
    physics.step();
  }
  return { walker, top: route.top.y };
}

describe('Klettern auf der Insel', { timeout: 20000 }, () => {
  it('führt über die Rückwand in den Wachposten', async () => {
    const { walker } = await climbNear(-12.8, -70);
    const { feet } = walker.player;
    expect(feet.z).toBeGreaterThan(-69.6);
    expect(feet.y).toBeCloseTo(layout.terrain.heightAt(feet.x, feet.z), 0);
    expect(walker.player.disarmed).toBe(false);
    walker.physics.dispose();
  });

  it('führt auf den Aussichtsturm, und die Figur bleibt oben', async () => {
    const { walker, top } = await climbNear(-118.5, -7.4);
    expect(walker.player.feet.y).toBeCloseTo(top, 0);
    expect(walker.player.grounded).toBe(true);
    const vista = layout.island.places.find((p) => p.vista)?.vista;
    const { feet } = walker.player;
    expect(Math.hypot(feet.x - (vista?.x ?? 0), feet.z - (vista?.z ?? 0))).toBeLessThan(2.2);
    walker.physics.dispose();
  });

  it('führt aus dem Wasser auf den Steg', async () => {
    const { walker } = await climbNear(70.4, 119.6);
    expect(walker.player.feet.y).toBeCloseTo(0.8, 1);
    expect(walker.player.grounded).toBe(true);
    walker.physics.dispose();
  });
});
