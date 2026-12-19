import { randomRange, seededRandom } from '../core/Random';
import type { GroundLook, ScatterRule } from '../data/lookSchemas';

/**
 * Reine Verteilungslogik für Boden und Props (ART_PASS.md O2/O3), ohne Three.js.
 * Abstände zur Mitte sind quadratisch (Maximum von |x| und |z|), passend zu den Arenamauern.
 */

export interface TileSpot {
  readonly x: number;
  readonly z: number;
  readonly zone: number;
  readonly color: string;
  /** Zusätzliche Höhe der Oberkante (Unebenheit). */
  readonly rise: number;
}

export interface ScatterSpot {
  readonly x: number;
  readonly z: number;
  readonly rotation: number;
  readonly scale: number;
}

const MAX_TRIES_PER_SPOT = 60;

export function squareDistance(x: number, z: number): number {
  return Math.max(Math.abs(x), Math.abs(z));
}

/** Index der ersten Zone, deren `maxDistance` größer ist; sonst die letzte. */
export function zoneIndex(zones: GroundLook['zones'], distance: number): number {
  const index = zones.findIndex((zone) => distance < zone.maxDistance);
  return index === -1 ? zones.length - 1 : index;
}

/** Kachelraster über die ganze Fläche, Farbe und Unebenheit per Seed. */
export function layoutTiles(ground: GroundLook): TileSpot[] {
  const random = seededRandom(ground.seed);
  const count = Math.round((ground.halfSize * 2) / ground.tileSize);
  const start = -ground.halfSize + ground.tileSize / 2;
  const tiles: TileSpot[] = [];
  for (let ix = 0; ix < count; ix++) {
    for (let iz = 0; iz < count; iz++) {
      const x = start + ix * ground.tileSize;
      const z = start + iz * ground.tileSize;
      const zone = zoneIndex(ground.zones, squareDistance(x, z));
      const colors = ground.zones[zone]?.colors ?? [];
      const color = colors[Math.floor(random() * colors.length)] ?? '#000000';
      tiles.push({ x, z, zone, color, rise: random() * ground.heightJitter });
    }
  }
  return tiles;
}

/** Grasbüschel: pro Kachel mit der Wahrscheinlichkeit ihrer Zone, zufällig auf der Kachel. */
export function layoutTufts(ground: GroundLook, tiles: readonly TileSpot[]): ScatterSpot[] {
  const random = seededRandom(ground.seed + 1);
  const spots: ScatterSpot[] = [];
  const half = ground.tileSize * 0.4;
  for (const tile of tiles) {
    const chance = ground.zones[tile.zone]?.tuftChance ?? 0;
    if (random() >= chance) continue;
    spots.push({
      x: tile.x + randomRange(random, -half, half),
      z: tile.z + randomRange(random, -half, half),
      rotation: random() * Math.PI * 2,
      scale: randomRange(random, 0.7, 1.3),
    });
  }
  return spots;
}

/**
 * Streut Props im Band der Regel mit Mindestabstand. Liefert höchstens `count` Punkte;
 * findet sich nach vielen Versuchen kein Platz mehr, bleibt es bei weniger.
 */
export function scatter(rule: ScatterRule): ScatterSpot[] {
  const random = seededRandom(rule.seed);
  const [inner, outer] = rule.band;
  const spots: ScatterSpot[] = [];
  const tries = rule.count * MAX_TRIES_PER_SPOT;
  for (let i = 0; i < tries && spots.length < rule.count; i++) {
    const x = randomRange(random, -outer, outer);
    const z = randomRange(random, -outer, outer);
    const distance = squareDistance(x, z);
    if (distance < inner || distance > outer) continue;
    const tooClose = spots.some((s) => Math.hypot(s.x - x, s.z - z) < rule.minSpacing);
    if (tooClose) continue;
    spots.push({
      x,
      z,
      rotation: random() * Math.PI * 2,
      scale: randomRange(random, rule.scale[0], rule.scale[1]),
    });
  }
  return spots;
}
