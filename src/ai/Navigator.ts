import type { NavGrid, NavPoint } from './NavGrid';
import { findPath } from './PathFinder';

export interface Heading {
  /** Einheitsrichtung zum nächsten Wegpunkt. */
  readonly x: number;
  readonly z: number;
  /** Das Ziel liegt geradeaus, ohne Hindernis. */
  readonly direct: boolean;
}

/** Der Weg eines Gegners zu seinem Ziel. Sucht höchstens alle `replanSeconds` neu. */
export class Navigator {
  private path: NavPoint[] = [];
  private wait = 0;

  constructor(private readonly grid: NavGrid) {}

  /** Restlicher Weg, für die Debug-Anzeige. */
  get waypoints(): readonly NavPoint[] {
    return this.path;
  }

  /** `null`, wenn man dem Ziel nicht näher kommt. */
  heading(dt: number, from: NavPoint, to: NavPoint): Heading | null {
    this.wait = Math.max(0, this.wait - dt);
    if (this.grid.straight(from, to)) {
      this.path = [to];
      this.wait = 0;
      return unit(from, to, true);
    }
    if (this.wait === 0) {
      this.path = findPath(this.grid, from, to);
      this.wait = this.grid.rules.replanSeconds;
    }
    const near = this.grid.rules.waypointRadius;
    let next = this.path[0];
    while (next && Math.hypot(next.x - from.x, next.z - from.z) < near) {
      this.path.shift();
      next = this.path[0];
    }
    return next ? unit(from, next, false) : null;
  }

  clear(): void {
    this.path = [];
    this.wait = 0;
  }
}

function unit(from: NavPoint, to: NavPoint, direct: boolean): Heading | null {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const length = Math.hypot(dx, dz);
  return length < 1e-6 ? null : { x: dx / length, z: dz / length, direct };
}
