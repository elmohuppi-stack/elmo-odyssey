import './ui/styles/base.css';
import { Game, type GameData, type GameMode } from './core/Game';
import {
  loadAnimationsConfig,
  loadCameraConfig,
  loadControlsConfig,
  loadGameConfig,
  loadLookConfig,
  loadPlayerConfig,
  loadTestWorld,
} from './data/loadData';
import {
  loadArenaConfig,
  loadAttacksConfig,
  loadCombatConfig,
  loadEnemiesConfig,
  validateCombatReferences,
} from './data/combatData';
import { validateLookReferences } from './data/lookSchemas';

function showFatalError(message: string): void {
  const box = document.createElement('pre');
  box.className = 'fatal-error';
  box.textContent = message;
  document.body.appendChild(box);
}

/** Lädt alle Daten. Die Arena-Wände kommen zur Testwelt hinzu. */
function loadAllData(mode: GameMode): GameData {
  const testWorld = loadTestWorld();
  const arena = loadArenaConfig();
  const world =
    mode === 'duel'
      ? {
          boxes: testWorld.boxes.filter((box) => arena.duel.keepBoxes.includes(box.id)),
          cylinders: [],
        }
      : testWorld;
  const attacks = loadAttacksConfig();
  const combat = loadCombatConfig();
  const enemies = loadEnemiesConfig();
  const animations = loadAnimationsConfig();
  validateCombatReferences(attacks, combat, enemies, arena, animations);
  const look = loadLookConfig();
  validateLookReferences(
    look,
    enemies.enemies.map((e) => e.id),
  );
  return {
    config: loadGameConfig(),
    controls: loadControlsConfig(),
    player: loadPlayerConfig(),
    camera: loadCameraConfig(),
    animations,
    world: { boxes: [...world.boxes, ...arena.walls], cylinders: world.cylinders },
    attacks,
    combat,
    enemies,
    arena,
    look,
  };
}

async function main(): Promise<void> {
  const canvas = document.getElementById('game');
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error('Canvas #game fehlt in index.html');
  }

  const mode: GameMode =
    new URLSearchParams(location.search).get('modus') === 'duell' ? 'duel' : 'arena';
  const game = await Game.create({
    canvas,
    overlayParent: document.body,
    data: loadAllData(mode),
    mode,
  });
  game.start();
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? (error.stack ?? error.message) : String(error);
  console.error(error);
  showFatalError(message);
});
