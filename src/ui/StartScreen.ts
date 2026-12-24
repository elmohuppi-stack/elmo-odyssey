import './styles/start.css';

export interface StartOption {
  readonly id: string;
  readonly label: string;
}

export interface StartScreenOptions {
  /** Ort des Spielstands als Text, ohne Spielstand `null`. */
  readonly resume: string | null;
  /** Orte der Insel; jeder beginnt ein neues Spiel. */
  readonly places: readonly StartOption[];
  /** Übungsorte; sie lassen den Spielstand unberührt. */
  readonly training: readonly StartOption[];
  readonly hubUrl: string;
}

export type StartChoice =
  { readonly kind: 'resume' } | { readonly kind: 'place' | 'training'; readonly id: string };

/** Startbildschirm: reines DOM. Das Versprechen erfüllt sich mit der Wahl, die Tafel zeigt dann „Lädt“. */
export class StartScreen {
  private readonly root = document.createElement('div');

  constructor(private readonly parent: HTMLElement) {}

  choose(options: StartScreenOptions): Promise<StartChoice> {
    return new Promise((resolve) => {
      const panel = document.createElement('div');
      panel.className = 'start-panel';
      const pick = (choice: StartChoice): void => {
        panel.replaceChildren(text('h1', 'Pelagos'), text('p', 'Lädt …'));
        resolve(choice);
      };
      const button = (label: string, choice: StartChoice, main = false): HTMLButtonElement => {
        const element = text('button', label);
        element.type = 'button';
        if (main) element.className = 'start-main';
        element.addEventListener('click', () => {
          pick(choice);
        });
        return element;
      };
      const row = (...buttons: HTMLElement[]): HTMLDivElement => {
        const element = document.createElement('div');
        element.className = 'start-row';
        element.append(...buttons);
        return element;
      };

      panel.append(text('h1', 'Pelagos'));
      let first: HTMLButtonElement | null = null;
      if (options.resume !== null) {
        first = button('Spiel fortsetzen', { kind: 'resume' }, true);
        panel.append(row(first), text('p', options.resume));
      }
      panel.append(
        text('h2', options.resume === null ? 'Neues Spiel: Wo?' : 'Neues Spiel (überschreibt)'),
      );
      const places = options.places.map(({ id, label }) => button(label, { kind: 'place', id }));
      panel.append(row(...places), text('h2', 'Üben'));
      panel.append(
        row(...options.training.map(({ id, label }) => button(label, { kind: 'training', id }))),
      );
      const hub = text('a', 'Zur Spieleübersicht');
      hub.href = options.hubUrl;
      panel.append(hub);

      this.root.className = 'start';
      this.root.append(panel);
      this.parent.append(this.root);
      (first ?? places[0])?.focus();
    });
  }

  close(): void {
    this.root.remove();
  }
}

function text<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  content: string,
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.textContent = content;
  return element;
}
