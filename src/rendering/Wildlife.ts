import * as THREE from 'three';
import { seededRandom } from '../core/Random';
import type { SceneryConfig } from '../data/sceneryData';

export interface Point {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

interface Flyer {
  readonly x: number;
  readonly z: number;
  readonly height: number;
  readonly radius: number;
  readonly turn: number;
  readonly phase: number;
  readonly beat: number;
}

type Config = SceneryConfig['wildlife'];

/** Ein Wert in das Fenster `mitte ± radius` zurückgeholt. */
function wrap(value: number, center: number, radius: number): number {
  const span = radius * 2;
  return center + ((((value - center + radius) % span) + span) % span) - radius;
}

/**
 * Belebung ohne Spielwirkung: Möwen an der Küste, ein Vogelschwarm über der Insel,
 * Schmetterlinge bei der Figur und Rauch aus den Schornsteinen.
 */
export class Wildlife {
  private time = 0;
  private readonly root = new THREE.Group();
  private readonly meshes: Array<THREE.InstancedMesh<THREE.BufferGeometry, THREE.Material>> = [];
  private readonly dummy = new THREE.Object3D();
  private readonly gulls: { mesh: THREE.InstancedMesh; flyers: Flyer[] };
  private readonly birds: { mesh: THREE.InstancedMesh; flyers: Flyer[] };
  private readonly butterflies: THREE.InstancedMesh;
  private readonly swarm: Array<{ x: number; z: number; phase: number; height: number }>;
  private readonly smoke: THREE.InstancedMesh;

  constructor(
    scene: THREE.Object3D,
    private readonly config: Config,
    private readonly chimneys: readonly Point[],
    private readonly ground: (x: number, z: number) => number,
  ) {
    scene.add(this.root);
    this.dummy.rotation.order = 'YXZ';
    const random = seededRandom(91);
    const flyer = (x: number, z: number, height: number, radius: number, turn: number): Flyer => ({
      x,
      z,
      height: height + random() * 3,
      radius: radius * (0.7 + random() * 0.6),
      turn,
      phase: random() * Math.PI * 2,
      beat: 6 + random() * 3,
    });

    const gulls = config.gulls.flocks.flatMap((f) =>
      Array.from({ length: f.count }, () => flyer(f.x, f.z, f.height, f.radius, 5 / f.radius)),
    );
    this.gulls = { mesh: this.wings(0.6, 0.14, config.gulls.color, gulls.length), flyers: gulls };
    const { birds } = config;
    const flock = Array.from({ length: birds.count }, (_, i) => {
      const side = i % 2 ? 1 : -1;
      const radius = birds.radius * (i % 2 ? 1 : 0.55);
      return flyer(0, -20, birds.height + (i % 2) * 6, radius, (side * 7) / radius);
    });
    this.birds = { mesh: this.wings(0.75, 0.2, birds.color, flock.length), flyers: flock };

    const { butterflies } = config;
    this.butterflies = this.wings(0.11, 0.07, '#ffffff', butterflies.count, true);
    this.swarm = Array.from({ length: butterflies.count }, (_, i) => {
      const color = new THREE.Color(butterflies.colors[i % butterflies.colors.length]);
      this.butterflies.setColorAt(i * 2, color);
      this.butterflies.setColorAt(i * 2 + 1, color);
      return {
        x: (random() - 0.5) * butterflies.around * 2,
        z: (random() - 0.5) * butterflies.around * 2,
        phase: random() * 10,
        height: 0.7 + random() * 0.8,
      };
    });

    this.smoke = this.mesh(
      new THREE.IcosahedronGeometry(0.22, 1),
      new THREE.MeshLambertMaterial({
        color: config.smoke.color,
        transparent: true,
        opacity: config.smoke.opacity,
        depthWrite: false,
      }),
      Math.max(1, chimneys.length * config.smoke.puffs),
    );
    this.smoke.visible = chimneys.length > 0;
  }

  update(seconds: number, focusX: number, focusZ: number): void {
    this.time += seconds;
    this.circle(this.gulls, 0.35);
    this.circle(this.birds, 0.55);
    this.flutter(seconds, focusX, focusZ);
    this.rise();
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const mesh of this.meshes) {
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
    }
  }

