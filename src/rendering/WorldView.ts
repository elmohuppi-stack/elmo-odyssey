import * as THREE from 'three';
import type { TestWorld } from '../data/schemas';

/** Sichtbare Körper der Testwelt. Maße und Positionen stammen aus denselben Daten wie die Physik. */
export class WorldView {
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  constructor(scene: THREE.Scene, data: TestWorld) {
    for (const box of data.boxes) {
      const mesh = this.mesh(
        new THREE.BoxGeometry(
          box.halfExtents[0] * 2,
          box.halfExtents[1] * 2,
          box.halfExtents[2] * 2,
        ),
        box.color,
      );
      mesh.position.set(box.center[0], box.center[1], box.center[2]);
      mesh.rotation.x = (box.rotationXDeg * Math.PI) / 180;
      scene.add(mesh);
    }
    for (const cylinder of data.cylinders) {
      const mesh = this.mesh(
        new THREE.CylinderGeometry(cylinder.radius, cylinder.radius, cylinder.halfHeight * 2, 24),
        cylinder.color,
      );
      mesh.position.set(cylinder.center[0], cylinder.center[1], cylinder.center[2]);
      scene.add(mesh);
    }
  }

  dispose(): void {
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.materials) material.dispose();
  }

  private mesh(geometry: THREE.BufferGeometry, color: string): THREE.Mesh {
    const material = new THREE.MeshStandardMaterial({ color });
    this.geometries.push(geometry);
    this.materials.push(material);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
}
