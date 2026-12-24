import './ui/styles/base.css';
import { Game, type GameData } from './core/Game';
import type { GameMode } from './world/levels';
import { browserStorage } from './audio/AudioSettings';
import { loadSave, writeSave, type SaveGame } from './save/SaveStore';
import { StartScreen, type StartScreenOptions } from './ui/StartScreen';
import { HUB_URL } from './ui/PauseMenu';
import { loadKalos } from './data/worldData';
import { loadExploration } from './data/exploreData';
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

/** `?modus=…` in der Adresse startet direkt, ohne Startbildschirm. */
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
  const startPlace = query.get('ort');
  let mode = MODES[query.get('modus') ?? ''] ?? DEFAULT_MODE;
  const direct = query.has('modus') || startPlace !== null;
  // Ein Neuladen soll wieder zum Startbildschirm führen.
  if (direct) history.replaceState(null, '', location.pathname);

  const data = loadAllData();
  const storage = browserStorage();
  let place = startPlace;
  let resume: SaveGame | null = null;
  let screen: StartScreen | null = null;
  // Nur ein Start vom Startbildschirm speichert, Testaufrufe lassen den Spielstand in Ruhe.
  let saving = false;
  if (!direct) {
    const save = loadSave(storage);
    screen = new StartScreen(document.body);
    const choice = await screen.choose(startOptions(save));
    if (choice.kind === 'training') mode = choice.id === 'duel' ? 'duel' : 'arena';
    else saving = true;
    if (choice.kind === 'place') place = choice.id;
    if (choice.kind === 'resume') resume = save;
  }
  const game = await Game.create({
    canvas,
    overlayParent: document.body,
    data,
    mode,
    startPlace: place,
  });
  if (resume) game.restore(resume);
  screen?.close();
  game.start();
  if (saving) autosave(game, storage);
}

function startOptions(save: SaveGame | null): StartScreenOptions {
  const { places } = loadKalos();
  return {
    resume: save && describeSave(save, places),
    places: places.map(({ id, name }) => ({ id, label: name })),
    training: [
      { id: 'arena', label: 'Arena' },
      { id: 'duel', label: 'Duell' },
    ],
    hubUrl: HUB_URL,
  };
}

/** „Zuletzt: Fischerdorf, 24.12., 17:50“ */
function describeSave(
  save: SaveGame,
  places: ReadonlyArray<{ name: string; x: number; z: number }>,
): string {
  const distance = (p: { x: number; z: number }): number =>
    Math.hypot(p.x - save.feet.x, p.z - save.feet.z);
  const nearest = [...places].sort((a, b) => distance(a) - distance(b))[0];
  const time = new Date(save.savedAt).toLocaleString('de-DE', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
  return `Zuletzt: ${nearest ? `bei ${nearest.name}, ` : ''}${time}`;
}

/** Sichert in festen Abständen und beim Verlassen der Seite. */
function autosave(game: Game, storage: Storage | null): void {
  const save = (): void => {
    const progress = game.progress();
    if (progress) {
      writeSave(storage, { version: 1, savedAt: new Date().toISOString(), ...progress });
    }
  };
  setInterval(save, loadExploration().autosaveSeconds * 1000);
  window.addEventListener('pagehide', save);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? (error.stack ?? error.message) : String(error);
  console.error(error);
  showFatalError(message);
});
