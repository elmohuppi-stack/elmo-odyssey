import * as THREE from 'three';

/** Weg eines Gegners in Höhe seiner Mitte. */
export interface AiPath {
  readonly y: number;
  readonly points: ReadonlyArray<{ readonly x: number; readonly z: number }>;
}

/** Zeichnet die Wege der Gegner als Linien, auch durch Wände hindurch. */
export class AiDebug {
  private readonly geometry = new THREE.BufferGeometry();
  private readonly lines: THREE.LineSegments;

  constructor(scene: THREE.Scene) {
    const material = new THREE.LineBasicMaterial({ color: '#ff3fd0', depthTest: false });
    this.lines = new THREE.LineSegments(this.geometry, material);
    this.lines.frustumCulled = false;
    this.lines.renderOrder = 10;
    this.lines.visible = false;
    scene.add(this.lines);
  }

  set visible(value: boolean) {
    this.lines.visible = value;
  }

  update(paths: () => readonly AiPath[]): void {
    if (!this.lines.visible) return;
    const vertices: number[] = [];
    for (const { y, points } of paths()) {
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1];
        const b = points[i];
        if (a && b) vertices.push(a.x, y, a.z, b.x, y, b.z);
      }
    }
    this.geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  }

  dispose(): void {
    this.geometry.dispose();
    (this.lines.material as THREE.Material).dispose();
  }
}
