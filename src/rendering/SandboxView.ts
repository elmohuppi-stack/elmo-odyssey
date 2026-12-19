import * as THREE from 'three';
import type { Pose, SandboxConfig } from '../world/Sandbox';

/** Stellt Ebene und Würfel dar. Interpoliert zwischen den letzten beiden Simulationsposen. */
export class SandboxView {
  private readonly cubeMesh: THREE.Mesh;
  private readonly groundMesh: THREE.Mesh;
  private readonly fromQuat = new THREE.Quaternion();
  private readonly toQuat = new THREE.Quaternion();

  constructor(scene: THREE.Scene, config: SandboxConfig) {
    const { ground, cube } = config;

    const groundGeometry = new THREE.BoxGeometry(
      ground.halfSize * 2,
      ground.thickness,
      ground.halfSize * 2,
    );
    this.groundMesh = new THREE.Mesh(
      groundGeometry,
      new THREE.MeshStandardMaterial({ color: ground.color }),
    );
    this.groundMesh.position.set(0, -ground.thickness / 2, 0);
    this.groundMesh.receiveShadow = true;
    scene.add(this.groundMesh);

    this.cubeMesh = new THREE.Mesh(
      new THREE.BoxGeometry(cube.size, cube.size, cube.size),
      new THREE.MeshStandardMaterial({ color: cube.color }),
    );
    this.cubeMesh.castShadow = true;
    this.cubeMesh.receiveShadow = true;
    scene.add(this.cubeMesh);
  }

  /** `alpha` ist der Anteil des nächsten Schritts (0..1); 1 zeigt die neueste Pose. */
  sync(poses: { readonly previous: Pose; readonly current: Pose }, alpha: number): void {
    const { previous, current } = poses;
    const t = Math.min(Math.max(alpha, 0), 1);

    this.cubeMesh.position.set(
      lerp(previous.position.x, current.position.x, t),
      lerp(previous.position.y, current.position.y, t),
      lerp(previous.position.z, current.position.z, t),
    );
    this.fromQuat.set(
      previous.rotation.x,
      previous.rotation.y,
      previous.rotation.z,
      previous.rotation.w,
    );
    this.toQuat.set(current.rotation.x, current.rotation.y, current.rotation.z, current.rotation.w);
    this.cubeMesh.quaternion.slerpQuaternions(this.fromQuat, this.toQuat, t);
  }

  dispose(): void {
    this.cubeMesh.geometry.dispose();
    this.groundMesh.geometry.dispose();
    (this.cubeMesh.material as THREE.Material).dispose();
    (this.groundMesh.material as THREE.Material).dispose();
  }
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
