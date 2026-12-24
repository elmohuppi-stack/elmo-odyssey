import type { SoundCue } from '../data/audioData';
import type { FigureRig } from '../figure/FigureRig';
import RAPIER from '@dimforge/rapier3d-compat';
import type * as THREE from 'three';
import type { Vec3 } from '../core/math';
import type { AttackDef, CombatConfig, EnemiesConfig, EnemyType } from '../data/combatSchemas';
import type { AnimationsConfig, PlayerConfig } from '../data/schemas';
import { Enemy } from '../enemy/Enemy';
import type { AwarenessState } from '../ai/Awareness';
import type { Senses } from '../ai/Sentry';
import type { EnemyDependencies } from '../enemy/enemyTypes';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import type { Player } from '../player/Player';
import { CameraShake } from '../camera/CameraShake';
import { resolveHit } from './DamageResolver';
import type { HitEffects } from '../rendering/HitEffects';
import { Director } from './Director';
import { NO_CONTEXT, type MoveContext } from './MoveSelector';
import { pickTarget } from './Targeting';
import { horizontalDirection, weaponCapsule } from './WeaponCapsule';
import { seededRandom } from '../core/Random';
import { capsulesOverlap, type Capsule } from './HitGeometry';
import type { PlayerCombat } from './PlayerCombat';
import { TimeEffects } from './TimeEffects';
import type { EnemySource, EnemySpawn } from './EnemySource';
import type { StealthSystem } from '../stealth/StealthSystem';

export interface CombatDependencies {
  /** Meldet einen Klang. */
  readonly sound: (cue: SoundCue) => void;
  readonly physics: PhysicsWorld;
  readonly scene: THREE.Scene;
  /** Trefferfunken und Ringwelle (Darstellung). */
  readonly effects: HitEffects;
  /** Der Spieler wurde getroffen, hat geblockt oder pariert (Darstellung). */
  readonly onPlayerDefended: (
    kind: 'hit' | 'blocked' | 'parried',
    push: { readonly x: number; readonly z: number },
  ) => void;
  readonly player: Player;
  readonly playerCombat: PlayerCombat;
  readonly playerConfig: PlayerConfig;
  readonly combat: CombatConfig;
  readonly attacks: ReadonlyMap<string, AttackDef>;
  readonly enemyTypes: ReadonlyMap<string, EnemyType>;
  readonly steering: EnemiesConfig['steering'];
  readonly navigation: EnemyDependencies['navigation'];
  /** Schleichen. `null` in Arena und Duell. */
  readonly stealth: StealthSystem | null;
  /** Höchstzahl gleichzeitiger Angreifer. */
  readonly maxAttackers: number;
  /** Wellen oder feste Posten. */
  readonly source: EnemySource;
  readonly animations: AnimationsConfig;
  readonly time: TimeEffects;
  readonly shake: CameraShake;
  /** Baut die Figur eines Gegnertyps (Darstellung, nicht Simulation). */
  readonly createEnemyFigure: (typeId: string) => FigureRig;
}

/** Eine Wache für Verdachtspfeile und Debug-Anzeige. */
export interface GuardView {
  readonly center: Vec3;
  readonly yaw: number;
  readonly state: AwarenessState;
  readonly meter: number;
}

/** Anzeige eines lebenden Gegners für das HUD. */
export interface EnemyView {
  readonly id: string;
  readonly center: Vec3;
  readonly health: number;
  readonly maxHealth: number;
  readonly stance: number;
  readonly maxStance: number;
  /** Kämpft; nur dann oder verletzt zeigt das HUD die Leisten. */
  readonly engaged: boolean;
  /** Wachsamkeit einer Wache, die noch nicht kämpft. */
  readonly meter: number;
}

/**
 * Kampf zwischen Spieler und Gegnern: Wellen, Gegner-Lebenszyklus, Angriffs-Tokens und Treffer.
 * Treffer brauchen eine Überlappung der Kapseln, eine freie Sichtlinie (kein Wandtreffer) und ein Ziel,
 * das in diesem Angriff noch nicht getroffen wurde (Spezifikation §5).
 */
