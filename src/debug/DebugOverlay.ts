import GUI from 'lil-gui';
import Stats from 'stats.js';
import type { EventBus } from '../core/EventBus';
import type { GameEvents } from '../core/events';

export interface FrameInfo {
  drawCalls: number;
  triangles: number;
}

/**
 * Debug-Overlay (F1): Statistik, Simulationssteuerung und Physik-Wireframes.
 * Die UI liest Zustand über `sim:state` und sendet Befehle über `debug:command`.
 */
export class DebugOverlay {
  private readonly stats: Stats;
  private readonly gui: GUI;
  private readonly state = {
    paused: false,
    timeScale: 1,
    physicsDebug: false,
    drawCalls: 0,
    triangles: 0,
  };
  private visible = false;
  private readonly detachFns: Array<() => void> = [];

  constructor(
    private readonly events: EventBus<GameEvents>,
    parent: HTMLElement,
  ) {
    this.stats = new Stats();
    this.stats.showPanel(0);
    this.stats.dom.style.position = 'fixed';
    this.stats.dom.style.top = '0';
    this.stats.dom.style.left = '0';
    parent.appendChild(this.stats.dom);

    this.gui = new GUI({ title: 'Debug (F1)' });
    this.buildControls();

    this.detachFns.push(
      events.on('sim:state', (sim) => {
        this.state.paused = sim.paused;
        this.state.timeScale = sim.timeScale;
        this.refresh();
      }),
    );

    this.setVisible(false);
  }

  get isVisible(): boolean {
    return this.visible;
  }

  toggle(): void {
    this.setVisible(!this.visible);
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    this.gui.show(visible);
    this.stats.dom.style.display = visible ? 'block' : 'none';
  }

  frameBegin(): void {
    this.stats.begin();
  }

  frameEnd(info: FrameInfo): void {
    this.stats.end();
    if (!this.visible) return;
    this.state.drawCalls = info.drawCalls;
    this.state.triangles = info.triangles;
    this.refresh();
  }

  dispose(): void {
    for (const fn of this.detachFns.splice(0)) fn();
    this.gui.destroy();
    this.stats.dom.remove();
  }

  private buildControls(): void {
    const sim = this.gui.addFolder('Simulation');
    sim
      .add(this.state, 'paused')
      .name('Pause (P)')
      .onChange((paused: boolean) => {
        this.send({ type: 'setPaused', paused });
      });
    sim
      .add(
        {
          step: () => {
            this.send({ type: 'step' });
          },
        },
        'step',
      )
      .name('Einzelschritt (O)');
    sim
      .add(this.state, 'timeScale', 0, 1, 0.05)
      .name('Zeitlupe')
      .onChange((scale: number) => {
        this.send({ type: 'setTimeScale', scale });
      });
    sim
      .add(
        {
          reset: () => {
            this.send({ type: 'resetCube' });
          },
        },
        'reset',
      )
      .name('Würfel zurücksetzen (R)');

    const rendering = this.gui.addFolder('Rendering');
    rendering
      .add(this.state, 'physicsDebug')
      .name('Physik-Wireframes')
      .onChange((visible: boolean) => {
        this.send({ type: 'setPhysicsDebug', visible });
      });
    rendering.add(this.state, 'drawCalls').name('Draw Calls').disable();
    rendering.add(this.state, 'triangles').name('Dreiecke').disable();
  }

  private send(command: GameEvents['debug:command']): void {
    this.events.emit('debug:command', command);
  }

  private refresh(): void {
    for (const controller of this.gui.controllersRecursive()) {
      controller.updateDisplay();
    }
  }
}
