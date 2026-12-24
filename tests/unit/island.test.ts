import { describe, expect, it } from 'vitest';
import { loadEnemiesConfig } from '../../src/data/combatData';
import { loadLookConfig } from '../../src/data/loadData';
import {
  loadBricksConfig,
  loadKalos,
  loadStructuresConfig,
  validateIslandReferences,
} from '../../src/data/worldData';
import { IslandLayout } from '../../src/world/IslandLayout';
import type { SolidBox } from '../../src/world/TerrainBoxes';

const island = loadKalos();
const structures = loadStructuresConfig();
const bricks = loadBricksConfig();
const look = loadLookConfig();
const layout = new IslandLayout(island, structures, bricks, look.props.types);
const { terrain } = layout;

/** Schritt ohne Sprung: höchstens drei Platten (ein Baustein) (Autostep der Figur, player.json). */
const MAX_STEP = 3;
const HEADROOM = 1.8;
const RADIUS = 0.35;

/** Zellen, in deren Mitte etwas auf Körperhöhe steht. Stege (flache Quader) zählen als Boden. */
function buildObstacles(): Set<number> {
  const blocked = new Set<number>();
  const total = island.terrain.chunks ** 2;
  const boxes: SolidBox[] = [];
  for (let key = 0; key < total; key++) boxes.push(...layout.content(key).boxes);
  for (const box of boxes) {
    const reach = Math.hypot(box.hx, box.hz) + RADIUS;
    for (let iz = terrain.toCell(box.z - reach); iz <= terrain.toCell(box.z + reach); iz++) {
      for (let ix = terrain.toCell(box.x - reach); ix <= terrain.toCell(box.x + reach); ix++) {
        const ground = terrain.level(ix, iz) * terrain.plate;
        if (box.y + box.hy < ground + MAX_STEP * terrain.plate + 0.01) continue;
        if (box.y - box.hy > ground + HEADROOM) continue;
        const dx = terrain.toWorld(ix) - box.x;
        const dz = terrain.toWorld(iz) - box.z;
        const cos = Math.cos(box.yaw ?? 0);
        const sin = Math.sin(box.yaw ?? 0);
        if (
          Math.abs(dx * cos - dz * sin) < box.hx + RADIUS &&
          Math.abs(dx * sin + dz * cos) < box.hz + RADIUS
        ) {
          blocked.add(iz * terrain.cells + ix);
        }
      }
    }
  }
  return blocked;
}

function reachable(): Set<number> {
  const obstacles = buildObstacles();
  const start = terrain.toCell(island.spawn.z) * terrain.cells + terrain.toCell(island.spawn.x);
  const seen = new Set([start]);
  const queue = [start];
  for (let index = queue.pop(); index !== undefined; index = queue.pop()) {
    const ix = index % terrain.cells;
    const iz = Math.floor(index / terrain.cells);
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const nx = ix + dx;
      const nz = iz + dz;
      if (nx < 0 || nz < 0 || nx >= terrain.cells || nz >= terrain.cells) continue;
      const next = nz * terrain.cells + nx;
      if (seen.has(next) || obstacles.has(next) || terrain.blocked(nx, nz)) continue;
      if (terrain.level(nx, nz) - terrain.level(ix, iz) > MAX_STEP) continue;
      seen.add(next);
      queue.push(next);
    }
  }
  return seen;
}

describe('Kalos-Strand', () => {
  it('hat gültige Querverweise und meldet fehlende', () => {
    const props = Object.keys(look.props.types);
    const enemies = loadEnemiesConfig().enemies.map((e) => e.id);
    expect(() => {
      validateIslandReferences(island, structures, bricks, props, enemies);
    }).not.toThrow();
    expect(() => {
      validateIslandReferences(island, structures, bricks, ['olive'], []);
    }).toThrow(/Prop-Typ "amphora"[\s\S]*Gegner "soldier"/);
  });

  const walkable = reachable();
  it.each(island.places.filter((p) => p.id !== 'dock' && !p.byWater))(
    '$name ist zu Fuß erreichbar',
    (place) => {
      const cell = terrain.toCell(place.z) * terrain.cells + terrain.toCell(place.x);
      expect(walkable.has(cell)).toBe(true);
    },
  );

  it('stellt Bauwerke auf ebenen Grund', () => {
    const uneven: string[] = [];
    for (const place of island.structures) {
      const footprint = structures.structures[place.id]?.footprint;
      if (!footprint) continue;
      const yaw = (place.yawDeg * Math.PI) / 180;
      const levels: number[] = [];
      for (const sx of [-1, 0, 1]) {
        for (const sz of [-1, 0, 1]) {
          const lx = sx * footprint[0];
          const lz = sz * footprint[1];
          const x = place.x + lx * Math.cos(yaw) + lz * Math.sin(yaw);
          const z = place.z - lx * Math.sin(yaw) + lz * Math.cos(yaw);
          levels.push(terrain.level(terrain.toCell(x), terrain.toCell(z)));
        }
      }
      if (Math.max(...levels) - Math.min(...levels) > 1) {
        uneven.push(`${place.id} (${String(place.x)}, ${String(place.z)}): ${levels.join(' ')}`);
      }
    }
    expect(uneven).toEqual([]);
  });

  it('lässt außer in den Randbergen keinen Hügel höher als einen Schritt steigen', () => {
    const { rim } = island.terrain;
    const inner = (ix: number, iz: number): boolean =>
      terrain.half - Math.max(Math.abs(terrain.toWorld(ix)), -terrain.toWorld(iz)) >= rim.width &&
      island.terrain.hills.some(
        (h) => Math.hypot(terrain.toWorld(ix) - h.x, terrain.toWorld(iz) - h.z) < h.radius,
      );
    let steep = 0;
    for (let iz = 0; iz < terrain.cells - 1; iz++) {
      for (let ix = 0; ix < terrain.cells - 1; ix++) {
        for (const [nx, nz] of [
          [ix + 1, iz],
          [ix, iz + 1],
        ] as const) {
          if (!inner(ix, iz) || !inner(nx, nz)) continue;
          if (Math.abs(terrain.level(nx, nz) - terrain.level(ix, iz)) > MAX_STEP) steep += 1;
        }
      }
    }
    expect(steep).toBe(0);
  });

  it('stellt Gegner-Posten auf erreichbaren Boden', () => {
    for (const post of island.posts.enemies) {
      const cell = terrain.toCell(post.z) * terrain.cells + terrain.toCell(post.x);
      expect(walkable.has(cell), `${post.type} ${String(post.x)}, ${String(post.z)}`).toBe(true);
    }
  });

  it('sperrt Gegnern Kartenrand und tiefes Wasser, aber nicht den Steg', () => {
    expect(terrain.blocked(0, 100)).toBe(true);
    expect(terrain.blocked(terrain.toCell(0), terrain.toCell(170))).toBe(true);
    expect(terrain.blocked(terrain.toCell(72.5), terrain.toCell(118))).toBe(false);
    for (const index of walkable) {
      const ix = index % terrain.cells;
      const iz = Math.floor(index / terrain.cells);
      expect(Math.min(ix, iz, terrain.cells - 1 - ix, terrain.cells - 1 - iz)).toBeGreaterThan(0);
    }
  });

  it('ist bei gleichen Daten immer gleich', () => {
    const again = new IslandLayout(island, structures, bricks, look.props.types);
    expect(again.content(20)).toEqual(layout.content(20));
  });
});
