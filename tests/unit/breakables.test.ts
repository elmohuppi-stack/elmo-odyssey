import { describe, expect, it } from 'vitest';
import { weaponCapsule } from '../../src/combat/WeaponCapsule';
import { loadBreakables } from '../../src/data/breakableData';
import { loadAttacksConfig } from '../../src/data/combatData';
import { loadLookConfig } from '../../src/data/loadData';
import { loadBricksConfig, loadKalos, loadStructuresConfig } from '../../src/data/worldData';
import { BreakableField } from '../../src/world/BreakableField';
import { Breakables, type BreakableSpot } from '../../src/world/Breakables';
import { IslandLayout } from '../../src/world/IslandLayout';
import { FOOT, place, walkTo } from '../helpers/islandWalker';

const config = loadBreakables();
const attacks = new Map(loadAttacksConfig().attacks.map((a) => [a.id, a]));
const layout = new IslandLayout(
  loadKalos(),
  loadStructuresConfig(),
  loadBricksConfig(),
  loadLookConfig().props.types,
  new Set(Object.keys(config.types)),
  config.gateThickness,
);

const crate: BreakableSpot = {
  type: 'crate',
  x: 0,
  y: 0,
  z: -1.1,
  yaw: 0,
  scale: 1,
  half: { x: 0.45, y: 0.45, z: 0.45 },
};

/** Schlag eines Angriffs nach Norden, die Figur steht im Nullpunkt. */
function swingAt(id: string): {
  weapon: ReturnType<typeof weaponCapsule>;
  damage: number;
  swing: object;
} {
  const def = attacks.get(id);
  if (!def) throw new Error(id);
  return { weapon: weaponCapsule({ x: 0, y: FOOT, z: 0 }, 0, def), damage: def.damage, swing: {} };
}

describe('Zerstörbares', () => {
  it('zählt jeden Angriff nur einmal und zerbricht bei null', () => {
    const state = new Breakables([crate], config.types);
    const first = swingAt('light1');
    expect(state.strike(first).map((h) => h.broke)).toEqual([false]);
    expect(state.strike(first)).toEqual([]);
    expect(state.strike(swingAt('heavy')).map((h) => h.broke)).toEqual([true]);
    expect(state.strike(swingAt('heavy'))).toEqual([]);
    state.reset();
    expect(state.items.every((i) => state.intact(i))).toBe(true);
  });

  it('verzeiht etwas Versatz zur Seite', () => {
    const beside = { ...crate, x: 1, z: -0.6 };
    expect(new Breakables([beside], config.types).strike(swingAt('heavy'))).toEqual([]);
    const forgiving = new Breakables([beside], config.types, config.strikeMargin);
    expect(forgiving.strike(swingAt('heavy'))).toHaveLength(1);
  });

  it('trifft nicht, was außer Reichweite steht', () => {
    const state = new Breakables([{ ...crate, z: -4 }], config.types);
    expect(state.strike(swingAt('heavy'))).toEqual([]);
  });

  it('nimmt Kisten, Amphoren und Tore aus der festen Ausstattung der Insel', () => {
    const count = (type: string): number => layout.breakables.filter((b) => b.type === type).length;
    expect([count('amphora'), count('crate'), count('gate')]).toEqual([12, 12, 2]);
  });

  it('versperrt mit dem Tor den Wachposten, bis es zerschlagen ist', async () => {
    const walker = await place(-10, -42);
    const state = new Breakables(layout.breakables, config.types);
    const field = new BreakableField(walker.physics, state, null);
    walker.physics.step();
    expect(walkTo(walker, -10, -52, 4)).toBeGreaterThan(4);
    const def = attacks.get('heavy');
    if (!def) throw new Error('heavy');
    let broke = false;
    for (let i = 0; i < 5 && !broke; i++) {
      const weapon = weaponCapsule(walker.player.centers.current, 0, def);
      broke = field.strike({ weapon, damage: def.damage, swing: {} }).some((h) => h.broke);
    }
    expect(broke).toBe(true);
    walker.physics.step();
    expect(walkTo(walker, -10, -52, 4)).toBe(0);
    field.reset();
    walker.physics.step();
    expect(walkTo(walker, -10, -42, 4)).toBeGreaterThan(3);
    walker.physics.dispose();
  }, 20000);
});
