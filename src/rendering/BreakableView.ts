import * as THREE from 'three';
import { seededRandom } from '../core/Random';
import type { BreakablesConfig } from '../data/breakableData';
import type { PropsLook } from '../data/lookSchemas';
import type { AnimationsConfig } from '../data/schemas';
import type { Breakable, Breakables } from '../world/Breakables';
import type { ColoredBox } from '../world/Grotto';
import { boxInstances } from './boxInstances';
import { FigureShatter } from './FigureShatter';
import { InstancePool } from './InstancePool';
import { buildPropGeometry } from './PropShapes';

interface Debris {
  readonly shatter: FigureShatter;
  age: number;
}

/** Breite einer Torbohle in Metern und Höhen der Eisenbänder (Anteil der Torhöhe). */
const PLANK = 0.4;
const BANDS = [0.22, 0.75];

/** Sichtbare zerstörbare Dinge und ihre Trümmer. */
export class BreakableView {
  private readonly pools = new Map<string, InstancePool>();
  private readonly gates = new Map<number, THREE.InstancedMesh>();
  private readonly debris: Debris[] = [];
  private readonly unit = new THREE.BoxGeometry(1, 1, 1);
  private readonly material = new THREE.MeshStandardMaterial({ roughness: 0.8 });
  private readonly propMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.75,
  });
  private readonly pieceMaterials = new Map<string, THREE.MeshStandardMaterial>();

  constructor(
    private readonly scene: THREE.Object3D,
    private readonly state: Breakables,
    private readonly config: BreakablesConfig,
    props: PropsLook,
    private readonly shatterFeel: AnimationsConfig['shatter'],
  ) {
    for (const item of state.items) {
      const look = props.types[item.type];
      if (look && !this.pools.has(item.type)) {
        const geometry = buildPropGeometry(look);
        this.pools.set(item.type, new InstancePool(scene, geometry, this.propMaterial, true));
      }
      if (item.type === 'gate') this.buildGate(item);
    }
    this.refresh();
  }

  /** Nach Treffern oder Neustart: nur Unversehrtes zeigen. */
  refresh(): void {
    for (const [type, pool] of this.pools) {
      pool.fill(this.state.items.filter((i) => i.type === type && this.state.intact(i)));
    }
    for (const [id, mesh] of this.gates) {
      const item = this.state.items[id];
      mesh.visible = item !== undefined && this.state.intact(item);
    }
  }

  /** Steine, in die ein Ding zerfällt. `push` ist die Schlagrichtung. */
  burst(item: Breakable, push: { readonly x: number; readonly z: number }): void {
    const type = this.config.types[item.type];
    if (!type) return;
    const random = seededRandom(item.id + 1);
    const cos = Math.cos(item.yaw);
    const sin = Math.sin(item.yaw);
    const parts = Array.from({ length: type.pieces }, (_, i) => {
      const mesh = new THREE.Mesh(
        this.unit,
        this.pieceMaterial(type.colors[i % type.colors.length] ?? '#888888'),
      );
      const lx = (random() - 0.5) * 2 * item.half.x;
      const lz = (random() - 0.5) * 2 * item.half.z;
      mesh.position.set(
        item.x + lx * cos + lz * sin,
        item.y + random() * 2 * item.half.y,
        item.z - lx * sin + lz * cos,
      );
      mesh.scale.setScalar(type.pieceSize * (0.6 + random() * 0.8));
      mesh.rotation.y = random() * Math.PI;
      return mesh;
    });
    const shatter = new FigureShatter(this.scene, this.shatterFeel, item.y + type.pieceSize / 2);
    shatter.explode(parts, push);
    this.debris.push({ shatter, age: 0 });
  }

  update(seconds: number): void {
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const piece = this.debris[i];
      if (!piece) continue;
      piece.age += seconds;
      piece.shatter.update(seconds);
      if (piece.age > this.shatterFeel.lifetimeSeconds) this.debris.splice(i, 1);
    }
  }

  clearDebris(): void {
    for (const { shatter } of this.debris.splice(0)) shatter.dispose();
  }

  dispose(): void {
    this.clearDebris();
    for (const pool of this.pools.values()) pool.dispose();
    for (const mesh of this.gates.values()) {
      mesh.removeFromParent();
      mesh.dispose();
    }
    for (const material of this.pieceMaterials.values()) material.dispose();
    this.unit.dispose();
    this.material.dispose();
    this.propMaterial.dispose();
  }

  /** Bohlen nebeneinander, darüber zwei Eisenbänder. */
  private buildGate(item: Breakable): void {
    const { x, y, z, yaw, half } = item;
    const [wood, dark = wood, iron = dark] = this.config.types.gate?.colors ?? ['#888888'];
    const count = Math.max(1, Math.round((half.x * 2) / PLANK));
    const width = (half.x * 2) / count;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const boxes: ColoredBox[] = Array.from({ length: count }, (_, i) => {
      const local = -half.x + width * (i + 0.5);
      return {
        x: x + local * cos,
        y: y + half.y,
        z: z - local * sin,
        hx: width / 2 - 0.012,
        hy: half.y,
        hz: half.z * 0.7,
        yaw,
        color: (i % 2 === 0 ? wood : dark) ?? '#888888',
      };
    });
    for (const at of BANDS) {
      const band = { x, y: y + half.y * 2 * at, z, hx: half.x, hy: 0.09, hz: half.z, yaw };
      boxes.push({ ...band, color: iron ?? '#888888' });
    }
    const mesh = boxInstances(this.unit, this.material, boxes);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    this.gates.set(item.id, mesh);
  }

  private pieceMaterial(color: string): THREE.MeshStandardMaterial {
    let material = this.pieceMaterials.get(color);
    if (!material) {
      material = new THREE.MeshStandardMaterial({ color, roughness: 0.8 });
      this.pieceMaterials.set(color, material);
    }
    return material;
  }
}
