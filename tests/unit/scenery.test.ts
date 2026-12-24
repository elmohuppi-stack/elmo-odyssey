import { describe, expect, it } from 'vitest';
import { loadScenery } from '../../src/data/sceneryData';
import { loadBricksConfig, loadKalos, loadStructuresConfig } from '../../src/data/worldData';
import { GroundColor } from '../../src/rendering/GroundColor';
import { layoutMeadow } from '../../src/rendering/MeadowLayout';
import { chimneyPoints } from '../../src/world/Chimneys';
import { Terrain } from '../../src/world/Terrain';

const scenery = loadScenery();
const island = loadKalos();
const terrain = new Terrain(island.terrain, loadBricksConfig().plate);
const chunkAt = (x: number, z: number): [number, number] => [
  Math.floor(x / scenery.meadow.chunk),
  Math.floor(z / scenery.meadow.chunk),
];

describe('Wiese', () => {
  it('ist bei gleichen Daten gleich und auf Gras dicht', () => {
    const [cx, cz] = chunkAt(-52, 40);
    const first = layoutMeadow(terrain, scenery.meadow, [], cx, cz);
    expect(layoutMeadow(terrain, scenery.meadow, [], cx, cz)).toEqual(first);
    // Deutlich mehr als ein Büschel je 2 m².
    expect(first.tufts.length).toBeGreaterThan(scenery.meadow.chunk ** 2 / 2);
    for (const spot of first.tufts) expect(spot.y).toBe(terrain.heightAt(spot.x, spot.z));
  });

  it('wächst nicht in Bauwerken und nicht im Wasser', () => {
    const [cx, cz] = chunkAt(-52, 40);
    const free = layoutMeadow(terrain, scenery.meadow, [], cx, cz);
    const spot = free.tufts[0];
    if (!spot) throw new Error('keine Büschel');
    const box = { x: spot.x, y: spot.y + 1, z: spot.z, hx: 3, hy: 1, hz: 3, yaw: 0.7 };
    const built = layoutMeadow(terrain, scenery.meadow, [box], cx, cz);
    expect(built.tufts.length).toBeLessThan(free.tufts.length);
    expect(built.tufts.some((t) => Math.hypot(t.x - box.x, t.z - box.z) < 3)).toBe(false);
    const sea = layoutMeadow(terrain, scenery.meadow, [], ...chunkAt(0, 170));
    expect(sea.tufts).toEqual([]);
  });
});

describe('Bodenfarbe', () => {
  it('ändert sich über die Wiese hinweg und bleibt je Stelle gleich', () => {
    const colors = new GroundColor(island.surfaces, scenery.ground);
    const seen = new Set<string>();
    for (let x = -80; x < 80; x += 8) seen.add(colors.top('grass', x, 20).getHexString());
    expect(seen.size).toBeGreaterThan(8);
    expect(colors.top('grass', 5, 5).getHex()).toBe(colors.top('grass', 5, 5).getHex());
  });
});

describe('Rauch', () => {
  it('steigt aus jedem Haus und jeder Hütte auf, über dem Dach', () => {
    const { sources } = scenery.wildlife.smoke;
    const points = chimneyPoints(island, terrain, sources);
    const places = island.structures.filter((s) => sources.some((q) => q.structure === s.id));
    expect(points).toHaveLength(places.length);
    points.forEach((point, i) => {
      const place = places[i];
      if (!place) throw new Error('kein Bauwerk');
      expect(point.y - terrain.heightAt(place.x, place.z)).toBeGreaterThan(3);
    });
    const plans = loadStructuresConfig().structures;
    for (const { structure } of sources) {
      expect(plans[structure]?.parts.some((p) => p.part === 'column' && !p.capital)).toBe(true);
    }
  });
});
