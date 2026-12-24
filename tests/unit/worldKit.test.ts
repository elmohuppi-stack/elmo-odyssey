import { describe, expect, it } from 'vitest';
import { StepSmoother } from '../../src/camera/StepSmoother';
import { WaveSource } from '../../src/combat/WaveSource';
import { loadArenaConfig } from '../../src/data/combatData';
import {
  loadBricksConfig,
  loadKalos,
  loadStructuresConfig,
  parseStructuresConfig,
} from '../../src/data/worldData';
import { ChunkRing } from '../../src/world/ChunkGrid';
import { EnemyPosts } from '../../src/world/EnemyPosts';
import { buildStructure, placeStructure } from '../../src/world/StructureBuilder';
import { Terrain } from '../../src/world/Terrain';
import { chunkBoxes, mergeCells } from '../../src/world/TerrainBoxes';

const bricks = loadBricksConfig();
const terrain = new Terrain(loadKalos().terrain, bricks.plate);

const plan = (...parts: object[]): ReturnType<typeof parseStructuresConfig> =>
  parseStructuresConfig({
    colors: { stone: '#888888' },
    structures: { test: { footprint: null, parts } },
  });

describe('Bauplan', () => {
  const wall = { part: 'wall', x: 0, z: 0, axis: 'x', length: 8, rows: 3, color: 'stone' };

  it('mauert im Verband: Fugen liegen nicht übereinander', () => {
    const { bricks: stones } = buildStructure('test', plan(wall), bricks);
    const row = (y: number): number[] =>
      stones.filter((b) => Math.abs(b.y - y) < 1e-6).map((b) => Math.round(b.x / 0.2));
    expect(row(0)).toEqual([2, 6, 10, 14]);
    expect(row(0.48)).toEqual([1, 4, 8, 12, 15]);
  });

  it('lässt Öffnungen in Steinen und Kollision frei', () => {
    const opening = { at: 3, width: 2, from: 0, rows: 2 };
    const built = buildStructure('test', plan({ ...wall, openings: [opening] }), bricks);
    const inside = (x: number, y: number): boolean =>
      built.boxes.some((b) => Math.abs(b.x - x) < b.hx && Math.abs(b.y - y) < b.hy);
    expect(inside(1.6, 0.5)).toBe(false);
    expect(inside(1.6, 1.2)).toBe(true);
    expect(inside(0.6, 0.5)).toBe(true);
    expect(built.bricks.some((b) => b.y < 0.9 && Math.abs(b.x - 1.6) < 0.3)).toBe(false);
  });

  it('dreht Steine und Kollision gemeinsam', () => {
    const built = buildStructure('test', plan(wall), bricks);
    const placed = placeStructure(built, { x: 10, y: 2, z: 5 }, Math.PI / 2);
    const box = placed.boxes[0];
    expect(box?.x).toBeCloseTo(10.2);
    expect(box?.y).toBeCloseTo(2.72);
    expect(box?.z).toBeCloseTo(5 - 1.6);
    expect(box?.yaw).toBeCloseTo(Math.PI / 2);
  });

  it('kann alle vorhandenen Baupläne bauen', () => {
    const structures = loadStructuresConfig();
    for (const id of Object.keys(structures.structures)) {
      expect(buildStructure(id, structures, bricks).bricks.length, id).toBeGreaterThan(5);
    }
  });

  it('meldet fehlende Farben', () => {
    expect(() => plan({ ...wall, color: 'gold' })).toThrow(/Farbe "gold"/);
  });
});

