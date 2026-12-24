import type { CameraPose } from '../camera/OrbitCamera';
import { HoldAttack } from '../input/HoldAttack';
import { aiSnapshot, guardSummary } from '../combat/hudSnapshot';
import { Exploration, type ExploreData } from './Exploration';
import { createParts, type GameData, type GameOptions, type GameParts } from './createParts';
import { applyOffset } from '../animation/HitReaction';
import { WeaponTrail } from '../rendering/WeaponTrail';
import { CrouchToggle } from '../player/CrouchToggle';
import { WeaponSwap } from '../animation/WeaponSwap';
import { WeaponStance } from '../player/WeaponStance';
import type { SaveGame } from '../save/SaveStore';
import { buildMoveIntent } from '../player/MoveIntent';
import { Battle } from '../combat/Battle';
import { clamp01, lerp, type Vec3 } from './math';
import { EventBus } from './EventBus';
import { FixedStepper } from './FixedStepper';
import { GameLoop } from './GameLoop';
import type { DebugCommand, GameEvents } from './events';
import { TimeControl } from './TimeControl';

export type { GameData, GameOptions };

const CAMERA_ABOVE_WATER = 0.5;

/**
 * Verdrahtet die Systeme und führt die Hauptschleife aus (BAU §4):
 * Eingabe → feste Simulationsschritte (Kampf, Figur, Physik) → Darstellung mit Interpolation.
 */
export class Game {
  private readonly time = new TimeControl();
  private readonly stepper: FixedStepper;
  private readonly loop: GameLoop;
  private readonly detachFns: Array<() => void> = [];
  private jumpQueued = false;
  private readonly crouch = new CrouchToggle();
  private readonly weapons = new WeaponStance();
  private readonly swap: WeaponSwap;
  /** Ein Kampfbefehl zieht ohne Bewegung. */
  private fighting = false;
  private readonly exploration: Exploration | null;
  /** Pausenzustand vor Karte oder Kamerafahrt. */
  private pausedBeforeHold = false;
  /** Pausenzustand vor dem Öffnen des Menüs. Beim Schließen wird er wiederhergestellt. */
  private pausedBeforeMenu = false;

  private constructor(
    private readonly parts: GameParts,
    private readonly events: EventBus<GameEvents>,
  ) {
    const { simulation } = parts.data.config;
    this.swap = new WeaponSwap(parts.data.animations);
    this.stepper = new FixedStepper(1 / simulation.hz, simulation.maxFrameSeconds);
    this.loop = new GameLoop((delta) => {
      this.frame(delta);
    });
    this.detachFns.push(
      events.on('debug:command', (command) => {
        this.handleCommand(command);
      }),
    );
    parts.menu.onResume = () => {
      this.closeMenu();
    };
    parts.menu.onSound = (key, on) => {
      parts.audio.setEnabled(key, on);
    };
    parts.menu.onRestart = () => {
      this.resetPlayer();
      this.closeMenu();
    };
    this.exploration = parts.explore ? this.createExploration(parts.explore) : null;
  }

  static async create(options: GameOptions): Promise<Game> {
    const events = new EventBus<GameEvents>();
    return new Game(await createParts(options, events), events);
  }

  start(): void {
    this.parts.audio.start();
    this.parts.input.attach();
    this.parts.menu.showHint();
    this.emitState();
    this.loop.start();
  }

  stop(): void {
    this.loop.stop();
    this.parts.input.detach();
  }

  dispose(): void {
    this.stop();
    this.parts.audio.dispose();
    for (const fn of this.detachFns.splice(0)) fn();
    this.parts.battle.dispose();
    this.exploration?.dispose();
    this.parts.menu.dispose();
    this.parts.keyHelp.dispose();
    this.parts.overlay.dispose();
    this.parts.debugDraw.dispose();
    this.parts.aiDebug.dispose();
    this.parts.figure.dispose();
    this.parts.world.dispose();
    this.parts.renderer.dispose();
    this.parts.physics.dispose();
    this.events.clear();
  }

  /** Stand zum Speichern; `null` außerhalb der Insel, im Tod, beim Klettern oder in der Luft. */
  progress(): Omit<SaveGame, 'version' | 'savedAt'> | null {
    if (this.parts.battle.playerCombat.state === 'dead') return null;
    return this.exploration?.progress() ?? null;
  }

