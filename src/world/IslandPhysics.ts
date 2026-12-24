import type { Collider } from '@dimforge/rapier3d-compat';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import { ChunkRing, type ChunkRef } from './ChunkGrid';
import type { IslandLayout } from './IslandLayout';
import { chunkBoxes, type SolidBox } from './TerrainBoxes';

/** Kollision der Insel, nur für die Chunks um den Spieler (WORLD_KIT.md §7). */
export class IslandPhysics {
  private readonly ring: ChunkRing;
  private readonly colliders = new Map<number, Collider[]>();
  /** Wände am Kartenrand, immer da. */
  private readonly bounds: Collider[];

  constructor(
    private readonly physics: PhysicsWorld,
    private readonly layout: IslandLayout,
  ) {
    this.ring = new ChunkRing(layout.terrain, layout.island.streaming.physics);
    this.bounds = mapWalls(layout.terrain.half).map((box) => physics.createSolid(box, 'bounds'));
  }

  /** Baut höchstens einen Chunk auf. Wahr, wenn einer dazukam. */
  update(x: number, z: number): boolean {
    const { load, unload } = this.ring.update(x, z);
    for (const chunk of unload) this.remove(chunk.key);
    if (load) this.add(load);
    return load !== null;
  }

  /** Lädt sofort alle Chunks um einen Punkt (Start, Neustart). */
  settle(x: number, z: number): void {
    let more = true;
    while (more) more = this.update(x, z);
    this.physics.step();
  }

  dispose(): void {
    for (const key of [...this.colliders.keys()]) this.remove(key);
    for (const wall of this.bounds) this.physics.removeSolid(wall);
  }

  private add(chunk: ChunkRef): void {
    const { ground, barrier } = chunkBoxes(this.layout.terrain, chunk.cx, chunk.cz);
    this.colliders.set(chunk.key, [
      ...ground.map((box) => this.physics.createSolid(box)),
      ...this.layout.content(chunk.key).boxes.map((box) => this.physics.createSolid(box)),
      ...barrier.map((box) => this.physics.createSolid(box, 'water')),
    ]);
  }

  private remove(key: number): void {
    for (const collider of this.colliders.get(key) ?? []) this.physics.removeSolid(collider);
    this.colliders.delete(key);
  }
}

/** Vier Wände knapp innerhalb der Kartenkante. */
function mapWalls(half: number): SolidBox[] {
  const at = half - 2;
  const wall = (x: number, z: number, hx: number, hz: number): SolidBox => ({
    x,
    y: 0,
    z,
    hx,
    hy: 60,
    hz,
  });
  return [wall(at, 0, 1, half), wall(-at, 0, 1, half), wall(0, at, half, 1), wall(0, -at, half, 1)];
}
