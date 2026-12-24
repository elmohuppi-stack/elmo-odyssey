import RAPIER, {
  type Collider,
  type KinematicCharacterController,
  type RigidBody,
  type World,
} from '@dimforge/rapier3d-compat';
import { DEG_TO_RAD, type Vec3 } from '../core/math';
import type { PlayerConfig } from '../data/schemas';
import { PASS_WATER, type PhysicsWorld } from './PhysicsWorld';

/** Geht mehr als dieser Anteil der gewünschten Bewegung verloren, gilt die Figur als blockiert. */
const BLOCKED_SHARE = 0.3;

export interface CharacterBodyOptions {
  readonly halfHeight: number;
  readonly radius: number;
  readonly spawn: Vec3;
  readonly controller: PlayerConfig['controller'];
  /** Kommt durch die Sperren über tiefem Wasser. */
  readonly swims?: boolean;
}

/**
 * Körper der Figur: kinematische Capsule mit Rapier-Character-Controller.
 * Die Figur wird nicht dynamisch simuliert. `move` bewegt sie und lässt Rapier Kollisionen,
 * Stufen (Autostep) und Rampen (Snap-to-ground) auflösen.
 */
export class CharacterBody {
  private readonly body: RigidBody;
  private readonly collider: Collider;
  private readonly controller: KinematicCharacterController;
  private readonly world: World;
  private isGrounded = false;
  private readonly filter: number | undefined;

  constructor(
    physics: PhysicsWorld,
    private readonly options: CharacterBodyOptions,
  ) {
    const world = physics.world;
    this.world = world;
    this.filter = options.swims ? PASS_WATER : undefined;
    const { spawn, controller: c } = options;

    this.body = world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(spawn.x, spawn.y, spawn.z),
    );
    this.collider = world.createCollider(
      RAPIER.ColliderDesc.capsule(options.halfHeight, options.radius),
      this.body,
    );

    this.controller = world.createCharacterController(c.offset);
    if (c.stepHeight > 0) {
      this.controller.enableAutostep(c.stepHeight, c.stepMinWidth, false);
    }
    this.controller.enableSnapToGround(c.snapToGround);
    this.controller.setMaxSlopeClimbAngle(c.maxSlopeClimbDeg * DEG_TO_RAD);
    this.controller.setMinSlopeSlideAngle(c.minSlopeSlideDeg * DEG_TO_RAD);
  }

  /** Entfernt Körper und Collider aus der Physik-Welt (z. B. für einen besiegten Gegner). */
  remove(): void {
    this.world.removeRigidBody(this.body);
  }

  /** Der Körper-Collider, z. B. um ihn bei Kameraabfragen auszunehmen. */
  get shape(): Collider {
    return this.collider;
  }

  /** Mittelpunkt der Capsule. */
  get center(): Vec3 {
    const t = this.body.translation();
    return { x: t.x, y: t.y, z: t.z };
  }

  /** Ob die Figur nach dem letzten `move` auf dem Boden steht. */
  get grounded(): boolean {
    return this.isGrounded;
  }

  /**
   * Bewegt die Figur um `delta`, soweit Kollisionen es erlauben. Liefert die tatsächliche Verschiebung.
   */
  move(delta: Vec3): Vec3 {
    this.controller.computeColliderMovement(this.collider, delta, undefined, this.filter);
    const applied = this.stepUp(delta) ?? this.controller.computedMovement();
    const current = this.body.translation();
    this.body.setTranslation(
      { x: current.x + applied.x, y: current.y + applied.y, z: current.z + applied.z },
      true,
    );
    this.isGrounded = this.controller.computedGrounded();
    return { x: applied.x, y: applied.y, z: applied.z };
  }

  /**
   * Zweiter Versuch an einer Stufe. Rapiers Autostep bleibt an manchen Kanten hängen, je nach
   * Abstand und Winkel. Hier prüfen drei Formabfragen: Platz nach oben, nach vorn, Boden darunter.
   * `null`, wenn nichts im Weg war oder das Hindernis keine Stufe ist.
   */
  private stepUp(delta: Vec3): Vec3 | null {
    const { stepHeight, stepMinWidth, maxSlopeClimbDeg, offset } = this.options.controller;
    const wanted = Math.hypot(delta.x, delta.z);
    if (!this.isGrounded || delta.y > 0 || wanted < 1e-4 || stepHeight <= 0) return null;
    // Der verlorene Teil der Bewegung zeigt auf das Hindernis, auch bei schrägem Anlauf.
    const moved = this.controller.computedMovement();
    const lost = { x: delta.x - moved.x, z: delta.z - moved.z };
    const blocked = Math.hypot(lost.x, lost.z);
    if (moved.y > offset || blocked < wanted * BLOCKED_SHARE) return null;

    const start = this.center;
    const rise = stepHeight + offset;
    if (this.cast(start, { x: 0, y: rise, z: 0 })) return null;
    const lifted = { x: start.x, y: start.y + rise, z: start.z };
    const reach = Math.max(blocked, stepMinWidth) / blocked;
    const ahead = { x: lost.x * reach, y: 0, z: lost.z * reach };
    if (this.cast(lifted, ahead)) return null;
    const above = { x: lifted.x + ahead.x, y: lifted.y, z: lifted.z + ahead.z };
    const floor = this.cast(above, { x: 0, y: -rise, z: 0 });
    if (!floor || floor.normalY < Math.cos(maxSlopeClimbDeg * DEG_TO_RAD)) return null;
    return { x: ahead.x, y: rise * (1 - floor.share) + offset, z: ahead.z };
  }

  /** Schiebt die Kapsel gedacht entlang `path`. Liefert den ersten Treffer als Anteil des Wegs. */
  private cast(from: Vec3, path: Vec3): { share: number; normalY: number } | null {
    const hit = this.world.castShape(
      from,
      { x: 0, y: 0, z: 0, w: 1 },
      path,
      this.collider.shape,
      0,
      1,
      true,
      undefined,
      this.filter,
      this.collider,
    );
    return hit ? { share: hit.time_of_impact, normalY: Math.abs(hit.normal1.y) } : null;
  }

  /** Setzt die Figur ohne Kollisionsprüfung an eine Position (z. B. Spawn). */
  teleport(position: Vec3): void {
    this.body.setTranslation({ x: position.x, y: position.y, z: position.z }, true);
    this.isGrounded = false;
  }
}
