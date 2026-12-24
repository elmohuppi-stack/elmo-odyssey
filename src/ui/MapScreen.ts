import './styles/explore.css';

export interface MapMarker {
  readonly id: string;
  readonly name: string;
  /** Lage im Bild, 0 bis 1. */
  readonly u: number;
  readonly v: number;
  readonly known: boolean;
  /** Ziel der Schnellreise. */
  readonly visited: boolean;
}

export interface MapSnapshot {
  readonly player: { readonly u: number; readonly v: number; readonly yaw: number };
  readonly markers: readonly MapMarker[];
  /** Warum die Schnellreise gerade nicht geht. */
  readonly blocked: string | null;
}

export interface MapPicture {
  readonly size: number;
  readonly rgba: Uint8ClampedArray<ArrayBuffer>;
}

/** Kartenansicht (Taste M). Meldet Befehle über `onClose` und `onTravel`. */
export class MapScreen {
  onClose: (() => void) | null = null;
  onTravel: ((id: string) => void) | null = null;

  private readonly root: HTMLDivElement;
  private readonly board: HTMLDivElement;
  private readonly layer: HTMLDivElement;
  private readonly note: HTMLParagraphElement;
  private open = false;

  constructor(parent: HTMLElement, picture: MapPicture) {
    this.root = document.createElement('div');
    this.root.className = 'menu map-screen';
    this.root.hidden = true;
    const panel = document.createElement('div');
    panel.className = 'menu-panel map-panel';
    const header = document.createElement('div');
    header.className = 'menu-header';
    const title = document.createElement('h2');
    title.textContent = 'Karte';
    header.append(
      title,
      button('menu-hub', 'Schließen (M)', () => this.onClose?.()),
    );

    this.board = document.createElement('div');
    this.board.className = 'map-board';
    const canvas = document.createElement('canvas');
    canvas.width = picture.size;
    canvas.height = picture.size;
    canvas
      .getContext('2d')
      ?.putImageData(new ImageData(picture.rgba, picture.size, picture.size), 0, 0);
    this.layer = document.createElement('div');
    this.layer.className = 'map-layer';
    this.board.append(canvas, this.layer);
    this.note = document.createElement('p');
    this.note.className = 'menu-note';
    panel.append(header, this.board, this.note);
    this.root.appendChild(panel);
    parent.appendChild(this.root);
  }

  get isOpen(): boolean {
    return this.open;
  }

  show(snapshot: MapSnapshot): void {
    this.open = true;
    this.root.hidden = false;
    this.note.textContent =
      snapshot.blocked ??
      'Klick auf einen besuchten Ort reist sofort dorthin. „?“: noch unbekannt.';
    const arrow = document.createElement('div');
    arrow.className = 'map-player';
    place(arrow, snapshot.player.u, snapshot.player.v);
    // Die Spitze zeigt ohne Drehung nach Norden; Gieren nach links ist positiv.
    arrow.style.transform = `translate(-50%, -50%) rotate(${String(-snapshot.player.yaw)}rad)`;
    const markers = snapshot.markers.map((marker) => {
      const label = marker.known ? marker.name : '?';
      const node = button('map-marker', label, () => this.onTravel?.(marker.id));
      node.disabled = !marker.visited || snapshot.blocked !== null;
      node.classList.toggle('visited', marker.visited);
      place(node, marker.u, marker.v);
      return node;
    });
    this.layer.replaceChildren(...markers, arrow);
  }

  hide(): void {
    this.open = false;
    this.root.hidden = true;
  }

  dispose(): void {
    this.root.remove();
  }
}

function button(className: string, text: string, onClick: () => void): HTMLButtonElement {
  const node = document.createElement('button');
  node.type = 'button';
  node.className = className;
  node.textContent = text;
  node.addEventListener('click', () => {
    // Sonst löst die Leertaste den Knopf später erneut aus.
    node.blur();
    onClick();
  });
  return node;
}

function place(node: HTMLElement, u: number, v: number): void {
  node.style.left = `${String(u * 100)}%`;
  node.style.top = `${String(v * 100)}%`;
}
