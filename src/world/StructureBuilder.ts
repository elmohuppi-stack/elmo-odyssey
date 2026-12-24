import type {
  BricksConfig,
  StructurePart,
  StructuresConfig,
  WallPartData,
} from '../data/worldSchemas';
import type { ClimbLink } from './Climbs';
import { mergeCells, type SolidBox } from './TerrainBoxes';

/** Ein Stein: Mitte der Unterseite in Metern, Drehung um die Hochachse in Bogenmaß. */
export interface PlacedBrick {
  readonly type: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly color: string;
}

export interface BuiltStructure {
  readonly bricks: readonly PlacedBrick[];
  readonly boxes: readonly SolidBox[];
  readonly climbs: readonly ClimbLink[];
}

type Axis = 'x' | 'z';
const QUARTER = Math.PI / 2;
/** Blickrichtung je Himmelsrichtung eines Bauplans (0 = nach −Z). */
const CLIMB_YAW = { n: 0, w: QUARTER, s: Math.PI, e: -QUARTER } as const;
/** Abstand der Griffsteine in Platten. */
const GRIP_EVERY = 3;

/**
 * Legt einen Bauplan aus Steinen (WORLD_KIT.md §5). Reine Logik, Ergebnis relativ zur Mitte des
 * Bauwerks. Kollision entsteht je Mauerstück, nicht je Stein.
 */
export function buildStructure(
  id: string,
  structures: StructuresConfig,
  bricks: BricksConfig,
): BuiltStructure {
  const plan = structures.structures[id];
  if (!plan) throw new Error(`Bauplan "${id}" fehlt in structures.json`);
  const layer = new BrickLayer(structures.colors, bricks);
  for (const part of plan.parts) layer.add(part);
  return layer;
}

class BrickLayer implements BuiltStructure {
  readonly bricks: PlacedBrick[] = [];
  readonly boxes: SolidBox[] = [];
  readonly climbs: ClimbLink[] = [];

  constructor(
    private readonly colors: Readonly<Record<string, string>>,
    private readonly config: BricksConfig,
  ) {}

  add(part: StructurePart): void {
    switch (part.part) {
      case 'wall':
        this.wall(part);
        break;
      case 'slab':
        this.slab(part.x, part.z, part.y, part.w, part.d, part.plates, part.color);
        break;
      case 'gable':
        this.gable(part);
        break;
      case 'column':
        this.column(part);
        break;
      case 'door':
        for (let row = 0; row < part.rows; row++) {
          for (let i = 0; i < part.width; i++) {
            this.along(part.axis, 'leaf', part, i + 0.5, row * this.brickPlates, part.color);
          }
        }
        this.boxAlong(part.axis, part, 0, part.width, 0, part.rows * this.brickPlates);
        break;
      case 'crenels':
        for (let i = 0; i + 2 <= part.length; i += 4) {
          this.along(part.axis, 'brick2', part, i + 1, 0, part.color);
        }
        this.boxAlong(part.axis, part, 0, part.length, 0, this.brickPlates);
        break;
      case 'stairs':
        this.stairs(part);
        break;
      case 'brick':
        this.put(part.type, part.x, part.y, part.z, 0, part.color);
        break;
      case 'climb':
        this.climb(part);
        break;
    }
  }

  private get brickPlates(): number {
    return this.config.brickPlates;
  }

  /** Mauer im Verband: jede zweite Reihe ist um eine Einheit versetzt. */
  private wall(part: WallPartData): void {
    const open = (at: number, row: number): boolean =>
      part.openings.some(
        (o) => at >= o.at && at < o.at + o.width && row >= o.from && row < o.from + o.rows,
      );
    for (let row = 0; row < part.rows; row++) {
      const y = row * this.brickPlates;
      let at = 0;
      while (at < part.length) {
        if (open(at, row)) {
          at += 1;
          continue;
        }
        const pair = (at + row) % 2 === 0 && at + 1 < part.length && !open(at + 1, row);
        if (pair) this.along(part.axis, 'brick2', part, at + 1, y, part.color);
        else this.along(part.axis, 'brick1', part, at + 0.5, y, part.color);
        at += pair ? 2 : 1;
      }
    }
    for (const rect of mergeCells(part.length, part.rows, (at, row) =>
      open(at, row) ? null : 1,
    )) {
      const from = rect.z * this.brickPlates;
      this.boxAlong(part.axis, part, rect.x, rect.w, from, rect.d * this.brickPlates);
    }
  }