export class CombatSystem {
  readonly director: Director;
  private enemies: Enemy[] = [];
  private spawned = 0;
  private kills = 0;

  constructor(private readonly deps: CombatDependencies) {
    this.director = new Director(deps.maxAttackers);
  }

  get killCount(): number {
    return this.kills;
  }

  get aliveCount(): number {
    return this.enemies.filter((e) => !e.isDead).length;
  }

  /** Lage der Wachen, für die Anzeigen. */
  guards(): GuardView[] {
    return this.enemies.flatMap((e) => {
      const awareness = e.isDead ? null : e.sentry?.awareness;
      if (!awareness) return [];
      const { state, meter } = awareness;
      return [{ center: e.center, yaw: e.facingYaw, state, meter }];
    });
  }

  /** Wege der lebenden Gegner, für die Debug-Anzeige. */
  paths(): Array<{ readonly y: number; readonly points: Enemy['path'] }> {
    return this.enemies.filter((e) => !e.isDead).map((e) => ({ y: e.center.y, points: e.path }));
  }

  /** Abstand zum nächsten lebenden Gegner, ohne Gegner unendlich. */
  nearestDistance(from: Vec3): number {
    let best = Infinity;
    for (const enemy of this.enemies) {
      if (enemy.isDead) continue;
      best = Math.min(best, Math.hypot(enemy.center.x - from.x, enemy.center.z - from.z));
    }
    return best;
  }

  /** Lebende Gegner für das HUD. */
  enemyViews(): EnemyView[] {
    return this.enemies
      .filter((e) => !e.isDead)
      .map((e) => ({
        id: e.id,
        center: e.center,
        health: e.vitals.health,
        maxHealth: e.vitals.maxHealth,
        stance: e.vitals.stance,
        maxStance: e.vitals.maxStance,
        engaged: e.engaged,
        meter: e.sentry?.awareness.meter ?? 0,
      }));
  }

  /**
   * Sekunden bis zum Beginn des nächsten Angriffs, der den Spieler treffen kann (Telegrafie).
   * `null`, wenn gerade keiner vorbereitet wird.
   */
  nearestThreatSeconds(): number | null {
    let best: number | null = null;
    for (const enemy of this.enemies) {
      const attack = enemy.attacking;
      if (!attack || attack.phase !== 'windup' || enemy.isDead) continue;
      const seconds = attack.secondsToImpact;
      if (best === null || seconds < best) best = seconds;
    }
    return best;
  }

  /** Anvisierter Gegner im Umkreis, bevorzugt in der gedrückten Richtung. */
  target(range: number, wish: { readonly x: number; readonly z: number }): Enemy | null {
    const alive = this.enemies.filter((e) => !e.isDead);
    return pickTarget(alive, this.deps.player.centers.current, range, wish);
  }

  /** Lage aus Sicht des Spielers für die Angriffswahl (COMBAT_MOVES §4). */
  moveContext(target: Enemy | null): MoveContext {
    const p = this.deps.player.centers.current;
    const distance = (e: Enemy): number => Math.hypot(e.center.x - p.x, e.center.z - p.z);
    const near = this.deps.combat.player.nearRange;
    return {
      ...NO_CONTEXT,
      distance: target ? distance(target) : null,
      enemiesNear: this.enemies.filter((e) => !e.isDead && distance(e) <= near).length,
      targetDown: target?.down ?? false,
      targetOpen: target?.counterOpen ?? false,
      targetGuarding: target?.guarding ?? false,
    };
  }

  /**
   * Ein Schritt nach der Spielerbewegung. `simDt` ist die Zeit dieses Schritts,
   * `slowScale` die Zeitlupe für Gegner (1 = normal).
   */
  update(simDt: number, slowScale: number): void {
    const target = this.deps.player.centers.current;
    const senses = this.sense(simDt);
    for (const enemy of this.enemies) {
      enemy.update(simDt * slowScale, target, this.deps.playerConfig.gravity, senses);
    }
    this.deps.stealth?.relayCalls(this.enemies);
    this.enemyAttacks();
    this.playerAttacks();

    const alive = new Map(this.enemies.filter((e) => !e.isDead).map((e) => [e.id, e.center]));
    const orders = this.deps.source.update(simDt, target, alive);
    for (const key of orders.despawn) this.removeEnemy(key);
    for (const spawn of orders.spawn) this.spawnEnemy(spawn);
  }

