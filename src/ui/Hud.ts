import './styles/hud.css';

/** Momentaufnahme für die Anzeige. Die UI liest sie und verändert keine Spielobjekte. */
export interface HudSnapshot {
  readonly health: number;
  readonly maxHealth: number;
  readonly stance: number;
  readonly maxStance: number;
  readonly adrenaline: number;
  readonly adrenalineSegments: number;
  readonly wave: number;
  readonly totalWaves: number;
  readonly message: string | null;
  readonly enemies: readonly HudEnemy[];
}

export interface HudEnemy {
  /** Bildschirmposition in CSS-Pixeln. */
  readonly x: number;
  readonly y: number;
  readonly visible: boolean;
  readonly health: number;
  readonly maxHealth: number;
  readonly stance: number;
  readonly maxStance: number;
}

/** Eine Gegnerleiste mit Lebens- und Haltungsanzeige. */
interface EnemyBar {
  readonly root: HTMLDivElement;
  readonly health: HTMLDivElement;
  readonly stanceRow: HTMLDivElement;
  readonly stance: HTMLDivElement;
}

/**
 * HUD v1 (Spezifikation §11): Leben, Haltung, Adrenalin, Wellenanzeige, Gegnerleisten, Meldungen.
 * Reines DOM. Wird jeden Frame aus einer Momentaufnahme aktualisiert.
 */
export class Hud {
  private readonly root: HTMLDivElement;
  private readonly healthFill: HTMLDivElement;
  private readonly stanceFill: HTMLDivElement;
  private readonly segments: HTMLDivElement[] = [];
  private readonly waveLabel: HTMLDivElement;
  private readonly message: HTMLDivElement;
  private readonly enemyLayer: HTMLDivElement;
  private readonly enemyBars: EnemyBar[] = [];
  private segmentCount = 0;

  constructor(parent: HTMLElement) {
    this.root = el('div', 'hud');
    const panel = el('div', 'hud-panel');
    panel.appendChild(label('Leben'));
    const healthBar = el('div', 'hud-bar');
    this.healthFill = el('div', 'hud-bar-fill');
    healthBar.appendChild(this.healthFill);
    panel.appendChild(healthBar);

    panel.appendChild(label('Haltung'));
    const stanceBar = el('div', 'hud-bar');
    this.stanceFill = el('div', 'hud-bar-fill is-stance');
    stanceBar.appendChild(this.stanceFill);
    panel.appendChild(stanceBar);

    panel.appendChild(label('Adrenalin'));
    this.adrenalineRow = el('div', 'hud-adrenaline');
    panel.appendChild(this.adrenalineRow);

    this.waveLabel = el('div', 'hud-wave');
    this.message = el('div', 'hud-message');
    this.enemyLayer = el('div', '');
    this.root.append(panel, this.waveLabel, this.message, this.enemyLayer);
    parent.appendChild(this.root);
  }

  private readonly adrenalineRow: HTMLDivElement;

  update(snapshot: HudSnapshot): void {
    this.healthFill.style.width = `${String(percent(snapshot.health, snapshot.maxHealth))}%`;
    this.stanceFill.style.width = `${String(percent(snapshot.stance, snapshot.maxStance))}%`;
    this.ensureSegments(snapshot.adrenalineSegments);
    const filled = Math.floor(snapshot.adrenaline + 1e-9);
    this.segments.forEach((segment, i) => {
      segment.classList.toggle('is-filled', i < filled);
    });

    this.waveLabel.textContent =
      snapshot.wave > 0 ? `Welle ${String(snapshot.wave)} / ${String(snapshot.totalWaves)}` : '';
    this.message.textContent = snapshot.message ?? '';

    this.ensureEnemyBars(snapshot.enemies.length);
    this.enemyBars.forEach((bar, i) => {
      const enemy = snapshot.enemies[i];
      bar.root.style.display = enemy?.visible ? '' : 'none';
      if (!enemy) return;
      bar.root.style.left = `${String(enemy.x)}px`;
      bar.root.style.top = `${String(enemy.y)}px`;
      bar.health.style.width = `${String(percent(enemy.health, enemy.maxHealth))}%`;
      bar.stanceRow.style.display = enemy.maxStance > 0 ? '' : 'none';
      bar.stance.style.width = `${String(percent(enemy.stance, enemy.maxStance))}%`;
    });
  }

  dispose(): void {
    this.root.remove();
  }

  private ensureSegments(count: number): void {
    if (count === this.segmentCount) return;
    this.adrenalineRow.replaceChildren();
    this.segments.length = 0;
    for (let i = 0; i < count; i++) {
      const segment = el('div', 'hud-segment');
      this.segments.push(segment);
      this.adrenalineRow.appendChild(segment);
    }
    this.segmentCount = count;
  }

  private ensureEnemyBars(count: number): void {
    while (this.enemyBars.length < count) {
      const root = el('div', 'hud-enemy');
      const health = el('div', 'hud-bar-fill');
      const stanceRow = el('div', 'hud-bar');
      const stance = el('div', 'hud-bar-fill is-stance');
      root.append(wrap(health), stanceRow);
      stanceRow.appendChild(stance);
      this.enemyLayer.appendChild(root);
      this.enemyBars.push({ root, health, stanceRow, stance });
    }
  }
}

function el(tag: 'div', className: string): HTMLDivElement {
  const node = document.createElement(tag);
  if (className) node.className = className;
  return node;
}

/** Hülle für einen Balken: Lebensleiste braucht eine Zeile mit Hintergrund. */
function wrap(fill: HTMLDivElement): HTMLDivElement {
  const bar = el('div', 'hud-bar');
  bar.appendChild(fill);
  return bar;
}

function label(text: string): HTMLDivElement {
  const node = el('div', 'hud-label');
  node.textContent = text;
  return node;
}

function percent(value: number, max: number): number {
  if (max <= 0) return 0;
  return Math.min(100, Math.max(0, (value / max) * 100));
}
