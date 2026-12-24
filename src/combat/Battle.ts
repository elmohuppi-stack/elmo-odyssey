import type { FigureRig } from '../figure/FigureRig';
import type * as THREE from 'three';
import type { Vec3 } from '../core/math';
import type { AnimationsConfig, CameraModeName, PlayerConfig } from '../data/schemas';
import type { AttackDef, CombatConfig, EnemiesConfig, EnemyType } from '../data/combatSchemas';
import { CameraShake } from '../camera/CameraShake';
import { Hud } from '../ui/Hud';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import type { Player } from '../player/Player';
import { CombatSystem, type CombatDependencies } from './CombatSystem';
import { HitSpring, hitFrame, hitPeak, type HitOffset } from '../animation/HitReaction';
import { HitEffects } from '../rendering/HitEffects';
import type { Enemy } from '../enemy/Enemy';
import type { EnemySource } from './EnemySource';
import { hudSnapshot, stealthSnapshot, type ScreenPoint } from './hudSnapshot';
import { StealthHud } from '../ui/StealthHud';
import { InputBuffer, type CombatAction } from './InputBuffer';
import { lungeSpeed, lungeTravel } from './Lunge';
import { horizontalDirection, weaponCapsule } from './WeaponCapsule';
import type { Strike, StrikeHit } from '../world/Breakables';
import type { SoundCue } from '../data/audioData';
import { PlayerCombat } from './PlayerCombat';
import { PlayerMotion, type Motion } from './PlayerMotion';
import { TimeEffects } from './TimeEffects';

/** Ergebnis einer Simulationsrunde für den Aufrufer (Spielschleife). */
export interface BattleStep {
  /** Hit-Stop: die Figur und der Kampf stehen. Der Aufrufer überspringt Bewegung und Physik. */
  readonly frozen: boolean;
  /** Erzwungene Horizontalgeschwindigkeit (Ausweichen, Angriff). Fehlt sie: normale Bewegung. */
  readonly forcedVelocity?: { readonly x: number; readonly z: number };
  /** Blick auf ein Ziel. Fehlt er: Blick in Laufrichtung. */
  readonly faceYaw?: number | undefined;
  /** Faktor auf das Lauftempo. */
  readonly speedScale?: number;
}

/** Bewegungswunsch des Spielers in Weltkoordinaten (Kamera bereits berücksichtigt). */
export interface MoveWish {
  readonly dirX: number;
  readonly dirZ: number;
  readonly intensity: number;
  readonly sprint: boolean;
}

export type { CombatAction } from './InputBuffer';
export type { ScreenPoint } from './hudSnapshot';

export interface BattleDependencies {
  /** Meldet einen Klang (Darstellung und Ton, nicht Simulation). */
  readonly sound: (cue: SoundCue) => void;
  readonly physics: PhysicsWorld;
  readonly scene: THREE.Scene;
  readonly player: Player;
  readonly playerConfig: PlayerConfig;
  readonly combat: CombatConfig;
  readonly attacks: ReadonlyMap<string, AttackDef>;
  readonly enemyTypes: ReadonlyMap<string, EnemyType>;
  readonly steering: EnemiesConfig['steering'];
  readonly navigation: CombatDependencies['navigation'];
  readonly stealth: CombatDependencies['stealth'];
  readonly maxAttackers: number;
  readonly source: EnemySource;
  readonly animations: AnimationsConfig;
  readonly hudParent: HTMLElement;
  /** Weltposition auf den Bildschirm abbilden. */
  readonly project: (point: Vec3) => ScreenPoint;
  readonly createEnemyFigure: (typeId: string) => FigureRig;
  /** Der Angriff trifft auch Zerbrechliches in der Welt. */
  readonly strikeWorld: (strike: Strike) => readonly StrikeHit[];
  /** Der Spieler steht wieder am Startpunkt (Neustart, Tod). */
  readonly onReset: (spawn: Vec3) => void;
}

const DEATH_SECONDS = 2;
/** Anzeigezeit der Meldung „Parade“ und „Geblockt“ (s, Echtzeit). */
const NOTE_SECONDS = 0.7;
/** Schweif beginnt so lange vor dem Treffer (s). */
const TRAIL_LEAD = 0.1;

/**
 * Kampf als Ganzes: Spieler-Kampfzustand, Gegner, Wellen, Zeiteffekte, Kamera-Ruck und HUD.
 * Die Spielschleife ruft `fixedStep` pro Simulationsrunde, `view` pro Frame und `frame` für Echtzeit-Effekte.
 */
