import type { AttackDef, CombatConfig } from '../data/combatSchemas';
import { Adrenaline } from './Adrenaline';
import { AttackTimeline } from './AttackTimeline';
import { Combo } from './Combo';
import type { DefenderState, HitOutcome } from './DamageResolver';
import { Defense } from './Defense';
import { Dodge } from './Dodge';
import { NO_CONTEXT, selectMove, type MoveContext } from './MoveSelector';
import { Vitals } from './Vitals';

export type PlayerCombatState = 'free' | 'attack' | 'dodge' | 'guard' | 'stagger' | 'hurt' | 'dead';

/** Eingaben eines Schritts. Tasten sind Flanken (gerade gedrückt), `guardHeld` ist der Dauerzustand. */
export interface CombatInput {
  readonly light: boolean;
  readonly heavy: boolean;
  readonly dodge: boolean;
  readonly parry: boolean;
  readonly guardHeld: boolean;
  /** Der Spieler will laufen: beendet einen abbrechbaren Nachlauf. */
  readonly moving?: boolean;
}

export interface CombatStepResult {
  readonly attackStarted: AttackDef | null;
  readonly dodgeStarted: boolean;
  /** Das Ausweichen begann im perfekten Fenster (Zeitlupe auslösen). */
  readonly perfectDodge: boolean;
}

const NOTHING: CombatStepResult = { attackStarted: null, dodgeStarted: false, perfectDodge: false };

/**
 * Kampfzustand des Spielers: Angriffe mit Kombo, Ausweichen, Parieren und Blocken, Leben und Adrenalin.
 * Reine Logik ohne Physik. Die Bewegung liegt in `Player`, die Treffer in `CombatSystem`.
 */
export class PlayerCombat {
  readonly vitals: Vitals;
  readonly adrenaline: Adrenaline;
  readonly defense: Defense;
  readonly dodge: Dodge;
  private readonly combo: Combo;
  private timeline: AttackTimeline | null = null;
  private timelineInChain = false;
  private staggerLeft = 0;
  private hurtLeft = 0;
  /** Zeit, in der ein Angriff noch als Folge des Ausweichens gilt. */
  private followUpLeft = 0;

  constructor(
    private readonly config: CombatConfig['player'],
    private readonly attacks: ReadonlyMap<string, AttackDef>,
  ) {
    this.vitals = new Vitals({
      maxHealth: config.maxHealth,
      maxStance: config.maxStance,
      regenPerSecond: config.stanceRegenPerSecond,
      regenDelay: config.stanceRegenDelay,
    });
    this.adrenaline = new Adrenaline(config.adrenaline.segments);
    this.defense = new Defense({
      parryWindow: config.parry.window,
      blockHoldSeconds: config.block.holdSeconds,
    });
    this.dodge = new Dodge({
      duration: config.dodge.duration,
      invulnerable: config.dodge.invulnerable,
      perfectWindow: config.dodge.perfectWindow,
      attackFrom: config.dodge.attackFrom,
    });
    this.combo = new Combo(config.lightChain.length, config.comboTimeout);
  }

  get state(): PlayerCombatState {
    if (this.vitals.dead) return 'dead';
    if (this.staggerLeft > 0) return 'stagger';
    if (this.hurtLeft > 0) return 'hurt';
    if (this.dodge.active) return 'dodge';
    if (this.timeline) return 'attack';
    if (this.defense.blocking) return 'guard';
    return 'free';
  }

  /** Der laufende Angriff, falls einer läuft. */
  get attack(): AttackTimeline | null {
    return this.timeline;
  }

  /** Bewegung ist gesperrt: laufender Angriff oder wehrlos. */
  get movementLocked(): boolean {
    const s = this.state;
    if (s === 'stagger' || s === 'hurt' || s === 'dead') return true;
    return this.timeline !== null;
  }

  /** Bis Ende des Ausweichens: Richtung wird vom Aufrufer gesetzt. */
  get dodging(): boolean {
    return this.dodge.active;
  }

  /**
   * Ein fester Simulationsschritt. `secondsToImpact` ist die Zeit bis zum nächsten Angriff, der den
   * Spieler treffen könnte (für das perfekte Ausweichen), sonst null. `situation` bestimmt, welcher
   * Angriff zur Taste gehört (Spezifikation COMBAT_MOVES §4).
   */
  step(
    dt: number,
    input: CombatInput,
    secondsToImpact: number | null,
    situation: MoveContext = NO_CONTEXT,
  ): CombatStepResult {
    if (this.vitals.dead) return NOTHING;

    if (input.parry) this.defense.pressParry();
    this.defense.update(dt, input.guardHeld);
    this.dodge.update(dt);
    this.followUpLeft = this.dodge.active
      ? this.config.dodge.followUpSeconds
      : Math.max(0, this.followUpLeft - dt);
    this.vitals.update(dt);
    this.hurtLeft = Math.max(0, this.hurtLeft - dt);

    if (this.staggerLeft > 0) {
      this.staggerLeft = Math.max(0, this.staggerLeft - dt);
      if (this.staggerLeft === 0) this.vitals.restoreStance();
      this.cancelAttack();
      return NOTHING;
    }

    if (this.timeline) {
      this.timeline.update(dt);
      const walkOut = input.moving === true && this.timeline.canCancel('light');
      if (this.timeline.finished || walkOut) this.endAttack();
    } else {
      this.combo.update(dt);
    }

    if (this.hurtLeft > 0) return NOTHING;

    if (input.dodge && this.canDodge()) {
      this.cancelAttack();
      this.combo.reset();
      if (this.dodge.start(secondsToImpact)) {
        return { attackStarted: null, dodgeStarted: true, perfectDodge: this.dodge.perfect };
      }
    }

    const button = input.heavy ? 'heavy' : input.light ? 'light' : null;
    if (button === null || !this.canStartAttack()) return NOTHING;
    return { ...NOTHING, attackStarted: this.beginAttack(button, situation) };
  }

