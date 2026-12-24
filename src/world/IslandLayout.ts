import { DEG_TO_RAD } from '../core/math';
import { randomRange, seededRandom } from '../core/Random';
import type {
  BricksConfig,
  IslandConfig,
  IslandScatter,
  StructuresConfig,
} from '../data/worldSchemas';
import type { BreakableSpot } from './Breakables';
import type { ClimbLink } from './Climbs';
import { buildStructure, placeStructure, type PlacedBrick } from './StructureBuilder';
import { nearestOnPath, Terrain } from './Terrain';
import type { SolidBox } from './TerrainBoxes';

export interface PlacedProp {
  readonly type: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly scale: number;
}

/** Ausstattung eines Chunks: was zu sehen ist und woran man anstößt. */
export interface ChunkContent {
  readonly bricks: PlacedBrick[];
  readonly props: PlacedProp[];
  readonly boxes: SolidBox[];
}

/** Maße eines Prop-Typs, soweit die Kollision sie braucht. */
export type PropSizes = Readonly<
  Record<string, { readonly height: number; readonly radius?: number }>
>;

const TRIES_PER_SPOT = 40;

/** Setzt eine Insel aus ihren Daten zusammen und sortiert alles nach Chunks. Reine Logik. */
export class IslandLayout {
  readonly terrain: Terrain;
  private readonly contents = new Map<number, ChunkContent>();
  /** Alle Kletterkanten der Insel. */
  readonly climbs: ClimbLink[] = [];
  /** Zerstörbare Dinge. Sie zählen nicht zur festen Ausstattung ihres Chunks. */
  readonly breakables: BreakableSpot[] = [];
  /** Kollisionsquader der Bauwerke, z. B. für die Karte. */
  readonly buildings: SolidBox[] = [];

  constructor(
    readonly island: IslandConfig,
    structures: StructuresConfig,
    bricks: BricksConfig,
    private readonly propSizes: PropSizes,
    private readonly breakable: ReadonlySet<string> = new Set(),
    gateThickness = 0.24,
  ) {
    this.terrain = new Terrain(island.terrain, bricks.plate);
    for (const place of island.structures) {
      const y = place.y ?? this.terrain.heightAt(place.x, place.z);
      const placed = placeStructure(
        buildStructure(place.id, structures, bricks),
        { x: place.x, y, z: place.z },
        place.yawDeg * DEG_TO_RAD,
      );
      // Ein Bauwerk gehört ganz zum Chunk seiner Mitte.
      const chunk = this.contentAt(place.x, place.z);
      chunk.bricks.push(...placed.bricks);
      chunk.boxes.push(...placed.boxes);
      this.climbs.push(...placed.climbs);
      this.buildings.push(...placed.boxes);
    }
    for (const gate of island.gates) {
      this.breakables.push({
        type: 'gate',
        x: gate.x,
        y: this.terrain.heightAt(gate.x, gate.z),
        z: gate.z,
        yaw: gate.yawDeg * DEG_TO_RAD,
        scale: 1,
        half: { x: gate.width / 2, y: gate.height / 2, z: gateThickness / 2 },
      });
    }
    for (const prop of island.props) {
      this.addProp(
        { ...prop, y: this.terrain.heightAt(prop.x, prop.z), yaw: prop.yawDeg * DEG_TO_RAD },
        prop.collider,
      );
    }
    for (const rule of island.scatter) {
      for (const spot of this.scatter(rule)) this.addProp(spot, rule.collider);
    }
  }

  /** Inhalt eines Chunks nach Schlüssel (`cz × chunks + cx`). */
  content(key: number): ChunkContent {
    let content = this.contents.get(key);
    if (!content) {
      content = { bricks: [], props: [], boxes: [] };
      this.contents.set(key, content);
    }
    return content;
  }

  /** Alle festen Quader der Insel (ohne Zerbrechliches). */
  solidBoxes(): SolidBox[] {
    return [...this.contents.values()].flatMap((content) => content.boxes);
  }

  /** Punkt auf dem Boden. */
  ground(x: number, z: number): { x: number; y: number; z: number } {
    return { x, y: this.terrain.heightAt(x, z), z };
  }

  private contentAt(x: number, z: number): ChunkContent {
    const { chunkCells, chunks } = this.terrain.config;
    const cx = Math.floor(this.terrain.toCell(x) / chunkCells);
    const cz = Math.floor(this.terrain.toCell(z) / chunkCells);
    return this.content(cz * chunks + cx);
  }

  private addProp(prop: PlacedProp, collider: number | null): void {
    const height = (this.propSizes[prop.type]?.height ?? 1) * prop.scale;
    if (this.breakable.has(prop.type)) {
      const wide = (collider ?? this.propSizes[prop.type]?.radius ?? 0.3) * prop.scale;
      this.breakables.push({ ...prop, half: { x: wide, y: height / 2, z: wide } });
      return;
    }
    const chunk = this.contentAt(prop.x, prop.z);
    chunk.props.push(prop);
    if (collider === null) return;
    const half = height / 2;
    const radius = collider * prop.scale;
    chunk.boxes.push({
      x: prop.x,
      y: prop.y + half,
      z: prop.z,
      hx: radius,
      hy: half,
      hz: radius,
      yaw: prop.yaw,
    });
  }

  /** Streut nach Oberfläche und Gebiet mit Mindestabstand. Findet sich kein Platz, bleibt es bei weniger. */
  private scatter(rule: IslandScatter): PlacedProp[] {
    const random = seededRandom(rule.seed);
    const { terrain } = this;
    const area = rule.area ?? { x: 0, z: 0, radius: terrain.half };
    const spots: PlacedProp[] = [];
    for (let i = 0; i < rule.count * TRIES_PER_SPOT && spots.length < rule.count; i++) {
      const x = area.x + randomRange(random, -area.radius, area.radius);
      const z = area.z + randomRange(random, -area.radius, area.radius);
      const yaw = random() * Math.PI * 2;
      const scale = randomRange(random, rule.scale[0], rule.scale[1]);
      if (rule.area && Math.hypot(x - area.x, z - area.z) > area.radius) continue;
      if (Math.max(Math.abs(x), Math.abs(z)) > terrain.half) continue;
      const surface = terrain.surface(terrain.toCell(x), terrain.toCell(z));
      if (!rule.surfaces.includes(surface) || !this.isClear(x, z, rule.clearance)) continue;
      if (spots.some((s) => Math.hypot(s.x - x, s.z - z) < rule.minSpacing)) continue;
      spots.push({ type: rule.type, ...this.ground(x, z), yaw, scale });
    }
    return spots;
  }

  /** Abstand zu Wegen, Plätzen, Bauwerken und dem Startpunkt eingehalten? */
  private isClear(x: number, z: number, clearance: number): boolean {
    const { paths, pads } = this.island.terrain;
    const { spawn, structures } = this.island;
    if (Math.hypot(x - spawn.x, z - spawn.z) < clearance + 2) return false;
    for (const path of paths) {
      if (nearestOnPath(path.points, x, z).distance < path.width / 2 + clearance) return false;
    }
    for (const pad of pads) {
      const dx = Math.max(0, Math.abs(x - pad.x) - pad.half[0]);
      const dz = Math.max(0, Math.abs(z - pad.z) - pad.half[1]);
      if (Math.hypot(dx, dz) < clearance) return false;
    }
    return structures.every((s) => Math.hypot(x - s.x, z - s.z) >= clearance + 4);
  }
}
