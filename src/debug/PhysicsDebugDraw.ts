import * as THREE from 'three';
import type { PhysicsWorld } from '../physics/PhysicsWorld';

/** Zeichnet die Kollisionsformen der Physik als Linien (Debug-Wireframes). */
export class PhysicsDebugDraw {
  private readonly geometry = new THREE.BufferGeometry();
  private readonly lines: THREE.LineSegments;

  constructor(scene: THREE.Scene) {
    const material = new THREE.LineBasicMaterial({ vertexColors: true });
    this.lines = new THREE.LineSegments(this.geometry, material);
    this.lines.frustumCulled = false;
    this.lines.visible = false;
    scene.add(this.lines);
  }

  get visible(): boolean {
    return this.lines.visible;
  }

  set visible(value: boolean) {
    this.lines.visible = value;
  }

  /** Aktualisiert die Linien nur, wenn sie sichtbar sind. */
  update(physics: PhysicsWorld): void {
    if (!this.lines.visible) return;
    const { vertices, colors } = physics.debugRender();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(colors, 4));
    this.geometry.computeBoundingSphere();
  }

  dispose(): void {
    this.geometry.dispose();
    (this.lines.material as THREE.Material).dispose();
  }
}