export class Battle {
  readonly playerCombat: PlayerCombat;
  readonly combat: CombatSystem;
  private readonly effects: HitEffects;
  readonly time = new TimeEffects();
  readonly shake = new CameraShake();
  private readonly hud: Hud;
  private readonly stealthHud: StealthHud;
  private readonly dodgeDir = { x: 0, z: 0 };
  /** Feder für den Spieler: Stöße durch Treffer, Block und Parade. */
  private readonly playerSpring: HitSpring;
  private deathLeft = 0;
  private note = { text: '', seconds: 0 };
  private readonly buffer: InputBuffer;
  private readonly motion: PlayerMotion;
  /** Laufender Schritt nach vorn: Richtung und Strecke, beim Angriffsbeginn festgelegt. */
  private lunge = { yaw: 0, travel: 0 };
  /** Blickwinkel vom Spieler zum nahen Gegner oder null. */
  private focus: number | null = null;
  /** Laufrichtung in Kampfstellung oder null, wenn kein Gegner nah ist. */
  private stance: { x: number; z: number } | null = null;

  constructor(private readonly deps: BattleDependencies) {
    this.playerCombat = new PlayerCombat(deps.combat.player, deps.attacks);
    this.buffer = new InputBuffer(deps.combat.player.inputBufferSeconds);
    this.motion = new PlayerMotion(this.playerCombat, deps.combat.player);
    this.effects = new HitEffects(deps.scene, deps.combat.feedback);
    this.playerSpring = new HitSpring(deps.animations.hitReaction);
    this.combat = new CombatSystem({
      sound: deps.sound,
      physics: deps.physics,
      scene: deps.scene,
      effects: this.effects,
      onPlayerDefended: (kind, push) => {
        this.onPlayerDefended(kind, push);
      },
      player: deps.player,
      playerCombat: this.playerCombat,
      playerConfig: deps.playerConfig,
      combat: deps.combat,
      attacks: deps.attacks,
      enemyTypes: deps.enemyTypes,
      steering: deps.steering,
      navigation: deps.navigation,
      stealth: deps.stealth,
      maxAttackers: deps.maxAttackers,
      source: deps.source,
      animations: deps.animations,
      time: this.time,
      shake: this.shake,
      createEnemyFigure: deps.createEnemyFigure,
    });
    this.hud = new Hud(deps.hudParent);
    this.stealthHud = new StealthHud(deps.hudParent);
  }

  /** Ein aufmerksamer Gegner ist so nah, dass die Leertaste ausweicht statt zu springen. */
  get enemyNear(): boolean {
    if (this.deps.player.disarmed) return false;
    const range = this.deps.combat.player.stance.range;
    return this.combat.target(range, { x: 0, z: 0 })?.engaged === true;
  }

  /** Merkt eine Kampftaste vor. Sie wirkt im nächsten Simulationsschritt, der nicht eingefroren ist. */
  queue(action: CombatAction): void {
    if (this.deps.player.disarmed) return;
    this.buffer.press(action);
  }

  /** Eine feste Simulationsrunde. Bewegung und Physik folgen erst danach im Aufrufer. */
  fixedStep(dt: number, guardHeld: boolean, move: MoveWish): BattleStep {
    const scale = this.time.advance(dt);
    if (scale === 0) return { frozen: true };
    const { player } = this.deps.combat;
    const { playerCombat } = this;
    const wish = { x: move.dirX * move.intensity, z: move.dirZ * move.intensity };
    const target = this.combat.target(player.lockOnRange, wish);
    const result = playerCombat.step(
      dt,
      {
        ...this.buffer.pressed,
        guardHeld: guardHeld && !this.deps.player.disarmed,
        moving: move.intensity > 0,
      },
      this.combat.nearestThreatSeconds(),
      this.combat.moveContext(target),
    );
    this.buffer.advance(dt, {
      attack: result.attackStarted !== null,
      dodge: result.dodgeStarted,
    });
    this.motion.update(dt);

    if (result.attackStarted) {
      this.deps.sound('swing');
      this.startAttack(result.attackStarted, target, wish);
    }
    if (result.dodgeStarted) {
      this.deps.sound('dodge');
      this.startDodge(move);
      if (result.perfectDodge) {
        this.time.addSlowMotion(player.dodge.slowMotionSeconds, player.dodge.slowMotionScale);
      }
    }
    this.combat.update(dt, scale);
    this.strikeWorld();
    return { frozen: false, ...this.steer(move, wish) };
  }

