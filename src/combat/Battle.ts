import type { FigureRig } from '../figure/FigureRig';
import type * as THREE from 'three';
import type { Vec3 } from '../core/math';
import type { AnimationsConfig, PlayerConfig } from '../data/schemas';
import type {
  ArenaConfig,
  AttackDef,
  CombatConfig,
  EnemiesConfig,
  EnemyType,
} from '../data/combatSchemas';
import { CameraShake } from '../camera/CameraShake';
import { Hud, type HudEnemy, type HudSnapshot } from '../ui/Hud';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import type { Player } from '../player/Player';
import { CombatSystem } from './CombatSystem';
import { HitSpring, hitFrame, hitPeak, type HitOffset } from '../animation/HitReaction';
import { HitEffects } from '../rendering/HitEffects';
import { PlayerCombat, type CombatInput } from './PlayerCombat';
import { TimeEffects } from './TimeEffects';

/** Ergebnis einer Simulationsrunde für den Aufrufer (Spielschleife). */
export interface BattleStep {
  /** Hit-Stop: die Figur und der Kampf stehen. Der Aufrufer überspringt Bewegung und Physik. */
  readonly frozen: boolean;
  /** Erzwungene Horizontalgeschwindigkeit (Ausweichen, Angriff). `undefined` = normale Bewegung. */
  readonly forcedVelocity?: { readonly x: number; readonly z: number };
}

/** Bewegungswunsch des Spielers in Weltkoordinaten (Kamera bereits berücksichtigt). */
export interface MoveWish {
  readonly dirX: number;
  readonly dirZ: number;
  readonly intensity: number;
}

export interface ScreenPoint {
  readonly x: number;
  readonly y: number;
  readonly visible: boolean;
}

export interface BattleDependencies {
  readonly physics: PhysicsWorld;
  readonly scene: THREE.Scene;
  readonly player: Player;
  readonly playerConfig: PlayerConfig;
  readonly combat: CombatConfig;
  readonly attacks: ReadonlyMap<string, AttackDef>;
  readonly enemyTypes: ReadonlyMap<string, EnemyType>;
  readonly steering: EnemiesConfig['steering'];
  readonly arena: ArenaConfig;
  readonly animations: AnimationsConfig;
  readonly hudParent: HTMLElement;
  /** Weltposition auf den Bildschirm abbilden. */
  readonly project: (point: Vec3) => ScreenPoint;
  readonly createEnemyFigure: (typeId: string) => FigureRig;
}

const DEATH_SECONDS = 2;
const LOCK_ON_HEIGHT = 1.9;

/**
 * Kampf als Ganzes: Spieler-Kampfzustand, Gegner, Wellen, Zeiteffekte, Kamera-Ruck und HUD.
 * Die Spielschleife ruft `fixedStep` pro Simulationsrunde, `view` pro Frame und `frame` für Echtzeit-Effekte.
 */
/** Kampftasten, die vorgemerkt werden können. */
export type CombatAction = 'light' | 'heavy' | 'dodge' | 'parry';

export class Battle {
  readonly playerCombat: PlayerCombat;
  readonly combat: CombatSystem;
  private readonly effects: HitEffects;
  readonly time = new TimeEffects();
  readonly shake = new CameraShake();
  private readonly hud: Hud;
  private readonly dodgeDir = { x: 0, z: 0 };
  /** Feder für den Spieler: Stöße durch Treffer, Block und Parade. */
  private readonly playerSpring: HitSpring;
  private deathLeft = 0;
  private queued: Record<CombatAction, boolean> = {
    light: false,
    heavy: false,
    dodge: false,
    parry: false,
  };

  constructor(private readonly deps: BattleDependencies) {
    this.playerCombat = new PlayerCombat(deps.combat.player, deps.attacks);
    this.effects = new HitEffects(deps.scene, deps.combat.feedback);
    this.playerSpring = new HitSpring(deps.animations.hitReaction);
    this.combat = new CombatSystem({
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
      arena: deps.arena,
      animations: deps.animations,
      time: this.time,
      shake: this.shake,
      createEnemyFigure: deps.createEnemyFigure,
    });
    this.hud = new Hud(deps.hudParent);
  }

  /** Merkt eine Kampftaste vor. Sie wirkt im nächsten Simulationsschritt, der nicht eingefroren ist. */
  queue(action: CombatAction): void {
    this.queued[action] = true;
  }

  /** Eine feste Simulationsrunde. Bewegung und Physik folgen erst danach im Aufrufer. */
  fixedStep(dt: number, guardHeld: boolean, move: MoveWish): BattleStep {
    const scale = this.time.advance(dt);
    if (scale === 0) return { frozen: true };
    const input: CombatInput = { ...this.queued, guardHeld };
    this.queued = { light: false, heavy: false, dodge: false, parry: false };

    const { combat } = this.deps;
    const { playerCombat } = this;
    const result = playerCombat.step(dt, input, this.combat.nearestThreatSeconds());

    if (result.attackStarted) {
      this.lockOn();
    }
    if (result.dodgeStarted) {
      this.startDodge(move);
      if (result.perfectDodge) {
        this.time.addSlowMotion(
          combat.player.dodge.slowMotionSeconds,
          combat.player.dodge.slowMotionScale,
        );
      }
    }

    this.combat.update(dt, scale);

    let forcedVelocity: { x: number; z: number } | undefined;
    if (playerCombat.dodging) {
      const speed = combat.player.dodge.distance / combat.player.dodge.duration;
      forcedVelocity = { x: this.dodgeDir.x * speed, z: this.dodgeDir.z * speed };
    } else if (playerCombat.movementLocked) {
      forcedVelocity = { x: 0, z: 0 };
    }
    return { frozen: false, forcedVelocity };
  }

