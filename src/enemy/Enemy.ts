import { directionClip, type LocalMove } from '../animation/StanceClips';
import { AttackTimeline } from '../combat/AttackTimeline';
import type { Director } from '../combat/Director';
import { lungeSpeed, lungeTravel } from '../combat/Lunge';
import { Vitals } from '../combat/Vitals';
import { approachAngle, clamp01, lerp, type Vec3 } from '../core/math';
import type { Random } from '../core/Random';
import type { AttackDef, CombatConfig, EnemyType } from '../data/combatSchemas';
import type { AnimationsConfig, PlayerConfig } from '../data/schemas';
import type { FigureRig } from '../figure/FigureRig';
import { CharacterBody } from '../physics/CharacterBody';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import { AttackPlan } from './AttackPlan';
import { EnemyBrain } from './EnemyBrain';
import { EnemyFigure, type EnemyLook } from './EnemyFigure';
import { Footwork } from './Footwork';

const TURN_SPEED = 7;
const KNOCKBACK_DECAY = 8;
/** Anteil des Ausholens, nach dem ein angetäuschter Angriff abbricht, und Pause bis zum echten. */
const FEINT_AT = 0.55;
const FEINT_PAUSE = 0.25;

/** Folge eines Treffers am Gegner. */
export type EnemyHitResult = 'none' | 'blocked' | 'stunned' | 'dead';

export interface EnemyDependencies {
  readonly physics: PhysicsWorld;
  readonly player: PlayerConfig;
  readonly combat: CombatConfig;
  readonly attacks: ReadonlyMap<string, AttackDef>;
  readonly animations: AnimationsConfig;
  readonly director: Director;
  readonly steering: { readonly avoidSeconds: number; readonly avoidAngleDeg: number };
  readonly random: Random;
}

/**
 * Ein Gegner: Körper, Werte, Angriffe, Block und Beinarbeit (Spezifikation COMBAT_MOVES §5).
 * Treffer, Tokens und Wellen liegen im `CombatSystem`, die Darstellung in `EnemyFigure`.
 */
export class Enemy {
  readonly body: CharacterBody;
  readonly vitals: Vitals;
  private readonly figure: EnemyFigure;
  private readonly brain: EnemyBrain;
  private readonly plan: AttackPlan;
  private readonly footwork: Footwork;
  private timeline: AttackTimeline | null = null;
  private travel = 0;
  private feint = false;
  private staggerLeft = 0;
  private counterLeft = 0;
  private hitStunLeft = 0;
  private guardLeft = 0;
  /** Liegt nach einem Haltungsbruch am Boden. */
  private knocked = false;
  private knockback = { x: 0, z: 0 };
  private verticalVelocity = 0;
  private move: LocalMove = { forward: 0, side: 0 };
  private avoidLeft = 0;
  private dead = false;
  private previousCenter: Vec3;
  private currentCenter: Vec3;

  constructor(
    readonly id: string,
    readonly type: EnemyType,
    spawn: Vec3,
    private facing: number,
    private readonly deps: EnemyDependencies,
    /** Seite der Umgehung (1 oder −1), bleibt pro Gegner gleich. */
    private readonly avoidSign: 1 | -1,
    rig: FigureRig,
  ) {
    const { capsule, controller } = deps.player;
    this.body = new CharacterBody(deps.physics, {
      halfHeight: capsule.halfHeight,
      radius: capsule.radius,
      spawn,
      controller,
    });
    this.vitals = new Vitals({
      maxHealth: type.maxHealth,
      maxStance: type.maxStance,
      regenPerSecond: 0,
      regenDelay: 0,
    });
    this.plan = new AttackPlan(type.attacks, deps.random);
    this.footwork = new Footwork(type.footwork, deps.random);
    this.brain = new EnemyBrain({
      detectRange: type.detectRange,
      attackRange: this.plan.next.maxRange,
      cooldownSeconds: type.cooldownSeconds,
    });
    this.figure = new EnemyFigure(rig, deps.animations);
    this.previousCenter = spawn;
    this.currentCenter = spawn;
  }

