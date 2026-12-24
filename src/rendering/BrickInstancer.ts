import * as THREE from 'three';
import type { LookConfig } from '../data/lookSchemas';
import { layoutTiles, layoutTufts } from './GroundLayout';
import { ShapeKit } from './PropShapes';

/**
 * Boden als Instanzen (ART_PASS.md O2): Kacheln je Zone, Grasbüschel, Meer rund um die Insel.
 * Reines Bild ohne Kollision. Der Boden-Quader der Testwelt bleibt darunter und bildet die Fugen.
 */
export class BrickInstancer {
  private readonly disposables: Array<{ dispose(): void }> = [];

  constructor(scene: THREE.Scene, look: LookConfig) {
    const { ground } = look;
    const tiles = layoutTiles(ground);

    const size = ground.tileSize - ground.gap;
    const tileGeometry = new THREE.BoxGeometry(size, ground.tileHeight, size);
    const tileMaterial = new THREE.MeshStandardMaterial({ roughness: 0.85 });
    const tileMesh = new THREE.InstancedMesh(tileGeometry, tileMaterial, tiles.length);
    const matrix = new THREE.Matrix4();
    const color = new THREE.Color();
    tiles.forEach((tile, i) => {
      matrix.makeTranslation(tile.x, ground.lift + tile.rise - ground.tileHeight / 2, tile.z);
      tileMesh.setMatrixAt(i, matrix);
      tileMesh.setColorAt(i, color.set(tile.color));
    });
    tileMesh.receiveShadow = true;
    scene.add(tileMesh);
    this.disposables.push(tileGeometry, tileMaterial);

    const tufts = layoutTufts(ground, tiles);
    const tuftGeometry = buildTuftGeometry(ground.tufts.color, ground.tufts.height);
    const tuftMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
    const tuftMesh = new THREE.InstancedMesh(tuftGeometry, tuftMaterial, Math.max(1, tufts.length));
    tuftMesh.count = tufts.length;
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    tufts.forEach((tuft, i) => {
      q.setFromAxisAngle(up, tuft.rotation);
      s.setScalar(tuft.scale);
      p.set(tuft.x, ground.lift + ground.heightJitter, tuft.z);
      tuftMesh.setMatrixAt(i, matrix.compose(p, q, s));
    });
    tuftMesh.receiveShadow = true;
    scene.add(tuftMesh);
    this.disposables.push(tuftGeometry, tuftMaterial);

    const seaGeometry = new THREE.PlaneGeometry(look.sea.size, look.sea.size);
    seaGeometry.rotateX(-Math.PI / 2);
    const seaMaterial = new THREE.MeshStandardMaterial({
      color: look.sea.color,
      roughness: 0.25,
      metalness: 0.1,
    });
    const sea = new THREE.Mesh(seaGeometry, seaMaterial);
    sea.position.y = look.sea.y;
    sea.receiveShadow = true;
    scene.add(sea);
    this.disposables.push(seaGeometry, seaMaterial);
  }

  dispose(): void {
    for (const item of this.disposables.splice(0)) item.dispose();
  }
}

/** Ein Büschel aus fünf schmalen, leicht gekippten Halmen. */
export function buildTuftGeometry(color: string, height: number): THREE.BufferGeometry {
  const kit = new ShapeKit();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const h = height * (0.75 + (0.25 * ((i * 7) % 3)) / 2);
    kit.add(
      new THREE.ConeGeometry(0.025, h, 4),
      color,
      [Math.cos(a) * 0.04, h / 2, Math.sin(a) * 0.04],
      [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35],
    );
  }
  return kit.build();
}
