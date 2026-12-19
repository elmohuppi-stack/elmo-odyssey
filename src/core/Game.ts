import type { ControlsConfig, GameConfig } from '../data/schemas';
import { ActionMap } from '../input/ActionMap';
import { InputManager } from '../input/InputManager';
import { DebugOverlay } from '../debug/DebugOverlay';
import { PhysicsDebugDraw } from '../debug/PhysicsDebugDraw';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { Renderer } from '../rendering/Renderer';
import { SandboxView } from '../rendering/SandboxView';
import { Sandbox, type SandboxInput } from '../world/Sandbox';
import { EventBus } from './EventBus';
import { FixedStepper } from './FixedStepper';
import { GameLoop } from './GameLoop';
import type { DebugCommand, GameEvents } from './events';
import { TimeControl } from './TimeControl';

export interface GameOptions {
  canvas: HTMLCanvasElement;
  overlayParent: HTMLElement;
  config: GameConfig;
  controls: ControlsConfig;
}

interface GameParts {
  readonly config: GameConfig;
  readonly actions: ActionMap;
  readonly input: InputManager;
  readonly physics: PhysicsWorld;
  readonly renderer: Renderer;
  readonly sandbox: Sandbox;
  readonly view: SandboxView;
  readonly debugDraw: PhysicsDebugDraw;
  readonly overlay: DebugOverlay;
}

/**
 * Verdrahtet die Systeme und führt die Hauptschleife aus (BAU §4):
 * Eingabe → feste Simulationsschritte → Interpolation → Rendering.
 */
export class Game {
  private readonly time = new TimeControl();
  private readonly stepper: FixedStepper;
  private readonly loop: GameLoop;
  private readonly detachFns: Array<() => void> = [];
  private jumpQueued = false;

  private constructor(
    private readonly parts: GameParts,
    private readonly events: EventBus<GameEvents>,
  ) {
    const { simulation } = parts.config;
    this.stepper = new FixedStepper(1 / simulation.hz, simulation.maxFrameSeconds);
    this.loop = new GameLoop((delta) => {
      this.frame(delta);
    });
    this.detachFns.push(
      events.on('debug:command', (command) => {
        this.handleCommand(command);
      }),
    );
  }

  static async create(options: GameOptions): Promise<Game> {
    const { config, controls } = options;
    const events = new EventBus<GameEvents>();

    const physics = await PhysicsWorld.create(config.physics.gravity, 1 / config.simulation.hz);
    const renderer = new Renderer(options.canvas, config.rendering);
    const sandbox = new Sandbox(physics, config.sandbox);
    const view = new SandboxView(renderer.scene, config.sandbox);
    const debugDraw = new PhysicsDebugDraw(renderer.scene);
    const overlay = new DebugOverlay(events, options.overlayParent);
    const actions = new ActionMap(controls);
    const input = new InputManager(actions, options.canvas);

    return new Game(
      { config, actions, input, physics, renderer, sandbox, view, debugDraw, overlay },
      events,
    );
  }

  start(): void {
    this.parts.input.attach();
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
    this.parts.overlay.dispose();
    this.parts.debugDraw.dispose();
    this.parts.view.dispose();
    this.parts.renderer.dispose();
    this.parts.physics.dispose();
    this.events.clear();
  }

  private frame(rawSeconds: number): void {
    const { input, overlay, renderer, debugDraw, physics, view, sandbox } = this.parts;

    overlay.frameBegin();
    input.poll();
    this.handleActions();

    const steps = this.stepper.consume(this.time.scaledFrameSeconds(rawSeconds));
    for (let i = 0; i < steps; i++) {
      this.fixedUpdate();
    }

    let alpha = this.stepper.alpha;
    if (this.time.takeSingleStep()) {
      this.fixedUpdate();
      alpha = 1;
    }

    view.sync(sandbox.poses, alpha);
    debugDraw.update(physics);
    renderer.render();
    overlay.frameEnd({ drawCalls: renderer.drawCalls, triangles: renderer.triangles });
  }

  /** Eine feste Simulationsrunde: Eingaben als Befehle an die Sandbox geben. */
  private fixedUpdate(): void {
    const { input, sandbox } = this.parts;
    const simInput: SandboxInput = {
      moveX: input.value('moveRight') - input.value('moveLeft'),
      moveZ: input.value('moveBack') - input.value('moveForward'),
      jump: this.jumpQueued,
    };
    this.jumpQueued = false;
    sandbox.fixedUpdate(simInput);
  }

  /** Tasten für Debug-Aktionen. Der Sprung wird als Befehl gepuffert und in der nächsten Runde ausgeführt. */
  private handleActions(): void {
    const { input, overlay } = this.parts;
    if (input.pressed('debugOverlay')) overlay.toggle();
    if (input.pressed('debugPause')) this.setPaused(!this.time.paused);
    if (input.pressed('debugStep')) this.singleStep();
    if (input.pressed('debugReset')) this.resetCube();
    if (input.pressed('jump')) this.jumpQueued = true;
  }

  private handleCommand(command: DebugCommand): void {
    switch (command.type) {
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
      case 'resetCube':
        this.resetCube();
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

  private resetCube(): void {
    this.parts.sandbox.reset();
    this.jumpQueued = false;
  }

  private emitState(): void {
    this.events.emit('sim:state', {
      paused: this.time.paused,
      timeScale: this.time.scale,
    });
  }
}