  /**
   * Wendet das Ergebnis eines Treffers auf den Spieler an (Spezifikation §5.3).
   * Der Angreifer (Gegner) wird vom Aufrufer behandelt.
   */
  applyHit(outcome: HitOutcome): void {
    switch (outcome.kind) {
      case 'dodged':
        if (outcome.perfect) this.adrenaline.gain(this.config.adrenaline.perPerfectDodge);
        return;
      case 'parried':
        this.defense.consumeParry();
        this.adrenaline.gain(this.config.adrenaline.perParry);
        return;
      case 'blocked':
        this.takeDamage(outcome.damage, outcome.stanceDamage);
        return;
      case 'hit':
        this.takeDamage(outcome.damage, outcome.stanceDamage);
        this.hurtLeft = this.config.hurtSeconds;
        this.cancelAttack();
        return;
    }
  }

  /** Der Spieler hat einen Gegner getroffen. */
  onDealtHit(): void {
    this.adrenaline.gain(this.config.adrenaline.perHit);
  }

  /** Der Spieler hat einen Gegner besiegt. */
  onKill(): void {
    this.adrenaline.gain(this.config.adrenaline.perKill);
  }

  /** Verteidigungswerte für die Trefferauflösung. */
  defenderState(): DefenderState {
    return {
      invulnerable: this.dodge.invulnerable,
      perfectDodge: this.dodge.perfect,
      parryOpen: this.defense.parryOpen,
      parryable: this.staggerLeft <= 0,
      blocking: this.defense.blocking && this.timeline === null,
      blockDamageFactor: this.config.block.damageFactor,
      blockStanceCost: this.config.block.stanceCost,
    };
  }

  reset(): void {
    this.vitals.reset();
    this.adrenaline.reset();
    this.defense.reset();
    this.dodge.cancel();
    this.combo.reset();
    this.timeline = null;
    this.timelineInChain = false;
    this.staggerLeft = 0;
    this.hurtLeft = 0;
    this.followUpLeft = 0;
  }

  private canDodge(): boolean {
    if (this.dodge.active) return false;
    if (!this.timeline) return true;
    return this.timeline.canCancel('dodge');
  }

  /** Angriff erlaubt: frei, im abbrechbaren Nachlauf oder im späten Teil des Ausweichens. */
  private canStartAttack(): boolean {
    if (this.dodge.active) return this.dodge.attackAllowed;
    return this.timeline === null || this.timeline.canCancel('light');
  }

  /** Wählt den Angriff zur Situation. Ohne passende Regel: Kombo bzw. schwerer Hieb. */
  private beginAttack(button: 'light' | 'heavy', situation: MoveContext): AttackDef | null {
    const special = selectMove(this.config.moves, button, {
      ...situation,
      guarding: this.defense.blocking && this.timeline === null,
      afterDodge: this.followUpLeft > 0,
    });
    this.dodge.cancel();
    this.followUpLeft = 0;
    if (special === null && button === 'light') {
      const id = this.config.lightChain[this.combo.take()];
      return id === undefined ? null : this.startAttack(id, true);
    }
    this.combo.reset();
    return this.startAttack(special ?? this.config.heavyAttack, false);
  }

  private startAttack(id: string, inChain: boolean): AttackDef | null {
    const def = this.attacks.get(id);
    if (!def) throw new Error(`Angriff "${id}" fehlt`);
    this.timeline = new AttackTimeline(def);
    this.timelineInChain = inChain;
    return def;
  }

  /** Ein Angriff ist vorbei. Schlagkette läuft weiter, wenn der Schlag zur Kette gehört. */
  private endAttack(): void {
    if (this.timelineInChain) this.combo.finish();
    else this.combo.reset();
    this.timeline = null;
    this.timelineInChain = false;
  }

  private cancelAttack(): void {
    this.timeline = null;
    this.timelineInChain = false;
  }

  private takeDamage(damage: number, stanceDamage: number): void {
    this.vitals.takeDamage(damage);
    const broken = this.vitals.takeStanceDamage(stanceDamage);
    if (broken) {
      this.dodge.cancel();
      this.cancelAttack();
      const seconds = this.config.stanceBreakSeconds;
      if (seconds > 0) this.staggerLeft = seconds;
      else this.vitals.restoreStance();
    }
  }
}
