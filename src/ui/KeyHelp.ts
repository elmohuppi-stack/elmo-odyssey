import './styles/keyhelp.css';

/** Kurzübersicht aller Tasten: links die Taste, rechts die Wirkung. Reine Anzeige, keine Spielwerte. */
const ROWS: ReadonlyArray<readonly [string, string]> = [
  ['W A S D / Pfeile', 'bewegen'],
  ['Maus', 'Kamera drehen (nach Klick)'],
  ['Leertaste / Shift', 'springen / sprinten'],
  ['C / Strg', 'schleichen ein/aus'],
  ['X / M', 'benutzen / Karte (Insel)'],
  ['Leertaste an Griffen', 'klettern'],
  ['LMB / F', 'leichter Angriff, 3× = Kombo'],
  ['RMB / G', 'schwerer Angriff'],
  ['E', 'ausweichen'],
  ['T', 'Schwert und Schild ziehen/wegstecken'],
  ['Q tippen / halten', 'parieren / blocken'],
  ['F auf Abstand', 'Sprunghieb'],
  ['G auf Abstand', 'Ausfallstoß'],
  ['E, dann F', 'Hieb aus der Bewegung'],
  ['Q halten + F', 'Schildstoß'],
  ['G gegen Block', 'Tritt, bricht den Block'],
  ['G bei 2+ Gegnern', 'Drehhieb'],
  ['F bei „?“', 'Konter'],
  ['F am Boden', 'Finisher'],
  ['R', 'Neustart'],
  ['P / O / F1', 'Pause / Einzelschritt / Debug'],
  ['Esc / H', 'Menü / diese Hilfe'],
];

/** Ein- und ausblendbare Tasten-Hilfe oben rechts (Taste H oder Klick). Pausiert das Spiel nicht. */
export class KeyHelp {
  private readonly root: HTMLDivElement;
  private readonly toggleButton: HTMLButtonElement;
  private readonly list: HTMLDListElement;
  private open = false;

  constructor(parent: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'keyhelp';

    this.toggleButton = document.createElement('button');
    this.toggleButton.type = 'button';
    this.toggleButton.className = 'keyhelp-toggle';
    this.toggleButton.textContent = 'H Tasten-Hilfe';
    this.toggleButton.addEventListener('click', () => {
      this.toggle();
      // Sonst löst die Leertaste (Springen) den Knopf erneut aus.
      this.toggleButton.blur();
    });

    this.list = document.createElement('dl');
    this.list.className = 'keyhelp-list';
    for (const [keys, effect] of ROWS) {
      const dt = document.createElement('dt');
      dt.textContent = keys;
      const dd = document.createElement('dd');
      dd.textContent = effect;
      this.list.append(dt, dd);
    }

    this.root.append(this.toggleButton, this.list);
    parent.appendChild(this.root);
    this.setOpen(false);
  }

  toggle(): void {
    this.setOpen(!this.open);
  }

  dispose(): void {
    this.root.remove();
  }

  private setOpen(open: boolean): void {
    this.open = open;
    this.list.hidden = !open;
    this.toggleButton.setAttribute('aria-expanded', String(open));
  }
}
