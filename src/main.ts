import './ui/styles/base.css';
import { Game, type GameData } from './core/Game';
import type { GameMode } from './world/levels';
import { browserStorage } from './audio/AudioSettings';
import { loadSave, writeSave, type SaveGame } from './save/SaveStore';
import { storeChoice, takeChoice, type Choice } from './save/pendingChoice';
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
  const chosen = takeChoice(sessionStorage);
  const direct = query.has('modus') || query.has('ort');
  // Ein Neuladen soll wieder zum Startbildschirm führen.
  if (direct) history.replaceState(null, '', location.pathname);

  let mode = MODES[query.get('modus') ?? ''] ?? DEFAULT_MODE;
  if (chosen?.kind === 'training') mode = chosen.id === 'duel' ? 'duel' : 'arena';
  const atStart = !direct && !chosen;

  const storage = browserStorage();
  const save = loadSave(storage);
  const { places } = loadKalos();
  const game = await Game.create({
    canvas,
    overlayParent: document.body,
    data: loadAllData(),
    mode,
    startPlace: chosen?.kind === 'place' ? chosen.id : query.get('ort'),
    menu: { places, savedNote: save && describeSave(save, places), onChoose: reloadWith },
  });
  if (atStart && save) game.restore(save);
  game.start();
  if (atStart) game.openStartMenu();
  // Testaufrufe mit Angaben in der Adresse lassen den Spielstand in Ruhe.
  if (!direct && mode === 'kalos') autosave(game, storage);
}

/** Ort oder Übung wechseln: Wahl merken und neu laden. Ohne Wahl erscheint der Start. */
function reloadWith(choice: Choice | null): void {
  if (choice) storeChoice(sessionStorage, choice);
  location.assign(location.pathname);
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

/** Sichert in festen Abständen und beim Verlassen der Seite, erst ab dem ersten Spielen. */
function autosave(game: Game, storage: Storage | null): void {
  let playing = false;
  const save = (): void => {
    playing ||= !game.menuOpen;
    const progress = playing ? game.progress() : null;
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
