import type { RigidBody } from '@dimforge/rapier3d-compat';
import type { GameConfig } from '../data/schemas';
import type { PhysicsWorld, Quat, Vec3 } from '../physics/PhysicsWorld';

export type SandboxConfig = GameConfig['sandbox'];

export interface Pose {
  position: Vec3;
  rotation: Quat;
}

/** Eingaben für einen Simulationsschritt. `moveX`/`moveZ` liegen zwischen -1 und 1. */
export interface SandboxInput {
  moveX: number;
  moveZ: number;
  jump: boolean;
}

const IDENTITY_ROTATION: Quat = { x: 0, y: 0, z: 0, w: 1 };
const GROUNDED_TOLERANCE = 0.05;
const GROUNDED_MAX_VERTICAL_SPEED = 0.5;

/**
 * Simulation des Testwürfels auf der Ebene. Keine Three.js-Abhängigkeit.
 * Hält Vorher- und Nachher-Pose je Schritt, damit das Rendering interpolieren kann.
 */
export class Sandbox {
  private readonly body: RigidBody;
  private readonly halfSize: number;
  private previous: Pose;
  private current: Pose;

  constructor(
    private readonly physics: PhysicsWorld,
    private readonly config: SandboxConfig,
  ) {
    const { ground, cube } = config;
    physics.createFixedCuboid(
      { x: 0, y: -ground.thickness / 2, z: 0 },
      { x: ground.halfSize, y: ground.thickness / 2, z: ground.halfSize },
    );

    this.halfSize = cube.size / 2;
    this.body = physics.createDynamicCuboid(
      { x: cube.startPosition[0], y: cube.startPosition[1], z: cube.startPosition[2] },
      { x: this.halfSize, y: this.halfSize, z: this.halfSize },
      cube.mass,
    );
    this.current = this.readPose();
    this.previous = this.current;
  }

  /** Eine Simulationsrunde: Befehle anwenden, Physik schritt weiter. */
  fixedUpdate(input: SandboxInput): void {
    const velocity = this.body.linvel();
    const { moveSpeed, jumpSpeed } = this.config.cube;

    let vy = velocity.y;
    if (input.jump && this.isGrounded()) {
      vy = jumpSpeed;
    }
    this.body.setLinvel({ x: input.moveX * moveSpeed, y: vy, z: input.moveZ * moveSpeed }, true);

    this.previous = this.current;
    this.physics.step();
    this.current = this.readPose();
  }

  /** Setzt den Würfel an seine Startposition zurück. */
  reset(): void {
    const start = this.config.cube.startPosition;
    this.body.setTranslation({ x: start[0], y: start[1], z: start[2] }, true);
    this.body.setRotation(IDENTITY_ROTATION, true);
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.current = this.readPose();
    this.previous = this.current;
  }

  /** Pose vor und nach dem letzten Simulationsschritt. */
  get poses(): { readonly previous: Pose; readonly current: Pose } {
    return { previous: this.previous, current: this.current };
  }

  private isGrounded(): boolean {
    const velocity = this.body.linvel();
    const bottom = this.body.translation().y - this.halfSize;
    return bottom <= GROUNDED_TOLERANCE && Math.abs(velocity.y) < GROUNDED_MAX_VERTICAL_SPEED;
  }

  private readPose(): Pose {
    const t = this.body.translation();
    const r = this.body.rotation();
    return {
      position: { x: t.x, y: t.y, z: t.z },
      rotation: { x: r.x, y: r.y, z: r.z, w: r.w },
    };
  }
}
