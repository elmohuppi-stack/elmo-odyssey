import type * as THREE from 'three';
import type { LookConfig } from '../data/lookSchemas';
import type { TestWorld } from '../data/schemas';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import { BrickInstancer } from '../rendering/BrickInstancer';
import { PropView } from '../rendering/PropView';
import { WorldView } from '../rendering/WorldView';
import type { GameWorld } from './GameWorld';
import { buildTestWorldPhysics } from './TestWorld';

/** Arena und Duell: kleine feste Welt aus Quadern, Kacheln und Deko. */
export class ArenaWorld implements GameWorld {
  private readonly parts: ReadonlyArray<{ dispose(): void }>;

  constructor(physics: PhysicsWorld, scene: THREE.Scene, data: TestWorld, look: LookConfig) {
    buildTestWorldPhysics(physics, data);
    this.parts = [
      new WorldView(scene, data),
      new BrickInstancer(scene, look),
      new PropView(scene, look),
    ];
  }

  fixedUpdate(): void {
    // Steht fest, nichts nachzuladen.
  }

  frame(): void {
    // Keine bewegten Teile.
  }

  depth(): number {
    return 0;
  }

  strike(): [] {
    return [];
  }

  reset(): void {
    // Nichts Zerbrechliches.
  }

  settle(): void {
    // Alles ist seit dem Aufbau da.
  }

  dispose(): void {
    for (const part of this.parts) part.dispose();
  }
}
