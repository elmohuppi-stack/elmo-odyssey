import * as THREE from 'three';
import { seededRandom } from '../core/Random';
import type { StealthConfig } from '../data/stealthData';

export interface HideoutSpot {
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  readonly kind: 'grass' | 'hay';
}

/** Verstecke als dichte Halme (hohes Gras oder Heu), je Art ein `InstancedMesh`. Nur Darstellung. */
export class HideoutView {
  private readonly meshes: THREE.InstancedMesh[] = [];

  constructor(
    private readonly scene: THREE.Scene,
    spots: readonly HideoutSpot[],
    looks: StealthConfig['hideoutLook'],
    heightAt: (x: number, z: number) => number,
  ) {
    for (const kind of ['grass', 'hay'] as const) {
      const own = spots.filter((spot) => spot.kind === kind);
      const look = looks[kind];
      const counts = own.map((s) => Math.ceil(Math.PI * s.radius ** 2 * look.bladesPerM2));
      const total = counts.reduce((a, b) => a + b, 0);
      if (total === 0) continue;
      const geometry = new THREE.ConeGeometry(look.width, 1, 3);
      geometry.translate(0, 0.5, 0);
      const material = new THREE.MeshLambertMaterial({ color: look.color });
      const mesh = new THREE.InstancedMesh(geometry, material, total);
      const dummy = new THREE.Object3D();
      const random = seededRandom(kind === 'grass' ? 41 : 43);
      let index = 0;
      own.forEach((spot, i) => {
        for (let n = 0; n < (counts[i] ?? 0); n++) {
          const angle = random() * Math.PI * 2;
          const distance = Math.sqrt(random()) * spot.radius;
          const x = spot.x + Math.cos(angle) * distance;
          const z = spot.z + Math.sin(angle) * distance;
          dummy.position.set(x, heightAt(x, z), z);
          const lean = () => (random() - 0.5) * look.lean;
          dummy.rotation.set(lean(), random() * Math.PI, lean());
          dummy.scale.set(1, look.height * (0.7 + random() * 0.5), 1);
          dummy.updateMatrix();
          mesh.setMatrixAt(index++, dummy.matrix);
        }
      });
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      this.meshes.push(mesh);
      scene.add(mesh);
    }
  }

  dispose(): void {
    for (const mesh of this.meshes) {
      this.scene.remove(mesh);
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
      mesh.dispose();
    }
    this.meshes.length = 0;
  }
}
