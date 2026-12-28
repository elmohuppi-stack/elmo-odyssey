import './styles/menu.css';
import { CONTROL_GROUPS } from './controlGroups';
import type { Choice } from '../save/pendingChoice';
import type { SoundKey, SoundSettings } from '../audio/AudioSettings';
import { buildSoundOptions } from './SoundOptions';

/** Adresse der Spieleübersicht (Hub), von der aus Pelagos gestartet wird. */
const HUB_URL = 'https://games.elmarhepp.de/';

/** Rechtliches: öffnet in einem neuen Tab, damit das Spiel offen bleibt. */
const LEGAL_LINKS = [
  ['Impressum', 'https://elmarhepp.de/impressum'],
  ['Datenschutz', 'https://games.elmarhepp.de/datenschutz.html'],
] as const;

type ModeId = 'kalos' | 'arena' | 'duel';

type TabId = 'menu' | 'controls' | 'sound';

const TRAINING = [
  ['arena', 'Arena'],
  ['duel', 'Duell'],
] as const;

const TABS: ReadonlyArray<readonly [TabId, string]> = [
  ['menu', 'Menü'],
  ['controls', 'Steuerung'],
  ['sound', 'Ton'],
];

export interface PauseMenuOptions {
  /** Anzeigezeit der Startnotiz in Sekunden. */
  readonly hintSeconds: number;
  /** Laufender Modus. Das Menü bietet die anderen an. */
  readonly mode: ModeId;
  /** Aktuelle Ton-Schalter. */
  readonly sound: SoundSettings;
  /** Orte der Insel; jeder beginnt ein neues Spiel. */
  readonly places: ReadonlyArray<{ readonly id: string; readonly name: string }>;
  /** Beschreibung des Spielstands, ohne Spielstand `null`. */
  readonly savedNote: string | null;
  /** Neuer Ort, Übung oder mit `null` zurück zur Insel. */
  readonly onChoose: (choice: Choice | null) => void;
}

/**
 * Das eine Menü für Start und Pause (Esc, Gamepad Start). Reines DOM, liest keinen Spielzustand.
 * Der Aufrufer setzt Pause und Neustart; das Menü sendet nur Befehle über `onResume` und `onRestart`.
 */
export class PauseMenu {
  onResume: (() => void) | null = null;
  onRestart: (() => void) | null = null;
  /** Ein Ton-Schalter wurde umgelegt. */
  onSound: ((key: SoundKey, on: boolean) => void) | null = null;

  private readonly root: HTMLDivElement;
  private readonly hint: HTMLDivElement;
  private readonly tabButtons = new Map<TabId, HTMLButtonElement>();
  private readonly pages = new Map<TabId, HTMLElement>();
  private hintTimer: ReturnType<typeof setTimeout> | null = null;
  private open = false;
  private atStart = false;
  private resumeButton!: HTMLButtonElement;
  private restartButton!: HTMLButtonElement;
  private note!: HTMLParagraphElement;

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
    this.hint.textContent = 'H zeigt alle Tasten, Esc öffnet das Menü. Leertaste weicht Gegnern aus, Q pariert.';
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

  /** Öffnet das Menü als Startbildschirm; nach dem Schließen ist es das Pausenmenü. */
  showStart(): void {
    this.atStart = true;
    this.show();
    this.resumeButton.focus();
  }

  /** Öffnet das Menü immer auf dem Reiter „Menü“. */
  show(): void {
    this.open = true;
    this.hint.classList.remove('visible');
    this.selectTab('menu');
    this.labelMenu();
    this.root.hidden = false;
  }

  hide(): void {
    this.open = false;
    this.atStart = false;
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
    panel.append(
      this.buildHeader(),
      this.buildTabs(),
      this.buildMenuPage(),
      this.buildControlsPage(),
      this.buildSoundPage(),
    );
    return panel;
  }

  private buildHeader(): HTMLDivElement {
    const header = document.createElement('div');
    header.className = 'menu-header';

    const title = document.createElement('h2');
    title.textContent = 'Pelagos';

    // Gleicher Tab: die Spieleübersicht ersetzt das Spiel.
    const hub = this.button('Spieleübersicht', () => {
      location.href = HUB_URL;
    });
    hub.className = 'menu-hub';

    header.append(title, hub);
    return header;
  }

