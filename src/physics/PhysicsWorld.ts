import RAPIER, { type Collider, type World } from '@dimforge/rapier3d-compat';
import { DEG_TO_RAD, type Vec3 } from '../core/math';
import type { SolidBox } from '../world/TerrainBoxes';

/** Kollisionsgruppen (Rapier: obere 16 Bit Zugehörigkeit, untere 16 Bit Filter). */
const WATER = 0x0002;
const BOUNDS = 0x0004;
const groups = (member: number, filter: number): number => ((member << 16) | filter) >>> 0;
/** Unsichtbare Sperren: über tiefem Wasser (hält Gegner zurück) und am Kartenrand (hält alle). */
export type BarrierKind = 'water' | 'bounds';
const BARRIER_GROUPS: Record<BarrierKind, number> = {
  water: groups(WATER, 0xffff),
  bounds: groups(BOUNDS, 0xffff),
};
/** Filter für Abfragen, die alle Sperren ignorieren (Kamera). */
export const IGNORE_BARRIERS = groups(0xffff, 0xffff & ~(WATER | BOUNDS));
/** Filter für eine Figur, die schwimmen kann. */
export const PASS_WATER = groups(0xffff, 0xffff & ~WATER);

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

  /** Statischer Quader ohne eigenen Körper, z. B. Boden und Mauern eines Chunks. */
  createSolid(box: SolidBox, barrier?: BarrierKind): Collider {
    const yaw = box.yaw ?? 0;
    const desc = RAPIER.ColliderDesc.cuboid(box.hx, box.hy, box.hz)
      .setTranslation(box.x, box.y, box.z)
      .setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) });
    if (barrier) desc.setCollisionGroups(BARRIER_GROUPS[barrier]);
    return this.world.createCollider(desc);
  }

  removeSolid(collider: Collider): void {
    this.world.removeCollider(collider, false);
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
