import { approachAngle, clamp01, lerp, type Vec3 } from '../core/math';
import type { AttackDef, EnemyType } from '../data/combatSchemas';
import type { AnimationsConfig, PlayerConfig } from '../data/schemas';
import { Animator } from '../animation/Animator';
import {
  applyOffset,
  HitSpring,
  hitFrame,
  hitPeak,
  type HitFeelConfig,
} from '../animation/HitReaction';
import { FigureShatter } from '../rendering/FigureShatter';
import { AttackTimeline } from '../combat/AttackTimeline';
import { Director } from '../combat/Director';
import { Vitals } from '../combat/Vitals';
import type { FigureRig } from '../figure/FigureRig';
import { CharacterBody } from '../physics/CharacterBody';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import { EnemyBrain } from './EnemyBrain';

const GLOW_WHITE = 0xffffff;
const GLOW_RED = 0xff3030;
const TURN_SPEED = 6;
const KNOCKBACK_DECAY = 8;
const MOVING_SPEED = 0.2;

/** Folge eines Treffers am Gegner: nichts, wehrlos oder tot. */
export type EnemyHitResult = 'none' | 'stunned' | 'dead';

/**
 * Ein Gegner: Körper, Figur, Werte, Angriffe und Entscheidungen. Der Kampf (Treffer, Tokens, Wellen)
 * liegt im `CombatSystem`. Die Figur wird über `view` dargestellt, die Simulation läuft in `update`.
 */
export class Enemy {
  readonly body: CharacterBody;
  readonly vitals: Vitals;
  private readonly animator: Animator;
  private readonly brain: EnemyBrain;
  private timeline: AttackTimeline | null = null;
  private staggerLeft = 0;
  private counterLeft = 0;
  private flashLeft = 0;
  /** Treffer-Feder: schwingt die Figur nach jedem Treffer aus. */
  private readonly spring: HitSpring;
  private readonly feel: HitFeelConfig;
  private readonly shatterFeel: AnimationsConfig['shatter'];
  private readonly getUpSeconds: number;
  /** Gegner liegt nach einem Haltungsbruch (Niederschlag statt Wehrlos-Pose). */
  private knocked = false;
  /** Stoßrichtung des letzten Treffers, für den Zerfall. */
  private lastPush = { x: 0, z: 0 };
  private shatter: FigureShatter | null = null;
  /** Reaktions-Clip läuft (Treffer); endet, wenn der Clip zu Ende ist. */
  private reacting = false;
  private knockback: Vec3 = { x: 0, y: 0, z: 0 };
  private facing: number;
  private verticalVelocity = 0;
  private moving = false;
  private avoidLeft = 0;
  private dead = false;
  private previousCenter: Vec3;
  private currentCenter: Vec3;

  constructor(
    readonly id: string,
    readonly type: EnemyType,
    readonly attack: AttackDef,
    spawn: Vec3,
    facing: number,
    physics: PhysicsWorld,
    private readonly player: PlayerConfig,
    animations: AnimationsConfig,
    private readonly director: Director,
    private readonly steering: { readonly avoidSeconds: number; readonly avoidAngleDeg: number },
    /** Seite der Umgehung (1 oder −1). Bleibt pro Gegner gleich, damit er nicht zwischen den Seiten pendelt. */
    private readonly avoidSign: 1 | -1,
    /** Darstellung; gebaut aus dem Outfit des Gegnertyps (look.json). */
    readonly figure: FigureRig,
  ) {
    this.body = new CharacterBody(physics, {
      halfHeight: player.capsule.halfHeight,
      radius: player.capsule.radius,
      spawn,
      controller: player.controller,
    });
    this.vitals = new Vitals({
      maxHealth: type.maxHealth,
      maxStance: type.maxStance,
      regenPerSecond: 0,
      regenDelay: 0,
    });
    this.brain = new EnemyBrain({
      detectRange: type.detectRange,
      attackRange: type.attackRange,
      cooldownSeconds: type.cooldownSeconds,
    });
    this.animator = new Animator(animations);
    this.feel = animations.hitReaction;
    this.spring = new HitSpring(animations.hitReaction);
    this.shatterFeel = animations.shatter;
    this.getUpSeconds = animations.clips.getUp?.duration ?? 0;
    this.facing = facing;
    this.previousCenter = spawn;
    this.currentCenter = spawn;
  }

  get center(): Vec3 {
    return this.currentCenter;
  }

  get isDead(): boolean {
    return this.dead;
  }

  /** Laufender Angriff (für Treffer und Telegrafie). */
  get attacking(): AttackTimeline | null {
    return this.timeline;
  }

