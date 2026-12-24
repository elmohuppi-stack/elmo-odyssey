import type { Terrain } from './Terrain';

export interface ChunkRef {
  readonly key: number;
  readonly cx: number;
  readonly cz: number;
}

/**
 * Verfolgt, welche Chunks in einem Radius um den Spieler geladen sein sollen (WORLD_KIT.md §7).
 * Entladen wird erst einen Chunk später, damit an der Grenze nichts flackert.
 */
export class ChunkRing {
  private readonly loaded = new Map<number, ChunkRef>();

  constructor(
    private readonly terrain: Terrain,
    private readonly radius: number,
  ) {}

  get chunks(): readonly ChunkRef[] {
    return [...this.loaded.values()];
  }

  /** Nächster fehlender Chunk (gilt danach als geladen) und alle zu entladenden. */
  update(x: number, z: number): { load: ChunkRef | null; unload: ChunkRef[] } {
    const { chunks, chunkCells } = this.terrain.config;
    const px = Math.floor(this.terrain.toCell(x) / chunkCells);
    const pz = Math.floor(this.terrain.toCell(z) / chunkCells);
    const away = (c: ChunkRef): number => Math.max(Math.abs(c.cx - px), Math.abs(c.cz - pz));

    const unload = this.chunks.filter((c) => away(c) > this.radius + 1);
    for (const chunk of unload) this.loaded.delete(chunk.key);

    let next: ChunkRef | null = null;
    for (
      let cz = Math.max(0, pz - this.radius);
      cz <= Math.min(chunks - 1, pz + this.radius);
      cz++
    ) {
      for (
        let cx = Math.max(0, px - this.radius);
        cx <= Math.min(chunks - 1, px + this.radius);
        cx++
      ) {
        const chunk = { key: cz * chunks + cx, cx, cz };
        if (this.loaded.has(chunk.key)) continue;
        if (next === null || away(chunk) < away(next)) next = chunk;
      }
    }
    if (next) this.loaded.set(next.key, next);
    return { load: next, unload };
  }
}
