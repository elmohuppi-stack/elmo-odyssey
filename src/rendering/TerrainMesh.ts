import * as THREE from 'three';
import type { Terrain } from '../world/Terrain';
import type { GroundColor } from './GroundColor';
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
  colors: GroundColor,
  edgeLook: { readonly bevel: number; readonly seam: number; readonly stepSoftness: number },
  cx: number,
  cz: number,
  detailed: boolean,
): THREE.BufferGeometry {
  const { chunkCells, cell, rockFrom } = terrain.config;
  const faces = new FaceBuffer();
  const rockSide = colors.side('rock');
  const top = new THREE.Color();
  const seamed = new THREE.Color();
  const bevel = detailed ? edgeLook.bevel : 0;
  const half = cell / 2;
  for (let iz = cz * chunkCells; iz < (cz + 1) * chunkCells; iz++) {
    for (let ix = cx * chunkCells; ix < (cx + 1) * chunkCells; ix++) {
      const level = terrain.level(ix, iz);
      const y = level * terrain.plate;
      const x = terrain.toWorld(ix);
      const z = terrain.toWorld(iz);
      const surface = terrain.surface(ix, iz);
      colors.top(surface, x, z, top);
      seamed.copy(top).multiplyScalar(edgeLook.seam);
      const side = colors.side(surface);
      const inner = half - bevel;
      faces.quad(
        [x - inner, y, z + inner],
        [x + inner, y, z + inner],
        [x + inner, y, z - inner],
        [x - inner, y, z - inner],
        top,
      );
      // Gebrochene Seiten; wo nur eine von zwei Nachbarseiten gebrochen ist, bliebe an der Ecke ein Loch.
      const broken = SIDES.map(({ dx, dz }) => detailed && level > terrain.level(ix + dx, iz + dz));
      for (const [i, { dx, dz }] of SIDES.entries()) {
        // Punkte einer Kante: `a` und `b` gegen den Uhrzeigersinn von oben gesehen.
        const edge = (inset: number, end: number, height: number): Triple => {
          const out = half - inset;
          const along = (half - inset) * end;
          return [x + dx * out + dz * along, height, z + dz * out - dx * along];
        };
        const drop = level - terrain.level(ix + dx, iz + dz);
        // Nur an Stufen abwärts ist die Kante gebrochen, sonst bleibt eine flache, zarte Fuge.
        if (detailed) {
          const rim = drop > 0 ? y - bevel : y;
          faces.quad(
            edge(0, -1, rim),
            edge(0, 1, rim),
            edge(bevel, 1, y),
            edge(bevel, -1, y),
            drop > 0 ? top : seamed,
          );
          // Flickdreiecke an den Ecken zu gebrochenen Nachbarseiten.
          if (drop <= 0) {
            for (const end of [-1, 1] as const) {
              const corner = edge(0, end, y);
              const other = SIDES.findIndex((s, j) => {
                const [cx0, , cz0] = corner;
                return j !== i && s.dx * (cx0 - x) + s.dz * (cz0 - z) > half - 1e-6;
              });
              if (!broken[other]) continue;
              const inner = edge(bevel, end, y);
              const low = edge(0, end, y - bevel);
              // Beide Wickelrichtungen, nach oben beleuchtet.
              faces.quad(inner, corner, low, low, top, 3);
              faces.quad(inner, low, corner, corner, top, 3);
            }
          }
        }
        if (drop <= 0) continue;
        const bottom = y - drop * terrain.plate - bevel;
        faces.quad(
          edge(0, -1, bottom),
          edge(0, 1, bottom),
          edge(0, 1, y - bevel),
          edge(0, -1, y - bevel),
          drop >= rockFrom ? rockSide : drop > 2 ? side : top,
          // Kleine Stufen werden fast wie die Oberseite beleuchtet, sonst streift die Ferne.
          drop > 2 ? 0 : edgeLook.stepSoftness,
        );
      }
    }
  }
  return faces.build();
}

/** Sammelt Vierecke mit eigener Normale und Farbe. */
class FaceBuffer {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colors: number[] = [];
  private readonly indices: number[] = [];

  /** `soften` neigt die Normale nach oben. */
  quad(a: Triple, b: Triple, c: Triple, d: Triple, color: THREE.Color, soften = 0): void {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = d[0] - a[0];
    const vy = d[1] - a[1];
    const vz = d[2] - a[2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const flat = Math.hypot(nx, ny, nz) || 1;
    const up = ny / flat + soften;
    const length = Math.hypot(nx / flat, up, nz / flat) || 1;
    const first = this.positions.length / 3;
    for (const point of [a, b, c, d]) {
      this.positions.push(...point);
      this.normals.push(nx / flat / length, up / length, nz / flat / length);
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
