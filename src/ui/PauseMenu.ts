import './styles/menu.css';

/** Tastenübersicht für Menü und Startnotiz. Reine Anzeige, keine Spielwerte. */
const CONTROL_ROWS: ReadonlyArray<readonly [string, string]> = [
  ['Bewegen', 'W A S D / Pfeiltasten (Gamepad: linker Stick)'],
  ['Kamera drehen', 'Maus nach Klick aufs Spiel (Gamepad: rechter Stick)'],
  ['Springen', 'Leertaste (A)'],
  ['Sprinten', 'Shift (L3)'],
  ['Ducken', 'C oder Strg (B)'],
  ['Leichter Angriff', 'Linke Maustaste oder F (RT). Dreimal hintereinander ergibt die Kombo'],
  ['Schwerer Angriff', 'Rechte Maustaste oder G (RB)'],
  ['Ausweichen', 'E (X). Kurz vor einem roten Angriff ausweichen, dann kommt Zeitlupe'],
  ['Parade', 'Q kurz tippen, kurz vor dem Treffer (LB). Gibt dem Gegner die Haltung zurück'],
  ['Block', 'Q gedrückt halten (LB). Schwächt den Schaden, kostet Haltung'],
  ['Neustart', 'R'],
  ['Debug-Overlay', 'F1'],
];

export interface PauseMenuOptions {
  /** Anzeigezeit der Startnotiz in Sekunden. */
  readonly hintSeconds: number;
}

/**
 * Pausen- und Hilfemenü (Esc, Gamepad Start). Reines DOM, liest keinen Spielzustand.
 * Der Aufrufer setzt Pause und Neustart; das Menü sendet nur Befehle über `onResume` und `onRestart`.
 */
export class PauseMenu {
  onResume: (() => void) | null = null;
  onRestart: (() => void) | null = null;

  private readonly root: HTMLDivElement;
  private readonly hint: HTMLDivElement;
  private hintTimer: ReturnType<typeof setTimeout> | null = null;
  private open = false;

  constructor(
    parent: HTMLElement,
    private readonly options: PauseMenuOptions,
  ) {
    this.root = document.createElement('div');
    this.root.className = 'menu';
    this.root.hidden = true;
    this.root.appendChild(this.buildPanel());
    parent.appendChild(this.root);

    this.hint = document.createElement('div');
    this.hint.className = 'menu-hint';
    this.hint.textContent = 'Esc öffnet das Menü mit allen Tasten. E weicht aus, Q pariert.';
    parent.appendChild(this.hint);
  }

  get isOpen(): boolean {
    return this.open;
  }

  /** Blendet die Startnotiz ein und nach `hintSeconds` automatisch aus. */
  showHint(): void {
    this.hint.classList.add('visible');
    if (this.hintTimer !== null) clearTimeout(this.hintTimer);
    this.hintTimer = setTimeout(() => {
      this.hint.classList.remove('visible');
      this.hintTimer = null;
    }, this.options.hintSeconds * 1000);
  }

  show(): void {
    this.open = true;
    this.hint.classList.remove('visible');
    this.root.hidden = false;
  }

  hide(): void {
    this.open = false;
    this.root.hidden = true;
  }

  dispose(): void {
    if (this.hintTimer !== null) clearTimeout(this.hintTimer);
    this.root.remove();
    this.hint.remove();
  }

  private buildPanel(): HTMLDivElement {
    const panel = document.createElement('div');
    panel.className = 'menu-panel';

    const title = document.createElement('h2');
    title.textContent = 'Pause';
    panel.appendChild(title);

    const buttons = document.createElement('div');
    buttons.className = 'menu-buttons';
    buttons.appendChild(this.button('Weiter (Esc)', () => this.onResume?.()));
    buttons.appendChild(this.button('Neustart (R)', () => this.onRestart?.()));
    panel.appendChild(buttons);

    const list = document.createElement('dl');
    list.className = 'menu-keys';
    for (const [action, keys] of CONTROL_ROWS) {
      const dt = document.createElement('dt');
      dt.textContent = action;
      const dd = document.createElement('dd');
      dd.textContent = keys;
      list.append(dt, dd);
    }
    panel.appendChild(list);
    return panel;
  }

  private button(label: string, onClick: () => void): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('click', onClick);
    return button;
  }
}
