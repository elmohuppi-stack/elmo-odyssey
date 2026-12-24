import type { NavGrid, NavPoint } from '../ai/NavGrid';
import { Navigator, type Heading } from '../ai/Navigator';
import { Patrol, type PatrolRoute } from '../ai/Patrol';
import type { StealthConfig } from '../data/stealthData';

/** Wege und Patrouillen der Insel. */
export interface Navigation {
  readonly grid: NavGrid;
  readonly patrol: StealthConfig['patrol'];
  /** Wahrnehmung der Wachen. Fehlt sie, erkennen Gegner nach Abstand. */
  readonly stealth?: StealthConfig;
}

/** Gehen mit Tempo in eine Richtung, oder stehen und in eine Richtung schauen. */
export type Stroll =
  { readonly x: number; readonly z: number; readonly speed: number } | { readonly lookYaw: number };

/** Wohin ein Gegner geht: Route ohne Gegner in Sicht, Weg zum Spieler im Kampf. */
export class EnemyRoute {
  private readonly navigator: Navigator;
  private readonly patrol: Patrol;

  constructor(
    private readonly nav: Navigation,
    route: PatrolRoute,
  ) {
    this.navigator = new Navigator(nav.grid);
    this.patrol = new Patrol(route, nav.patrol);
  }

  get waypoints(): readonly NavPoint[] {
    return this.navigator.waypoints;
  }

  chase(dt: number, from: NavPoint, to: NavPoint): Heading | null {
    return this.navigator.heading(dt, from, to);
  }

  stroll(dt: number, at: NavPoint, facing: number): Stroll | null {
    const order = this.patrol.update(dt, at, facing, this.nav.grid.rules.waypointRadius);
    if ('lookYaw' in order) return order;
    const heading = this.navigator.heading(dt, at, order.walk);
    return heading && { x: heading.x, z: heading.z, speed: this.nav.patrol.speed };
  }
}