  private buildTabs(): HTMLDivElement {
    const tabs = document.createElement('div');
    tabs.className = 'menu-tabs';
    tabs.setAttribute('role', 'tablist');
    for (const [id, label] of TABS) {
      const button = this.button(label, () => {
        this.selectTab(id);
      });
      button.className = 'menu-tab';
      button.setAttribute('role', 'tab');
      this.tabButtons.set(id, button);
      tabs.appendChild(button);
    }
    return tabs;
  }

  private buildMenuPage(): HTMLElement {
    const page = this.page('menu');
    const { mode, places, onChoose } = this.options;

    this.resumeButton = this.button('', () => this.onResume?.());
    this.restartButton = this.button('Neustart', () => this.onRestart?.());
    this.note = document.createElement('p');
    this.note.className = 'menu-note';
    const main = this.row(this.resumeButton, this.restartButton);
    if (mode !== 'kalos') {
      main.append(
        this.button('Zurück zur Insel', () => {
          onChoose(null);
        }),
      );
    }

    const fresh = places.map(({ id, name }) =>
      this.button(name, () => {
        onChoose({ kind: 'place', id });
      }),
    );
    const training = TRAINING.map(([id, label]) =>
      this.button(label, () => {
        onChoose({ kind: 'training', id });
      }),
    );

    page.append(
      main,
      this.note,
      this.heading('Neues Spiel (überschreibt den Spielstand)'),
      this.secondaryRow(fresh),
      this.heading('Üben'),
      this.secondaryRow(training),
      this.legalLinks(),
    );
    return page;
  }

  private legalLinks(): HTMLParagraphElement {
    const line = document.createElement('p');
    line.className = 'menu-legal';
    for (const [label, url] of LEGAL_LINKS) {
      const link = document.createElement('a');
      link.textContent = label;
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener';
      if (line.childNodes.length > 0) line.append(' · ');
      line.append(link);
    }
    return line;
  }

  /** Beschriftung je nach Lage: Start oder Pause. */
  private labelMenu(): void {
    const { savedNote } = this.options;
    const start = savedNote === null ? 'Spiel starten' : 'Spiel fortsetzen';
    this.resumeButton.textContent = this.atStart ? start : 'Weiter (Esc)';
    this.restartButton.hidden = this.atStart;
    this.note.textContent = this.atStart ? (savedNote ?? '') : 'Das Spiel ist angehalten.';
  }

  private row(...buttons: HTMLButtonElement[]): HTMLDivElement {
    const row = document.createElement('div');
    row.className = 'menu-buttons';
    row.append(...buttons);
    return row;
  }

  private secondaryRow(buttons: HTMLButtonElement[]): HTMLDivElement {
    const row = this.row(...buttons);
    row.classList.add('secondary');
    return row;
  }

  private heading(text: string): HTMLHeadingElement {
    const heading = document.createElement('h3');
    heading.className = 'menu-heading';
    heading.textContent = text;
    return heading;
  }

  private buildControlsPage(): HTMLElement {
    const page = this.page('controls');
    for (const group of CONTROL_GROUPS) {
      const section = document.createElement('section');
      section.className = 'menu-group';

      const heading = document.createElement('h3');
      heading.textContent = group.title;

      const list = document.createElement('dl');
      list.className = 'menu-keys';
      for (const { keys, effect, pad } of group.rows) {
        const dt = document.createElement('dt');
        dt.textContent = keys;
        const dd = document.createElement('dd');
        dd.textContent = pad === undefined ? effect : `${effect} (Gamepad: ${pad})`;
        list.append(dt, dd);
      }
      section.append(heading, list);
      page.appendChild(section);
    }
    return page;
  }

  private buildSoundPage(): HTMLElement {
    const page = this.page('sound');
    page.appendChild(
      buildSoundOptions(this.options.sound, (key, on) => {
        this.onSound?.(key, on);
      }),
    );
    return page;
  }

  /** Erzeugt eine Seite (Tabpanel), die zum Reiter `id` gehört. */
  private page(id: TabId): HTMLElement {
    const page = document.createElement('section');
    page.className = 'menu-page';
    page.setAttribute('role', 'tabpanel');
    this.pages.set(id, page);
    return page;
  }

  private selectTab(id: TabId): void {
    for (const [tabId, button] of this.tabButtons) {
      const active = tabId === id;
      button.classList.toggle('active', active);
      button.setAttribute('aria-selected', String(active));
    }
    for (const [tabId, page] of this.pages) {
      page.hidden = tabId !== id;
    }
  }

  private button(label: string, onClick: () => void): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('click', onClick);
    return button;
  }
}
