import { describe, expect, it } from 'vitest';
import { Flight } from '../../src/camera/Flight';
import { loadExploration } from '../../src/data/exploreData';
import { loadKalos } from '../../src/data/worldData';
import { Climb } from '../../src/player/Climb';
import { compassOffset, yawTowards } from '../../src/world/bearing';
import { climbRoute, findClimb, type ClimbLink } from '../../src/world/Climbs';
import { Discovery } from '../../src/world/Discovery';
import { drawMap } from '../../src/world/MapImage';
import { Terrain } from '../../src/world/Terrain';

const config = loadExploration();
const at = (x: number, z: number, y = 0): { x: number; y: number; z: number } => ({ x, y, z });

/** Wand bei z = 0, die Figur kommt von Süden und klettert nach Norden. */
const wall: ClimbLink = { face: at(0, 0), yaw: 0, height: 3, reach: 1 };

describe('Klettern', () => {
  it('führt vor der Wand hoch und über die Kante', () => {
    const route = climbRoute(wall, 0.5);
    expect(route.bottom).toEqual(at(0, 0.5));
    expect(route.edge).toEqual(at(0, 0.5, 3));
    expect(route.top).toEqual(at(0, -1, 3));
    const climb = new Climb(route, 1, at(0.3, 0.9));
    let feet = climb.step(1.5);
    expect(feet.y).toBeCloseTo(1.5);
    expect(feet.x).toBeCloseTo(0);
    expect(climb.done).toBe(false);
    for (let i = 0; i < 40; i++) feet = climb.step(0.1);
    expect(climb.done).toBe(true);
    expect(feet).toEqual(route.top);
  });

  it('greift nur nah an der Kante und zur Wand gedreht', () => {
    const find = (feet: ReturnType<typeof at>, facing: number): ClimbLink | null =>
      findClimb([wall], feet, facing, config.climb);
    expect(find(at(0.2, 0.7), 0)).toBe(wall);
    expect(find(at(0.2, 0.7), Math.PI)).toBeNull();
    expect(find(at(2, 0.7), 0)).toBeNull();
    expect(find(at(0, 0.5, 3), 0)).toBeNull();
  });
});

describe('Entdecken', () => {
  const places = [
    { id: 'a', name: 'A', x: 0, z: 0, radius: 10 },
    { id: 'b', name: 'B', x: 100, z: 0, radius: 10 },
  ];

  it('meldet einen Ort beim Betreten einmal, mit Abstand beim Verlassen', () => {
    const discovery = new Discovery(places, 1.25);
    expect(discovery.update(at(0, 5))).toEqual({ name: 'A', first: true });
    expect(discovery.update(at(0, 11))).toBeNull();
    expect(discovery.update(at(0, 9))).toBeNull();
    expect(discovery.update(at(0, 30))).toBeNull();
    expect(discovery.update(at(0, 9))).toEqual({ name: 'A', first: false });
    expect(discovery.visited('a')).toBe(true);
    expect(discovery.known('b')).toBe(false);
  });

  it('macht am Aussichtspunkt alle Orte bekannt, aber nicht besucht', () => {
    const discovery = new Discovery(places, 1.25);
    discovery.revealAll();
    expect(discovery.known('b')).toBe(true);
    expect(discovery.visited('b')).toBe(false);
  });
});

describe('Kompass', () => {
  it('legt Ziele links und rechts vom Blick', () => {
    const north = yawTowards(at(0, 0), at(0, -10));
    const east = yawTowards(at(0, 0), at(10, 0));
    expect(north).toBeCloseTo(0);
    expect(compassOffset(north, north, Math.PI)).toBeCloseTo(0);
    expect(compassOffset(north, east, Math.PI)).toBeCloseTo(1);
    expect(compassOffset(north, yawTowards(at(0, 0), at(-10, 0)), Math.PI)).toBeCloseTo(-1);
    expect(compassOffset(north, yawTowards(at(0, 0), at(0, 10)), Math.PI)).toBeNull();
  });
});

describe('Kamerafahrt', () => {
  it('fährt einmal rundum und endet nach der Dauer', () => {
    const flight = new Flight(at(0, 0, 20), 0, config.flight);
    const first = flight.advance(0);
    const half = flight.advance(config.flight.seconds / 2);
    expect(first.position.z).toBeCloseTo(config.flight.radius);
    expect(half.position.z).toBeCloseTo(-config.flight.radius);
    expect(flight.done).toBe(false);
    const last = flight.advance(config.flight.seconds / 2);
    expect(flight.done).toBe(true);
    expect(last.position.z).toBeCloseTo(first.position.z);
  });
});

describe('Kartenbild', () => {
  it('zeichnet Meer blau und Land in der Farbe der Oberfläche', () => {
    const island = loadKalos();
    const terrain = new Terrain(island.terrain, 0.16);
    const map = drawMap(terrain, island, []);
    const pixel = (x: number, z: number): number[] => {
      const i = (terrain.toCell(z) * map.size + terrain.toCell(x)) * 4;
      return [...map.rgba.slice(i, i + 4)];
    };
    const [seaRed = 0, , seaBlue = 0, seaAlpha] = pixel(0, 180);
    const [landRed = 0, , landBlue = 0] = pixel(56, 63);
    expect(seaBlue).toBeGreaterThan(seaRed + 40);
    expect(landRed).toBeGreaterThan(landBlue);
    expect(seaAlpha).toBe(255);
  });
});
