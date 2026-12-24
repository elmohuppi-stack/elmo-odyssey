import type {
  AnimationsConfig,
  CameraConfig,
  ControlsConfig,
  GameConfig,
  PlayerConfig,
  TestWorld,
} from '../data/schemas';
import type {
  ArenaConfig,
  AttacksConfig,
  CombatConfig,
  EnemiesConfig,
} from '../data/combatSchemas';
import type { LookConfig } from '../data/lookSchemas';
import { ActionMap } from '../input/ActionMap';
import { InputManager } from '../input/InputManager';
import { DebugOverlay } from '../debug/DebugOverlay';
import { PauseMenu } from '../ui/PauseMenu';
import { KeyHelp } from '../ui/KeyHelp';
import { PhysicsDebugDraw } from '../debug/PhysicsDebugDraw';
import { CameraCollision } from '../physics/CameraCollision';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { Renderer } from '../rendering/Renderer';
import { WorldView } from '../rendering/WorldView';
import { BrickInstancer } from '../rendering/BrickInstancer';
import { PropView } from '../rendering/PropView';
import { buildTestWorldPhysics } from '../world/TestWorld';
import { Animator } from '../animation/Animator';
import { applyOffset } from '../animation/HitReaction';
import { WeaponTrail } from '../rendering/WeaponTrail';
import { FigureRig } from '../figure/FigureRig';
import { CameraModes } from '../camera/CameraModes';
import { OrbitCamera } from '../camera/OrbitCamera';
import { Player } from '../player/Player';
import { buildMoveIntent } from '../player/MoveIntent';
import { Battle, type ScreenPoint } from '../combat/Battle';
import { clamp01, lerp, type Vec3 } from './math';
import { EventBus } from './EventBus';
import { FixedStepper } from './FixedStepper';
import { GameLoop } from './GameLoop';
import type { DebugCommand, GameEvents } from './events';
import { TimeControl } from './TimeControl';

/** Alle Daten, die das Spiel beim Start braucht. Stammen aus `src/data`. */
export interface GameData {
  readonly config: GameConfig;
  readonly controls: ControlsConfig;
  readonly player: PlayerConfig;
  readonly camera: CameraConfig;
  readonly animations: AnimationsConfig;
  readonly world: TestWorld;
  readonly attacks: AttacksConfig;
  readonly combat: CombatConfig;
  readonly enemies: EnemiesConfig;
  readonly arena: ArenaConfig;
  readonly look: LookConfig;
}

export interface GameOptions {
  readonly canvas: HTMLCanvasElement;
  readonly overlayParent: HTMLElement;
  readonly data: GameData;
  /** Arena mit Wellen oder Duell gegen einzelne Gegner (COMBAT_MOVES.md). */
  readonly mode: GameMode;
}

export type GameMode = 'arena' | 'duel';

