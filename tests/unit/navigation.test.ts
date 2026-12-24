import { describe, expect, it } from 'vitest';
import { NavGrid, type NavTerrain } from '../../src/ai/NavGrid';
import { Navigator } from '../../src/ai/Navigator';
import { Patrol } from '../../src/ai/Patrol';
import { findPath } from '../../src/ai/PathFinder';
import { loadStealth } from '../../src/data/stealthData';
import type { SolidBox } from '../../src/world/TerrainBoxes';

const { nav, patrol } = loadStealth();

/** Ebene 20 × 20 m, Höhe je Zelle wählbar. */
function ground(level: (ix: number, iz: number) => number = () => 0): NavTerrain {
  return { cells: 20, half: 10, plate: 0.16, config: { cell: 1 }, level, blocked: () => false };
}

const wall = (x: number, z: number, hx: number, hz: number): SolidBox => ({
  x,
  y: 1,
  z,
  hx,
  hy: 1,
  hz,
});

describe('Raster und Wegsuche', () => {
  it('geht geradeaus, wenn nichts im Weg ist', () => {
    const grid = new NavGrid(ground(), [], nav);
    expect(findPath(grid, { x: -5, z: 0 }, { x: 5, z: 0 })).toEqual([{ x: 5, z: 0 }]);
  });

  it('führt um eine dünne Mauer herum', () => {
    const grid = new NavGrid(ground(), [wall(0, 0, 0.1, 5)], nav);
    const from = { x: -3, z: 0 };
    const to = { x: 3, z: 0 };
    expect(grid.straight(from, to)).toBe(false);
    const path = findPath(grid, from, to);
    expect(path.at(-1)).toEqual(to);
    let at = from;
    for (const point of path) {
      expect(grid.straight(at, point)).toBe(true);
      at = point;
    }
  });

  it('endet vor einem unerreichbaren Ziel so nah wie möglich', () => {
    // Ein Sockel, zu hoch zum Hinaufsteigen.
    const grid = new NavGrid(
      ground((ix) => (ix >= 14 ? 10 : 0)),
      [],
      nav,
    );
    const end = findPath(grid, { x: 0, z: 0 }, { x: 7, z: 0 }).at(-1);
    expect(end?.x).toBeGreaterThan(3);
    expect(end?.x).toBeLessThan(4);
  });

  it('sperrt Zerbrechliches nur, solange es steht', () => {
    const grid = new NavGrid(ground(), [], nav);
    const from = { x: -3, z: 0 };
    const to = { x: 3, z: 0 };
    grid.addBlocker(1, wall(0, 0, 0.5, 2));
    expect(grid.straight(from, to)).toBe(false);
    grid.removeBlocker(1);
    expect(grid.straight(from, to)).toBe(true);
  });

  it('gibt eine Richtung zum nächsten Wegpunkt', () => {
    const grid = new NavGrid(ground(), [wall(0, 0, 0.5, 3)], nav);
    const heading = new Navigator(grid).heading(1 / 60, { x: -3, z: 0 }, { x: 3, z: 0 });
    expect(heading?.direct).toBe(false);
    expect(Math.abs(heading?.z ?? 0)).toBeGreaterThan(0.5);
  });
});

describe('Patrouille', () => {
  const points = [
    { x: 0, z: 0 },
    { x: 8, z: 0 },
  ];

  it('wartet am Punkt und geht dann zum nächsten', () => {
    const route = new Patrol({ points, yaw: 0 }, patrol);
    expect(route.update(0.1, { x: 0, z: 0 }, 0, 0.4)).toHaveProperty('lookYaw');
    route.update(patrol.waitSeconds, { x: 0, z: 0 }, 0, 0.4);
    expect(route.update(0.1, { x: 0, z: 0 }, 0, 0.4)).toEqual({ walk: points[1] });
  });

  it('gibt einen Punkt auf, dem sie nicht näher kommt', () => {
    const route = new Patrol({ points, yaw: 0 }, patrol);
    route.update(patrol.waitSeconds, { x: 0, z: 0 }, 0, 0.4);
    route.update(patrol.waitSeconds, { x: 0, z: 0 }, 0, 0.4);
    let order = route.update(0.1, { x: 2, z: 0 }, 0, 0.4);
    for (let i = 0; i < 50; i++) order = route.update(0.1, { x: 2, z: 0 }, 0, 0.4);
    expect(order).toEqual({ walk: points[0] });
  });

  it('schaut am Standposten hin und her', () => {
    const post = new Patrol({ points: [{ x: 0, z: 0 }], yaw: 1 }, patrol);
    post.update(0.1, { x: 0, z: 0 }, 1, 0.4);
    const later = post.update(patrol.lookSeconds / 4, { x: 0, z: 0 }, 1, 0.4);
    expect('lookYaw' in later && later.lookYaw).toBeGreaterThan(1.5);
  });
});
