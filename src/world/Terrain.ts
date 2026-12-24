import { clamp, clamp01, lerp } from '../core/math';
import { hash2, valueNoise } from '../core/Random';
import type { Surface, TerrainConfig } from '../data/worldSchemas';

const smooth = (t: number): number => t * t * (3 - 2 * t);

/**
 * Gelände einer Insel als Raster aus ganzen Höhenstufen (WORLD_KIT.md §4). Reine Logik.
 * Zellen zählen von 0 bis `cells − 1`, die Insel liegt mittig um den Nullpunkt.
 */
export class Terrain {
  readonly cells: number;
  readonly half: number;
  /** Höhe je Zelle in Platten. */
  private readonly levels: Int16Array;
  private readonly kinds: Surface[];

  constructor(
    readonly config: TerrainConfig,
    readonly plate: number,
  ) {
    this.cells = config.chunkCells * config.chunks;
    this.half = (this.cells * config.cell) / 2;
    this.levels = new Int16Array(this.cells * this.cells);
    const forced: Array<Surface | null> = [];
    for (let iz = 0; iz < this.cells; iz++) {
      for (let ix = 0; ix < this.cells; ix++) {
        const { height, surface } = this.shape(this.toWorld(ix), this.toWorld(iz));
        this.levels[iz * this.cells + ix] = Math.round(height / plate);
        forced.push(surface);
      }
    }
    this.limitRise();
    this.kinds = forced.map((surface, i) => this.classify(i, surface));
  }

  /**
   * Senkt Zellen auf Hügeln, bis keine mehr als `maxRise` Platten über einem Nachbarn liegt, damit
   * jeder Hang ohne Sprung begehbar ist. Küste und Randberge bleiben, wie sie sind.
   */
  private limitRise(): void {
    const { cells, levels } = this;
    const { maxRise, rim } = this.config;
    const count = cells * cells;
    let changed = true;
    while (changed) {
      changed = false;
      for (let i = 0; i < count * 2; i++) {
        // Abwechselnd vorwärts und rückwärts, damit sich die Grenze schnell ausbreitet.
        const index = i < count ? i : count * 2 - 1 - i;
        const ix = index % cells;
        const iz = Math.floor(index / cells);
        const toRim = this.half - Math.max(Math.abs(this.toWorld(ix)), -this.toWorld(iz));
        if (toRim < rim.width || !this.onHill(ix, iz)) continue;
        const limit =
          maxRise +
          Math.min(
            this.level(ix + 1, iz),
            this.level(ix - 1, iz),
            this.level(ix, iz + 1),
            this.level(ix, iz - 1),
          );
        if ((levels[index] ?? 0) > limit) {
          levels[index] = limit;
          changed = true;
        }
      }
    }
  }

  private onHill(ix: number, iz: number): boolean {
    const x = this.toWorld(ix);
    const z = this.toWorld(iz);
    return this.config.hills.some((h) => Math.hypot(x - h.x, z - h.z) < h.radius);
  }

  /** Mitte einer Zelle in Metern. */
  toWorld(index: number): number {
    return (index + 0.5) * this.config.cell - this.half;
  }

  /** Zelle zu einer Weltkoordinate, am Rand begrenzt. */
  toCell(value: number): number {
    return clamp(Math.floor((value + this.half) / this.config.cell), 0, this.cells - 1);
  }

  /** Höhe in Platten; außerhalb der Karte gilt die Randzelle. */
  level(ix: number, iz: number): number {
    const x = clamp(ix, 0, this.cells - 1);
    const z = clamp(iz, 0, this.cells - 1);
    return this.levels[z * this.cells + x] ?? 0;
  }

  surface(ix: number, iz: number): Surface {
    return this.kinds[iz * this.cells + ix] ?? 'grass';
  }

  /** Oberkante des Bodens in Metern. */
  heightAt(x: number, z: number): number {
    return this.level(this.toCell(x), this.toCell(z)) * this.plate;
  }

  /** Gesperrte Zelle: äußerster Kartenrand oder tiefes Wasser ohne Steg. */
  blocked(ix: number, iz: number): boolean {
    const edge = ix <= 0 || iz <= 0 || ix >= this.cells - 1 || iz >= this.cells - 1;
    if (edge) return true;
    if (this.level(ix, iz) * this.plate >= -this.config.wadeDepth) return false;
    const x = this.toWorld(ix);
    const z = this.toWorld(iz);
    return !this.config.openWater.some(
      (o) => Math.abs(x - o.x) < o.half[0] && Math.abs(z - o.z) < o.half[1],
    );
  }

