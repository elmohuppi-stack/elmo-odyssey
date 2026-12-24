import type { Vec3 } from '../core/math';
import type { CharacterBody } from '../physics/CharacterBody';

const KNOCKBACK_DECAY = 8;

export interface Steering {
  readonly avoidSeconds: number;
  readonly avoidAngleDeg: number;
}

/** Bewegt den Körper eines Gegners: Schwerkraft, Rückstoß und kurzes seitliches Ausweichen. */
export class EnemyMovement {
  private knockback = { x: 0, z: 0 };
  private verticalVelocity = 0;
  private avoidLeft = 0;

  constructor(
    private readonly body: CharacterBody,
    private readonly steering: Steering,
    /** Seite der Umgehung (1 oder −1), bleibt pro Gegner gleich. */
    private readonly avoidSign: 1 | -1,
  ) {}

  /** Schiebt zurück. `speed` in m/s, klingt schnell ab. */
  pushBack(dirX: number, dirZ: number, speed: number): void {
    this.knockback = { x: dirX * speed, z: dirZ * speed };
  }

  /** Umgehung: kurz seitlich ausweichen, solange ein Hindernis den Weg blockiert. */
  avoid(dt: number, vx: number, vz: number): { x: number; z: number } {
    if (this.avoidLeft <= 0) return { x: vx, z: vz };
    this.avoidLeft = Math.max(0, this.avoidLeft - dt);
    const angle = (this.avoidSign * this.steering.avoidAngleDeg * Math.PI) / 180;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    return { x: vx * cos - vz * sin, z: vx * sin + vz * cos };
  }

  /** `dodges`: bei Blockade seitlich ausweichen. Liefert die neue Mitte. */
  apply(dt: number, v: { x: number; z: number }, gravity: number, dodges: boolean): Vec3 {
    const decay = Math.exp(-KNOCKBACK_DECAY * dt);
    this.knockback = { x: this.knockback.x * decay, z: this.knockback.z * decay };
    this.verticalVelocity =
      this.body.grounded && this.verticalVelocity <= 0 ? 0 : this.verticalVelocity - gravity * dt;
    const applied = this.body.move({
      x: (v.x + this.knockback.x) * dt,
      y: this.verticalVelocity * dt,
      z: (v.z + this.knockback.z) * dt,
    });
    const wanted = Math.hypot(v.x, v.z) * dt;
    const blocked = wanted > 1e-6 && Math.hypot(applied.x, applied.z) < wanted * 0.5;
    if (blocked && this.avoidLeft <= 0 && dodges) this.avoidLeft = this.steering.avoidSeconds;
    if (this.body.grounded && this.verticalVelocity < 0) this.verticalVelocity = 0;
    return this.body.center;
  }
}
