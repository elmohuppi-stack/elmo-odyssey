import { describe, expect, it } from 'vitest';
import { loadGrotto } from '../../src/data/grottoData';
import { isInGrotto, planGrotto } from '../../src/world/Grotto';
import { DT, FOOT, place, walkTo, type Walker } from '../helpers/islandWalker';

const grotto = loadGrotto();
const floor = grotto.origin.y;

/** Figur in der Grotte, mit deren Quadern in der Physik. */
async function inGrotto(): Promise<Walker> {
  const walker = await place(grotto.inside.x, grotto.inside.z);
  for (const box of planGrotto(grotto).solids) walker.physics.createSolid(box);
  walker.player.teleport({ x: grotto.inside.x, y: floor + FOOT + 0.05, z: grotto.inside.z });
  walker.physics.step();
  return walker;
}

describe('Schwimmen', { timeout: 30000 }, () => {
  it('führt vom Strand zur Felseninsel und dort an Land', async () => {
    const walker = await place(-40, 122);
    let swam = false;
    for (let z = 126; z <= 148; z += 2) {
      walkTo(walker, -40, z, 3);
      swam ||= walker.player.swimming;
    }
    expect(swam).toBe(true);
    expect(walkTo(walker, -40, 161, 12)).toBe(0);
    expect(walker.player.swimming).toBe(false);
    expect(walker.player.footY).toBeGreaterThan(0.8);
    walker.physics.dispose();
  });

  it('endet am Kartenrand', async () => {
    const walker = await place(0, 150);
    walker.player.teleport({ x: 0, y: -0.2, z: 180 });
    for (let i = 0; i < 8 / DT; i++) walkTo(walker, 0, 230, DT);
    expect(walker.player.centers.current.z).toBeLessThan(190);
    walker.physics.dispose();
  });
});

describe('Grotte', { timeout: 30000 }, () => {
  it('liegt tief unter der Insel', () => {
    expect(isInGrotto(grotto, floor + 1)).toBe(true);
    expect(isInGrotto(grotto, -10)).toBe(false);
  });

  it('führt durch den Gang in die Kammer und auf das Steinrund', async () => {
    const walker = await inGrotto();
    expect(walkTo(walker, -40, 144, 8)).toBe(0);
    expect(walkTo(walker, grotto.dais.x, grotto.dais.z, 8)).toBe(0);
    expect(walker.player.footY).toBeCloseTo(floor + grotto.dais.height, 1);
    walker.physics.dispose();
  });

  it('hält die Figur in ihren Wänden', async () => {
    const walker = await inGrotto();
    walkTo(walker, -70, 163, 6);
    expect(walker.player.centers.current.x).toBeGreaterThan(-46);
    expect(walker.player.footY).toBeCloseTo(floor, 1);
    walker.physics.dispose();
  });
});