  /** Fläche aus möglichst großen Platten. */
  private slab(
    x: number,
    z: number,
    y: number,
    w: number,
    d: number,
    plates: number,
    color: string,
  ): void {
    const used = new Uint8Array(w * d);
    const fits = (ix: number, iz: number, size: number): boolean => {
      if (ix + size > w || iz + size > d) return false;
      for (let dz = 0; dz < size; dz++)
        for (let dx = 0; dx < size; dx++) if (used[(iz + dz) * w + ix + dx]) return false;
      return true;
    };
    for (let iz = 0; iz < d; iz++) {
      for (let ix = 0; ix < w; ix++) {
        if (used[iz * w + ix]) continue;
        const size = fits(ix, iz, 4) ? 4 : fits(ix, iz, 2) ? 2 : 1;
        for (let dz = 0; dz < size; dz++)
          used.fill(1, (iz + dz) * w + ix, (iz + dz) * w + ix + size);
        for (let layer = 0; layer < plates; layer++) {
          const type = `plate${String(size)}`;
          this.put(type, x + ix + size / 2, y + layer, z + iz + size / 2, 0, color);
        }
      }
    }
    this.box(x, z, y, w, d, plates);
  }

  /** Satteldach aus Schrägsteinen, die Giebel darunter sind gemauert. Maße mit Überstand. */
  private gable(part: Extract<StructurePart, { part: 'gable' }>): void {
    const alongX = part.axis === 'x';
    const length = alongX ? part.w : part.d;
    const span = alongX ? part.d : part.w;
    const rows = Math.floor(span / 4);
    const turn = alongX ? 0 : QUARTER;
    // `u` läuft am First entlang, `v` quer dazu.
    const at = (u: number, v: number): [number, number] =>
      alongX ? [part.x + u, part.z + v] : [part.x + v, part.z + u];
    for (let row = 0; row < rows; row++) {
      const y = part.y + row * this.brickPlates;
      for (let u = 0; u + 2 <= length; u += 2) {
        const [x1, z1] = at(u + 1, row * 2 + 1);
        const [x2, z2] = at(u + 1, span - row * 2 - 1);
        this.put('slope', x1, y, z1, turn, part.color);
        this.put('slope', x2, y, z2, turn + Math.PI, part.color);
      }
      const inner = span - row * 4 - 4;
      if (inner > 0) {
        for (const u of [1, length - 2]) {
          const [x, z] = at(u, row * 2 + 2);
          this.wall({
            part: 'wall',
            axis: alongX ? 'z' : 'x',
            x,
            z,
            y,
            length: inner,
            rows: 1,
            color: part.wall,
            openings: [],
          });
        }
      }
      const [bx, bz] = at(0, row * 2 + 1);
      const width = span - row * 4 - 2;
      this.box(bx, bz, y, alongX ? length : width, alongX ? width : length, this.brickPlates);
    }
  }

  private column(part: Extract<StructurePart, { part: 'column' }>): void {
    const { x, z, y, rows, color, capital } = part;
    const lift = capital ? 1 : 0;
    if (capital) this.put('cap', x, y, z, 0, color);
    for (let row = 0; row < rows; row++) {
      this.put('drum', x, y + lift + row * this.brickPlates, z, 0, color);
    }
    const height = rows * this.brickPlates;
    if (capital) this.put('cap', x, y + lift + height, z, 0, color);
    this.box(x - 1, z - 1, y, 2, 2, height + lift * 2);
  }

  /** Jede Stufe ist 2 Platten hoch und 2 Einheiten tief, die Figur steigt sie ohne Sprung. */
  private stairs(part: Extract<StructurePart, { part: 'stairs' }>): void {
    for (let step = 0; step < part.steps; step++) {
      const u = part.down ? -(step * 2) - 2 : step * 2;
      for (let side = 0; side + 2 <= part.width; side += 2) {
        for (let layer = 0; layer <= step; layer++) {
          const [x, z] =
            part.axis === 'x'
              ? [part.x + u + 1, part.z + side + 1]
              : [part.x + side + 1, part.z + u + 1];
          this.put('step', x, part.y + layer * 2, z, 0, part.color);
        }
      }
      const height = (step + 1) * 2;
      if (part.axis === 'x') this.box(part.x + u, part.z, part.y, 2, part.width, height);
      else this.box(part.x, part.z + u, part.y, part.width, 2, height);
    }
  }

