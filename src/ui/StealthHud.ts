import './styles/hud.css';

export interface StealthSnapshot {
  /** Wachen, die gerade Verdacht schöpfen, auf dem Bildschirm abgebildet. */
  readonly watchers: ReadonlyArray<{
    readonly x: number;
    readonly y: number;
    /** Falsch hinter der Kamera. */
    readonly visible: boolean;
    readonly meter: number;
  }>;
  readonly hidden: boolean;
}

/** Abstand der Pfeile vom Rand, als Anteil der halben Bildschirmgröße. */
const INSET = 0.86;

/** Pfeile zu Wachen außerhalb des Bilds und der Hinweis „Verborgen“. Liest nur. */
export class StealthHud {
  private readonly root = document.createElement('div');
  private readonly hint = document.createElement('div');
  private readonly arrows: HTMLDivElement[] = [];

  constructor(parent: HTMLElement) {
    this.root.className = 'hud';
    this.hint.className = 'hud-hidden';
    this.hint.textContent = 'Verborgen';
    this.root.appendChild(this.hint);
    parent.appendChild(this.root);
  }

  update({ watchers, hidden }: StealthSnapshot): void {
    this.hint.style.display = hidden ? '' : 'none';
    const width = window.innerWidth;
    const height = window.innerHeight;
    let used = 0;
    for (const watcher of watchers) {
      const { x, y, visible } = watcher;
      if (visible && x >= 0 && x <= width && y >= 0 && y <= height) continue;
      // Hinter der Kamera ist die Abbildung gespiegelt.
      const flip = visible ? 1 : -1;
      const angle = Math.atan2((y - height / 2) * flip, (x - width / 2) * flip);
      const arrow = this.arrow(used++);
      arrow.style.left = `${String(width / 2 + Math.cos(angle) * (width / 2) * INSET)}px`;
      arrow.style.top = `${String(height / 2 + Math.sin(angle) * (height / 2) * INSET)}px`;
      arrow.style.transform = `translate(-50%, -50%) rotate(${String(angle)}rad)`;
      arrow.style.color = watcher.meter >= 0.4 ? '#ffd24a' : '#ffffff';
      arrow.style.display = '';
    }
    for (let i = used; i < this.arrows.length; i++) {
      const arrow = this.arrows[i];
      if (arrow) arrow.style.display = 'none';
    }
  }

  dispose(): void {
    this.root.remove();
  }

  private arrow(index: number): HTMLDivElement {
    let arrow = this.arrows[index];
    if (!arrow) {
      arrow = document.createElement('div');
      arrow.className = 'hud-watcher';
      arrow.textContent = '➤';
      this.root.appendChild(arrow);
      this.arrows.push(arrow);
    }
    return arrow;
  }
}
