import type { NavGrid, NavPoint } from './NavGrid';

const NEIGHBOURS = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, Math.SQRT2],
  [1, -1, Math.SQRT2],
  [-1, 1, Math.SQRT2],
  [-1, -1, Math.SQRT2],
] as const;

/**
 * A* auf dem Raster, danach geglättet. Liefert Wegpunkte ohne den Start. Ist das Ziel nicht
 * erreichbar, endet der Weg so nah wie möglich davor. Leer, wenn man nirgends näher herankommt.
 */
export function findPath(grid: NavGrid, from: NavPoint, to: NavPoint): NavPoint[] {
  const start = grid.node(from);
  const goal = grid.node(to);
  const goalPoint = grid.point(goal);
  const estimate = (index: number): number => {
    const p = grid.point(index);
    const dx = Math.abs(p.x - goalPoint.x) / grid.spacing;
    const dz = Math.abs(p.z - goalPoint.z) / grid.spacing;
    return Math.max(dx, dz) + (Math.SQRT2 - 1) * Math.min(dx, dz);
  };

  const cost = new Map([[start, 0]]);
  const came = new Map<number, number>();
  const closed = new Set<number>();
  const open = new Heap();
  open.push(start, estimate(start));
  let best = start;
  let bestEstimate = estimate(start);

  while (closed.size < grid.rules.maxExpansions) {
    const current = open.pop();
    if (current === undefined) break;
    if (closed.has(current)) continue;
    closed.add(current);
    const left = estimate(current);
    if (left < bestEstimate) {
      best = current;
      bestEstimate = left;
    }
    if (current === goal) break;
    for (const [dx, dz, length] of NEIGHBOURS) {
      const next = grid.step(current, dx, dz);
      if (next === null || closed.has(next)) continue;
      const total = (cost.get(current) ?? 0) + length;
      if (total >= (cost.get(next) ?? Infinity)) continue;
      cost.set(next, total);
      came.set(next, current);
      open.push(next, total + estimate(next));
    }
  }

  const nodes: number[] = [];
  for (let at: number | undefined = best; at !== undefined && at !== start; at = came.get(at)) {
    nodes.push(at);
  }
  const points = nodes.reverse().map((node) => grid.point(node));
  if (best === goal && points.length > 0 && grid.free(goal)) points[points.length - 1] = to;
  return smooth(grid, from, points);
}

/** Überspringt Wegpunkte, solange der gerade Weg frei ist. */
function smooth(grid: NavGrid, from: NavPoint, points: readonly NavPoint[]): NavPoint[] {
  const result: NavPoint[] = [];
  let anchor = from;
  for (let i = 0; i < points.length; i++) {
    const next = points[i + 1];
    const point = points[i];
    if (!point) continue;
    if (next && grid.straight(anchor, next)) continue;
    result.push(point);
    anchor = point;
  }
  return result;
}

/** Binärer Haufen nach Priorität. */
class Heap {
  private readonly items: Array<{ readonly node: number; readonly priority: number }> = [];

  push(node: number, priority: number): void {
    const items = this.items;
    items.push({ node, priority });
    let i = items.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (!this.less(i, parent)) break;
      this.swap(i, parent);
      i = parent;
    }
  }

  pop(): number | undefined {
    const items = this.items;
    const first = items[0];
    const last = items.pop();
    if (!first || !last) return undefined;
    if (items.length > 0) {
      items[0] = last;
      let i = 0;
      for (;;) {
        let small = 2 * i + 1;
        if (small >= items.length) break;
        if (small + 1 < items.length && this.less(small + 1, small)) small += 1;
        if (!this.less(small, i)) break;
        this.swap(i, small);
        i = small;
      }
    }
    return first.node;
  }

  private less(a: number, b: number): boolean {
    return (this.items[a]?.priority ?? 0) < (this.items[b]?.priority ?? 0);
  }

  private swap(a: number, b: number): void {
    const x = this.items[a];
    const y = this.items[b];
    if (!x || !y) return;
    this.items[a] = y;
    this.items[b] = x;
  }
}