  /** Griffsteine an der Wand und die Kletterstrecke dazu. */
  private climb(part: Extract<StructurePart, { part: 'climb' }>): void {
    const { unit, plate } = this.config;
    const yaw = CLIMB_YAW[part.dir];
    const out = { x: Math.sin(yaw), z: Math.cos(yaw) };
    const turn = part.dir === 'n' || part.dir === 's' ? 0 : QUARTER;
    for (let y = 2; y < part.plates - 2; y += GRIP_EVERY) {
      // Versetzt, damit es wie eine Reihe von Griffen aussieht.
      const side = (y / GRIP_EVERY) % 2 < 1 ? -0.35 : 0.35;
      const x = part.x + out.x * 0.25 + out.z * side;
      const z = part.z + out.z * 0.25 - out.x * side;
      this.put('grip', x, part.y + y, z, turn, 'grip');
    }
    this.climbs.push({
      face: { x: part.x * unit, y: part.y * plate, z: part.z * unit },
      yaw,
      height: part.plates * plate,
      reach: part.reach * unit,
    });
  }

  /** Stein auf einer Linie: `at` Einheiten ab dem Anfang, quer dazu mittig in der Mauer. */
  private along(
    axis: Axis,
    type: string,
    origin: { readonly x: number; readonly z: number; readonly y: number },
    at: number,
    y: number,
    color: string,
  ): void {
    if (axis === 'x') this.put(type, origin.x + at, origin.y + y, origin.z + 0.5, 0, color);
    else this.put(type, origin.x + 0.5, origin.y + y, origin.z + at, QUARTER, color);
  }

  private boxAlong(
    axis: Axis,
    origin: { readonly x: number; readonly z: number; readonly y: number },
    from: number,
    length: number,
    y: number,
    plates: number,
  ): void {
    if (axis === 'x') this.box(origin.x + from, origin.z, origin.y + y, length, 1, plates);
    else this.box(origin.x, origin.z + from, origin.y + y, 1, length, plates);
  }

  /** x, z in Einheiten, y in Platten. */
  private put(type: string, x: number, y: number, z: number, yaw: number, color: string): void {
    const { unit, plate, types } = this.config;
    if (!(type in types)) throw new Error(`Baustein "${type}" fehlt in bricks.json`);
    this.bricks.push({
      type,
      x: x * unit,
      y: y * plate,
      z: z * unit,
      yaw,
      color: this.colors[color] ?? color,
    });
  }

  /** Quader aus Ecke und Maßen (Einheiten, Höhe in Platten). */
  private box(x: number, z: number, y: number, w: number, d: number, plates: number): void {
    const { unit, plate } = this.config;
    this.boxes.push({
      x: (x + w / 2) * unit,
      y: (y + plates / 2) * plate,
      z: (z + d / 2) * unit,
      hx: (w * unit) / 2,
      hy: (plates * plate) / 2,
      hz: (d * unit) / 2,
    });
  }
}

/** Dreht um die Hochachse (wie Three.js) und verschiebt an die Position. */
export function placeStructure(
  built: BuiltStructure,
  at: { readonly x: number; readonly y: number; readonly z: number },
  yaw: number,
): BuiltStructure {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const move = <T extends { x: number; y: number; z: number }>(item: T): T => ({
    ...item,
    x: at.x + item.x * cos + item.z * sin,
    y: at.y + item.y,
    z: at.z - item.x * sin + item.z * cos,
  });
  return {
    bricks: built.bricks.map((brick) => ({ ...move(brick), yaw: brick.yaw + yaw })),
    boxes: built.boxes.map((box) => ({ ...move(box), yaw })),
    climbs: built.climbs.map((c) => ({ ...c, face: move(c.face), yaw: c.yaw + yaw })),
  };
}