  get rig(): FigureRig {
    return this.figure.rig;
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

  /** Offen für einen Konter (nach Parade oder Blockbruch). */
  get counterOpen(): boolean {
    return this.counterLeft > 0 && !this.knocked;
  }

  /** Liegt am Boden und steht noch nicht auf: Ziel für den Finisher. */
  get down(): boolean {
    return this.knocked && this.staggerLeft > this.getUpSeconds;
  }

  get guarding(): boolean {
    return this.guardLeft > 0;
  }

  /** Blickrichtung (Gierwinkel), wie bei der Spielerfigur. */
  get facingYaw(): number {
    return this.facing;
  }

  /** Bleibt mindestens so lange liegen, damit ein Finisher ihn am Boden trifft. */
  holdDown(seconds: number): void {
    if (this.down) this.staggerLeft = Math.max(this.staggerLeft, this.getUpSeconds + seconds);
  }

  /** Der Spieler schlägt zu: vielleicht rechtzeitig den Schild heben. */
  noticeAttack(): void {
    if (this.dead || this.timeline || this.staggerLeft > 0) return;
    if (this.deps.random() < this.type.guard.chance) this.guardLeft = this.type.guard.seconds;
  }

  /** Ein fester Schritt. `dt` ist um Zeitlupe bereinigt, `target` die Mitte des Spielers. */
  update(dt: number, target: Vec3, gravity: number): void {
    this.previousCenter = this.currentCenter;
    if (!this.dead) {
      this.updateTimers(dt);
      this.updateAttack(dt, target);
      const velocity = this.decide(dt, target);
      this.applyMovement(dt, velocity, gravity);
    }
    this.figure.update(dt, this.look());
  }

  /** Schiebt den Gegner zurück. `speed` in m/s, klingt schnell ab. */
  pushBack(dirX: number, dirZ: number, speed: number): void {
    this.knockback = { x: dirX * speed, z: dirZ * speed };
  }

  /** Trifft den Gegner. `factor` verstärkt Schaden (Konter). */
  takeHit(
    def: AttackDef,
    factor: number,
    push: { readonly x: number; readonly z: number },
  ): EnemyHitResult {
    if (this.dead) return 'none';
    const flash = this.deps.combat.feedback.enemyFlashSeconds;
    const fromFront = -push.x * Math.sin(this.facing) - push.z * Math.cos(this.facing) < 0;
    const guarded = this.guarding && fromFront;
    if (guarded && !def.guardBreak) {
      this.figure.hit(push, this.facing, 0, 'guardHit');
      this.brain.ready();
      return 'blocked';
    }
    this.vitals.takeDamage(def.damage * factor);
    this.guardLeft = 0;
    if (this.vitals.dead) {
      this.figure.hit(push, this.facing, flash, null);
      this.die();
      return 'dead';
    }
    if (this.knocked) {
      this.figure.hit(push, this.facing, flash, null);
      return 'none';
    }
    if (this.vitals.takeStanceDamage(def.stanceDamage * factor)) {
      this.figure.hit(push, this.facing, flash, null);
      this.stagger(this.type.staggerSeconds, 0);
      this.knocked = true;
      return 'stunned';
    }
    if (guarded) {
      const { staggerSeconds, counterWindow } = this.deps.combat.player.parry;
      this.stagger(staggerSeconds, counterWindow);
      this.figure.hit(push, this.facing, flash, 'guardBroken');
      return 'stunned';
    }
    // Rote Angriffe laufen durch, alle anderen bricht ein Treffer ab.
    if (this.timeline && !this.timeline.def.parryable) {
      this.figure.hit(push, this.facing, flash, null);
      return 'none';
    }
    this.endAttack();
    this.hitStunLeft = this.type.hitStunSeconds;
    this.figure.hit(push, this.facing, flash, def.reaction);
    return 'none';
  }

  /** Parade: Angriff bricht ab, Gegner ist wehrlos und der Spieler kann kontern. */
  parried(staggerSeconds: number, counterWindow: number): void {
    this.stagger(staggerSeconds, counterWindow);
    this.figure.hit({ x: 0, z: 0 }, this.facing, 0, 'guardBroken');
  }

  /** Darstellung für den Zeitpunkt `alpha` zwischen zwei Simulationsschritten. */
  view(alpha: number): void {
    const k = clamp01(alpha);
    const from = this.previousCenter;
    const to = this.currentCenter;
    this.figure.view(
      { x: lerp(from.x, to.x, k), y: lerp(from.y, to.y, k), z: lerp(from.z, to.z, k) },
      this.facing,
      this.look(),
    );
  }

  dispose(): void {
    this.figure.dispose();
  }

  /** Entfernt den Körper aus der Physik (beim Tod und beim Zurücksetzen). */
  removeBody(): void {
    this.body.remove();
  }

  private updateTimers(dt: number): void {
    this.vitals.update(dt);
    this.counterLeft = Math.max(0, this.counterLeft - dt);
    this.hitStunLeft = Math.max(0, this.hitStunLeft - dt);
    this.guardLeft = Math.max(0, this.guardLeft - dt);
    if (this.staggerLeft > 0) {
      this.staggerLeft = Math.max(0, this.staggerLeft - dt);
      if (this.staggerLeft === 0) {
        if (this.knocked) this.vitals.restoreStance();
        this.knocked = false;
      }
    }
  }

  private updateAttack(dt: number, target: Vec3): void {
    const timeline = this.timeline;
    if (!timeline) return;
    timeline.update(dt);
    if (this.feint && timeline.elapsedSeconds >= timeline.def.windup * FEINT_AT) {
      this.endAttack(FEINT_PAUSE);
      return;
    }
    if (!timeline.finished) return;
    const next = timeline.def.followUp;
    if (next !== undefined) this.startAttack(next, target);
    else {
      this.endAttack();
      this.plan.advance(this.distanceTo(target));
    }
  }

  /** Entscheidet über Angriff, Bewegung und Blick. Liefert die Wunschgeschwindigkeit in der Welt. */
  private decide(dt: number, target: Vec3): { x: number; z: number } {
    const distance = this.distanceTo(target);
    const helpless = this.staggerLeft > 0 || this.hitStunLeft > 0;
    const busy = this.timeline !== null || helpless || this.guarding;
    if (!busy && distance < this.plan.next.minRange) this.plan.advance(distance);
    const ring = this.type.footwork.ringDistance;
    const decision = this.brain.update(dt, {
      distance,
      busy,
      range: this.plan.next.maxRange,
      ring: ring + this.type.footwork.tolerance,
    });
    if (
      decision.wantsAttack &&
      this.plan.inRange(distance) &&
      this.deps.director.request(this.id)
    ) {
      this.feint = this.deps.random() < this.type.feintChance;
      this.startAttack(this.plan.next.id, target);
    }

    const turns = !helpless && (this.timeline === null || this.timeline.phase === 'windup');
    if (turns && decision.mode !== 'idle') {
      const yaw = Math.atan2(-(target.x - this.center.x), -(target.z - this.center.z));
      this.facing = approachAngle(this.facing, yaw, TURN_SPEED * dt);
    }

    this.move = { forward: 0, side: 0 };
    if (this.timeline) {
      const speed = lungeSpeed(this.timeline.def, this.timeline.elapsedSeconds, this.travel);
      return { x: -Math.sin(this.facing) * speed, z: -Math.cos(this.facing) * speed };
    }
    if (busy || decision.mode === 'idle' || distance < 1e-6) return { x: 0, z: 0 };

    const dx = (target.x - this.center.x) / distance;
    const dz = (target.z - this.center.z) / distance;
    if (decision.mode === 'approach') {
      this.move = { forward: this.type.moveSpeed, side: 0 };
      return this.avoid(dt, dx * this.type.moveSpeed, dz * this.type.moveSpeed);
    }
    const step = this.footwork.update(dt, distance);
    // Rechts von der Blickrichtung zum Spieler ist (−dz, dx).
    this.move = { forward: step.toward, side: step.around };
    return this.avoid(dt, dx * step.toward - dz * step.around, dz * step.toward + dx * step.around);
  }

  /** Umgehung: kurz seitlich ausweichen, solange ein Hindernis den Weg blockiert. */
  private avoid(dt: number, vx: number, vz: number): { x: number; z: number } {
    if (this.avoidLeft <= 0) return { x: vx, z: vz };
    this.avoidLeft = Math.max(0, this.avoidLeft - dt);
    const angle = (this.avoidSign * this.deps.steering.avoidAngleDeg * Math.PI) / 180;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    return { x: vx * cos - vz * sin, z: vx * sin + vz * cos };
  }

  private applyMovement(dt: number, v: { x: number; z: number }, gravity: number): void {
    const decay = Math.exp(-KNOCKBACK_DECAY * dt);
    this.knockback = { x: this.knockback.x * decay, z: this.knockback.z * decay };
    this.verticalVelocity =
      this.body.grounded && this.verticalVelocity <= 0 ? 0 : this.verticalVelocity - gravity * dt;
    const applied = this.body.move({
      x: (v.x + this.knockback.x) * dt,
      y: this.verticalVelocity * dt,
      z: (v.z + this.knockback.z) * dt,
    });
    const wanted = Math.hypot(v.x, v.z) * dt;
    const blocked = wanted > 1e-6 && Math.hypot(applied.x, applied.z) < wanted * 0.5;
    if (blocked && this.avoidLeft <= 0 && !this.timeline) {
      this.avoidLeft = this.deps.steering.avoidSeconds;
    }
    if (this.body.grounded && this.verticalVelocity < 0) this.verticalVelocity = 0;
    this.currentCenter = this.body.center;
  }

  private look(): EnemyLook {
    return { attack: this.timeline, clip: this.bodyClip(), counterOpen: this.counterOpen };
  }

  private bodyClip(): string {
    if (this.staggerLeft > 0) {
      if (!this.knocked) return 'dazed';
      return this.staggerLeft > this.getUpSeconds ? 'knockdown' : 'getUp';
    }
    if (this.guarding) return 'guard';
    if (!this.brain.isEngaged) return 'idle';
    return directionClip(this.move, this.deps.combat.player.stance.clips);
  }

  private get getUpSeconds(): number {
    return this.deps.animations.clips.getUp?.duration ?? 0;
  }

  private distanceTo(target: Vec3): number {
    return Math.hypot(target.x - this.currentCenter.x, target.z - this.currentCenter.z);
  }

  private startAttack(id: string, target: Vec3): void {
    const def = this.deps.attacks.get(id);
    if (!def) throw new Error(`Angriff "${id}" fehlt`);
    this.timeline = new AttackTimeline(def);
    this.travel = lungeTravel(def, this.distanceTo(target), this.deps.combat.player.lungeGap);
  }

  private endAttack(pause?: number): void {
    this.feint = false;
    if (!this.timeline) return;
    this.timeline = null;
    this.deps.director.release(this.id);
    this.brain.notifyAttackEnded(pause);
  }

  private stagger(seconds: number, counterWindow: number): void {
    this.endAttack();
    this.guardLeft = 0;
    this.staggerLeft = Math.max(this.staggerLeft, seconds);
    this.counterLeft = counterWindow;
  }

  private die(): void {
    const fallen = this.down;
    this.dead = true;
    this.endAttack();
    this.staggerLeft = 0;
    this.removeBody();
    const { halfHeight, radius } = this.deps.player.capsule;
    this.figure.die(this.currentCenter.y - (halfHeight + radius), fallen);
  }
}
