import type { StealthConfig } from '../data/stealthData';
import type { NavPoint } from './NavGrid';

export type PatrolRules = StealthConfig['patrol'];

export interface PatrolRoute {
  /** Ein Punkt = Standposten, mehrere = Runde. */
  readonly points: readonly NavPoint[];
  /** Blickrichtung am Standposten (Gierwinkel). */
  readonly yaw: number;
}

export type PatrolOrder =
  | { readonly walk: NavPoint }
  /** Stehen und in diese Richtung schauen. */
  | { readonly lookYaw: number };

/** Ohne Fortschritt in dieser Zeit geht die Wache zum nächsten Punkt. */
const GIVE_UP_SECONDS = 4;
/** So viel näher gilt als Fortschritt (m). */
const PROGRESS = 0.2;

/** Routen und Standposten (STEALTH.md §3, Zustand `patrol`). Reine Logik. */
export class Patrol {
  private index = 0;
  private waiting = 0;
  private stuck = 0;
  private closest = Infinity;
  /** Zeit seit dem Ankommen, für das Umschauen; `null` unterwegs. */
  private standing: number | null = null;
  private yaw: number;

  constructor(
    private readonly route: PatrolRoute,
    private readonly rules: PatrolRules,
  ) {
    this.yaw = route.yaw;
  }

  /** `heading` ist die aktuelle Blickrichtung; beim Ankommen merkt die Wache sie sich. */
  update(dt: number, at: NavPoint, heading: number, arrive: number): PatrolOrder {
    const target = this.route.points[this.index];
    if (!target) return { lookYaw: this.route.yaw };
    const single = this.route.points.length === 1;

    if (this.waiting > 0) {
      this.waiting -= dt;
      const order = this.look(dt);
      if (this.waiting <= 0) this.advance();
      return order;
    }

    const distance = Math.hypot(target.x - at.x, target.z - at.z);
    if (distance > arrive) {
      this.standing = null;
      if (distance < this.closest - PROGRESS) {
        this.closest = distance;
        this.stuck = 0;
      } else this.stuck += dt;
      if (this.stuck > GIVE_UP_SECONDS && !single) this.advance();
      return { walk: target };
    }

    if (this.standing === null) this.yaw = single ? this.route.yaw : heading;
    const order = this.look(dt);
    if (!single) {
      this.waiting = this.rules.waitSeconds;
      if (this.waiting === 0) this.advance();
    }
    return order;
  }

  private advance(): void {
    this.waiting = 0;
    this.stuck = 0;
    this.closest = Infinity;
    this.index = (this.index + 1) % Math.max(1, this.route.points.length);
  }

  private look(dt: number): PatrolOrder {
    this.standing = (this.standing ?? 0) + dt;
    const swing = (this.rules.lookDegrees * Math.PI) / 180;
    const phase = (this.standing / this.rules.lookSeconds) * Math.PI * 2;
    return { lookYaw: this.yaw + swing * Math.sin(phase) };
  }
}
