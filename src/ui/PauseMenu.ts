import './styles/menu.css';
import type { SoundKey, SoundSettings } from '../audio/AudioSettings';
import { buildSoundOptions } from './SoundOptions';

/** Adresse der Spieleübersicht (Hub), von der aus Pelagos gestartet wird. */
export const HUB_URL = 'https://games.elmarhepp.de/';

/** Tastenübersicht, gegliedert nach Themen. Reine Anzeige, keine Spielwerte. */
const CONTROL_GROUPS: ReadonlyArray<ControlGroup> = [
  {
    title: 'Bewegen',
    rows: [
      ['Bewegen', 'W A S D / Pfeiltasten (Gamepad: linker Stick)'],
      ['Klettern', 'Leertaste vor hellen Griffsteinen'],
      ['Benutzen', 'X (Gamepad: Y)'],
      ['Karte und Schnellreise', 'M (Gamepad: Zurück)'],
      ['Kamera drehen', 'Maus nach Klick aufs Spiel (Gamepad: rechter Stick)'],
      ['Springen', 'Leertaste (A)'],
      ['Sprinten', 'Shift (L3)'],
      ['Schleichen ein/aus', 'C oder Strg (B)'],
    ],
  },
  {
    title: 'Kampf',
    rows: [
      ['Waffen ziehen/wegstecken', 'T (Steuerkreuz oben). Ein Angriff oder Block zieht sie sofort'],
      ['Leichter Angriff', 'Linke Maustaste oder F (RT). Dreimal hintereinander ergibt die Kombo'],
      ['Schwerer Angriff', 'Rechte Maustaste oder G (RB)'],
      ['Sprunghieb / Ausfallstoß', 'Leicht / schwer, wenn der Gegner weiter weg ist'],
      ['Tritt', 'Schwer gegen einen Gegner mit gehobenem Schild. Bricht den Block'],
      ['Schildstoß', 'Block halten und angreifen'],
      ['Hieb aus der Bewegung', 'Direkt nach dem Ausweichen angreifen'],
      ['Drehhieb', 'Schwer, wenn mehrere Gegner nah sind'],
      [
        'Konter und Finisher',
        'Angreifen nach einer Parade („?“) oder wenn der Gegner am Boden liegt',
      ],
      ['Ausweichen', 'E (X). Kurz vor einem roten Angriff ausweichen, dann kommt Zeitlupe'],
      ['Parade', 'Q kurz tippen, kurz vor dem Treffer (LB). Gibt dem Gegner die Haltung zurück'],
      ['Block', 'Q gedrückt halten (LB). Schwächt den Schaden, kostet Haltung'],
    ],
  },
  {
    title: 'System',
    rows: [
      ['Neustart', 'R'],
      ['Tasten-Hilfe', 'H blendet die Kurzübersicht ein und aus'],
      ['Debug-Overlay', 'F1'],
    ],
  },
];

interface ControlGroup {
  readonly title: string;
  readonly rows: ReadonlyArray<readonly [string, string]>;
}

type PlaceId = 'kalos' | 'arena' | 'duel';

const PLACES: ReadonlyArray<{ mode: PlaceId; label: string; search: string }> = [
  { mode: 'kalos', label: 'Zum Kalos-Strand', search: '' },
  { mode: 'arena', label: 'Zur Arena', search: '?modus=arena' },
  { mode: 'duel', label: 'Zum Duell', search: '?modus=duell' },
];

type TabId = 'menu' | 'controls' | 'sound';

const TABS: ReadonlyArray<readonly [TabId, string]> = [
  ['menu', 'Menü'],
  ['controls', 'Steuerung'],
  ['sound', 'Ton'],
];

export interface PauseMenuOptions {
  /** Anzeigezeit der Startnotiz in Sekunden. */
  readonly hintSeconds: number;
  /** Laufender Modus. Das Menü bietet die anderen an. */
  readonly mode: PlaceId;
  /** Aktuelle Ton-Schalter. */
  readonly sound: SoundSettings;
}

/**
 * Pausen- und Hilfemenü (Esc, Gamepad Start). Reines DOM, liest keinen Spielzustand.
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
    this.hint.textContent = 'H zeigt alle Tasten, Esc öffnet das Menü. E weicht aus, Q pariert.';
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

  /** Öffnet das Menü immer auf dem Reiter „Menü“. */
  show(): void {
    this.open = true;
    this.hint.classList.remove('visible');
    this.selectTab('menu');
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
    title.textContent = 'Pause';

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

    const buttons = document.createElement('div');
    buttons.className = 'menu-buttons';
    buttons.appendChild(this.button('Weiter (Esc)', () => this.onResume?.()));
    buttons.appendChild(this.button('Neustart (R)', () => this.onRestart?.()));
    for (const { mode, label, search } of PLACES) {
      if (mode === this.options.mode) continue;
      buttons.appendChild(
        this.button(label, () => {
          // Ohne Angabe erscheint der Startbildschirm, dort lässt sich der Spielstand fortsetzen.
          location.assign(location.pathname + search);
        }),
      );
    }

    const note = document.createElement('p');
    note.className = 'menu-note';
    note.textContent = 'Esc schließt das Menü und setzt das Spiel fort.';

    page.append(buttons, note);
    return page;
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
      for (const [action, keys] of group.rows) {
        const dt = document.createElement('dt');
        dt.textContent = action;
        const dd = document.createElement('dd');
        dd.textContent = keys;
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