  private sense(dt: number): Senses | null {
    const { stealth, player } = this.deps;
    const at = { center: player.centers.current, state: player.state };
    return stealth?.step(dt, at, this.enemies, (from, to) => this.clearLine(from, to)) ?? null;
  }

  /** Der Spieler beginnt einen Angriff: Gegner in Reichweite können blocken. */
  announceAttack(range: number): void {
    const p = this.deps.player.centers.current;
    for (const enemy of this.enemies) {
      if (Math.hypot(enemy.center.x - p.x, enemy.center.z - p.z) <= range) enemy.noticeAttack();
    }
  }

  /** Gegner-Figuren für den Zeitpunkt `alpha` zwischen zwei Simulationsschritten darstellen. */
  view(alpha: number): void {
    for (const enemy of this.enemies) enemy.view(alpha);
  }

  /** Alle Gegner entfernen und die Gegnerquelle zurücksetzen (nach Tod oder Neustart). */
  reset(): void {
    for (const enemy of this.enemies) this.dismantle(enemy);
    this.enemies = [];
    this.director.reset();
    this.deps.source.reset();
    this.deps.stealth?.reset();
    this.spawned = 0;
    this.kills = 0;
  }

  private dismantle(enemy: Enemy): void {
    if (!enemy.isDead) enemy.removeBody();
    this.deps.scene.remove(enemy.rig.root);
    enemy.dispose();
  }

  /** Nimmt einen lebenden Gegner ohne Kampf aus der Welt (Spieler ist weit weg). */
  private removeEnemy(key: string): void {
    const enemy = this.enemies.find((e) => e.id === key && !e.isDead);
    if (!enemy) return;
    this.director.release(key);
    this.dismantle(enemy);
    this.enemies = this.enemies.filter((e) => e !== enemy);
  }

  private spawnEnemy({ key, typeId, center: spawn, yaw, patrol }: EnemySpawn): void {
    const type = this.deps.enemyTypes.get(typeId);
    if (!type) throw new Error(`Gegnertyp "${typeId}" fehlt`);
    // Rest eines früheren Gegners an diesem Posten.
    const old = this.enemies.find((e) => e.id === key);
    if (old) {
      this.dismantle(old);
      this.enemies = this.enemies.filter((e) => e !== old);
    }
    this.spawned += 1;
    const target = this.deps.player.centers.current;
    const facing = yaw ?? Math.atan2(-(target.x - spawn.x), -(target.z - spawn.z));

    const enemy = new Enemy(
      key,
      type,
      spawn,
      facing,
      {
        physics: this.deps.physics,
        player: this.deps.playerConfig,
        combat: this.deps.combat,
        attacks: this.deps.attacks,
        animations: this.deps.animations,
        director: this.director,
        steering: this.deps.steering,
        navigation: this.deps.navigation,
        random: seededRandom(this.spawned * 7919),
      },
      this.spawned % 2 === 0 ? 1 : -1,
      this.deps.createEnemyFigure(typeId),
      { points: patrol ?? [spawn], yaw: facing },
    );
    this.deps.scene.add(enemy.rig.root);
    this.enemies.push(enemy);
  }