  restore(save: SaveGame): void {
    this.exploration?.restore(save);
  }

  /** Das Menü als Startbildschirm über dem angehaltenen Spiel. */
  openStartMenu(): void {
    this.pausedBeforeMenu = false;
    this.parts.menu.showStart();
    this.setPaused(true);
  }

  get menuOpen(): boolean {
    return this.parts.menu.isOpen;
  }

  private frame(rawSeconds: number): void {
    const { input, overlay } = this.parts;

    overlay.frameBegin();
    input.poll();
    this.handleActions();

    const simSeconds = this.time.scaledFrameSeconds(rawSeconds);
    const steps = this.stepper.consume(simSeconds);
    for (let i = 0; i < steps; i++) {
      this.fixedUpdate();
    }
    let alpha = this.stepper.alpha;
    if (this.time.takeSingleStep()) {
      this.fixedUpdate();
      alpha = 1;
    }

    this.updateCamera(rawSeconds);
    this.updateView(simSeconds, rawSeconds, alpha);
    this.exploration?.update(rawSeconds, this.parts.camera.yaw);
    this.parts.battle.frame(rawSeconds);
    this.parts.world.frame(simSeconds, this.parts.player.centers.current);
    this.parts.debugDraw.update(this.parts.physics);
    this.parts.aiDebug.update(() => {
      const { combat, stealth } = this.parts.battle;
      return aiSnapshot(combat, stealth);
    });
    this.parts.renderer.render();
    overlay.frameEnd({
      drawCalls: this.parts.renderer.drawCalls,
      triangles: this.parts.renderer.triangles,
      playerState: this.parts.player.state,
      grounded: this.parts.player.grounded,
      footPosition: this.footPosition(),
      guards: guardSummary(this.parts.battle.combat),
    });
  }

  /**
   * Eine feste Simulationsrunde: Kampf, Bewegungswunsch in Weltrichtung, Figur und Physik.
   * Hit-Stop friert alles ein. Dann bleiben Eingaben gepuffert, bis sie wirksam werden.
   */
  private fixedUpdate(): void {
    const { input, camera, player, physics, data, battle, world, steps } = this.parts;
    const intent = buildMoveIntent(
      {
        x: input.value('moveRight') - input.value('moveLeft'),
        y: input.value('moveForward') - input.value('moveBack'),
      },
      { forward: camera.forwardFlat, right: camera.rightFlat },
      {
        sprint: input.isDown('sprint'),
        crouch: this.crouch.active,
        jumpPressed: this.jumpQueued,
      },
    );
    const step = battle.fixedStep(1 / data.config.simulation.hz, input.isDown('guard'), {
      dirX: intent.dirX,
      dirZ: intent.dirZ,
      intensity: intent.intensity,
      sprint: intent.sprint,
    });
    if (step.frozen) return;

    this.jumpQueued = false;
    world.fixedUpdate(player.centers.current);
    const forced = step.forcedVelocity;
    player.fixedUpdate(
      {
        ...intent,
        jumpPressed: intent.jumpPressed && forced === undefined,
        ...(forced ? { forcedVelocity: forced } : {}),
        ...(step.faceYaw === undefined ? {} : { faceYaw: step.faceYaw }),
        ...(step.speedScale === undefined ? {} : { speedScale: step.speedScale }),
      },
      1 / data.config.simulation.hz,
    );
    physics.step();
    const { previous, current } = player.centers;
    steps.step(current.y - previous.y, player.grounded, 1 / data.config.simulation.hz);
  }

  /** Kamera-Drehung (Maus und rechter Stick). Läuft mit Echtzeit, ruht hinter der Karte. */
  private updateCamera(rawSeconds: number): void {
    const { input, camera, battle } = this.parts;
    if (this.exploration?.mapOpen) return;
    const mouse = input.pointerDelta;
    camera.look(
      {
        mouseX: mouse.x,
        mouseY: mouse.y,
        stickTurn: input.value('lookRight') - input.value('lookLeft'),
        stickDown: input.value('lookDown') - input.value('lookUp'),
      },
      battle.focusYaw,
      battle.cameraMode,
      rawSeconds,
    );
  }

