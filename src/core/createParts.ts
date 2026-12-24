import { AudioManager } from '../audio/AudioManager';
import { browserStorage, loadSoundSettings } from '../audio/AudioSettings';
import type { AudioConfig } from '../data/audioData';
import type {
  AnimationsConfig,
  CameraConfig,
  ControlsConfig,
  GameConfig,
  PlayerConfig,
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
import { AiDebug } from '../debug/AiDebug';
import { DebugOverlay } from '../debug/DebugOverlay';
import { PauseMenu, type PauseMenuOptions } from '../ui/PauseMenu';
import { KeyHelp } from '../ui/KeyHelp';
import { PhysicsDebugDraw } from '../debug/PhysicsDebugDraw';
import { CameraCollision } from '../physics/CameraCollision';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { Renderer } from '../rendering/Renderer';
import type { GameWorld } from '../world/GameWorld';
import { createLevel, type GameMode } from '../world/levels';
import { StepSmoother } from '../camera/StepSmoother';
import { CameraRig } from '../camera/CameraRig';
import { type ExploreData } from './Exploration';
import { Animator } from '../animation/Animator';
import { FigureRig } from '../figure/FigureRig';
import { loadFigureModels } from '../figure/FigureModel';
import { Player } from '../player/Player';
import { Battle, type ScreenPoint } from '../combat/Battle';
import { type Vec3 } from './math';
import { EventBus } from './EventBus';
import type { GameEvents } from './events';

/** Alle Daten, die das Spiel beim Start braucht. Stammen aus `src/data`. */
export interface GameData {
  readonly config: GameConfig;
  readonly controls: ControlsConfig;
  readonly player: PlayerConfig;
  readonly camera: CameraConfig;
  readonly animations: AnimationsConfig;
  readonly attacks: AttacksConfig;
  readonly combat: CombatConfig;
  readonly enemies: EnemiesConfig;
  readonly arena: ArenaConfig;
  readonly look: LookConfig;
  readonly audio: AudioConfig;
}

export interface GameOptions {
  readonly canvas: HTMLCanvasElement;
  readonly overlayParent: HTMLElement;
  readonly data: GameData;
  readonly mode: GameMode;
  /** Start an einem Ort der Insel (`?ort=…`), nur zum Testen. */
  readonly startPlace: string | null;
  /** Was das Menü außer dem laufenden Spiel anbietet. */
  readonly menu: Pick<PauseMenuOptions, 'places' | 'savedNote' | 'onChoose'>;
}

/** Die fertig verdrahteten Systeme, mit denen die Hauptschleife arbeitet. */
export interface GameParts {
  readonly data: GameData;
  readonly audio: AudioManager;
  readonly actions: ActionMap;
  readonly input: InputManager;
  readonly physics: PhysicsWorld;
  readonly renderer: Renderer;
  readonly world: GameWorld;
  readonly steps: StepSmoother;
  readonly player: Player;
  readonly figure: FigureRig;
  readonly animator: Animator;
  readonly camera: CameraRig;
  readonly explore: ExploreData | null;
  readonly overlayParent: HTMLElement;
  readonly debugDraw: PhysicsDebugDraw;
  readonly aiDebug: AiDebug;
  readonly overlay: DebugOverlay;
  readonly battle: Battle;
  readonly menu: PauseMenu;
  readonly keyHelp: KeyHelp;
}

/** Lädt das Level und baut alle Systeme in der richtigen Reihenfolge auf. */
export async function createParts(
  options: GameOptions,
  events: EventBus<GameEvents>,
): Promise<GameParts> {
  const level = createLevel(options.mode, options.data, options.startPlace);
  const data: GameData = { ...options.data, player: level.player, look: level.look };

  const physics = await PhysicsWorld.create(
    data.config.physics.gravity,
    1 / data.config.simulation.hz,
  );
  const renderer = new Renderer(options.canvas, data.config.rendering, data.look);
  const audio = new AudioManager(data.audio, loadSoundSettings(browserStorage()), browserStorage());
  const world = level.build({
    physics,
    scene: renderer.scene,
    focusShadow: (point) => {
      renderer.focusShadow(point);
    },
    setAmbience: (ambience) => {
      renderer.setAmbience(ambience);
    },
    setOutdoors: (levels) => {
      audio.setOutdoors(levels);
    },
  });
  const player = new Player(physics, data.player, world);
  world.settle(player.centers.current);
  physics.step();

  const steps = new StepSmoother(data.camera.smoothing.steps);
  const outfit = data.look.figures.player;
  const models = await loadFigureModels(data.look.figures.models);
  const modelFor = (name: typeof outfit.model) => (name ? (models.get(name) ?? null) : null);
  const figure = new FigureRig(outfit, data.look.figures, modelFor(outfit.model));
  renderer.scene.add(figure.root);

  const project = (point: Vec3): ScreenPoint => {
    const width = options.canvas.clientWidth || window.innerWidth;
    const height = options.canvas.clientHeight || window.innerHeight;
    return renderer.toScreen(point, width, height);
  };
  const battle = new Battle({
    sound: (cue) => {
      audio.play(cue);
    },
    physics,
    scene: renderer.scene,
    player,
    playerConfig: data.player,
    combat: data.combat,
    attacks: new Map(data.attacks.attacks.map((a) => [a.id, a])),
    enemyTypes: new Map(data.enemies.enemies.map((e) => [e.id, e])),
    steering: data.enemies.steering,
    navigation: level.navigation,
    stealth: level.stealth,
    maxAttackers: data.arena.maxAttackers,
    source: level.source,
    strikeWorld: (strike) => world.strike(strike),
    onReset: (spawn) => {
      world.reset();
      world.settle(spawn);
      steps.reset();
    },
    animations: data.animations,
    hudParent: options.overlayParent,
    project,
    createEnemyFigure: (typeId) => {
      const outfit = data.look.figures.enemies[typeId];
      if (outfit === undefined) throw new Error(`Kein Outfit für Gegner ${typeId}`);
      return new FigureRig(outfit, data.look.figures, modelFor(outfit.model));
    },
  });

  const cameraCollision = new CameraCollision(physics, data.camera.collision.radius, player.shape);
  const debugDraw = new PhysicsDebugDraw(renderer.scene);
  const overlay = new DebugOverlay(
    events,
    options.overlayParent,
    Object.keys(data.animations.clips),
  );
  const menu = new PauseMenu(options.overlayParent, {
    hintSeconds: data.controls.menuHintSeconds,
    mode: options.mode,
    sound: audio.current,
    ...options.menu,
  });
  const actions = new ActionMap(data.controls);
  const input = new InputManager(actions, options.canvas);

  return {
    data,
    audio,
    actions,
    input,
    physics,
    renderer,
    world,
    steps,
    player,
    figure,
    animator: new Animator(data.animations),
    camera: new CameraRig(data.camera, cameraCollision),
    explore: level.explore,
    overlayParent: options.overlayParent,
    debugDraw,
    aiDebug: new AiDebug(renderer.scene),
    overlay,
    battle,
    menu,
    keyHelp: new KeyHelp(options.overlayParent),
  };
}
