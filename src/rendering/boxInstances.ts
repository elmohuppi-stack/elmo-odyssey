import * as THREE from 'three';
import type { ColoredBox } from '../world/Grotto';

const UP = new THREE.Vector3(0, 1, 0);

/** Viele verschieden große, farbige Quader in einem Draw Call. */
export function boxInstances(
  geometry: THREE.BoxGeometry,
  material: THREE.Material,
  boxes: readonly ColoredBox[],
): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, boxes.length);
  const rotation = new THREE.Quaternion();
  const matrix = new THREE.Matrix4();
  boxes.forEach(({ x, y, z, hx, hy, hz, yaw, color }, i) => {
    rotation.setFromAxisAngle(UP, yaw ?? 0);
    matrix.compose(new THREE.Vector3(x, y, z), rotation, new THREE.Vector3(hx * 2, hy * 2, hz * 2));
    mesh.setMatrixAt(i, matrix);
    mesh.setColorAt(i, new THREE.Color(color));
  });
  return mesh;
}