  /** Gerade wehrlos (Parade oder gebrochene Haltung). */
  get stunned(): boolean {
    return this.staggerLeft > 0;
  }

  /** Nach einer Parade: Der Spieler darf jetzt kontern. */
  get counterOpen(): boolean {
    return this.counterLeft > 0;
  }

  /** Forwardrichtung (Gierwinkel), wie bei der Spielerfigur. */
  get facingYaw(): number {
    return this.facing;
  }

  /**
   * Ein fester Simulationsschritt. `dt` ist bereits um Zeitlupe bereinigt.
   * `target` ist der Mittelpunkt des Spielers.
   */
  update(dt: number, target: Vec3, gravity: number): void {
    this.previousCenter = this.currentCenter;
    if (this.dead) {
      this.shatter?.update(dt);
      return;
    }

    this.vitals.update(dt);
    this.spring.update(dt);
    this.flashLeft = Math.max(0, this.flashLeft - dt);
    this.counterLeft = Math.max(0, this.counterLeft - dt);
    if (this.staggerLeft > 0) {
      this.staggerLeft = Math.max(0, this.staggerLeft - dt);
      if (this.staggerLeft === 0) {
        this.vitals.restoreStance();
        this.knocked = false;
      }
    }

    if (this.timeline) {
      this.timeline.update(dt);
      if (this.timeline.finished) this.endAttack();
    }

    const distance = Math.hypot(target.x - this.currentCenter.x, target.z - this.currentCenter.z);
    const busy = this.timeline !== null || this.staggerLeft > 0;
    const decision = this.brain.update(dt, { distance, busy });
    if (!busy && decision.wantsAttack && this.director.request(this.id)) {
      this.timeline = new AttackTimeline(this.attack);
    }

    let vx = 0;
    let vz = 0;
    const free = this.timeline === null && this.staggerLeft <= 0;
    if (free && decision.mode === 'approach') {
      const dx = target.x - this.currentCenter.x;
      const dz = target.z - this.currentCenter.z;
      const len = Math.hypot(dx, dz);
      if (len > 1e-6) {
        vx = (dx / len) * this.type.moveSpeed;
        vz = (dz / len) * this.type.moveSpeed;
      }
    }
    if (this.avoidLeft > 0) {
      // Umgehung: seitlich ausweichen, solange ein Hindernis den direkten Weg blockiert.
      this.avoidLeft = Math.max(0, this.avoidLeft - dt);
      const angle = (this.avoidSign * this.steering.avoidAngleDeg * Math.PI) / 180;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      [vx, vz] = [vx * cos - vz * sin, vx * sin + vz * cos];
    }
    const turns =
      this.staggerLeft <= 0 &&
      (this.timeline === null || this.timeline.phase === 'windup') &&
      decision.mode !== 'idle';
    if (turns) {
      const desired = Math.atan2(
        -(target.x - this.currentCenter.x),
        -(target.z - this.currentCenter.z),
      );
      this.facing = approachAngle(this.facing, desired, TURN_SPEED * dt);
    }

    this.knockback = {
      x: this.knockback.x * Math.exp(-KNOCKBACK_DECAY * dt),
      y: 0,
      z: this.knockback.z * Math.exp(-KNOCKBACK_DECAY * dt),
    };
    this.verticalVelocity =
      this.body.grounded && this.verticalVelocity <= 0 ? 0 : this.verticalVelocity - gravity * dt;
    const requested = {
      x: (vx + this.knockback.x) * dt,
      y: this.verticalVelocity * dt,
      z: (vz + this.knockback.z) * dt,
    };
    const applied = this.body.move(requested);
    const wanted = Math.hypot(vx, vz) * dt;
    const moved = Math.hypot(applied.x, applied.z);
    if (wanted > 1e-6 && moved < wanted * 0.5 && this.avoidLeft <= 0) {
      this.avoidLeft = this.steering.avoidSeconds;
    }
    if (this.body.grounded && this.verticalVelocity < 0) this.verticalVelocity = 0;
    this.currentCenter = this.body.center;
    this.moving = Math.hypot(vx, vz) > MOVING_SPEED;

    if (this.reacting && this.animator.finished) this.reacting = false;
    if (!this.reacting) this.animator.setClip(this.bodyClip());
    this.animator.update(dt);
  }

  /**
   * Schiebt den Gegner zurück (Rückstoß). `speed` in m/s, klingt schnell ab.
   */
  pushBack(dirX: number, dirZ: number, speed: number): void {
    this.knockback = { x: dirX * speed, y: 0, z: dirZ * speed };
  }

