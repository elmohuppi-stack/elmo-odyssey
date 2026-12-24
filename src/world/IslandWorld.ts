import type * as THREE from 'three';
import type { NavGrid } from '../ai/NavGrid';
import type { Vec3 } from '../core/math';
import type { GrottoConfig } from '../data/grottoData';
import type { LookConfig } from '../data/lookSchemas';
import type { SceneryConfig } from '../data/sceneryData';
import type { OutdoorLevels } from '../audio/AmbienceLoop';
import type { BricksConfig } from '../data/worldSchemas';
import type { BreakablesConfig } from '../data/breakableData';
import type { AnimationsConfig } from '../data/schemas';
import { BreakableView } from '../rendering/BreakableView';
import { BreakableField } from './BreakableField';
import { Breakables, type Strike, type StrikeHit } from './Breakables';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import { HideoutView } from '../rendering/HideoutView';
import type { StealthConfig } from '../data/stealthData';
import { GrottoView } from '../rendering/GrottoView';
import { IslandView } from '../rendering/IslandView';
import type { Ambience } from '../rendering/Lighting';
import type { GameWorld } from './GameWorld';
import { isInGrotto, planGrotto } from './Grotto';
import type { IslandLayout } from './IslandLayout';
import { IslandPhysics } from './IslandPhysics';

export interface IslandContext {
  readonly physics: PhysicsWorld;
  readonly scene: THREE.Scene;
  /** Legt den Schattenbereich der Sonne um einen Punkt. */
  readonly focusShadow: (point: Vec3) => void;
  readonly setAmbience: (ambience: Ambience | null) => void;
  /** Wie stark der Wind gerade zu hören ist. */
  readonly setOutdoors: (levels: OutdoorLevels) => void;
}

/** Begehbare Insel samt Grotte: Kollision und Darstellung folgen dem Spieler in Chunks. */
export class IslandWorld implements GameWorld {
  private readonly physics: IslandPhysics;
  private readonly view: IslandView;
  private readonly grottoView: GrottoView;
  private readonly breakables: BreakableField;
  private readonly hideouts: HideoutView;
  private indoor = false;

  constructor(
    private readonly context: IslandContext,
    private readonly layout: IslandLayout,
    bricks: BricksConfig,
    look: LookConfig,
    private readonly grotto: GrottoConfig,
    breakables: BreakablesConfig,
    shatter: AnimationsConfig['shatter'],
    scenery: SceneryConfig,
    nav: NavGrid,
    hideoutLook: StealthConfig['hideoutLook'],
  ) {
    const { physics, scene } = context;
    this.physics = new IslandPhysics(physics, layout);
    this.view = new IslandView(scene, layout, bricks, look.props, scenery);
    this.hideouts = new HideoutView(scene, layout.island.hideouts, hideoutLook, (x, z) =>
      layout.terrain.heightAt(x, z),
    );
    const plan = planGrotto(grotto);
    // Die Grotte steht fest; sie liegt tief unter allem anderen.
    for (const box of plan.solids) physics.createSolid(box);
    this.grottoView = new GrottoView(scene, plan, grotto);
    const state = new Breakables(layout.breakables, breakables.types, breakables.strikeMargin);
    const view = new BreakableView(scene, state, breakables, look.props, shatter);
    this.breakables = new BreakableField(physics, state, view, nav);
  }

  fixedUpdate(player: Vec3): void {
    this.physics.update(player.x, player.z);
  }

  frame(seconds: number, player: Vec3): void {
    this.view.update(seconds, player.x, player.z);
    this.breakables.update(seconds);
    this.context.focusShadow(player);
    this.enter(isInGrotto(this.grotto, player.y));
    this.context.setOutdoors({ wind: this.indoor ? 0 : 1 });
  }

  depth(x: number, z: number): number {
    return -this.layout.terrain.heightAt(x, z);
  }

  strike(strike: Strike): StrikeHit[] {
    return this.breakables.strike(strike);
  }

  reset(): void {
    this.breakables.reset();
  }

  settle(at: Vec3): void {
    this.physics.settle(at.x, at.z);
    this.view.settle(at.x, at.z);
    this.enter(isInGrotto(this.grotto, at.y));
  }

  dispose(): void {
    this.view.dispose();
    this.hideouts.dispose();
    this.breakables.dispose();
    this.grottoView.dispose();
    this.physics.dispose();
  }

  private enter(indoor: boolean): void {
    if (indoor === this.indoor) return;
    this.indoor = indoor;
    this.view.setVisible(!indoor);
    this.grottoView.setVisible(indoor);
    this.context.setAmbience(indoor ? this.grotto.ambience : null);
  }
}
