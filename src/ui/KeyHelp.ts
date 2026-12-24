import './styles/keyhelp.css';
import { CONTROL_GROUPS } from './controlGroups';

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
    for (const group of CONTROL_GROUPS) {
      const heading = document.createElement('div');
      heading.className = 'keyhelp-heading';
      heading.textContent = group.title;
      this.list.append(heading);
      for (const { keys, effect } of group.rows) {
        const dt = document.createElement('dt');
        dt.textContent = keys;
        const dd = document.createElement('dd');
        dd.textContent = effect;
        this.list.append(dt, dd);
      }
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