interface GameParts {
  readonly data: GameData;
  readonly actions: ActionMap;
  readonly input: InputManager;
  readonly physics: PhysicsWorld;
  readonly renderer: Renderer;
  readonly worldView: WorldView;
  readonly ground: BrickInstancer;
  readonly props: PropView;
  readonly player: Player;
  readonly figure: FigureRig;
  readonly animator: Animator;
  readonly modes: CameraModes;
  readonly orbit: OrbitCamera;
  readonly cameraCollision: CameraCollision;
  readonly debugDraw: PhysicsDebugDraw;
  readonly overlay: DebugOverlay;
  readonly battle: Battle;
  readonly menu: PauseMenu;
  readonly keyHelp: KeyHelp;
}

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
  /** Sekunden seit der letzten Kamerabewegung des Spielers. */
  private sinceLook = 0;
  /** Pausenzustand vor dem Öffnen des Menüs. Beim Schließen wird er wiederhergestellt. */
  private pausedBeforeMenu = false;

  private constructor(
    private readonly parts: GameParts,
    private readonly events: EventBus<GameEvents>,
  ) {
    const { simulation } = parts.data.config;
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
    parts.menu.onRestart = () => {
      this.resetPlayer();
      this.closeMenu();
    };
  }

  static async create(options: GameOptions): Promise<Game> {
    const { data } = options;
    const events = new EventBus<GameEvents>();

    const physics = await PhysicsWorld.create(
      data.config.physics.gravity,
      1 / data.config.simulation.hz,
    );
    buildTestWorldPhysics(physics, data.world);
    const player = new Player(physics, data.player);
    physics.step();

    const renderer = new Renderer(options.canvas, data.config.rendering, data.look);
    const worldView = new WorldView(renderer.scene, data.world);
    const ground = new BrickInstancer(renderer.scene, data.look);
    const props = new PropView(renderer.scene, data.look);
    const figure = new FigureRig(data.look.figures.player, data.look.figures);
    renderer.scene.add(figure.root);

    const project = (point: Vec3): ScreenPoint => {
      const width = options.canvas.clientWidth || window.innerWidth;
      const height = options.canvas.clientHeight || window.innerHeight;
      return renderer.toScreen(point, width, height);
    };
    const battle = new Battle({
      physics,
      scene: renderer.scene,
      player,
      playerConfig: data.player,
      combat: data.combat,
      attacks: new Map(data.attacks.attacks.map((a) => [a.id, a])),
      enemyTypes: new Map(data.enemies.enemies.map((e) => [e.id, e])),
      steering: data.enemies.steering,
      arena: data.arena,
      waves: options.mode === 'duel' ? data.arena.duel.waves : data.arena.waves,
      animations: data.animations,
      hudParent: options.overlayParent,
      project,
      createEnemyFigure: (typeId) => {
        const outfit = data.look.figures.enemies[typeId];
        if (outfit === undefined) throw new Error(`Kein Outfit für Gegner ${typeId}`);
        return new FigureRig(outfit, data.look.figures);
      },
    });

    const orbit = new OrbitCamera(data.camera, data.camera.modes.explore.distance);
    const cameraCollision = new CameraCollision(
      physics,
      data.camera.collision.radius,
      player.shape,
    );
    const debugDraw = new PhysicsDebugDraw(renderer.scene);
    const overlay = new DebugOverlay(
      events,
      options.overlayParent,
      Object.keys(data.animations.clips),
    );
    const menu = new PauseMenu(options.overlayParent, {
      hintSeconds: data.controls.menuHintSeconds,
      mode: options.mode,
    });
    const actions = new ActionMap(data.controls);
    const input = new InputManager(actions, options.canvas);

    return new Game(
      {
        data,
        actions,
        input,
        physics,
        renderer,
        worldView,
        ground,
        props,
        player,
        figure,
        animator: new Animator(data.animations),
        modes: new CameraModes(data.camera),
        orbit,
        cameraCollision,
        debugDraw,
        overlay,
        battle,
        menu,
        keyHelp: new KeyHelp(options.overlayParent),
      },
      events,
    );
  }

  start(): void {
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
    for (const fn of this.detachFns.splice(0)) fn();
    this.parts.battle.dispose();
    this.parts.menu.dispose();
    this.parts.keyHelp.dispose();
    this.parts.overlay.dispose();
    this.parts.debugDraw.dispose();
    this.parts.figure.dispose();
    this.parts.worldView.dispose();
    this.parts.ground.dispose();
    this.parts.props.dispose();
    this.parts.renderer.dispose();
    this.parts.physics.dispose();
    this.events.clear();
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
    this.parts.battle.frame(rawSeconds);
    this.parts.debugDraw.update(this.parts.physics);
    this.parts.renderer.render();
    overlay.frameEnd({
      drawCalls: this.parts.renderer.drawCalls,
      triangles: this.parts.renderer.triangles,
      playerState: this.parts.player.state,
      grounded: this.parts.player.grounded,
      footPosition: this.footPosition(),
    });
  }

  /**
   * Eine feste Simulationsrunde: Kampf, Bewegungswunsch in Weltrichtung, Figur und Physik.
   * Hit-Stop friert alles ein. Dann bleiben Eingaben gepuffert, bis sie wirksam werden.
   */
  private fixedUpdate(): void {
    const { input, orbit, player, physics, data, battle } = this.parts;
    const intent = buildMoveIntent(
      {
        x: input.value('moveRight') - input.value('moveLeft'),
        y: input.value('moveForward') - input.value('moveBack'),
      },
      { forward: orbit.forwardFlat, right: orbit.rightFlat },
      {
        sprint: input.isDown('sprint'),
        crouch: input.isDown('crouch'),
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
  }

  /** Kamera-Drehung (Maus und rechter Stick) und Kameramodus-Übergänge. Läuft mit Echtzeit. */
  private updateCamera(rawSeconds: number): void {
    const { input, orbit, modes, data, battle } = this.parts;
    const { lookSpeed } = data.camera;
    const mouse = input.pointerDelta;
    const stickTurn = input.value('lookRight') - input.value('lookLeft');
    const stickDown = input.value('lookDown') - input.value('lookUp');
    orbit.look(
      mouse.x * lookSpeed.mouse + stickTurn * lookSpeed.stick * rawSeconds,
      mouse.y * lookSpeed.mouse + stickDown * lookSpeed.stick * rawSeconds,
    );
    const turned = mouse.x !== 0 || stickTurn !== 0;
    this.sinceLook = turned ? 0 : this.sinceLook + rawSeconds;
    if (battle.focusYaw !== null && this.sinceLook >= data.camera.combatFollow.pauseSeconds) {
      orbit.follow(battle.focusYaw, rawSeconds);
    }
    modes.setMode(battle.cameraMode);
    modes.update(rawSeconds);
  }

  /** Figur, Animation und Kameraposition für die Darstellung. `alpha` interpoliert zwischen Schritten. */
  private updateView(simSeconds: number, rawSeconds: number, alpha: number): void {
    const { player, animator, figure, modes, orbit, cameraCollision, renderer, data, battle } =
      this.parts;
    const { previous, current } = player.centers;
    const center = lerpVec(previous, current, alpha);

    figure.root.position.set(center.x, center.y, center.z);
    figure.root.rotation.y = player.facingYaw;
    document.body.classList.toggle('slowmo', battle.slowMotion);
    const motion = battle.playerMotion();
    if (this.preview.clip) animator.setClip(this.preview.clip);
    else if (motion) animator.follow(motion.clip, motion.token, motion.time);
    else animator.setState(player.state);
    animator.update(this.preview.clip ? simSeconds * this.preview.speed : simSeconds);
    figure.applyPose(applyOffset(animator.pose(), battle.playerOffset()), rawSeconds);
    battle.view(alpha);
    this.trail ??= new WeaponTrail(renderer.scene);
    this.trail.sample(figure.weaponBlade(), battle.playerSwinging);
    this.trail.update(rawSeconds);

    const params = modes.params;
    const { collision } = data.camera;
    const feetY = center.y - (data.player.capsule.halfHeight + data.player.capsule.radius);
    const pivot: Vec3 = { x: center.x, y: feetY + params.height, z: center.z };
    const origin = orbit.pose(pivot, params).target;
    const clearance = cameraCollision.clearance(origin, orbit.directionToCamera, params.distance);
    const limit =
      clearance === Infinity
        ? Infinity
        : Math.max(collision.minDistance, clearance - collision.margin);
    orbit.updateDistance(rawSeconds, params.distance, limit);

    const view = orbit.pose(pivot, params);
    const shake = battle.shakeOffset();
    renderer.camera.position.set(
      view.position.x + shake.x,
      view.position.y + shake.y,
      view.position.z,
    );
    renderer.camera.lookAt(view.target.x + shake.x, view.target.y + shake.y, view.target.z);
  }

  private footPosition(): { x: number; y: number; z: number } {
    const { player, data } = this.parts;
    const c = player.centers.current;
    const halfTotal = data.player.capsule.halfHeight + data.player.capsule.radius;
    return { x: c.x, y: c.y - halfTotal, z: c.z };
  }

  /** Tasten für Debug-Aktionen, Sprung und Kampf. Sprung und Kampf werden bis zum nächsten Schritt gepuffert. */
  private handleActions(): void {
    const { input, overlay, battle } = this.parts;
    if (input.pressed('menu')) this.toggleMenu();
    if (input.pressed('help')) this.parts.keyHelp.toggle();
    if (input.pressed('debugOverlay')) overlay.toggle();
    if (input.pressed('debugPause')) this.setPaused(!this.time.paused);
    if (input.pressed('debugStep')) this.singleStep();
    if (input.pressed('debugReset')) this.resetPlayer();
    if (input.pressed('jump')) this.jumpQueued = true;
    if (input.pressed('attack')) battle.queue('light');
    if (input.pressed('heavyAttack')) battle.queue('heavy');
    if (input.pressed('dodge')) battle.queue('dodge');
    if (input.pressed('guard')) battle.queue('parry');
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