  private circle(flock: { mesh: THREE.InstancedMesh; flyers: Flyer[] }, flap: number): void {
    const t = this.time;
    flock.flyers.forEach((f, i) => {
      const a = t * f.turn + f.phase;
      const x = f.x + Math.cos(a) * f.radius;
      const z = f.z + Math.sin(a) * f.radius;
      const y = f.height + Math.sin(t * 0.6 + f.phase) * 0.9;
      // Flugrichtung ist die Tangente der Kreisbahn.
      const yaw = f.turn > 0 ? -a : Math.PI - a;
      // Zwischen den Schlagfolgen wird gesegelt.
      const glide = Math.max(0, Math.sin(t * 0.7 + f.phase * 3));
      this.pair(flock.mesh, i, x, y, z, yaw, Math.sin(t * f.beat) * flap * glide + 0.12, 1);
    });
    flock.mesh.instanceMatrix.needsUpdate = true;
  }

  private flutter(seconds: number, focusX: number, focusZ: number): void {
    const { around } = this.config.butterflies;
    const t = this.time;
    this.swarm.forEach((b, i) => {
      const vx = Math.sin(t * 0.5 + b.phase) + 0.5 * Math.sin(t * 1.3 + b.phase * 3);
      const vz = Math.cos(t * 0.4 + b.phase * 2);
      b.x = wrap(b.x + vx * seconds * 0.8, focusX, around);
      b.z = wrap(b.z + vz * seconds * 0.8, focusZ, around);
      const floor = this.ground(b.x, b.z);
      const y = floor + b.height + Math.sin(t * 3 + b.phase) * 0.18;
      const flap = Math.abs(Math.sin(t * 11 + b.phase)) * 1.2;
      // Nicht über dem Meer.
      this.pair(this.butterflies, i, b.x, y, b.z, Math.atan2(vx, vz), flap, floor > 0.3 ? 1 : 0);
    });
    this.butterflies.instanceMatrix.needsUpdate = true;
  }

  private rise(): void {
    const { puffs, rise, drift } = this.config.smoke;
    this.chimneys.forEach((c, n) => {
      for (let k = 0; k < puffs; k++) {
        const age = (this.time * 0.16 + k / puffs + n * 0.37) % 1;
        const size = (0.8 + age * 1.6) * (1 - Math.max(0, age - 0.7) / 0.3);
        this.place(
          this.smoke,
          n * puffs + k,
          c.x + age * age * drift + Math.sin(this.time + k * 2) * 0.08,
          c.y + age * rise,
          c.z + age * age * drift * 0.45,
          k,
          0,
          size,
        );
      }
    });
    this.smoke.instanceMatrix.needsUpdate = true;
  }

  private mesh(
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    count: number,
  ): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    this.root.add(mesh);
    this.meshes.push(mesh);
    return mesh;
  }

  /** Je Tier zwei Flügel, Ansatz im Ursprung: spitz für Vögel, rund für Schmetterlinge. */
  private wings(
    length: number,
    depth: number,
    color: string,
    count: number,
    round = false,
  ): THREE.InstancedMesh {
    const geometry = new THREE.BufferGeometry();
    const corners = round
      ? [0, 0, depth * 0.3, 0, 0, -depth * 0.3, length, 0, -depth * 1.3]
          .concat([0, 0, depth * 0.3, length, 0, -depth * 1.3, length * 1.1, 0, depth * 0.2])
          .concat([0, 0, depth * 0.3, length * 1.1, 0, depth * 0.2, length * 0.6, 0, depth])
      : [0, 0, depth, 0, 0, -depth, length, 0, -depth * 0.4];
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(corners, 3));
    const material = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
    return this.mesh(geometry, material, count * 2);
  }

  /** Beide Flügel eines Tiers; der linke ist der gedrehte rechte. */
  private pair(
    mesh: THREE.InstancedMesh,
    i: number,
    x: number,
    y: number,
    z: number,
    yaw: number,
    flap: number,
    scale: number,
  ): void {
    this.place(mesh, i * 2, x, y, z, yaw, flap, scale);
    this.place(mesh, i * 2 + 1, x, y, z, yaw + Math.PI, flap, scale);
  }

  private place(
    mesh: THREE.InstancedMesh,
    index: number,
    x: number,
    y: number,
    z: number,
    yaw: number,
    roll: number,
    scale: number,
  ): void {
    const d = this.dummy;
    d.position.set(x, y, z);
    d.rotation.set(0, yaw, roll);
    d.scale.setScalar(scale);
    d.updateMatrix();
    mesh.setMatrixAt(index, d.matrix);
  }
}
