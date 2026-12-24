import { NavGrid } from '../ai/NavGrid';
import { StealthSystem } from '../stealth/StealthSystem';
import { loadStealth } from '../data/stealthData';
import type { Navigation } from '../enemy/EnemyRoute';
import type { ExploreData } from '../core/Exploration';
import type { EnemySource } from '../combat/EnemySource';
import { WaveSource } from '../combat/WaveSource';
import { DEG_TO_RAD, type Vec3 } from '../core/math';
import { loadBreakables } from '../data/breakableData';
import { loadExploration } from '../data/exploreData';
import { loadGrotto, type GrottoConfig } from '../data/grottoData';
import { loadScenery } from '../data/sceneryData';
import type { ArenaConfig, EnemiesConfig } from '../data/combatSchemas';
import { loadTestWorld } from '../data/loadData';
import type { LookConfig } from '../data/lookSchemas';
import type { AnimationsConfig, PlayerConfig } from '../data/schemas';
import {
  loadBricksConfig,
  loadKalos,
  loadStructuresConfig,
  validateIslandReferences,
} from '../data/worldData';
import { ArenaWorld } from './ArenaWorld';
import { EnemyPosts } from './EnemyPosts';
import type { GameWorld } from './GameWorld';
import { IslandLayout } from './IslandLayout';
import { IslandWorld, type IslandContext } from './IslandWorld';
import { drawMap } from './MapImage';

/** Arena mit Wellen, Duell gegen einzelne Gegner oder die Insel Kalos-Strand. */
export type GameMode = 'arena' | 'duel' | 'kalos';

/** Luft unter den Füßen beim Einsetzen, damit nichts im Boden steckt. */
const DROP = 0.05;

/** Ein spielbarer Ort: Startpunkt, Optik, Gegner und Aufbau der Welt. */
export interface Level {
  readonly player: PlayerConfig;
  readonly look: LookConfig;
  readonly source: EnemySource;
  /** Wege und Patrouillen. `null` in Arena und Duell. */
  readonly navigation: Navigation | null;
  /** Geräusche und Verstecke. `null` in Arena und Duell. */
  readonly stealth: StealthSystem | null;
  /** Entdecken, Karte, Klettern. `null` in Arena und Duell. */
  readonly explore: ExploreData | null;
  readonly build: (context: IslandContext) => GameWorld;
}

export interface LevelData {
  readonly player: PlayerConfig;
  readonly look: LookConfig;
  readonly arena: ArenaConfig;
  readonly enemies: EnemiesConfig;
  readonly animations: AnimationsConfig;
}

/** `startPlace` ist die ID eines Orts der Insel (nur zum Testen); unbekannte gelten nicht. */
export function createLevel(mode: GameMode, data: LevelData, startPlace: string | null): Level {
  return mode === 'kalos' ? kalosLevel(data, startPlace) : arenaLevel(mode, data);
}

function arenaLevel(mode: 'arena' | 'duel', { player, look, arena }: LevelData): Level {
  const testWorld = loadTestWorld();
  const duel = mode === 'duel';
  const boxes = duel
    ? testWorld.boxes.filter((box) => arena.duel.keepBoxes.includes(box.id))
    : testWorld.boxes;
  const world = {
    boxes: [...boxes, ...arena.walls],
    cylinders: duel ? [] : testWorld.cylinders,
  };
  const [x, y, z] = player.spawn;
  return {
    player,
    look,
    source: new WaveSource(arena, duel ? arena.duel.waves : arena.waves, { x, y, z }),
    navigation: null,
    stealth: null,
    explore: null,
    build: ({ physics, scene }) => new ArenaWorld(physics, scene, world, look),
  };
}

function kalosLevel(
  { player, look, enemies, animations }: LevelData,
  startPlace: string | null,
): Level {
  const island = loadKalos();
  const structures = loadStructuresConfig();
  const bricks = loadBricksConfig();
  const { types } = look.props;
  const grotto = loadGrotto();
  validateIslandReferences(
    island,
    structures,
    bricks,
    Object.keys(types),
    enemies.enemies.map((e) => e.id),
  );
  const breakables = loadBreakables();
  const scenery = loadScenery();
  const layout = new IslandLayout(
    island,
    structures,
    bricks,
    types,
    new Set(Object.keys(breakables.types)),
    breakables.gateThickness,
  );
  const stand = player.capsule.halfHeight + player.capsule.radius + DROP;
  const above = (x: number, z: number, y = layout.ground(x, z).y): Vec3 => ({
    x,
    y: y + stand,
    z,
  });
  const place = island.places.find(({ id }) => id === startPlace);
  const start = place?.start ?? place ?? island.spawn;
  const spawn = above(start.x, start.z, place?.y);
  const posts = island.posts.enemies.map((post, i) => ({
    key: `${post.type}-${String(i)}`,
    typeId: post.type,
    center: above(post.x, post.z),
    yaw: post.yawDeg * DEG_TO_RAD,
    ...(post.patrol && { patrol: post.patrol.map(([x, z]) => ({ x, z })) }),
  }));
  const stealth = loadStealth();
  const grid = new NavGrid(layout.terrain, layout.solidBoxes(), stealth.nav);
  return {
    player: { ...player, spawn: [spawn.x, spawn.y, spawn.z] },
    look: { ...look, fog: island.fog, lights: scenery.lights },
    source: new EnemyPosts(posts, island.posts),
    navigation: { grid, patrol: stealth.patrol, stealth },
    stealth: new StealthSystem(stealth, island.hideouts),
    explore: {
      config: loadExploration(),
      places: island.places.map((p) => {
        const { x, z } = p.start ?? p;
        return { ...p, arrive: { x, y: p.y ?? layout.ground(x, z).y, z } };
      }),
      climbs: layout.climbs,
      portals: grottoPortals(grotto),
      map: drawMap(layout.terrain, island, layout.buildings),
    },
    build: (context) =>
      new IslandWorld(
        context,
        layout,
        bricks,
        look,
        grotto,
        breakables,
        animations.shatter,
        scenery,
        grid,
        stealth.hideoutLook,
      ),
  };
}

/** Hinein in die Grotte und wieder hinaus. Ziele sind Fußpositionen. */
function grottoPortals(grotto: GrottoConfig): ExploreData['portals'] {
  const floor = grotto.origin.y;
  const { entrance, inside, exit } = grotto;
  return [
    {
      at: entrance,
      to: { x: inside.x, y: floor + DROP, z: inside.z },
      label: 'Grotte betreten',
    },
    {
      at: { x: exit.x, y: floor, z: exit.z },
      to: { x: entrance.x, y: entrance.y + DROP, z: entrance.z - 1.5 },
      label: 'Zurück ans Licht',
    },
  ];
}
