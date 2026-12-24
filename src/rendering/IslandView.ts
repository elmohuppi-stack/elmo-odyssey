import * as THREE from 'three';
import { hash2 } from '../core/Random';
import type { PropsLook } from '../data/lookSchemas';
import type { BricksConfig } from '../data/worldSchemas';
import { ChunkRing, type ChunkRef } from '../world/ChunkGrid';
import type { IslandLayout } from '../world/IslandLayout';
import { buildBrickGeometry } from './BrickShapes';
import { buildTuftGeometry } from './BrickInstancer';
import { InstancePool, type InstanceSpot } from './InstancePool';
import { buildPropGeometry } from './PropShapes';
import { buildTerrainGeometry } from './TerrainMesh';
import { Water } from './Water';

type SpotsByType = Map<string, InstanceSpot[]>;

/** Sichtbare Insel (WORLD_KIT.md §7). Liest das Layout, baut und entfernt Chunks um den Spieler. */
export class IslandView {
  private readonly root = new THREE.Group();
  private readonly water: Water;
  private readonly ground = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  private readonly brickMaterial = new THREE.MeshStandardMaterial({ roughness: 0.75 });
  private readonly propMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.75,
  });
  private readonly far = new Map<number, THREE.Mesh>();
  private readonly near = new Map<number, THREE.Mesh>();
  private readonly pools = new Map<string, InstancePool>();
  private readonly tufts: InstancePool;
  private readonly tuftSpots = new Map<number, InstanceSpot[]>();
  private readonly contentSpots = new Map<number, SpotsByType>();
  private readonly detailRing: ChunkRing;
  private readonly propRing: ChunkRing;

  constructor(
    scene: THREE.Object3D,
    private readonly layout: IslandLayout,
    private readonly bricks: BricksConfig,
    props: PropsLook,
  ) {
    const { terrain, island } = layout;
    const { chunks } = terrain.config;
    scene.add(this.root);
    this.water = new Water(this.root, terrain, island.water);
    for (let cz = 0; cz < chunks; cz++) {
      for (let cx = 0; cx < chunks; cx++) {
        this.far.set(cz * chunks + cx, this.terrainMesh(cx, cz, false));
      }
    }
    for (const [id, type] of Object.entries(bricks.types)) {
      const geometry = buildBrickGeometry(type, bricks);
      this.pools.set(brickKey(id), new InstancePool(this.root, geometry, this.brickMaterial, true));
    }
    const used = new Set([...island.props, ...island.scatter].map((p) => p.type));
    for (const id of used) {
      const type = props.types[id];
      if (!type) continue;
      const pool = new InstancePool(this.root, buildPropGeometry(type), this.propMaterial, true);
      this.pools.set(propKey(id), pool);
    }
    this.tufts = new InstancePool(
      this.root,
      buildTuftGeometry(island.tufts.color, island.tufts.height),
      this.propMaterial,
      false,
    );
    this.detailRing = new ChunkRing(terrain, island.streaming.detail);
    this.propRing = new ChunkRing(terrain, island.streaming.props);
  }

  /** Pro Bild: höchstens ein Chunk je Ring kommt dazu. Wahr, solange noch etwas fehlt. */
  update(seconds: number, x: number, z: number): boolean {
    this.water.update(seconds);
    const detail = this.updateDetail(x, z);
    const props = this.updateContent(x, z);
    if (detail.changed) this.tufts.fill([...this.tuftSpots.values()].flat());
    if (props.changed) this.refillPools();
    return detail.more || props.more;
  }

  /** In Innenräumen wird die Insel nicht gezeichnet. */
  setVisible(visible: boolean): void {
    this.root.visible = visible;
  }

  /** Lädt alles um einen Punkt auf einmal (Start, Neustart). */
  settle(x: number, z: number): void {
    while (this.updateDetail(x, z).more || this.updateContent(x, z).more);
    this.tufts.fill([...this.tuftSpots.values()].flat());
    this.refillPools();
  }

  dispose(): void {
    for (const mesh of [...this.far.values(), ...this.near.values()]) {
      mesh.geometry.dispose();
    }
    this.root.removeFromParent();
    for (const pool of this.pools.values()) pool.dispose();
    this.tufts.dispose();
    this.water.dispose();
    this.ground.dispose();
    this.brickMaterial.dispose();
    this.propMaterial.dispose();
  }

  /** Nahes Gelände mit Kanten und Gras ersetzt die einfache Form. */
  private updateDetail(x: number, z: number): { changed: boolean; more: boolean } {
    const { load, unload } = this.detailRing.update(x, z);
    for (const { key } of unload) {
      const mesh = this.near.get(key);
      if (mesh) {
        this.root.remove(mesh);
        mesh.geometry.dispose();
      }
      this.near.delete(key);
      this.tuftSpots.delete(key);
      this.setFarVisible(key, true);
    }
    if (load) {
      this.near.set(load.key, this.terrainMesh(load.cx, load.cz, true));
      this.tuftSpots.set(load.key, this.growTufts(load));
      this.setFarVisible(load.key, false);
    }
    return { changed: load !== null || unload.length > 0, more: load !== null };
  }

  private updateContent(x: number, z: number): { changed: boolean; more: boolean } {
    const { load, unload } = this.propRing.update(x, z);
    for (const { key } of unload) this.contentSpots.delete(key);
    if (load) this.contentSpots.set(load.key, this.collectSpots(load.key));
    return { changed: load !== null || unload.length > 0, more: load !== null };
  }

  private setFarVisible(key: number, visible: boolean): void {
    const mesh = this.far.get(key);
    if (mesh) mesh.visible = visible;
  }

  private terrainMesh(cx: number, cz: number, detailed: boolean): THREE.Mesh {
    const { terrain, island } = this.layout;
    const mesh = new THREE.Mesh(
      buildTerrainGeometry(terrain, island.surfaces, cx, cz, detailed),
      this.ground,
    );
    mesh.receiveShadow = true;
    mesh.castShadow = detailed;
    this.root.add(mesh);
    return mesh;
  }

  private collectSpots(key: number): SpotsByType {
    const spots: SpotsByType = new Map();
    const add = (type: string, spot: InstanceSpot): void => {
      const list = spots.get(type);
      if (list) list.push(spot);
      else spots.set(type, [spot]);
    };
    const content = this.layout.content(key);
    content.bricks.forEach((brick, i) => {
      const shade = 1 + (hash2(key, i, 7) - 0.5) * 2 * this.bricks.colorJitter;
      const color = new THREE.Color(brick.color).multiplyScalar(shade);
      add(brickKey(brick.type), { ...brick, scale: 1, color });
    });
    for (const prop of content.props) add(propKey(prop.type), prop);
    return spots;
  }

  private refillPools(): void {
    for (const [type, pool] of this.pools) {
      const spots: InstanceSpot[] = [];
      for (const chunk of this.contentSpots.values()) spots.push(...(chunk.get(type) ?? []));
      pool.fill(spots);
    }
  }

  private growTufts(chunk: ChunkRef): InstanceSpot[] {
    const { terrain, island } = this.layout;
    const { chunkCells, cell, seed } = terrain.config;
    const spots: InstanceSpot[] = [];
    for (let iz = chunk.cz * chunkCells; iz < (chunk.cz + 1) * chunkCells; iz++) {
      for (let ix = chunk.cx * chunkCells; ix < (chunk.cx + 1) * chunkCells; ix++) {
        if (terrain.surface(ix, iz) !== 'grass') continue;
        const roll = (n: number): number => hash2(seed + n, ix, iz);
        if (roll(1) >= island.tufts.chance) continue;
        spots.push({
          x: terrain.toWorld(ix) + (roll(2) - 0.5) * cell * 0.7,
          y: terrain.level(ix, iz) * terrain.plate,
          z: terrain.toWorld(iz) + (roll(3) - 0.5) * cell * 0.7,
          yaw: roll(4) * Math.PI * 2,
          scale: 0.7 + roll(5) * 0.7,
        });
      }
    }
    return spots;
  }
}

const brickKey = (id: string): string => `brick:${id}`;
const propKey = (id: string): string => `prop:${id}`;