  /** Kisten, Amphoren und Tore im Schwung der Waffe. */
  private strikeWorld(): void {
    const attack = this.playerCombat.attack;
    if (!attack || !attack.hitActive) return;
    const { player, combat } = this.deps;
    const from = player.centers.current;
    const blade = weaponCapsule(from, player.facingYaw, attack.def);
    // Gegen Dinge zählt schon der Körper: Wer direkt davorsteht, soll sie nicht verfehlen.
    const weapon = { ...blade, a: { x: from.x, y: blade.a.y, z: from.z } };
    const hits = this.deps.strikeWorld({ weapon, damage: attack.def.damage, swing: attack });
    for (const { point } of hits) {
      this.effects.burst(point, horizontalDirection(from, point));
    }
    if (hits.length === 0) return;
    const broken = hits.find((hit) => hit.broke);
    if (broken) this.deps.stealth?.noises.emit(broken.point, 'breaking');
    this.deps.sound(hits.some((hit) => hit.broke) ? 'breakWood' : 'woodHit');
    this.time.addHitStop(attack.def.hitStop);
    this.shake.trigger(combat.feedback.cameraShakeAmplitude, combat.feedback.cameraShakeSeconds);
  }

  /** Bewegung und Blick des Spielers: Ausweichen, Angriffsschritt, Kampfstellung oder frei. */
  private steer(move: MoveWish, wish: { x: number; z: number }): Omit<BattleStep, 'frozen'> {
    const { player } = this.deps.combat;
    const { playerCombat } = this;
    const near = move.sprint ? null : this.combat.target(player.stance.range, { x: 0, z: 0 });
    // Ahnungslose Wachen zwingen weder in die Kampfstellung noch die Kamera zu sich.
    const focus = near?.engaged ? near : null;
    this.stance = focus ? wish : null;
    const faceYaw = focus ? yawTo(this.deps.player.centers.current, focus.center) : undefined;

    this.focus = faceYaw ?? null;
    if (playerCombat.dodging) {
      const speed = player.dodge.distance / player.dodge.duration;
      return {
        faceYaw,
        forcedVelocity: { x: this.dodgeDir.x * speed, z: this.dodgeDir.z * speed },
      };
    }
    const attack = playerCombat.attack;
    if (attack) {
      const { yaw, travel } = this.lunge;
      const speed = lungeSpeed(attack.def, attack.elapsedSeconds, travel);
      return {
        faceYaw: yaw,
        forcedVelocity: { x: -Math.sin(yaw) * speed, z: -Math.cos(yaw) * speed },
      };
    }
    if (playerCombat.movementLocked) return { faceYaw, forcedVelocity: { x: 0, z: 0 } };
    const { speedScale, guardSpeedScale } = player.stance;
    const guarding = playerCombat.state === 'guard';
    return { faceYaw, speedScale: guarding ? guardSpeedScale : focus ? speedScale : 1 };
  }

  /** Darstellung der Gegner für den Zeitpunkt `alpha`. */
  view(alpha: number): void {
    this.combat.view(alpha);
  }

  /** Zeitlupe nach perfektem Ausweichen läuft. Nur für die Darstellung. */
  get slowMotion(): boolean {
    return this.time.slowed;
  }

  /** Geräusche, Versteck und Sichtwerte der Insel; `null` in Arena und Duell. */
  get stealth(): CombatDependencies['stealth'] {
    return this.deps.stealth;
  }

  /** Echtzeit-Effekte und HUD. `rawSeconds` ist die Frame-Dauer ohne Zeitlupe. */
  frame(rawSeconds: number): void {
    this.shake.update(rawSeconds);
    this.effects.update(rawSeconds);
    this.playerSpring.update(rawSeconds);
    this.updateDeath(rawSeconds);
    this.note.seconds = Math.max(0, this.note.seconds - rawSeconds);
    const snapshot = hudSnapshot(
      this.playerCombat,
      this.combat,
      this.deps.source.progress,
      this.deps.project,
    );
    const note = this.note.seconds > 0 ? this.note.text : null;
    this.hud.update({ ...snapshot, message: snapshot.message ?? note });
    const hidden = this.deps.stealth?.hidden ?? false;
    this.stealthHud.update(stealthSnapshot(this.combat, hidden, this.deps.project));
  }

  /** Kurze Meldung in der Mitte, damit der Spieler sieht, ob Parade oder Block gewirkt haben. */
  private showNote(text: string): void {
    this.note = { text, seconds: NOTE_SECONDS };
  }

  /** Clip für die Spielerfigur, wenn der Kampf einen verlangt. `null` = Bewegungszustand gilt. */
  playerMotion(): Motion | null {
    return this.motion.current(this.stance, this.deps.player.facingYaw);
  }

  /** Richtung zum nahen Gegner (Gierwinkel), damit die Kamera ihm folgen kann. */
  get focusYaw(): number | null {
    return this.focus;
  }

