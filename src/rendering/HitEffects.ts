import * as THREE from 'three';
import type { Vec3 } from '../core/math';

export interface HitEffectConfig {
  readonly hitSparkCount: number;
  readonly hitSparkSeconds: number;
  readonly hitRingSeconds: number;
}

interface Spark {
  readonly mesh: THREE.Mesh;
  readonly velocity: THREE.Vector3;
  age: number;
}

interface Ring {
  readonly mesh: THREE.Mesh;
  readonly material: THREE.MeshBasicMaterial;
  age: number;
}

const GRAVITY = 9;
const SPARK_COLORS = [0xf2c14e, 0xe9dcc2];
const RING_SCALE_PER_SECOND = 6;

/**
 * Trefferfunken (kleine Splitter in Schlagrichtung) und eine Ringwelle am Trefferpunkt.
 * Reine Darstellung: liest nur den Trefferpunkt, verändert keinen Spielzustand.
 */
export class HitEffects {
  private readonly sparks: Spark[] = [];
  private readonly rings: Ring[] = [];
  private readonly sparkGeometry = new THREE.BoxGeometry(0.05, 0.05, 0.05);
  private readonly sparkMaterials = SPARK_COLORS.map(
    (color) => new THREE.MeshBasicMaterial({ color }),
  );
  private readonly ringGeometry = new THREE.RingGeometry(0.18, 0.24, 24);

  constructor(
    private readonly scene: THREE.Object3D,
    private readonly feel: HitEffectConfig,
  ) {}

  /** Funken und Ring am Punkt `point`, Funken fliegen in Richtung `push` (x, z). */
  burst(point: Vec3, push: { readonly x: number; readonly z: number }): void {
    for (let i = 0; i < this.feel.hitSparkCount; i++) {
      const angle = (i / this.feel.hitSparkCount) * Math.PI * 2;
      const material = this.sparkMaterials[i % this.sparkMaterials.length];
      if (!material) continue;
      const mesh = new THREE.Mesh(this.sparkGeometry, material);
      mesh.position.set(point.x, point.y, point.z);
      this.scene.add(mesh);
      const velocity = new THREE.Vector3(
        push.x * 2 + Math.cos(angle) * 1.6,
        1.5 + (i % 3) * 0.7,
        push.z * 2 + Math.sin(angle) * 1.6,
      );
      this.sparks.push({ mesh, velocity, age: 0 });
    }

    const ringMaterial = new THREE.MeshBasicMaterial({
      color: 0xfff1c2,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(this.ringGeometry, ringMaterial);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(point.x, point.y, point.z);
    this.scene.add(ring);
    this.rings.push({ mesh: ring, material: ringMaterial, age: 0 });
  }

  update(dt: number): void {
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const spark = this.sparks[i];
      if (!spark) continue;
      spark.age += dt;
      if (spark.age >= this.feel.hitSparkSeconds) {
        spark.mesh.removeFromParent();
        this.sparks.splice(i, 1);
        continue;
      }
      spark.velocity.y -= GRAVITY * dt;
      spark.mesh.position.addScaledVector(spark.velocity, dt);
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const ring = this.rings[i];
      if (!ring) continue;
      ring.age += dt;
      if (ring.age >= this.feel.hitRingSeconds) {
        ring.mesh.removeFromParent();
        ring.material.dispose();
        this.rings.splice(i, 1);
        continue;
      }
      const t = ring.age / this.feel.hitRingSeconds;
      ring.mesh.scale.setScalar(1 + ring.age * RING_SCALE_PER_SECOND);
      ring.material.opacity = 0.9 * (1 - t);
    }
  }

  dispose(): void {
    for (const spark of this.sparks) spark.mesh.removeFromParent();
    for (const ring of this.rings) {
      ring.mesh.removeFromParent();
      ring.material.dispose();
    }
    this.sparks.length = 0;
    this.rings.length = 0;
    this.sparkGeometry.dispose();
    this.ringGeometry.dispose();
    for (const material of this.sparkMaterials) material.dispose();
  }
}
