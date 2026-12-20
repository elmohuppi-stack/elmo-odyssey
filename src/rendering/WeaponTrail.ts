import * as THREE from 'three';

const LIFETIME_SECONDS = 0.18;
const MAX_POINTS = 24;
const MIN_STEP_METERS = 0.02;

interface Sample {
  readonly point: THREE.Vector3;
  age: number;
}

/**
 * Schweiflinie der Waffenspitze während eines Angriffs. Punkte verblassen nach kurzer Zeit.
 * Reine Darstellung, liest nur die Position der Waffe.
 */
export class WeaponTrail {
  private readonly samples: Sample[] = [];
  private readonly geometry = new THREE.BufferGeometry();
  private readonly material = new THREE.LineBasicMaterial({
    color: 0xfff1c2,
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
  });
  private readonly line: THREE.Line;

  constructor(scene: THREE.Object3D) {
    this.line = new THREE.Line(this.geometry, this.material);
    this.line.visible = false;
    scene.add(this.line);
  }

  /** Nimmt die Waffenspitze auf, solange der Angriff trifft (`active`). */
  sample(point: THREE.Vector3, active: boolean): void {
    if (!active) return;
    const last = this.samples[this.samples.length - 1];
    if (!last || last.point.distanceTo(point) >= MIN_STEP_METERS) {
      this.samples.push({ point: point.clone(), age: 0 });
      if (this.samples.length > MAX_POINTS) this.samples.shift();
    }
  }

  update(dt: number): void {
    for (const sample of this.samples) sample.age += dt;
    while (this.samples.length > 0 && (this.samples[0]?.age ?? 0) > LIFETIME_SECONDS) {
      this.samples.shift();
    }
    this.geometry.setFromPoints(this.samples.map((s) => s.point));
    this.line.visible = this.samples.length >= 2;
  }

  dispose(): void {
    this.line.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
  }
}
