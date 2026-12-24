import type { NavPoint } from '../ai/NavGrid';
import type { Sentry } from '../ai/Sentry';
import type { Vec3 } from '../core/math';
import type { EnemyRoute } from './EnemyRoute';

export interface WatchOrder {
  /** Wunschgeschwindigkeit; 0 = stehen. */
  readonly x: number;
  readonly z: number;
  readonly speed: number;
  /** Blickrichtung oder `null`: so lassen. */
  readonly yaw: number | null;
}

const STAND = { x: 0, z: 0, speed: 0 };

/** Was eine Wache außerhalb des Kampfs tut: Runde gehen, hinschauen, suchen, zurückkehren. */
export function watch(
  dt: number,
  sentry: Sentry | null,
  route: EnemyRoute,
  at: Vec3,
  facing: number,
): WatchOrder {
  const state = sentry?.awareness.state ?? 'patrol';
  if (state === 'patrol') {
    const order = route.stroll(dt, at, facing);
    if (!order) return { ...STAND, yaw: null };
    if ('lookYaw' in order) return { ...STAND, yaw: order.lookYaw };
    return walk(order, order.speed);
  }
  const goal = sentry?.awareness.goal;
  if (goal) {
    const heading = route.chase(dt, at, goal);
    if (heading) return walk(heading, sentry.rules.awareness.searchSpeed);
  }
  // Stehen: beim Verdacht zum Reiz schauen, beim Suchen umherschauen.
  if (state === 'search') return { ...STAND, yaw: facing + 1 };
  const known = sentry?.awareness.lastKnown;
  return { ...STAND, yaw: known ? yawTo(at, known) : null };
}

export function yawTo(from: NavPoint, to: NavPoint): number {
  return Math.atan2(-(to.x - from.x), -(to.z - from.z));
}

function walk(direction: NavPoint, speed: number): WatchOrder {
  return {
    x: direction.x * speed,
    z: direction.z * speed,
    speed,
    yaw: Math.atan2(-direction.x, -direction.z),
  };
}
