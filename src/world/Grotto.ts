import { hash2, randomRange, seededRandom } from '../core/Random';
import type { GrottoConfig } from '../data/grottoData';
import { mergeCells, type SolidBox } from './TerrainBoxes';

export interface ColoredBox extends SolidBox {
  readonly color: string;
}

export interface GrottoPlan {
  /** Woran man anstößt. */
  readonly solids: readonly SolidBox[];
  /** Was man sieht. */
  readonly pieces: readonly ColoredBox[];
}

/** So weit reicht „drinnen“ über die Decke hinaus. */
const MARGIN = 4;

/** Ob eine Höhe zur Grotte gehört. Die Insel liegt weit darüber. */
export function isInGrotto(config: GrottoConfig, y: number): boolean {
  return y < config.origin.y + config.height + MARGIN;
}

/** Baut die Grotte aus ihren Räumen: Boden, Wände ringsum, Decke, Steinrund und Tropfsteine. */
export function planGrotto(config: GrottoConfig): GrottoPlan {
  const { origin, cell, height, rooms, colors, seed } = config;
  const x0 = Math.min(...rooms.map(([x]) => x)) - 1;
  const z0 = Math.min(...rooms.map(([, z]) => z)) - 1;
  const width = Math.max(...rooms.map(([x, , w]) => x + w)) + 1 - x0;
  const depth = Math.max(...rooms.map(([, z, , d]) => z + d)) + 1 - z0;
  const floor = (ix: number, iz: number): boolean =>
    rooms.some(
      ([x, z, w, d]) => ix + x0 >= x && ix + x0 < x + w && iz + z0 >= z && iz + z0 < z + d,
    );
  const wall = (ix: number, iz: number): boolean => {
    if (floor(ix, iz)) return false;
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) if (floor(ix + dx, iz + dz)) return true;
    return false;
  };
  const box = (
    ix: number,
    iz: number,
    w: number,
    d: number,
    from: number,
    to: number,
  ): SolidBox => ({
    x: origin.x + (x0 + ix + w / 2) * cell,
    y: origin.y + (from + to) / 2,
    z: origin.z + (z0 + iz + d / 2) * cell,
    hx: (w * cell) / 2,
    hy: (to - from) / 2,
    hz: (d * cell) / 2,
  });
  const solids: SolidBox[] = [
    ...mergeCells(width, depth, (ix, iz) => (floor(ix, iz) ? 1 : null)).map((r) =>
      box(r.x, r.z, r.w, r.d, -1, 0),
    ),
    ...mergeCells(width, depth, (ix, iz) => (wall(ix, iz) ? 1 : null)).map((r) =>
      box(r.x, r.z, r.w, r.d, -1, height),
    ),
    box(0, 0, width, depth, height, height + 1),
  ];

  const pick = (list: readonly string[], ix: number, iz: number, salt: number): string =>
    list[Math.floor(hash2(seed + salt, ix, iz) * list.length)] ?? '#666666';
  const pieces: ColoredBox[] = [];
  for (let iz = 0; iz < depth; iz++) {
    for (let ix = 0; ix < width; ix++) {
      if (floor(ix, iz)) {
        // Leicht versetzte Fliesen, damit der Boden nicht glatt wirkt.
        const top = -hash2(seed, ix, iz) * 0.05;
        pieces.push({ ...box(ix, iz, 1, 1, -0.3, top), color: pick(colors.floor, ix, iz, 1) });
      } else if (wall(ix, iz)) {
        const whole = box(ix, iz, 1, 1, 0, height);
        pieces.push({ ...whole, color: pick(colors.wall, ix, iz, 2) });
        // Vorsprung am Fuß: rein optisch, ragt kaum in den Raum.
        const size = 0.3 + hash2(seed + 3, ix, iz) * 0.35;
        pieces.push({
          x: whole.x,
          y: origin.y + size,
          z: whole.z,
          hx: cell / 2 + 0.25,
          hy: size,
          hz: cell / 2 + 0.25,
          color: pick(colors.wall, ix, iz, 4),
        });
      }
    }
  }
  pieces.push({ ...box(0, 0, width, depth, height, height + 0.4), color: colors.ceiling });
  const dais = daisBoxes(config);
  solids.push(...dais);
  pieces.push(...dais.map((b) => ({ ...b, color: colors.dais })));
  pieces.push(...stalactites(config, { x0, z0, width, depth }, floor));
  return { solids, pieces };
}

/** Zwei gekreuzte Quader ergeben ein Achteck, flach genug zum Hinaufgehen. */
function daisBoxes({ dais, origin }: GrottoConfig): SolidBox[] {
  const half = dais.radius * 0.92;
  return [0, Math.PI / 4].map((yaw, i) => ({
    x: dais.x,
    y: origin.y + dais.height / 2 - i * 0.005,
    z: dais.z,
    hx: half,
    hy: dais.height / 2,
    hz: half,
    yaw,
  }));
}

/** Zapfen an der Decke, gestaffelt aus zwei Quadern. */
function stalactites(
  config: GrottoConfig,
  grid: { x0: number; z0: number; width: number; depth: number },
  floor: (ix: number, iz: number) => boolean,
): ColoredBox[] {
  const { origin, cell, height, colors, stalactites, seed } = config;
  const random = seededRandom(seed);
  const pieces: ColoredBox[] = [];
  for (let i = 0; i < stalactites * 4 && pieces.length < stalactites * 2; i++) {
    const ix = Math.floor(random() * grid.width);
    const iz = Math.floor(random() * grid.depth);
    if (!floor(ix, iz)) continue;
    const x = origin.x + (grid.x0 + ix + random()) * cell;
    const z = origin.z + (grid.z0 + iz + random()) * cell;
    const length = randomRange(random, 0.3, 1.1);
    const color = colors.wall[0] ?? colors.ceiling;
    const part = (from: number, size: number, half: number): ColoredBox => ({
      x,
      y: origin.y + height - from - size / 2,
      z,
      hx: half,
      hy: size / 2,
      hz: half,
      yaw: random() * Math.PI,
      color,
    });
    pieces.push(part(0, length * 0.6, 0.28), part(length * 0.6, length * 0.4, 0.14));
  }
  return pieces;
}
