import './ui/styles/base.css';
import { Game, type GameData } from './core/Game';
import type { GameMode } from './world/levels';
import {
  loadAnimationsConfig,
  loadCameraConfig,
  loadControlsConfig,
  loadGameConfig,
  loadLookConfig,
  loadPlayerConfig,
} from './data/loadData';
import {
  loadArenaConfig,
  loadAttacksConfig,
  loadCombatConfig,
  loadEnemiesConfig,
  validateCombatReferences,
} from './data/combatData';
import { validateLookReferences } from './data/lookSchemas';
import { loadAudio } from './data/audioData';

function showFatalError(message: string): void {
  const box = document.createElement('pre');
  box.className = 'fatal-error';
  box.textContent = message;
  document.body.appendChild(box);
}

function loadAllData(): GameData {
  const arena = loadArenaConfig();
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
    attacks,
    combat,
    enemies,
    arena,
    look,
    audio: loadAudio(),
  };
}

/** `?modus=…` in der Adresse. Ohne Angabe startet der Kalos-Strand. */
const MODES: Readonly<Record<string, GameMode>> = {
  kalos: 'kalos',
  duell: 'duel',
  arena: 'arena',
};
const DEFAULT_MODE: GameMode = 'kalos';

async function main(): Promise<void> {
  const canvas = document.getElementById('game');
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error('Canvas #game fehlt in index.html');
  }

  const query = new URLSearchParams(location.search);
  const mode = MODES[query.get('modus') ?? ''] ?? DEFAULT_MODE;
  const game = await Game.create({
    canvas,
    overlayParent: document.body,
    data: loadAllData(),
    mode,
    startPlace: query.get('ort'),
  });
  game.start();
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? (error.stack ?? error.message) : String(error);
  console.error(error);
  showFatalError(message);
});
