import * as THREE from 'three';

const LIFETIME_SECONDS = 0.16;
const MAX_SAMPLES = 24;
const MAX_OPACITY = 0.55;

interface Sample {
  readonly base: THREE.Vector3;
  readonly tip: THREE.Vector3;
  age: number;
}

/**
 * Schweif der Klinge: ein Band zwischen Griff und Spitze, das nach kurzer Zeit verblasst.
 * Reine Darstellung, liest nur die Lage der Waffe.
 */
export class WeaponTrail {
  private readonly samples: Sample[] = [];
  private readonly geometry = new THREE.BufferGeometry();
  private readonly positions = new Float32Array(MAX_SAMPLES * 2 * 3);
  private readonly colors = new Float32Array(MAX_SAMPLES * 2 * 4);
  private readonly material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  private readonly mesh: THREE.Mesh;

  constructor(scene: THREE.Object3D) {
    const index: number[] = [];
    for (let i = 0; i < MAX_SAMPLES - 1; i++) {
      const a = i * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    this.geometry.setIndex(index);
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 4));
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  /** Nimmt die Klinge auf, solange der Angriff schwingt. */
  sample(
    blade: { readonly base: THREE.Vector3; readonly tip: THREE.Vector3 },
    active: boolean,
  ): void {
    if (!active) return;
    this.samples.push({ base: blade.base.clone(), tip: blade.tip.clone(), age: 0 });
    if (this.samples.length > MAX_SAMPLES) this.samples.shift();
  }

  update(dt: number): void {
    for (const sample of this.samples) sample.age += dt;
    while ((this.samples[0]?.age ?? 0) > LIFETIME_SECONDS) this.samples.shift();
    const count = this.samples.length;
    this.mesh.visible = count >= 2;
    if (count < 2) return;
    this.samples.forEach((sample, i) => {
      const fade = 1 - sample.age / LIFETIME_SECONDS;
      sample.base.toArray(this.positions, i * 6);
      sample.tip.toArray(this.positions, i * 6 + 3);
      this.colors.set([1, 0.9, 0.65, 0, 1, 0.95, 0.8, fade * MAX_OPACITY], i * 8);
    });
    this.geometry.setDrawRange(0, (count - 1) * 6);
    for (const name of ['position', 'color']) {
      const attribute = this.geometry.getAttribute(name);
      if (attribute instanceof THREE.BufferAttribute) attribute.needsUpdate = true;
    }
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
  }
}
