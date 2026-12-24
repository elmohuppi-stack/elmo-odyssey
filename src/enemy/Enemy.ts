import type { PatrolRoute } from '../ai/Patrol';
import { Sentry, type Senses } from '../ai/Sentry';
import { directionClip, type LocalMove } from '../animation/StanceClips';
import { AttackTimeline } from '../combat/AttackTimeline';
import { lungeSpeed, lungeTravel } from '../combat/Lunge';
import { Vitals } from '../combat/Vitals';
import { approachAngle, clamp01, lerp, type Vec3 } from '../core/math';
import type { AttackDef, EnemyType } from '../data/combatSchemas';
import type { FigureRig } from '../figure/FigureRig';
import { CharacterBody } from '../physics/CharacterBody';
import { AttackPlan } from './AttackPlan';
import type { EnemyDependencies, EnemyHitResult } from './enemyTypes';
import { EnemyBrain } from './EnemyBrain';
import { EnemyFigure, type EnemyLook } from './EnemyFigure';
import { EnemyMovement } from './EnemyMovement';
import { EnemyRoute } from './EnemyRoute';
import { watch, yawTo } from './EnemyWatch';
import { Footwork } from './Footwork';

const TURN_SPEED = 7;
/** So nah an der letzten bekannten Stelle bleibt ein blinder Gegner stehen (m). */
const ARRIVED = 1;
/** So weit hinter dem Schlag vermutet eine getroffene Wache den Angreifer (m). */
const STRUCK_FROM = 2;
/** Anteil des Ausholens, nach dem ein angetäuschter Angriff abbricht, und Pause bis zum echten. */
const FEINT_AT = 0.55;
const FEINT_PAUSE = 0.25;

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
  private readonly movement: EnemyMovement;
  private readonly route: EnemyRoute | null;
  /** Augen und Wachsamkeit; `null` in Arena und Duell, wo Gegner immer Bescheid wissen. */
  readonly sentry: Sentry | null;
  private move: LocalMove = { forward: 0, side: 0 };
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
    avoidSign: 1 | -1,
    rig: FigureRig,
    route: PatrolRoute,
  ) {
    const { capsule, controller } = deps.player;
    this.body = new CharacterBody(deps.physics, {
      halfHeight: capsule.halfHeight,
      radius: capsule.radius,
      spawn,
      controller,
    });
    this.movement = new EnemyMovement(this.body, deps.steering, avoidSign);
    this.route = deps.navigation ? new EnemyRoute(deps.navigation, route) : null;
    const rules = deps.navigation?.stealth;
    this.sentry = rules ? new Sentry(rules, route.points[0] ?? spawn, deps.random) : null;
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

  /** Weiß vom Spieler und kämpft. */
  get engaged(): boolean {
    return this.sentry ? this.sentry.awareness.state === 'combat' : true;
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
    if (this.dead || !this.engaged || this.timeline || this.staggerLeft > 0) return;
    if (this.deps.random() < this.type.guard.chance) this.guardLeft = this.type.guard.seconds;
  }

  /** Ein fester Schritt. `dt` ist um Zeitlupe bereinigt, `target` die Mitte des Spielers. */
  update(dt: number, player: Vec3, gravity: number, senses: Senses | null = null): void {
    this.previousCenter = this.currentCenter;
    if (!this.dead) {
      this.updateTimers(dt);
      if (senses) this.sentry?.update(dt, { center: this.center, yaw: this.facing }, senses);
      const target = this.sentry?.focus ?? player;
      this.updateAttack(dt, target);
      const velocity = this.decide(dt, target);
      const dodges = !this.timeline;
      this.currentCenter = this.movement.apply(dt, velocity, gravity, dodges);
    }
    this.figure.update(dt, this.look());
  }

  /** Schiebt den Gegner zurück. `speed` in m/s. */
  pushBack(dirX: number, dirZ: number, speed: number): void {
    this.movement.pushBack(dirX, dirZ, speed);
  }

  /** Aktueller Weg samt Standort, für die Debug-Anzeige. */
  get path(): ReadonlyArray<{ readonly x: number; readonly z: number }> {
    return this.route ? [this.center, ...this.route.waypoints] : [];
  }

  /** Trifft den Gegner. `factor` verstärkt Schaden (Konter). */
  takeHit(
    def: AttackDef,
    factor: number,
    push: { readonly x: number; readonly z: number },
  ): EnemyHitResult {
    if (this.dead) return 'none';
    this.sentry?.awareness.struck({
      x: this.center.x - push.x * STRUCK_FROM,
      z: this.center.z - push.z * STRUCK_FROM,
    });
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
      ...(this.sentry && { engaged: this.engaged, blind: !this.sentry.sees }),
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
    if (turns && decision.mode !== 'idle') this.turnTo(dt, yawTo(this.center, target));

    this.move = { forward: 0, side: 0 };
    if (this.timeline) {
      const speed = lungeSpeed(this.timeline.def, this.timeline.elapsedSeconds, this.travel);
      return { x: -Math.sin(this.facing) * speed, z: -Math.cos(this.facing) * speed };
    }
    if (busy || distance < 1e-6) return { x: 0, z: 0 };
    if (decision.mode === 'idle') return this.stroll(dt);

    const dx = (target.x - this.center.x) / distance;
    const dz = (target.z - this.center.z) / distance;
    if (this.sentry && !this.sentry.sees && distance <= ARRIVED) return { x: 0, z: 0 };
    const heading = this.route?.chase(dt, this.center, target) ?? null;
    // Steht etwas dazwischen, geht der Gegner den Weg, statt zu kreisen.
    if (decision.mode === 'approach' || (heading && !heading.direct)) {
      this.move = { forward: this.type.moveSpeed, side: 0 };
      const way = heading ?? { x: dx, z: dz };
      const speed = this.type.moveSpeed;
      return this.movement.avoid(dt, way.x * speed, way.z * speed);
    }
    const step = this.footwork.update(dt, distance);
    // Rechts von der Blickrichtung zum Spieler ist (−dz, dx).
    this.move = { forward: step.toward, side: step.around };
    return this.movement.avoid(
      dt,
      dx * step.toward - dz * step.around,
      dz * step.toward + dx * step.around,
    );
  }

  /** Außerhalb des Kampfs: Runde, Verdacht, Suche. */
  private stroll(dt: number): { x: number; z: number } {
    if (!this.route) return { x: 0, z: 0 };
    const order = watch(dt, this.sentry, this.route, this.center, this.facing);
    if (order.yaw !== null) this.turnTo(dt, order.yaw);
    if (order.speed === 0) return { x: 0, z: 0 };
    this.move = { forward: order.speed, side: 0 };
    return this.movement.avoid(dt, order.x, order.z);
  }

  private turnTo(dt: number, yaw: number): void {
    this.facing = approachAngle(this.facing, yaw, TURN_SPEED * dt);
  }

  private look(): EnemyLook {
    return {
      attack: this.timeline,
      clip: this.bodyClip(),
      counterOpen: this.counterOpen,
      awareness: this.sentry?.awareness ?? null,
    };
  }

  private bodyClip(): string {
    if (this.staggerLeft > 0) {
      if (!this.knocked) return 'dazed';
      return this.staggerLeft > this.getUpSeconds ? 'knockdown' : 'getUp';
    }
    if (this.guarding) return 'guard';
    if (!this.brain.isEngaged) return this.move.forward > 0 ? 'walk' : 'idle';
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
