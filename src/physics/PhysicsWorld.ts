import RAPIER, { type RigidBody, type World } from '@dimforge/rapier3d-compat';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Quat {
  x: number;
  y: number;
  z: number;
  w: number;
}

/** Dünne Hülle um die Rapier-Welt. Kennt keine Three.js-Objekte. */
export class PhysicsWorld {
  private constructor(
    readonly world: World,
    readonly stepSeconds: number,
  ) {}

  static async create(
    gravity: readonly [number, number, number],
    stepSeconds: number,
  ): Promise<PhysicsWorld> {
    await RAPIER.init();
    const world = new RAPIER.World({ x: gravity[0], y: gravity[1], z: gravity[2] });
    world.timestep = stepSeconds;
    return new PhysicsWorld(world, stepSeconds);
  }

  step(): void {
    this.world.step();
  }

  /** Statischer Quader mit Mittelpunkt `center` und halben Kantenlängen `halfExtents`. */
  createFixedCuboid(center: Vec3, halfExtents: Vec3): RigidBody {
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(center.x, center.y, center.z),
    );
    this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(halfExtents.x, halfExtents.y, halfExtents.z),
      body,
    );
    return body;
  }

  /** Dynamischer Quader; die Dichte wird aus `mass` und dem Volumen berechnet. */
  createDynamicCuboid(center: Vec3, halfExtents: Vec3, mass: number): RigidBody {
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(center.x, center.y, center.z)
        .setCanSleep(false),
    );
    const volume = 8 * halfExtents.x * halfExtents.y * halfExtents.z;
    const collider = RAPIER.ColliderDesc.cuboid(halfExtents.x, halfExtents.y, halfExtents.z);
    collider.setDensity(mass / volume);
    this.world.createCollider(collider, body);
    return body;
  }

  /** Liefert Linien-Daten für die Wireframe-Anzeige (Positionen und RGBA-Farben). */
  debugRender(): { vertices: Float32Array; colors: Float32Array } {
    const buffers = this.world.debugRender();
    return { vertices: buffers.vertices, colors: buffers.colors };
  }

  dispose(): void {
    this.world.free();
  }
}