  /** Gegner-Angriffe in ihrer Trefferzeit treffen den Spieler (Ausweichen, Parade, Block, Treffer). */
  private enemyAttacks(): void {
    const { playerCombat, player, combat, time, shake } = this.deps;
    if (playerCombat.state === 'dead') return;
    const body = this.playerBody();
    for (const enemy of this.enemies) {
      if (enemy.isDead) continue;
      const attack = enemy.attacking;
      if (!attack || !attack.hitActive || attack.wasHit('player')) continue;
      const weapon = weaponCapsule(enemy.center, enemy.facingYaw, attack.def);
      if (!capsulesOverlap(weapon, body)) continue;
      if (!this.clearLine(enemy.center, player.centers.current)) continue;

      attack.markHit('player');
      const outcome = resolveHit(attack.def, playerCombat.defenderState());
      this.deps.stealth?.noises.emit(player.centers.current, 'combat');
      playerCombat.applyHit(outcome);
      if (outcome.kind === 'hit' || outcome.kind === 'blocked' || outcome.kind === 'parried') {
        this.deps.onPlayerDefended(
          outcome.kind,
          horizontalDirection(enemy.center, player.centers.current),
        );
      }
      if (outcome.kind === 'parried') {
        enemy.parried(combat.player.parry.staggerSeconds, combat.player.parry.counterWindow);
        time.addHitStop(attack.def.hitStop);
      } else if (outcome.kind === 'hit' || outcome.kind === 'blocked') {
        time.addHitStop(attack.def.hitStop);
        if (outcome.kind === 'hit') {
          shake.trigger(combat.feedback.cameraShakeAmplitude, combat.feedback.cameraShakeSeconds);
        }
      }
    }
  }

  /** Der Spieler trifft mit seinem Angriff in der Trefferzeit. */
  private playerAttacks(): void {
    const { playerCombat, player, combat, time, shake } = this.deps;
    const attack = playerCombat.attack;
    if (!attack || !attack.hitActive) return;
    const p = player.centers.current;
    const weapon = weaponCapsule(p, player.facingYaw, attack.def);
    for (const enemy of this.enemies) {
      if (enemy.isDead || attack.wasHit(enemy.id)) continue;
      if (!capsulesOverlap(weapon, this.enemyBody(enemy.center))) continue;
      if (!this.clearLine(p, enemy.center)) continue;

      attack.markHit(enemy.id);
      const open = enemy.counterOpen && attack.def.id === 'counter';
      const push = horizontalDirection(p, enemy.center);
      const result = enemy.takeHit(
        attack.def,
        open ? combat.player.parry.counterMultiplier : 1,
        push,
      );
      this.deps.effects.burst(enemy.center, push);
      this.deps.stealth?.noises.emit(enemy.center, 'combat');
      this.deps.sound(result === 'dead' ? 'fall' : result === 'blocked' ? 'clang' : 'hit');
      if (result !== 'blocked') playerCombat.onDealtHit();
      if (result === 'dead') {
        playerCombat.onKill();
        this.kills += 1;
      }
      const speed = attack.def.knockback * combat.feedback.knockbackSpeedScale;
      if (speed > 0 && result !== 'dead') enemy.pushBack(push.x, push.z, speed);
      time.addHitStop(attack.def.hitStop);
      shake.trigger(combat.feedback.cameraShakeAmplitude, combat.feedback.cameraShakeSeconds);
    }
  }

  /** Wahr, wenn zwischen beiden Punkten keine feste Wand steht. Figuren zählen nicht als Hindernis. */
  private clearLine(from: Vec3, to: Vec3): boolean {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dz = to.z - from.z;
    const distance = Math.hypot(dx, dy, dz);
    if (distance < 1e-6) return true;
    const dir = { x: dx / distance, y: dy / distance, z: dz / distance };
    const characters = this.characterHandles();
    const hit = this.deps.physics.world.castRay(
      new RAPIER.Ray(from, dir),
      distance,
      true,
      undefined,
      undefined,
      undefined,
      undefined,
      (collider) => !characters.has(collider.handle),
    );
    return hit === null;
  }

  private characterHandles(): Set<number> {
    const handles = new Set<number>([this.deps.player.shape.handle]);
    for (const enemy of this.enemies) {
      if (!enemy.isDead) handles.add(enemy.body.shape.handle);
    }
    return handles;
  }

  private playerBody(): Capsule {
    return this.bodyCapsule(this.deps.player.centers.current);
  }

  private enemyBody(center: Vec3): Capsule {
    return this.bodyCapsule(center);
  }

  private bodyCapsule(center: Vec3): Capsule {
    const { halfHeight, radius } = this.deps.playerConfig.capsule;
    return {
      a: { x: center.x, y: center.y - halfHeight, z: center.z },
      b: { x: center.x, y: center.y + halfHeight, z: center.z },
      radius,
    };
  }
}
