import { describe, expect, it } from 'vitest';
import { loadPlayerConfig } from '../../src/data/loadData';
import { PhysicsWorld } from '../../src/physics/PhysicsWorld';
import { Player } from '../../src/player/Player';

const DT = 1 / 60;
const base = loadPlayerConfig();

/** Läuft unter mehreren Winkeln eine Treppe an. Liefert, wie viele Läufe oben ankommen. */
async function climbs(rise: number): Promise<string> {
  const physics = await PhysicsWorld.create([0, -9.81, 0], DT);
  physics.createSolid({ x: 0, y: -1, z: 0, hx: 20, hy: 1, hz: 20 });
  for (let i = 1; i <= 5; i++) {
    const hy = (rise * i) / 2;
    physics.createSolid({ x: 6.2 + i * 0.8, y: hy, z: 0, hx: 5, hy, hz: 20 });
  }
  let arrived = 0;
  let runs = 0;
  for (const angle of [0, 0.3, 0.7, 1.1]) {
    for (const x of [0, 0.033, 0.071]) {
      const player = new Player(physics, base);
      player.teleport({ x, y: 0.95, z: 0 });
      physics.step();
      for (let i = 0; i < 400 && player.centers.current.x < 6; i++) {
        player.fixedUpdate(
          {
            dirX: Math.cos(angle),
            dirZ: Math.sin(angle),
            intensity: 1,
            sprint: false,
            crouch: false,
            jumpPressed: false,
          },
          DT,
        );
        physics.step();
      }
      runs += 1;
      if (player.footY > rise * 4.5) arrived += 1;
      player.teleport({ x: -15, y: 50, z: 0 });
      physics.step();
    }
  }
  physics.dispose();
  return `${String(arrived)}/${String(runs)}`;
}

describe('Stufen ohne Sprung', () => {
  it.each([0.16, 0.32, 0.48])('steigt Stufen von %f m aus jedem Winkel', async (rise) => {
    expect(await climbs(rise)).toBe('12/12');
  });

  it('bleibt vor 0,64 m stehen', async () => {
    expect(await climbs(0.64)).toBe('0/12');
  });
});
