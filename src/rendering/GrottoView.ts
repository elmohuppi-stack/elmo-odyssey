import * as THREE from 'three';
import type { GrottoConfig } from '../data/grottoData';
import type { GrottoPlan } from '../world/Grotto';
import { boxInstances } from './boxInstances';

/** Höhe der Flammen über dem Boden. */
const FLAME_AT = 2.1;

/** Sichtbare Grotte: alle Quader in einem Mesh, dazu Fackeln mit Licht. */
export class GrottoView {
  private readonly root = new THREE.Group();
  private readonly disposables: Array<{ dispose(): void }> = [];

  constructor(scene: THREE.Object3D, plan: GrottoPlan, config: GrottoConfig) {
    const rock = this.keep(new THREE.MeshStandardMaterial({ roughness: 0.95 }));
    const unit = this.keep(new THREE.BoxGeometry(1, 1, 1));
    const rocks = boxInstances(unit, rock, plan.pieces);
    rocks.frustumCulled = false;
    this.root.add(rocks);
    this.torches(config);
    this.root.visible = false;
    scene.add(this.root);
  }

  setVisible(visible: boolean): void {
    this.root.visible = visible;
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const item of this.disposables) item.dispose();
  }

  private torches({ torches, origin, colors, light }: GrottoConfig): void {
    const stick = this.keep(new THREE.CylinderGeometry(0.06, 0.08, 0.7, 6));
    const flame = this.keep(new THREE.ConeGeometry(0.17, 0.42, 7));
    const wood = this.keep(new THREE.MeshStandardMaterial({ color: colors.wood }));
    const fire = this.keep(new THREE.MeshBasicMaterial({ color: colors.flame, fog: false }));
    for (const [x, z] of torches) {
      const y = origin.y + FLAME_AT;
      const post = new THREE.Mesh(stick, wood);
      post.position.set(x, y - 0.55, z);
      const tip = new THREE.Mesh(flame, fire);
      tip.position.set(x, y, z);
      const glow = new THREE.PointLight(light.color, light.intensity, light.distance);
      glow.position.set(x, y + 0.3, z);
      this.root.add(post, tip, glow);
    }
  }

  private keep<T extends { dispose(): void }>(item: T): T {
    this.disposables.push(item);
    return item;
  }
}
