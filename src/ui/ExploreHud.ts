import './styles/explore.css';

export interface CompassMark {
  /** −1 linker Rand, 1 rechter Rand. */
  readonly offset: number;
  readonly label: string;
  /** Himmelsrichtung statt Ort. */
  readonly cardinal: boolean;
}

/** Kompass, Ortsname und Hinweis zur Taste. Reines DOM, zeigt nur, was übergeben wird. */
export class ExploreHud {
  private readonly root: HTMLDivElement;
  private readonly strip: HTMLDivElement;
  private readonly banner: HTMLDivElement;
  private readonly title: HTMLDivElement;
  private readonly subtitle: HTMLDivElement;
  private readonly hint: HTMLDivElement;
  private readonly veil: HTMLDivElement;
  private readonly marks: HTMLSpanElement[] = [];

  constructor(parent: HTMLElement) {
    this.root = div('explore', parent);
    this.strip = div('compass', this.root);
    this.banner = div('place-banner', this.root);
    this.title = div('place-title', this.banner);
    this.subtitle = div('place-subtitle', this.banner);
    this.hint = div('action-hint', this.root);
    this.veil = div('veil', this.root);
  }

  setCompass(marks: readonly CompassMark[]): void {
    while (this.marks.length < marks.length) {
      const span = document.createElement('span');
      this.strip.appendChild(span);
      this.marks.push(span);
    }
    this.marks.forEach((span, i) => {
      const mark = marks[i];
      span.hidden = !mark;
      if (!mark) return;
      if (span.textContent !== mark.label) span.textContent = mark.label;
      span.className = mark.cardinal ? 'compass-cardinal' : 'compass-place';
      span.style.left = `${String(50 + mark.offset * 50)}%`;
    });
  }

  setBanner(title: string | null, subtitle = ''): void {
    this.banner.classList.toggle('visible', title !== null);
    if (title === null) return;
    this.title.textContent = title;
    this.subtitle.textContent = subtitle;
  }

  setHint(text: string | null): void {
    this.hint.textContent = text ?? '';
    this.hint.hidden = text === null;
  }

  /** Kurz schwarz und wieder auf: verdeckt den Ortswechsel. */
  flash(): void {
    this.veil.classList.remove('fading');
    // Neu anstoßen, auch wenn die letzte Blende noch läuft.
    this.veil.getBoundingClientRect();
    this.veil.classList.add('fading');
  }

  dispose(): void {
    this.root.remove();
  }
}

function div(className: string, parent: HTMLElement): HTMLDivElement {
  const node = document.createElement('div');
  node.className = className;
  parent.appendChild(node);
  return node;
}
