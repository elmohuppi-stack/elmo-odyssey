import type { StealthConfig } from '../data/stealthData';
import type { SolidBox } from '../world/TerrainBoxes';

/** Was das Raster vom Gelände wissen muss (`world/Terrain.ts` erfüllt das). */
export interface NavTerrain {
  readonly cells: number;
  readonly half: number;
  readonly plate: number;
  readonly config: { readonly cell: number };
  level(ix: number, iz: number): number;
  blocked(ix: number, iz: number): boolean;
}

export type NavRules = StealthConfig['nav'];

export interface NavPoint {
  readonly x: number;
  readonly z: number;
}

/** Spielraum, damit eine Stufe genau an der Grenze noch als Boden zählt (m). */
const EPSILON = 0.01;

/**
 * Begehbarkeit als Raster (STEALTH.md §10). Reine Logik. Jeder Knoten hat eine Höhe; feste Quader
 * auf Körperhöhe sperren ihn, Zerbrechliches nur, solange es steht.
 */
export class NavGrid {
  /** Knoten je Richtung. */
  readonly size: number;
  readonly spacing: number;
  private readonly levels: Int16Array;
  private readonly solid: Uint8Array;
  private readonly soft: Uint16Array;
  private readonly blockers = new Map<number, number[]>();

  constructor(
    private readonly terrain: NavTerrain,
    boxes: readonly SolidBox[],
    readonly rules: NavRules,
  ) {
    this.size = terrain.cells * rules.nodesPerCell;
    this.spacing = terrain.config.cell / rules.nodesPerCell;
    this.levels = new Int16Array(this.size * this.size);
    this.solid = new Uint8Array(this.size * this.size);
    this.soft = new Uint16Array(this.size * this.size);
    for (let z = 0; z < this.size; z++) {
      const iz = Math.floor(z / rules.nodesPerCell);
      for (let x = 0; x < this.size; x++) {
        const ix = Math.floor(x / rules.nodesPerCell);
        const index = z * this.size + x;
        this.levels[index] = terrain.level(ix, iz);
        this.solid[index] = terrain.blocked(ix, iz) ? 1 : 0;
      }
    }
    for (const box of boxes) for (const i of this.covered(box)) this.solid[i] = 1;
  }

  /** Sperrt die Knoten unter einem zerbrechlichen Ding. */
  addBlocker(id: number, box: SolidBox): void {
    if (this.blockers.has(id)) return;
    const nodes = this.covered(box);
    this.blockers.set(id, nodes);
    for (const i of nodes) this.soft[i] = (this.soft[i] ?? 0) + 1;
  }

  removeBlocker(id: number): void {
    for (const i of this.blockers.get(id) ?? []) this.soft[i] = (this.soft[i] ?? 1) - 1;
    this.blockers.delete(id);
  }

  /** Knoten zu einer Weltkoordinate, am Rand begrenzt. */
  node(point: NavPoint): number {
    return this.axis(point.z) * this.size + this.axis(point.x);
  }

  point(index: number): NavPoint {
    const at = (i: number): number => (i + 0.5) * this.spacing - this.terrain.half;
    return { x: at(index % this.size), z: at(Math.floor(index / this.size)) };
  }

  free(index: number): boolean {
    return this.solid[index] === 0 && this.soft[index] === 0;
  }

  /** Schritt zwischen Nachbarknoten: frei, nicht zu hoch, nicht zu tief, keine Ecke geschnitten. */
  step(from: number, dx: number, dz: number): number | null {
    const x = (from % this.size) + dx;
    const z = Math.floor(from / this.size) + dz;
    if (x < 0 || z < 0 || x >= this.size || z >= this.size) return null;
    const to = z * this.size + x;
    if (!this.free(to)) return null;
    const rise = (this.levels[to] ?? 0) - (this.levels[from] ?? 0);
    if (rise > this.rules.maxStepPlates || -rise > this.rules.maxDropPlates) return null;
    if (
      dx !== 0 &&
      dz !== 0 &&
      (this.step(from, dx, 0) === null || this.step(from, 0, dz) === null)
    )
      return null;
    return to;
  }

  /** Kann man geradeaus von hier nach dort gehen? */
  straight(from: NavPoint, to: NavPoint): boolean {
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    const samples = Math.ceil(length / (this.spacing / 4));
    let current = this.node(from);
    for (let i = 1; i <= samples; i++) {
      const t = i / samples;
      const next = this.node({
        x: from.x + (to.x - from.x) * t,
        z: from.z + (to.z - from.z) * t,
      });
      if (next === current) continue;
      const dx = (next % this.size) - (current % this.size);
      const dz = Math.floor(next / this.size) - Math.floor(current / this.size);
      if (this.step(current, dx, dz) === null) return false;
      current = next;
    }
    return true;
  }

  private axis(value: number): number {
    const index = Math.floor((value + this.terrain.half) / this.spacing);
    return Math.min(this.size - 1, Math.max(0, index));
  }

  /** Knoten, deren Mitte ein Quader auf Körperhöhe (um den Radius vergrößert) überdeckt. */
  private covered(box: SolidBox): number[] {
    const { agentRadius, headroom, maxStepPlates } = this.rules;
    const reach = Math.hypot(box.hx, box.hz) + agentRadius;
    const cos = Math.cos(box.yaw ?? 0);
    const sin = Math.sin(box.yaw ?? 0);
    const nodes: number[] = [];
    for (let z = this.axis(box.z - reach); z <= this.axis(box.z + reach); z++) {
      for (let x = this.axis(box.x - reach); x <= this.axis(box.x + reach); x++) {
        const index = z * this.size + x;
        const ground = (this.levels[index] ?? 0) * this.terrain.plate;
        if (box.y + box.hy < ground + maxStepPlates * this.terrain.plate + EPSILON) continue;
        if (box.y - box.hy > ground + headroom) continue;
        const at = this.point(index);
        const dx = at.x - box.x;
        const dz = at.z - box.z;
        if (
          Math.abs(dx * cos - dz * sin) < box.hx + agentRadius &&
          Math.abs(dx * sin + dz * cos) < box.hz + agentRadius
        ) {
          nodes.push(index);
        }
      }
    }
    return nodes;
  }
}
