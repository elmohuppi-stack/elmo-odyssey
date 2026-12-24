import type { Collider } from '@dimforge/rapier3d-compat';
import type { NavGrid } from '../ai/NavGrid';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import type { BreakableView } from '../rendering/BreakableView';
import type { Breakables, Strike, StrikeHit } from './Breakables';

/** Hält Treffer, Kollision und Bild der zerstörbaren Dinge zusammen. */
export class BreakableField {
  private readonly colliders = new Map<number, Collider>();

  constructor(
    private readonly physics: PhysicsWorld,
    private readonly state: Breakables,
    private readonly view: BreakableView | null,
    /** Stehendes sperrt auch die Wege der Gegner. */
    private readonly nav: NavGrid | null = null,
  ) {
    this.build();
  }

  strike(strike: Strike): StrikeHit[] {
    const hits = this.state.strike(strike);
    const broken = hits.filter((hit) => hit.broke);
    for (const { item } of broken) {
      const collider = this.colliders.get(item.id);
      if (collider) this.physics.removeSolid(collider);
      this.colliders.delete(item.id);
      this.nav?.removeBlocker(item.id);
      const { a, b } = strike.weapon;
      const away = { x: item.x - a.x, z: item.z - a.z };
      const length = Math.hypot(away.x, away.z) || Math.hypot(b.x - a.x, b.z - a.z) || 1;
      this.view?.burst(item, { x: away.x / length, z: away.z / length });
    }
    if (broken.length > 0) this.view?.refresh();
    return hits;
  }

  reset(): void {
    this.state.reset();
    this.build();
    this.view?.clearDebris();
    this.view?.refresh();
  }

  update(seconds: number): void {
    this.view?.update(seconds);
  }

  dispose(): void {
    for (const collider of this.colliders.values()) this.physics.removeSolid(collider);
    this.colliders.clear();
    this.view?.dispose();
  }

  private build(): void {
    for (const item of this.state.items) {
      if (this.colliders.has(item.id)) continue;
      const { x, y, z, yaw, half } = item;
      const box = { x, y: y + half.y, z, hx: half.x, hy: half.y, hz: half.z, yaw };
      this.colliders.set(item.id, this.physics.createSolid(box));
      this.nav?.addBlocker(item.id, box);
    }
  }
}