  /** Verletzt den Gegner. Liefert die Folge: Tod, Wehrlosigkeit oder nichts. */
  takeHit(
    damage: number,
    stanceDamage: number,
    flashSeconds: number,
    hit: { readonly reaction: string; readonly push: { readonly x: number; readonly z: number } },
  ): EnemyHitResult {
    if (this.dead) return 'none';
    this.flashLeft = flashSeconds;
    this.lastPush = { x: hit.push.x, z: hit.push.z };
    this.spring.trigger(hitPeak(hitFrame(hit.push, this.facing), this.feel));
    this.vitals.takeDamage(damage);
    if (this.vitals.dead) {
      this.die();
      return 'dead';
    }
    if (this.vitals.takeStanceDamage(stanceDamage)) {
      this.stagger(this.type.staggerSeconds, 0);
      this.knocked = true;
      return 'stunned';
    }
    this.reacting = true;
    this.animator.play(hit.reaction);
    return 'none';
  }

  /** Parade: Angriff bricht ab, Gegner ist wehrlos und der Spieler kann kontern. */
  parried(staggerSeconds: number, counterWindow: number): void {
    this.counterLeft = counterWindow;
    this.stagger(staggerSeconds, counterWindow);
  }

  /** Stellt die Darstellung für den Zeitpunkt `alpha` zwischen zwei Simulationsschritten ein. */
  view(alpha: number): void {
    const k = clamp01(alpha);
    const c = {
      x: lerp(this.previousCenter.x, this.currentCenter.x, k),
      y: lerp(this.previousCenter.y, this.currentCenter.y, k),
      z: lerp(this.previousCenter.z, this.currentCenter.z, k),
    };
    const root = this.figure.root;
    root.position.set(c.x, this.dead ? c.y - 0.6 : c.y, c.z);
    root.rotation.set(0, this.facing, 0);
    this.figure.applyPose(applyOffset(this.animator.pose(), this.spring.offset()));
    this.figure.setGlow(...this.glow());
    this.figure.marker.show(this.markerKind());
    this.figure.setOutline(this.timeline !== null && !this.dead);
  }

  dispose(): void {
    this.shatter?.dispose();
    this.shatter = null;
    this.figure.dispose();
  }

  /** Entfernt den Körper aus der Physik (beim Tod und beim Zurücksetzen). */
  removeBody(): void {
    this.body.remove();
  }

  /** Telegrafie: weiß = parierbar, rot = nur ausweichen. Stärke steigt bis zum Treffer. */
  private glow(): [number | null, number] {
    if (this.flashLeft > 0) return [GLOW_WHITE, 1];
    const timeline = this.timeline;
    if (timeline && timeline.phase === 'windup') {
      const progress = clamp01(timeline.elapsedSeconds / this.attack.windup);
      return [this.attack.parryable ? GLOW_WHITE : GLOW_RED, 0.15 + 0.85 * progress];
    }
    return [null, 0];
  }

  /** Symbol über dem Kopf: "!" in der Telegrafie, "?" im Konter-Fenster. */
  private markerKind(): 'alert' | 'counter' | null {
    if (this.dead) return null;
    if (this.counterOpen) return 'counter';
    if (this.timeline && this.timeline.phase === 'windup') return 'alert';
    return null;
  }

  /** Clip ohne Treffer: Wehrlosigkeit, Niederschlag, Aufstehen, Angriff, Gehen oder Stehen. */
  private bodyClip(): string {
    if (this.staggerLeft > 0) {
      if (!this.knocked) return 'stagger';
      return this.staggerLeft > this.getUpSeconds ? 'knockdown' : 'getUp';
    }
    if (this.timeline) return this.attack.pose;
    return this.moving ? 'walk' : 'idle';
  }

  private stagger(seconds: number, counterWindow: number): void {
    this.endAttack();
    this.staggerLeft = Math.max(this.staggerLeft, seconds);
    this.counterLeft = counterWindow;
  }

  private endAttack(): void {
    if (this.timeline) {
      this.timeline = null;
      this.director.release(this.id);
      this.brain.notifyAttackEnded();
    }
  }

  /** Tod: Körper weg, Symbol aus, Figur zerfällt in Teile (Darstellung). */
  private die(): void {
    this.dead = true;
    this.endAttack();
    this.staggerLeft = 0;
    this.knocked = false;
    this.removeBody();
    this.figure.marker.show(null);
    const scene = this.figure.root.parent;
    if (scene) {
      const floorY =
        this.currentCenter.y - (this.player.capsule.halfHeight + this.player.capsule.radius);
      this.shatter = new FigureShatter(scene, this.shatterFeel, floorY);
      this.shatter.explode(this.figure.breakParts, this.lastPush);
    }
    this.figure.root.visible = false;
  }
}