  /** Höhe vor dem Runden und eine durch Weg oder Platz festgelegte Oberfläche. */
  private shape(x: number, z: number): { height: number; surface: Surface | null } {
    const { config } = this;
    const inland = polyline(config.coast, x) - z;
    const land = clamp01(inland / 20);
    const { amplitude, scale } = config.noise;
    const rough = (valueNoise(config.seed, x / scale, z / scale) - 0.5) * 2;
    let height = polyline(config.profile, inland) + rough * amplitude * land;

    let rise = 0;
    for (const hill of config.hills) {
      const t = 1 - Math.hypot(x - hill.x, z - hill.z) / hill.radius;
      if (t > 0) rise += hill.height * smooth(t);
    }
    const toRim = this.half - Math.max(Math.abs(x), -z);
    if (toRim < config.rim.width) {
      const uneven = 1 + valueNoise(config.seed + 1, x / scale, z / scale) * 0.6;
      rise += config.rim.height * uneven * smooth(1 - toRim / config.rim.width) * land;
    }
    if (rise > 0) height += terrace(rise + rough * amplitude, config.terraces);

    let surface: Surface | null = null;
    for (const path of config.paths) {
      const near = nearestOnPath(path.points, x, z);
      const outside = near.distance - path.width / 2;
      if (outside >= path.blend) continue;
      height = lerp(height, near.height, 1 - smooth(clamp01(outside / path.blend)));
      if (outside <= 0) surface = 'path';
    }
    for (const pad of config.pads) {
      const dx = Math.max(0, Math.abs(x - pad.x) - pad.half[0]);
      const dz = Math.max(0, Math.abs(z - pad.z) - pad.half[1]);
      const outside = Math.hypot(dx, dz);
      if (outside >= pad.blend) continue;
      height = lerp(height, pad.height, 1 - smooth(clamp01(outside / pad.blend)));
      if (outside <= 0 && pad.surface) surface ??= pad.surface;
    }
    return { height, surface };
  }

  private classify(index: number, forced: Surface | null): Surface {
    const ix = index % this.cells;
    const iz = Math.floor(index / this.cells);
    const level = this.level(ix, iz);
    const height = level * this.plate;
    if (height < 0) return 'seabed';
    if (forced) return forced;
    const lowest = Math.min(
      this.level(ix + 1, iz),
      this.level(ix - 1, iz),
      this.level(ix, iz + 1),
      this.level(ix, iz - 1),
    );
    const roll = hash2(this.config.seed + 2, ix, iz);
    if (level - lowest >= this.config.rockFrom && roll < this.config.rockTop) return 'rock';
    // Ausgefranster Übergang vom Strand zum Gras.
    const fringe = hash2(this.config.seed, ix, iz) * 0.5;
    return height < this.config.sandBelow + fringe ? 'sand' : 'grass';
  }
}

/** Macht aus einem Hang Absätze: flach, dann steil bis zum nächsten. */
function terrace(rise: number, { height, edge }: TerrainConfig['terraces']): number {
  const steps = Math.max(0, rise) / height;
  const full = Math.floor(steps);
  const part = clamp01((steps - full - (1 - edge)) / edge);
  return (full + smooth(part)) * height;
}

/** Linear zwischen Stützpunkten [x, y]; außerhalb gilt der Randwert. */
export function polyline(points: ReadonlyArray<readonly [number, number]>, x: number): number {
  let previous = points[0];
  if (!previous) return 0;
  if (x <= previous[0]) return previous[1];
  for (const point of points) {
    if (x <= point[0]) {
      const span = point[0] - previous[0];
      return span <= 0 ? point[1] : lerp(previous[1], point[1], (x - previous[0]) / span);
    }
    previous = point;
  }
  return previous[1];
}

/** Nächster Punkt eines Wegs [x, Höhe, z]: waagerechter Abstand und dortige Höhe. */
export function nearestOnPath(
  points: ReadonlyArray<readonly [number, number, number]>,
  x: number,
  z: number,
): { distance: number; height: number } {
  let best = { distance: Infinity, height: 0 };
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (!a || !b) continue;
    const dx = b[0] - a[0];
    const dz = b[2] - a[2];
    const length2 = dx * dx + dz * dz;
    const t = length2 === 0 ? 0 : clamp01(((x - a[0]) * dx + (z - a[2]) * dz) / length2);
    const distance = Math.hypot(x - (a[0] + dx * t), z - (a[2] + dz * t));
    if (distance < best.distance) best = { distance, height: lerp(a[1], b[1], t) };
  }
  return best;
}
