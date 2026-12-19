import './ui/styles/base.css';
import { Game, type GameData } from './core/Game';
import {
  loadAnimationsConfig,
  loadCameraConfig,
  loadControlsConfig,
  loadGameConfig,
  loadPlayerConfig,
  loadTestWorld,
} from './data/loadData';

function showFatalError(message: string): void {
  const box = document.createElement('pre');
  box.className = 'fatal-error';
  box.textContent = message;
  document.body.appendChild(box);
}

function loadAllData(): GameData {
  return {
    config: loadGameConfig(),
    controls: loadControlsConfig(),
    player: loadPlayerConfig(),
    camera: loadCameraConfig(),
    animations: loadAnimationsConfig(),
    world: loadTestWorld(),
  };
}

async function main(): Promise<void> {
  const canvas = document.getElementById('game');
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error('Canvas #game fehlt in index.html');
  }

  const game = await Game.create({
    canvas,
    overlayParent: document.body,
    data: loadAllData(),
  });
  game.start();
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? (error.stack ?? error.message) : String(error);
  console.error(error);
  showFatalError(message);
});