  /** Kameramodus zur Lage: nah beim Finisher, weiter in Kampfstellung. */
  get cameraMode(): CameraModeName {
    if (this.playerCombat.attack?.def.id === this.deps.combat.player.finisher)
      return 'assassination';
    return this.stance ? 'combat' : 'explore';
  }

  /** Der Spieler wird getroffen, blockt oder pariert: Stoß, Funken am Schild bzw. Körper. */
  private onPlayerDefended(
    kind: 'hit' | 'blocked' | 'parried',
    push: { readonly x: number; readonly z: number },
  ): void {
    this.deps.sound(kind === 'hit' ? 'hurt' : kind === 'blocked' ? 'clang' : 'parry');
    if (kind === 'parried') this.showNote('Parade');
    if (kind === 'blocked') this.showNote('Geblockt');
    const p = this.deps.player.centers.current;
    this.playerSpring.trigger(
      hitPeak(hitFrame(push, this.deps.player.facingYaw), this.deps.animations.hitReaction),
    );
    if (kind !== 'hit') this.motion.guardHit();
    const height = kind === 'hit' ? 0.1 : 0.15;
    this.effects.burst({ x: p.x + push.x * 0.45, y: p.y + height, z: p.z + push.z * 0.45 }, push);
  }

  /** Auslenkung der Spielerfigur durch Treffer, Block und Parade. */
  playerOffset(): HitOffset | null {
    return this.playerSpring.offset();
  }

  /** Waffe schwingt gerade: kurz vor und während der Trefferzeit (für den Schweif). */
  get playerSwinging(): boolean {
    const attack = this.playerCombat.attack;
    return (
      attack !== null && (attack.hitActive || isBetween(attack.secondsToImpact, 0, TRAIL_LEAD))
    );
  }

  /** Kamera-Versatz durch Treffer. */
  shakeOffset(): { readonly x: number; readonly y: number } {
    return this.shake.offset();
  }

  /** Setzt Spieler, Gegner, Wellen und Zeiteffekte zurück (Neustart). */
  reset(): void {
    this.combat.reset();
    this.playerCombat.reset();
    this.time.reset();
    this.shake.reset();
    this.deathLeft = 0;
    this.buffer.clear();
    const [x, y, z] = this.deps.playerConfig.spawn;
    this.deps.player.teleport({ x, y, z });
    this.deps.onReset({ x, y, z });
  }

  dispose(): void {
    this.combat.reset();
    this.effects.dispose();
    this.hud.dispose();
    this.stealthHud.dispose();
  }

  private startDodge(move: MoveWish): void {
    const magnitude = Math.hypot(move.dirX, move.dirZ);
    if (move.intensity > 0 && magnitude > 1e-6) {
      this.dodgeDir.x = move.dirX / magnitude;
      this.dodgeDir.z = move.dirZ / magnitude;
    } else {
      // Ohne Richtung nach hinten, entgegen der Blickrichtung.
      const yaw = this.deps.player.facingYaw;
      this.dodgeDir.x = Math.sin(yaw);
      this.dodgeDir.z = Math.cos(yaw);
    }
    this.motion.startDodge(this.dodgeDir.x, this.dodgeDir.z, this.deps.player.facingYaw);
  }

  /** Angriff beginnt: Ziel anvisieren, Schrittweite festlegen, Gegner vorwarnen. */
  private startAttack(
    def: AttackDef,
    target: Enemy | null,
    wish: { readonly x: number; readonly z: number },
  ): void {
    const p = this.deps.player.centers.current;
    const { lungeGap, stance, finisher } = this.deps.combat.player;
    const distance = target ? Math.hypot(target.center.x - p.x, target.center.z - p.z) : null;
    const free = Math.hypot(wish.x, wish.z) > 0 ? Math.atan2(-wish.x, -wish.z) : null;
    const yaw = target ? yawTo(p, target.center) : (free ?? this.deps.player.facingYaw);
    this.lunge = { yaw, travel: lungeTravel(def, distance, lungeGap) };
    if (def.id === finisher) target?.holdDown(def.windup + def.active);
    this.combat.announceAttack(stance.range);
  }

  private updateDeath(rawSeconds: number): void {
    if (this.playerCombat.state !== 'dead') {
      this.deathLeft = 0;
      return;
    }
    if (this.deathLeft === 0) this.deathLeft = DEATH_SECONDS;
    this.deathLeft = Math.max(0, this.deathLeft - rawSeconds);
    if (this.deathLeft === 0) this.reset();
  }
}

function yawTo(from: Vec3, to: Vec3): number {
  return Math.atan2(-(to.x - from.x), -(to.z - from.z));
}

function isBetween(value: number, min: number, max: number): boolean {
  return value > min && value <= max;
}