  /** Figur, Animation und Kameraposition für die Darstellung. `alpha` interpoliert zwischen Schritten. */
  private updateView(simSeconds: number, rawSeconds: number, alpha: number): void {
    const { player, animator, figure, camera, renderer, data, battle } = this.parts;
    const { previous, current } = player.centers;
    const center = lerpVec(previous, current, alpha);
    center.y += this.parts.steps.offset;

    figure.root.position.set(center.x, center.y, center.z);
    figure.root.rotation.y = player.facingYaw;
    document.body.classList.toggle('slowmo', battle.slowMotion);
    const motion = battle.playerMotion();
    if (this.preview.clip) animator.setClip(this.preview.clip);
    else if (motion) animator.follow(motion.clip, motion.token, motion.time);
    else if (
      player.state === 'crouch' &&
      Math.hypot(current.x - previous.x, current.z - previous.z) > 0.005
    )
      animator.setClip('sneak');
    else animator.setState(player.state);
    animator.update(this.preview.clip ? simSeconds * this.preview.speed : simSeconds);
    const busy = this.fighting || battle.playerCombat.state !== 'free' || player.disarmed;
    this.swap.update(simSeconds, this.weapons.drawn, busy);
    const pose = this.swap.apply(animator.pose());
    figure.applyPose(applyOffset(pose, battle.playerOffset()), rawSeconds);
    // Beim Klettern und Schwimmen sind die Hände frei.
    figure.setArmed(this.swap.armed && !player.disarmed);
    battle.view(alpha);
    this.trail ??= new WeaponTrail(renderer.scene);
    this.trail.sample(figure.weaponBlade(), battle.playerSwinging);
    this.trail.update(rawSeconds);

    const feetY = center.y - (data.player.capsule.halfHeight + data.player.capsule.radius);
    const flight = this.exploration?.flightPose(rawSeconds);
    const view = flight ?? camera.pose(center, feetY, rawSeconds);
    // Beim Schwimmen bleibt die Kamera über dem Wasser.
    const position = player.swimming
      ? { ...view.position, y: Math.max(view.position.y, CAMERA_ABOVE_WATER) }
      : view.position;
    this.placeCamera({ position, target: view.target }, flight ? null : battle);
  }

  private placeCamera(view: CameraPose, battle: Battle | null): void {
    const { renderer } = this.parts;
    const shake = battle?.shakeOffset() ?? { x: 0, y: 0 };
    renderer.camera.position.set(
      view.position.x + shake.x,
      view.position.y + shake.y,
      view.position.z,
    );
    renderer.camera.lookAt(view.target.x + shake.x, view.target.y + shake.y, view.target.z);
  }

  private createExploration(explore: ExploreData): Exploration {
    const { player, battle, world, steps, data, overlayParent } = this.parts;
    return new Exploration(explore, overlayParent, {
      feet: () => player.feet,
      facing: () => player.facingYaw,
      enemyDistance: () => battle.combat.nearestDistance(player.centers.current),
      travel: (feet) => {
        const { halfHeight, radius } = data.player.capsule;
        const center = { x: feet.x, y: feet.y + halfHeight + radius + 0.05, z: feet.z };
        player.teleport(center);
        world.settle(center);
        steps.reset();
        this.jumpQueued = false;
      },
      free: () => !player.climbing && (player.grounded || player.swimming),
      turn: (yaw) => {
        player.face(yaw);
        this.parts.camera.turnTo(yaw);
      },
      climb: (route, speed) => {
        player.startClimb(route, speed);
      },
      hold: (held) => {
        if (held) this.pausedBeforeHold = this.time.paused;
        this.setPaused(held ? true : this.pausedBeforeHold);
      },
    });
  }

  private footPosition(): { x: number; y: number; z: number } {
    const { player, data } = this.parts;
    const c = player.centers.current;
    const halfTotal = data.player.capsule.halfHeight + data.player.capsule.radius;
    return { x: c.x, y: c.y - halfTotal, z: c.z };
  }

  private readonly holdAttack = new HoldAttack();