  /** Darstellung der Gegner für den Zeitpunkt `alpha`. */
  view(alpha: number): void {
    this.combat.view(alpha);
  }

  /** Zeitlupe nach perfektem Ausweichen läuft. Nur für die Darstellung. */
  get slowMotion(): boolean {
    return this.time.slowed;
  }

  /** Echtzeit-Effekte und HUD. `rawSeconds` ist die Frame-Dauer ohne Zeitlupe. */
  frame(rawSeconds: number): void {
    this.shake.update(rawSeconds);
    this.effects.update(rawSeconds);
    this.playerSpring.update(rawSeconds);
    this.updateDeath(rawSeconds);
    this.hud.update(this.snapshot());
  }

  /** Clip für den Spieler, wenn der Kampf eine Pose verlangt. `null` = Bewegungszustand gilt. */
  playerClip(): string | null {
    const attack = this.playerCombat.attack;
    if (attack && this.playerCombat.state === 'attack') return attack.def.pose;
    switch (this.playerCombat.state) {
      case 'dodge':
        return 'dodge';
      case 'guard':
        return 'guard';
      case 'hurt':
        return 'hitLight';
      case 'stagger':
        return 'stagger';
      case 'dead':
        return 'knockdown';
      default:
        return null;
    }
  }

  /** Der Spieler wird getroffen, blockt oder pariert: Stoß, Funken am Schild bzw. Körper. */
  private onPlayerDefended(
    kind: 'hit' | 'blocked' | 'parried',
    push: { readonly x: number; readonly z: number },
  ): void {
    const p = this.deps.player.centers.current;
    this.playerSpring.trigger(
      hitPeak(hitFrame(push, this.deps.player.facingYaw), this.deps.animations.hitReaction),
    );
    const height = kind === 'hit' ? 0.1 : 0.15;
    this.effects.burst({ x: p.x + push.x * 0.45, y: p.y + height, z: p.z + push.z * 0.45 }, push);
  }

  /** Auslenkungen der Spielerfigur: Treffer-Feder und Ausweichen (Neigung in Ausweichrichtung). */
  playerOffsets(): HitOffset[] {
    const offsets: HitOffset[] = [];
    const spring = this.playerSpring.offset();
    if (spring) offsets.push(spring);
    if (this.playerCombat.state === 'dodge') {
      const frame = hitFrame(this.dodgeDir, this.deps.player.facingYaw);
      const feel = this.deps.animations.hitReaction;
      offsets.push(hitPeak(frame, { ...feel, tiltDeg: feel.tiltDeg * 2, recoilMeters: 0 }));
    }
    return offsets;
  }

  /** Waffe schlägt gerade im Trefferfenster (für die Schweiflinie). */
  get playerSwinging(): boolean {
    const attack = this.playerCombat.attack;
    return attack !== null && attack.hitActive;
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
    this.queued = { light: false, heavy: false, dodge: false, parry: false };
    const [x, y, z] = this.deps.playerConfig.spawn;
    this.deps.player.teleport({ x, y, z });
  }

  dispose(): void {
    this.combat.reset();
    this.effects.dispose();
    this.hud.dispose();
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
  }

  /** Lock-on: die Figur dreht sich beim Angriff zum nächsten Gegner im Bereich. */
  private lockOn(): void {
    const target = this.combat.lockTarget(this.deps.combat.player.lockOnRange);
    if (!target) return;
    const p = this.deps.player.centers.current;
    this.deps.player.snapFacing(Math.atan2(-(target.x - p.x), -(target.z - p.z)));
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

  private snapshot(): HudSnapshot {
    const { playerCombat, combat } = this;
    const enemies: HudEnemy[] = combat.enemyViews().map((view) => {
      const p = this.deps.project({
        x: view.center.x,
        y: view.center.y + LOCK_ON_HEIGHT,
        z: view.center.z,
      });
      return {
        x: p.x,
        y: p.y,
        visible: p.visible,
        health: view.health,
        maxHealth: view.maxHealth,
        stance: view.stance,
        maxStance: view.maxStance,
      };
    });
    const dead = playerCombat.state === 'dead';
    const won = combat.waves.finished;
    const message = dead ? 'Gefallen' : won ? 'Sieg' : null;
    return {
      health: playerCombat.vitals.health,
      maxHealth: playerCombat.vitals.maxHealth,
      stance: playerCombat.vitals.stance,
      maxStance: playerCombat.vitals.maxStance,
      adrenaline: playerCombat.adrenaline.value,
      adrenalineSegments: playerCombat.adrenaline.segments,
      wave: combat.waves.waveNumber,
      totalWaves: combat.waves.totalWaves,
      message,
      enemies,
    };
  }
}
