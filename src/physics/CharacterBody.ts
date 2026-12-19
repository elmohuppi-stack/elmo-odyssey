import RAPIER, {
  type Collider,
  type KinematicCharacterController,
  type RigidBody,
  type World,
} from '@dimforge/rapier3d-compat';
import { DEG_TO_RAD, type Vec3 } from '../core/math';
import type { PlayerConfig } from '../data/schemas';
import type { PhysicsWorld } from './PhysicsWorld';

export interface CharacterBodyOptions {
  readonly halfHeight: number;
  readonly radius: number;
  readonly spawn: Vec3;
  readonly controller: PlayerConfig['controller'];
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

  constructor(
    physics: PhysicsWorld,
    private readonly options: CharacterBodyOptions,
  ) {
    const world = physics.world;
    this.world = world;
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
    this.controller.computeColliderMovement(this.collider, delta);
    const applied = this.controller.computedMovement();
    const current = this.body.translation();
    this.body.setTranslation(
      { x: current.x + applied.x, y: current.y + applied.y, z: current.z + applied.z },
      true,
    );
    this.isGrounded = this.controller.computedGrounded();
    return { x: applied.x, y: applied.y, z: applied.z };
  }

  /** Setzt die Figur ohne Kollisionsprüfung an eine Position (z. B. Spawn). */
  teleport(position: Vec3): void {
    this.body.setTranslation({ x: position.x, y: position.y, z: position.z }, true);
    this.isGrounded = false;
  }
}
