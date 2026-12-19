import type { TestWorld as TestWorldData } from '../data/schemas';
import type { PhysicsWorld } from '../physics/PhysicsWorld';

/** Legt die Kollisionskörper der Testwelt aus `testWorld.json` in der Physik an. */
export function buildTestWorldPhysics(physics: PhysicsWorld, data: TestWorldData): void {
  for (const box of data.boxes) {
    physics.createFixedBox(
      { x: box.center[0], y: box.center[1], z: box.center[2] },
      { x: box.halfExtents[0], y: box.halfExtents[1], z: box.halfExtents[2] },
      box.rotationXDeg,
    );
  }
  for (const cylinder of data.cylinders) {
    physics.createFixedCylinder(
      { x: cylinder.center[0], y: cylinder.center[1], z: cylinder.center[2] },
      cylinder.halfHeight,
      cylinder.radius,
    );
  }
}
