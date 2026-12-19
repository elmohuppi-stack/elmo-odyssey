import './ui/styles/base.css';
import { Game } from './core/Game';
import { loadControlsConfig, loadGameConfig } from './data/loadData';

function showFatalError(message: string): void {
  const box = document.createElement('pre');
  box.className = 'fatal-error';
  box.textContent = message;
  document.body.appendChild(box);
}

async function main(): Promise<void> {
  const canvas = document.getElementById('game');
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error('Canvas #game fehlt in index.html');
  }

  const game = await Game.create({
    canvas,
    overlayParent: document.body,
    config: loadGameConfig(),
    controls: loadControlsConfig(),
  });
  game.start();
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? (error.stack ?? error.message) : String(error);
  console.error(error);
  showFatalError(message);
});
