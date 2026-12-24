import * as THREE from 'three';
import { hash2 } from '../core/Random';
import type { IslandConfig } from '../data/worldSchemas';
import type { Terrain } from '../world/Terrain';

/** Breite der gebrochenen Kante und Abdunklung nach unten: reine Darstellung. */
const BEVEL = 0.06;
const SIDES = [
  { dx: 1, dz: 0 },
  { dx: -1, dz: 0 },
  { dx: 0, dz: 1 },
  { dx: 0, dz: -1 },
] as const;

type Triple = readonly [number, number, number];

/**
 * Sichtbares Gelände eines Chunks als ein Mesh mit Vertexfarben (WORLD_KIT.md §7).
 * `detailed` bricht die Kanten der Kacheln, die einfache Form ist für die Ferne.
 */
export function buildTerrainGeometry(
  terrain: Terrain,
  surfaces: IslandConfig['surfaces'],
  cx: number,
  cz: number,
  detailed: boolean,
): THREE.BufferGeometry {
  const { chunkCells, cell, seed, rockFrom } = terrain.config;
  const faces = new FaceBuffer();
  const palette = new Palette(surfaces);
  const bevel = detailed ? BEVEL : 0;
  const half = cell / 2;
  for (let iz = cz * chunkCells; iz < (cz + 1) * chunkCells; iz++) {
    for (let ix = cx * chunkCells; ix < (cx + 1) * chunkCells; ix++) {
      const level = terrain.level(ix, iz);
      const y = level * terrain.plate;
      const x = terrain.toWorld(ix);
      const z = terrain.toWorld(iz);
      const { top, side } = palette.pick(terrain.surface(ix, iz), hash2(seed, ix, iz));
      const inner = half - bevel;
      faces.quad(
        [x - inner, y, z + inner],
        [x + inner, y, z + inner],
        [x + inner, y, z - inner],
        [x - inner, y, z - inner],
        top,
      );
      for (const { dx, dz } of SIDES) {
        // Punkte einer Kante: `a` und `b` gegen den Uhrzeigersinn von oben gesehen.
        const edge = (inset: number, end: number, height: number): Triple => {
          const out = half - inset;
          const along = (half - inset) * end;
          return [x + dx * out + dz * along, height, z + dz * out - dx * along];
        };
        if (detailed) {
          faces.quad(
            edge(0, -1, y - bevel),
            edge(0, 1, y - bevel),
            edge(bevel, 1, y),
            edge(bevel, -1, y),
            top,
          );
        }
        const drop = level - terrain.level(ix + dx, iz + dz);
        if (drop <= 0) continue;
        const bottom = y - drop * terrain.plate - bevel;
        faces.quad(
          edge(0, -1, bottom),
          edge(0, 1, bottom),
          edge(0, 1, y - bevel),
          edge(0, -1, y - bevel),
          drop >= rockFrom ? palette.rockSide : drop > 2 ? side : top,
        );
      }
    }
  }
  return faces.build();
}

class Palette {
  readonly rockSide: THREE.Color;
  private readonly tops: Record<string, THREE.Color[]> = {};
  private readonly sides: Record<string, THREE.Color> = {};

  constructor(surfaces: IslandConfig['surfaces']) {
    for (const [name, look] of Object.entries(surfaces)) {
      this.tops[name] = look.top.map((color) => new THREE.Color(color));
      this.sides[name] = new THREE.Color(look.side);
    }
    this.rockSide = new THREE.Color(surfaces.rock.side);
  }

  pick(surface: string, random: number): { top: THREE.Color; side: THREE.Color } {
    const tops = this.tops[surface] ?? [];
    const top = tops[Math.floor(random * tops.length)];
    const side = this.sides[surface];
    if (!top || !side) throw new Error(`Farben für Oberfläche "${surface}" fehlen`);
    return { top, side };
  }
}

/** Sammelt Vierecke mit eigener Normale und Farbe. */
class FaceBuffer {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colors: number[] = [];
  private readonly indices: number[] = [];

  quad(a: Triple, b: Triple, c: Triple, d: Triple, color: THREE.Color): void {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = d[0] - a[0];
    const vy = d[1] - a[1];
    const vz = d[2] - a[2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const length = Math.hypot(nx, ny, nz) || 1;
    const first = this.positions.length / 3;
    for (const point of [a, b, c, d]) {
      this.positions.push(...point);
      this.normals.push(nx / length, ny / length, nz / length);
      this.colors.push(color.r, color.g, color.b);
    }
    this.indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }

  build(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.indices);
    return geometry;
  }
}
