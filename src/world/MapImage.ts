import type { IslandConfig } from '../data/worldSchemas';
import type { Terrain } from './Terrain';
import type { SolidBox } from './TerrainBoxes';

export interface MapImage {
  /** Kantenlänge in Bildpunkten (ein Punkt je Zelle). */
  readonly size: number;
  /** Halbe Kantenlänge der Welt in Metern. */
  readonly half: number;
  readonly rgba: Uint8ClampedArray<ArrayBuffer>;
}

type Rgb = [number, number, number];

const BUILDING: Rgb = [112, 84, 62];
/** Höhe, ab der die Schattierung nicht mehr heller wird. */
const BRIGHTEST = 26;

/** Zeichnet die Insel von oben: Oberflächen, Wassertiefe, Höhe und Bauwerke. Reine Logik. */
export function drawMap(
  terrain: Terrain,
  island: Pick<IslandConfig, 'surfaces' | 'water'>,
  buildings: readonly SolidBox[],
): MapImage {
  const size = terrain.config.chunkCells * terrain.config.chunks;
  const rgba = new Uint8ClampedArray(size * size * 4);
  const tops = Object.fromEntries(
    Object.entries(island.surfaces).map(([name, look]) => [name, rgb(look.top[0] ?? '#888888')]),
  );
  const shallow = rgb(island.water.shallow);
  const deep = rgb(island.water.deep);
  const put = (ix: number, iz: number, color: Rgb, light = 1): void => {
    const i = (iz * size + ix) * 4;
    rgba.set([color[0] * light, color[1] * light, color[2] * light, 255], i);
  };
  for (let iz = 0; iz < size; iz++) {
    for (let ix = 0; ix < size; ix++) {
      const height = terrain.level(ix, iz) * terrain.plate;
      if (height < 0) {
        const t = Math.min(1, -height / island.water.deepAt);
        put(ix, iz, mix(shallow, deep, t));
        continue;
      }
      // Licht von Nordwesten: ansteigende Hänge hell, abfallende dunkel.
      const slope = terrain.level(ix, iz) - terrain.level(ix - 1, iz - 1);
      const light = 0.84 + (Math.min(height, BRIGHTEST) / BRIGHTEST) * 0.3;
      const color = tops[terrain.surface(ix, iz)] ?? shallow;
      put(ix, iz, color, light + Math.max(-0.18, Math.min(0.14, slope * 0.035)));
    }
  }
  for (const box of buildings) {
    const cos = Math.abs(Math.cos(box.yaw ?? 0));
    const sin = Math.abs(Math.sin(box.yaw ?? 0));
    const hx = box.hx * cos + box.hz * sin;
    const hz = box.hx * sin + box.hz * cos;
    const clamp = (v: number): number => Math.max(0, Math.min(size - 1, v));
    for (
      let iz = clamp(terrain.toCell(box.z - hz));
      iz <= clamp(terrain.toCell(box.z + hz));
      iz++
    ) {
      for (
        let ix = clamp(terrain.toCell(box.x - hx));
        ix <= clamp(terrain.toCell(box.x + hx));
        ix++
      )
        put(ix, iz, BUILDING);
    }
  }
  return { size, half: terrain.half, rgba };
}

function rgb(hex: string): Rgb {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mix(a: Rgb, b: Rgb, t: number): Rgb {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
