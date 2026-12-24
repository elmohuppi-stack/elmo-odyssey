import * as THREE from 'three';
import { seededRandom } from '../core/Random';
import type { SceneryConfig } from '../data/sceneryData';
import type { Terrain } from '../world/Terrain';
import type { SolidBox } from '../world/TerrainBoxes';
import type { GroundColor } from './GroundColor';
import { layoutMeadow, type MeadowSpot } from './MeadowLayout';
import { addWind } from './Wind';

type Config = SceneryConfig['meadow'];
/** Zusatz zum Sichtradius: Abstand der Kamera zur Figur. */
const CAMERA_SLACK = 8;

const chunkKey = (cx: number, cz: number): string => `${String(cx)},${String(cz)}`;

/** Gras, Blumen und Kiesel rund um die Figur, je Kachel und Art ein `InstancedMesh`. */
export class Meadow {
  private readonly chunks = new Map<string, { cx: number; cz: number; group: THREE.Group }>();
  private readonly tuft: THREE.BufferGeometry;
  private readonly flower: THREE.BufferGeometry;
  private readonly pebble: THREE.BufferGeometry;
  private readonly tuftMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
  private readonly flowerMaterial = new THREE.MeshLambertMaterial();
  private readonly pebbleMaterial = new THREE.MeshStandardMaterial({
    roughness: 0.9,
    flatShading: true,
  });
  private readonly flowerColors: THREE.Color[];
  private readonly pebbleColor: THREE.Color;

  constructor(
    private readonly scene: THREE.Object3D,
    private readonly terrain: Terrain,
    private readonly config: Config,
    private readonly buildings: readonly SolidBox[],
    private readonly colors: GroundColor,
  ) {
    this.tuft = tuftGeometry(config.tuft);
    this.flower = flowerGeometry(config.flowers.radius, config.flowers.height);
    this.pebble = new THREE.DodecahedronGeometry(config.pebbles.radius).scale(1, 0.55, 0.85);
    addWind(this.tuftMaterial, { strength: config.wind.grass, fade: config.fade });
    addWind(this.flowerMaterial, { strength: config.wind.flower, fade: config.fade });
    this.flowerColors = config.flowers.colors.map((c) => new THREE.Color(c));
    this.pebbleColor = new THREE.Color(config.pebbles.color);
  }

  /** Baut höchstens `budget` fehlende Kacheln, die nächsten zuerst, und räumt ferne ab. */
  update(x: number, z: number, budget = this.config.perFrame): void {
    const { chunk, fade } = this.config;
    const view = fade[1] + CAMERA_SLACK;
    const away = (cx: number, cz: number): number =>
      Math.hypot((cx + 0.5) * chunk - x, (cz + 0.5) * chunk - z);
    for (const [key, item] of this.chunks) {
      if (away(item.cx, item.cz) <= view + chunk * 1.5) continue;
      this.drop(item.group);
      this.chunks.delete(key);
    }
    const reach = Math.ceil(view / chunk);
    const px = Math.floor(x / chunk);
    const pz = Math.floor(z / chunk);
    const missing: Array<{ cx: number; cz: number; distance: number }> = [];
    for (let cx = px - reach; cx <= px + reach; cx++) {
      for (let cz = pz - reach; cz <= pz + reach; cz++) {
        const distance = away(cx, cz);
        if (distance > view + chunk * 0.71 || this.chunks.has(chunkKey(cx, cz))) continue;
        missing.push({ cx, cz, distance });
      }
    }
    missing.sort((a, b) => a.distance - b.distance);
    for (const { cx, cz } of missing.slice(0, budget)) {
      this.chunks.set(chunkKey(cx, cz), { cx, cz, group: this.build(cx, cz) });
    }
  }

  dispose(): void {
    for (const { group } of this.chunks.values()) this.drop(group);
    this.chunks.clear();
    for (const geometry of [this.tuft, this.flower, this.pebble]) geometry.dispose();
    for (const material of [this.tuftMaterial, this.flowerMaterial, this.pebbleMaterial]) {
      material.dispose();
    }
  }

  private build(cx: number, cz: number): THREE.Group {
    const content = layoutMeadow(this.terrain, this.config, this.buildings, cx, cz);
    const group = new THREE.Group();
    const ground = (s: MeadowSpot, out: THREE.Color): THREE.Color => {
      const own = this.config.cover[s.surface]?.color;
      return own ? out.set(own) : this.colors.top(s.surface, s.x, s.z, out);
    };
    this.add(group, this.tuft, this.tuftMaterial, content.tufts, ground);
    this.add(group, this.flower, this.flowerMaterial, content.flowers, (s) => {
      return this.flowerColors[s.color] ?? this.pebbleColor;
    });
    this.add(group, this.pebble, this.pebbleMaterial, content.pebbles, () => this.pebbleColor);
    this.scene.add(group);
    return group;
  }

  private add<T extends MeadowSpot>(
    group: THREE.Group,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    spots: readonly T[],
    color: (spot: T, out: THREE.Color) => THREE.Color,
  ): void {
    if (spots.length === 0) return;
    const mesh = new THREE.InstancedMesh(geometry, material, spots.length);
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const rotation = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const tint = new THREE.Color();
    spots.forEach((spot, i) => {
      position.set(spot.x, spot.y, spot.z);
      rotation.setFromAxisAngle(up, spot.yaw);
      mesh.setMatrixAt(i, matrix.compose(position, rotation, scale.setScalar(spot.scale)));
      mesh.setColorAt(i, color(spot, tint));
    });
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
  }

  private drop(group: THREE.Group): void {
    this.scene.remove(group);
    for (const child of group.children) {
      if (child instanceof THREE.InstancedMesh) child.dispose();
    }
  }
}

/** Büschel aus flachen Halmen, beide Seiten als eigene Dreiecke, Normalen nach oben. */
function tuftGeometry(look: Config['tuft']): THREE.BufferGeometry {
  const random = seededRandom(3);
  const positions: number[] = [];
  const colors: number[] = [];
  for (let i = 0; i < look.blades; i++) {
    const a = (i / look.blades) * Math.PI * 2 + random();
    const r = look.spread * (0.2 + random() * 0.8);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const wx = -Math.sin(a) * look.width;
    const wz = Math.cos(a) * look.width;
    const height = look.height[0] + random() * (look.height[1] - look.height[0]);
    const lean = 0.05 + random() * 0.1;
    const tip = [x + Math.cos(a) * lean, height, z + Math.sin(a) * lean];
    const left = [x - wx, 0, z - wz];
    const right = [x + wx, 0, z + wz];
    for (const [p, q] of [
      [left, right],
      [right, left],
    ] as const) {
      positions.push(...p, ...q, ...tip);
      for (const shade of [look.base, look.base, look.tip]) colors.push(shade, shade, shade);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const normals = new Float32Array(positions.length);
  for (let i = 1; i < normals.length; i += 3) normals[i] = 1;
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  return geometry;
}

/** Blütenkopf auf Grashöhe: flacher sechseckiger Stern. */
function flowerGeometry(radius: number, height: number): THREE.BufferGeometry {
  return new THREE.CircleGeometry(radius, 6).rotateX(-Math.PI / 2).translate(0, height, 0);
}
