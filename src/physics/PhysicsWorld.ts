import RAPIER, { type Collider, type World } from '@dimforge/rapier3d-compat';
import { DEG_TO_RAD, type Vec3 } from '../core/math';

/** Dünne Hülle um die Rapier-Welt. Kennt keine Three.js-Objekte. */
export class PhysicsWorld {
  private constructor(readonly world: World) {}

  static async create(
    gravity: readonly [number, number, number],
    stepSeconds: number,
  ): Promise<PhysicsWorld> {
    await RAPIER.init();
    const world = new RAPIER.World({ x: gravity[0], y: gravity[1], z: gravity[2] });
    world.timestep = stepSeconds;
    return new PhysicsWorld(world);
  }

  /** Ein Physikschritt. Aktualisiert auch die Abfragestruktur für Raycasts und Character-Controller. */
  step(): void {
    this.world.step();
  }

  /**
   * Statischer Quader. `rotationXDeg` kippt ihn um die X-Achse (positiv: −Z-Ende nach oben).
   */
  createFixedBox(center: Vec3, halfExtents: Vec3, rotationXDeg = 0): Collider {
    const angle = rotationXDeg * DEG_TO_RAD;
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed()
        .setTranslation(center.x, center.y, center.z)
        .setRotation({ x: Math.sin(angle / 2), y: 0, z: 0, w: Math.cos(angle / 2) }),
    );
    return this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(halfExtents.x, halfExtents.y, halfExtents.z),
      body,
    );
  }

  /** Statischer Zylinder mit vertikaler Achse. */
  createFixedCylinder(center: Vec3, halfHeight: number, radius: number): Collider {
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(center.x, center.y, center.z),
    );
    return this.world.createCollider(RAPIER.ColliderDesc.cylinder(halfHeight, radius), body);
  }

  /** Linien-Daten für die Wireframe-Anzeige (Positionen und RGBA-Farben). */
  debugRender(): { vertices: Float32Array; colors: Float32Array } {
    const buffers = this.world.debugRender();
    return { vertices: buffers.vertices, colors: buffers.colors };
  }

  dispose(): void {
    this.world.free();
  }
}
