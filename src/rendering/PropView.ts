import * as THREE from 'three';
import type { LookConfig } from '../data/lookSchemas';
import { scatter } from './GroundLayout';
import { buildPropGeometry } from './PropShapes';

/**
 * Deko-Props ohne Kollision (ART_PASS.md O3): ein `InstancedMesh` je Streuregel,
 * Platzierung per Seed aus `look.json`.
 */
export class PropView {
  private readonly disposables: Array<{ dispose(): void }> = [];

  constructor(scene: THREE.Scene, look: LookConfig) {
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
    this.disposables.push(material);
    const matrix = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const baseY = look.ground.lift;

    for (const rule of look.props.scatter) {
      const type = look.props.types[rule.type];
      if (type === undefined) continue;
      const spots = scatter(rule);
      if (spots.length === 0) continue;
      const geometry = buildPropGeometry(type);
      this.disposables.push(geometry);
      const mesh = new THREE.InstancedMesh(geometry, material, spots.length);
      spots.forEach((spot, i) => {
        q.setFromAxisAngle(up, spot.rotation);
        s.setScalar(spot.scale);
        p.set(spot.x, baseY, spot.z);
        mesh.setMatrixAt(i, matrix.compose(p, q, s));
      });
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
    }
  }

  dispose(): void {
    for (const item of this.disposables.splice(0)) item.dispose();
  }
}
