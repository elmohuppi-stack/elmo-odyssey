import RAPIER, { type Collider } from '@dimforge/rapier3d-compat';
import type { Vec3 } from '../core/math';
import { IGNORE_BARRIERS, type PhysicsWorld } from './PhysicsWorld';

/**
 * Wandkollision der Kamera: eine Kugel wird vom Blickpunkt zur Wunschposition geschickt.
 * Liefert die Entfernung bis zum ersten Hindernis, ohne die Figur selbst.
 */
export class CameraCollision {
  private readonly ball: RAPIER.Ball;

  constructor(
    private readonly physics: PhysicsWorld,
    radius: number,
    private readonly ignore: Collider,
  ) {
    this.ball = new RAPIER.Ball(radius);
  }

  /**
   * Entfernung von `origin` entlang `dir` bis zum ersten Hindernis, höchstens `maxDistance`.
   * `Infinity`, wenn nichts im Weg ist. `dir` ist ein Einheitsvektor.
   */
  clearance(origin: Vec3, dir: Vec3, maxDistance: number): number {
    const velocity = { x: dir.x * maxDistance, y: dir.y * maxDistance, z: dir.z * maxDistance };
    const hit = this.physics.world.castShape(
      origin,
      { x: 0, y: 0, z: 0, w: 1 },
      velocity,
      this.ball,
      0,
      1,
      true,
      undefined,
      IGNORE_BARRIERS,
      this.ignore,
    );
    if (!hit) return Infinity;
    return hit.time_of_impact * maxDistance;
  }
}
