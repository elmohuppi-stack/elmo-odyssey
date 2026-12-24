import * as THREE from 'three';

export interface InstanceSpot {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly scale: number;
  readonly color?: THREE.Color;
}

const UP = new THREE.Vector3(0, 1, 0);

/**
 * Ein `InstancedMesh`, das sich mit wechselndem Inhalt füllt und bei Bedarf wächst.
 * So bleibt es bei einem Draw Call je Typ, egal wie viele Chunks geladen sind.
 */
export class InstancePool {
  private mesh: THREE.InstancedMesh | null = null;

  constructor(
    private readonly scene: THREE.Object3D,
    private readonly geometry: THREE.BufferGeometry,
    private readonly material: THREE.Material,
    private readonly castShadow: boolean,
  ) {}

  fill(spots: readonly InstanceSpot[]): void {
    if (!this.mesh || this.mesh.instanceMatrix.count < spots.length) this.grow(spots.length);
    const { mesh } = this;
    if (!mesh) return;
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const rotation = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    spots.forEach((spot, i) => {
      position.set(spot.x, spot.y, spot.z);
      rotation.setFromAxisAngle(UP, spot.yaw);
      mesh.setMatrixAt(i, matrix.compose(position, rotation, scale.setScalar(spot.scale)));
      if (spot.color) mesh.setColorAt(i, spot.color);
    });
    mesh.count = spots.length;
    mesh.visible = spots.length > 0;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  dispose(): void {
    this.remove();
    this.geometry.dispose();
  }

  private grow(count: number): void {
    this.remove();
    const mesh = new THREE.InstancedMesh(
      this.geometry,
      this.material,
      Math.max(16, Math.ceil(count * 1.3)),
    );
    mesh.castShadow = this.castShadow;
    mesh.receiveShadow = true;
    // Die Instanzen liegen rund um den Spieler, ein gemeinsamer Sichttest brächte nichts.
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    this.mesh = mesh;
  }

  private remove(): void {
    if (!this.mesh) return;
    this.scene.remove(this.mesh);
    this.mesh.dispose();
    this.mesh = null;
  }
}