describe('Gelände-Quader', () => {
  it('decken jede Zelle genau einmal mit der richtigen Höhe ab', () => {
    const { chunkCells, cell } = terrain.config;
    const { ground } = chunkBoxes(terrain, 2, 3);
    expect(ground.length).toBeLessThan(chunkCells * chunkCells * 0.7);
    const area = ground.reduce((sum, b) => sum + (b.hx * 2 * b.hz * 2) / cell ** 2, 0);
    expect(area).toBeCloseTo(chunkCells * chunkCells);
    for (const box of ground) {
      expect(box.y + box.hy).toBeCloseTo(terrain.heightAt(box.x - box.hx + 0.1, box.z));
    }
  });

  it('lassen Zellen ohne Wert aus', () => {
    const rects = mergeCells(3, 2, (x, z) => (x === 1 && z === 0 ? null : 1));
    expect(rects.reduce((sum, r) => sum + r.w * r.d, 0)).toBe(5);
  });
});

describe('Chunk-Ring', () => {
  it('lädt den nächsten Chunk zuerst und entlädt mit Abstand', () => {
    const ring = new ChunkRing(terrain, 1);
    expect(ring.update(10, 10).load).toMatchObject({ cx: 3, cz: 3 });
    while (ring.update(10, 10).load);
    expect(ring.chunks).toHaveLength(9);
    expect(ring.update(74, 10).unload).toHaveLength(0);
    expect(ring.update(138, 10).unload.map((c) => c.cx)).toEqual([2, 2, 2]);
  });
});

describe('Gegnerquellen', () => {
  const post = { key: 'a', typeId: 'soldier', center: { x: 0, y: 0, z: 0 } };
  const at = (x: number): { x: number; y: number; z: number } => ({ x, y: 0, z: 0 });

  it('Posten erscheinen nah, verschwinden fern und bleiben nach einem Sieg leer', () => {
    const posts = new EnemyPosts([post], { spawnDistance: 40, despawnDistance: 60 });
    expect(posts.update(0, at(50), new Map()).spawn).toEqual([]);
    expect(posts.update(0, at(30), new Map()).spawn).toEqual([post]);
    const alive = new Map([['a', at(0)]]);
    expect(posts.update(0, at(50), alive)).toEqual({ spawn: [], despawn: [] });
    expect(posts.update(0, at(70), alive).despawn).toEqual(['a']);
    expect(posts.update(0, at(30), new Map()).spawn).toEqual([post]);
    posts.update(0, at(1), new Map());
    expect(posts.update(0, at(1), new Map()).spawn).toEqual([]);
    posts.reset();
    expect(posts.update(0, at(1), new Map()).spawn).toEqual([post]);
  });

  it('Wellen setzen Gegner auf den Ring um den Startpunkt', () => {
    const arena = loadArenaConfig();
    const source = new WaveSource(arena, [{ enemies: ['soldier', 'heavy'] }], { x: 5, y: 1, z: 5 });
    const orders = source.update(arena.nextWaveDelaySeconds + 1, at(0), new Map());
    expect(orders.spawn.map((s) => s.key)).toEqual(['soldier-1', 'heavy-2']);
    for (const { center } of orders.spawn) {
      expect(Math.hypot(center.x - 5, center.z - 5)).toBeCloseTo(arena.spawnRing.radius);
    }
    source.update(0.1, at(0), new Map([['soldier-1', at(1)]]));
    expect(source.progress).toEqual({ wave: 1, total: 1, finished: false });
    source.update(0.1, at(0), new Map());
    expect(source.progress.finished).toBe(true);
  });
});

describe('Stufenglättung', () => {
  it('gleitet über Stufen und lässt Rampen und Sprünge in Ruhe', () => {
    const smoother = new StepSmoother({ minStep: 0.05, rate: 12 });
    smoother.step(0, true, 1 / 60);
    smoother.step(0.03, true, 1 / 60);
    expect(smoother.offset).toBeCloseTo(0);
    smoother.step(0.16, true, 1 / 60);
    expect(smoother.offset).toBeLessThan(-0.1);
    for (let i = 0; i < 60; i++) smoother.step(0, true, 1 / 60);
    expect(smoother.offset).toBeCloseTo(0);
    smoother.step(0.2, false, 1 / 60);
    expect(smoother.offset).toBeCloseTo(0);
  });
});
