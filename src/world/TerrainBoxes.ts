import type { Terrain } from './Terrain';

/** Achsparalleler Quader in Metern: Mitte und halbe Maße, optional um die Hochachse gedreht. */
export interface SolidBox {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly hx: number;
  readonly hy: number;
  readonly hz: number;
  readonly yaw?: number;
}

export interface ChunkBoxes {
  /** Fester Boden. */
  readonly ground: SolidBox[];
  /** Unsichtbare Sperre über tiefem Wasser und am Kartenrand. */
  readonly barrier: SolidBox[];
}

/** So tief reicht der Boden unter die niedrigste Zelle, und so hoch die Sperre darüber. */
const DEPTH = 2;
const BARRIER_TOP = 60;

/** Fasst gleich hohe Nachbarzellen eines Chunks zu möglichst wenigen Quadern zusammen. */
export function chunkBoxes(terrain: Terrain, cx: number, cz: number): ChunkBoxes {
  const { chunkCells } = terrain.config;
  const x0 = cx * chunkCells;
  const z0 = cz * chunkCells;
  let lowest = Infinity;
  for (let iz = -1; iz <= chunkCells; iz++) {
    for (let ix = -1; ix <= chunkCells; ix++) {
      lowest = Math.min(lowest, terrain.level(x0 + ix, z0 + iz));
    }
  }
  const floor = lowest * terrain.plate - DEPTH;
  const ground = mergeCells(chunkCells, chunkCells, (ix, iz) =>
    terrain.level(x0 + ix, z0 + iz),
  ).map((rect) => toBox(terrain, x0, z0, rect, floor, rect.value * terrain.plate));
  const barrier = mergeCells(chunkCells, chunkCells, (ix, iz) =>
    terrain.blocked(x0 + ix, z0 + iz) ? 1 : null,
  ).map((rect) => toBox(terrain, x0, z0, rect, floor, BARRIER_TOP));
  return { ground, barrier };
}

export interface Rect {
  readonly x: number;
  readonly z: number;
  readonly w: number;
  readonly d: number;
  readonly value: number;
}

/** Zerlegt ein Raster in Rechtecke gleichen Werts. `null` lässt die Zelle aus. */
export function mergeCells(
  width: number,
  depth: number,
  value: (ix: number, iz: number) => number | null,
): Rect[] {
  const used = new Uint8Array(width * depth);
  const free = (ix: number, iz: number, v: number): boolean =>
    ix < width && iz < depth && used[iz * width + ix] === 0 && value(ix, iz) === v;
  const rects: Rect[] = [];
  for (let z = 0; z < depth; z++) {
    for (let x = 0; x < width; x++) {
      const v = value(x, z);
      if (v === null || used[z * width + x] !== 0) continue;
      let w = 1;
      while (free(x + w, z, v)) w++;
      let d = 1;
      const rowFree = (row: number): boolean => {
        for (let i = 0; i < w; i++) if (!free(x + i, row, v)) return false;
        return true;
      };
      while (rowFree(z + d)) d++;
      for (let dz = 0; dz < d; dz++) used.fill(1, (z + dz) * width + x, (z + dz) * width + x + w);
      rects.push({ x, z, w, d, value: v });
    }
  }
  return rects;
}

function toBox(
  terrain: Terrain,
  x0: number,
  z0: number,
  rect: Rect,
  bottom: number,
  top: number,
): SolidBox {
  const { cell } = terrain.config;
  return {
    x: (x0 + rect.x + rect.w / 2) * cell - terrain.half,
    y: (bottom + top) / 2,
    z: (z0 + rect.z + rect.d / 2) * cell - terrain.half,
    hx: (rect.w * cell) / 2,
    hy: (top - bottom) / 2,
    hz: (rect.d * cell) / 2,
  };
}
