import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../src/core/Random';
import { loadLookConfig, parseLookConfig } from '../../src/data/loadData';
import {
  layoutTiles,
  layoutTufts,
  scatter,
  squareDistance,
  zoneIndex,
} from '../../src/rendering/GroundLayout';
import lookJson from '../../src/data/look.json';

const look = loadLookConfig();

describe('Zufall mit Seed', () => {
  it('liefert bei gleichem Seed dieselbe Folge, bei anderem eine andere', () => {
    const a = seededRandom(5);
    const b = seededRandom(5);
    const c = seededRandom(6);
    const seqA = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(seqA);
    expect([c(), c(), c()]).not.toEqual(seqA);
    for (const v of seqA) expect(v).toBeGreaterThanOrEqual(0);
    for (const v of seqA) expect(v).toBeLessThan(1);
  });
});

describe('Bodenkacheln', () => {
  it('decken die Fläche ab und sind deterministisch', () => {
    const tiles = layoutTiles(look.ground);
    const perSide = (look.ground.halfSize * 2) / look.ground.tileSize;
    expect(tiles).toHaveLength(perSide * perSide);
    expect(layoutTiles(look.ground)).toEqual(tiles);
  });

  it('ordnen Zonen nach dem quadratischen Abstand zu', () => {
    const zones = look.ground.zones;
    expect(zoneIndex(zones, 0)).toBe(0);
    expect(zoneIndex(zones, 15)).toBe(1);
    expect(zoneIndex(zones, 25)).toBe(2);
    expect(zoneIndex(zones, 5000)).toBe(zones.length - 1);
    expect(squareDistance(-3, 18)).toBe(18);
  });

  it('nehmen Farben nur aus der Palette ihrer Zone', () => {
    for (const tile of layoutTiles(look.ground)) {
      expect(look.ground.zones[tile.zone]?.colors).toContain(tile.color);
      expect(tile.rise).toBeLessThanOrEqual(look.ground.heightJitter);
    }
  });

  it('setzen keine Grasbüschel in Zonen ohne Chance', () => {
    const ground = structuredClone(look.ground);
    for (const zone of ground.zones) zone.tuftChance = 0;
    expect(layoutTufts(ground, layoutTiles(ground))).toHaveLength(0);
  });
});

describe('Prop-Streuung', () => {
  const rule = {
    type: 'amphora',
    count: 12,
    band: [18.6, 19.5] as [number, number],
    scale: [0.8, 1.2] as [number, number],
    minSpacing: 1.5,
    seed: 3,
  };

  it('bleibt im Band, hält Abstand und Maßstab ein', () => {
    const spots = scatter(rule);
    expect(spots.length).toBe(rule.count);
    for (const s of spots) {
      const d = squareDistance(s.x, s.z);
      expect(d).toBeGreaterThanOrEqual(rule.band[0]);
      expect(d).toBeLessThanOrEqual(rule.band[1]);
      expect(s.scale).toBeGreaterThanOrEqual(0.8);
      expect(s.scale).toBeLessThanOrEqual(1.2);
      for (const o of spots) {
        if (o !== s) expect(Math.hypot(o.x - s.x, o.z - s.z)).toBeGreaterThanOrEqual(1.5);
      }
    }
  });

  it('ist bei gleichem Seed gleich', () => {
    expect(scatter(rule)).toEqual(scatter(rule));
    expect(scatter({ ...rule, seed: 4 })).not.toEqual(scatter(rule));
  });

  it('liefert weniger, wenn das Band zu klein ist', () => {
    expect(scatter({ ...rule, band: [0, 1], minSpacing: 5 }).length).toBeLessThan(rule.count);
  });

  it('hält die Kampffläche der Arena frei', () => {
    for (const r of look.props.scatter) {
      expect(r.band[0]).toBeGreaterThanOrEqual(18);
    }
  });
});

describe('look.json Boden und Props', () => {
  it('lehnt einen unbekannten Prop-Typ in einer Streuregel ab', () => {
    const broken = structuredClone(lookJson);
    const first = broken.props.scatter[0];
    if (first === undefined) throw new Error('keine Streuregel');
    broken.props.scatter.push({ ...first, type: 'statue' });
    expect(() => parseLookConfig(broken)).toThrow(/props/);
  });

  it('lehnt unsortierte Zonen ab', () => {
    const broken = structuredClone(lookJson);
    broken.ground.zones.reverse();
    expect(() => parseLookConfig(broken)).toThrow(/zones/);
  });
});
