import { hash2, seededRandom, randomRange, valueNoise } from '../core/Random';
import type { SceneryConfig } from '../data/sceneryData';
import type { Surface } from '../data/worldSchemas';
import type { Terrain } from '../world/Terrain';
import type { SolidBox } from '../world/TerrainBoxes';

export interface MeadowSpot {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly scale: number;
  readonly surface: Surface;
}

export interface MeadowFlower extends MeadowSpot {
  /** Index in `flowers.colors`. */
  readonly color: number;
}

export interface MeadowChunk {
  readonly tufts: MeadowSpot[];
  readonly flowers: MeadowFlower[];
  readonly pebbles: MeadowSpot[];
}

type Meadow = SceneryConfig['meadow'];

/** Bewuchs einer Kachel (`meadow.chunk` Meter): rein und bei gleichen Daten immer gleich. */
export function layoutMeadow(
  terrain: Terrain,
  meadow: Meadow,
  buildings: readonly SolidBox[],
  cx: number,
  cz: number,
): MeadowChunk {
  const out: MeadowChunk = { tufts: [], flowers: [], pebbles: [] };
  const size = meadow.chunk;
  const near = buildings.filter((box) => {
    const reach = Math.hypot(box.hx, box.hz) + meadow.clearance + size * 0.71;
    return Math.hypot(box.x - (cx + 0.5) * size, box.z - (cz + 0.5) * size) < reach;
  });
  const random = seededRandom(Math.floor(hash2(meadow.seed, cx, cz) * 4294967296));
  const count = Math.max(1, Math.round(size / meadow.spacing));
  const step = size / count;
  for (let a = 0; a < count; a++) {
    for (let b = 0; b < count; b++) {
      const x = (cx * count + a + random()) * step;
      const z = (cz * count + b + random()) * step;
      const roll = random();
      const bloom = random();
      const stone = random();
      const turn = random();
      const grow = random();
      if (Math.max(Math.abs(x), Math.abs(z)) >= terrain.half) continue;
      const surface = terrain.surface(terrain.toCell(x), terrain.toCell(z));
      const y = terrain.heightAt(x, z);
      if (near.some((box) => covers(box, x, y, z, meadow.clearance))) continue;
      const spot = { x, y, z, yaw: turn * Math.PI * 2, surface };

      if (stone < (meadow.pebbles.chance[surface] ?? 0)) {
        const [min, max] = meadow.pebbles.size;
        out.pebbles.push({ ...spot, scale: min + (max - min) * grow });
      }
      const cover = meadow.cover[surface];
      if (!cover) continue;
      const { lush, flowers } = meadow;
      const thick = valueNoise(meadow.seed + 1, x / lush.scale, z / lush.scale);
      const chance = cover.chance * (thick < lush.threshold ? lush.sparse : 1);
      if (roll >= chance) continue;
      const scale = randomRange(() => grow, meadow.size[0], meadow.size[1]) * cover.scale;
      out.tufts.push({ ...spot, scale: scale * (0.75 + thick * 0.5) });

      // Blumen wachsen in Nestern, je Nest in einer Farbe.
      const nest = valueNoise(meadow.seed + 2, x / flowers.scale, z / flowers.scale);
      if (surface !== 'grass' || nest < flowers.threshold || bloom >= flowers.chance) continue;
      const hue = valueNoise(meadow.seed + 3, x / (flowers.scale * 3), z / (flowers.scale * 3));
      out.flowers.push({
        ...spot,
        scale: randomRange(() => grow, flowers.size[0], flowers.size[1]),
        color: Math.floor(hue * 23) % flowers.colors.length,
      });
    }
  }
  return out;
}

/** Steht ein Bauteil an dieser Stelle auf dem Boden? */
function covers(box: SolidBox, x: number, y: number, z: number, margin: number): boolean {
  if (box.y - box.hy > y + 0.3 || box.y + box.hy < y) return false;
  const cos = Math.cos(box.yaw ?? 0);
  const sin = Math.sin(box.yaw ?? 0);
  const dx = x - box.x;
  const dz = z - box.z;
  return (
    Math.abs(dx * cos - dz * sin) < box.hx + margin &&
    Math.abs(dx * sin + dz * cos) < box.hz + margin
  );
}