  /** Tasten für Debug-Aktionen, Sprung und Kampf. Sprung und Kampf werden bis zum nächsten Schritt gepuffert. */
  private handleActions(): void {
    const { input, overlay, battle } = this.parts;
    if (this.handleExploreActions()) return;
    if (input.pressed('menu')) this.toggleMenu();
    if (this.parts.menu.isOpen) return;
    if (input.pressed('help')) this.parts.keyHelp.toggle();
    if (input.pressed('debugOverlay')) overlay.toggle();
    if (input.pressed('debugPause')) this.setPaused(!this.time.paused);
    if (input.pressed('debugStep')) this.singleStep();
    // Leertaste: erst klettern, mit Gegner in der Nähe ausweichen, sonst springen.
    if (input.pressed('jump') && !this.exploration?.tryClimb()) {
      if (battle.enemyNear) battle.queue('dodge');
      else this.jumpQueued = true;
    }
    this.crouch.update(input.pressed('crouch'), input.pressed('jump') || input.isDown('sprint'));
    const strike = this.holdAttack.update(input.isDown('attack'), performance.now());
    if (strike) battle.queue(strike);
    if (input.pressed('heavyAttack')) battle.queue('heavy');
    if (input.pressed('dodge')) battle.queue('dodge');
    if (input.pressed('guard')) battle.queue('parry');
    this.fighting =
      input.pressed('attack') || input.pressed('heavyAttack') || input.isDown('guard');
    this.weapons.update(
      input.pressed('sheathe'),
      this.fighting && !this.parts.player.disarmed,
      battle.playerCombat.state !== 'free',
    );
  }

  /** Karte und Benutzen. Wahr, wenn Karte oder Kamerafahrt alle anderen Tasten schlucken. */
  private handleExploreActions(): boolean {
    const { input, menu, camera } = this.parts;
    const exploration = this.exploration;
    if (!exploration || menu.isOpen) return false;
    if (exploration.mapOpen) {
      if (input.pressed('map') || input.pressed('menu')) exploration.closeMap();
      return true;
    }
    if (exploration.flying) {
      if (input.pressed('interact') || input.pressed('menu')) exploration.stopFlight();
      return true;
    }
    if (input.pressed('map')) exploration.toggleMap();
    else if (input.pressed('interact')) exploration.interact(camera.yaw);
    return false;
  }

  /** Menü öffnen oder schließen. Offen heißt Pause; beim Schließen gilt der alte Pausenzustand. */
  private toggleMenu(): void {
    if (this.parts.menu.isOpen) {
      this.closeMenu();
      return;
    }
    this.pausedBeforeMenu = this.time.paused;
    this.parts.menu.show();
    this.setPaused(true);
  }

  private closeMenu(): void {
    if (!this.parts.menu.isOpen) return;
    this.parts.menu.hide();
    this.setPaused(this.pausedBeforeMenu);
  }

  /** Animations-Betrachter: Clip am Spieler abspielen, ohne Kampf. `clip: null` = normal. */
  private preview: { clip: string | null; speed: number } = { clip: null, speed: 1 };
  private trail: WeaponTrail | null = null;

  private handleCommand(command: DebugCommand): void {
    switch (command.type) {
      case 'previewClip':
        this.preview = { clip: command.clip, speed: command.speed };
        break;
      case 'setPaused':
        this.setPaused(command.paused);
        break;
      case 'step':
        this.singleStep();
        break;
      case 'setTimeScale':
        this.time.setScale(command.scale);
        this.emitState();
        break;
      case 'resetPlayer':
        this.resetPlayer();
        break;
      case 'setPhysicsDebug':
        this.parts.debugDraw.visible = command.visible;
        break;
      case 'setAiDebug':
        this.parts.aiDebug.visible = command.visible;
        break;
    }
  }

  private setPaused(paused: boolean): void {
    this.time.setPaused(paused);
    this.emitState();
  }

  private singleStep(): void {
    if (!this.time.paused) this.setPaused(true);
    this.time.requestSingleStep();
  }

  /** Neustart: Spieler am Spawn, Gegner und Wellen zurück. */
  private resetPlayer(): void {
    this.jumpQueued = false;
    this.crouch.reset();
    this.weapons.reset();
    this.exploration?.closeMap();
    this.exploration?.stopFlight();
    this.parts.battle.reset();
  }

  private emitState(): void {
    this.events.emit('sim:state', {
      paused: this.time.paused,
      timeScale: this.time.scale,
    });
  }
}

function lerpVec(a: Vec3, b: Vec3, t: number): Vec3 {
  const k = clamp01(t);
  return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k) };
}
