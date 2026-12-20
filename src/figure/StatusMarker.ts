import * as THREE from 'three';

/** Zeichen über dem Kopf: `alert` = Angriff kommt, `counter` = Konter-Fenster offen. */
export type MarkerKind = 'alert' | 'counter';

const MARKS: Record<MarkerKind, { readonly text: string; readonly color: string }> = {
  alert: { text: '!', color: '#ff3b2f' },
  counter: { text: '?', color: '#ffd24a' },
};

/**
 * Symbol über der Figur (Darstellung, kein Spielzustand). `show` schaltet genau ein Symbol
 * sichtbar oder alle aus. Texturen werden einmal erzeugt und mit `dispose` freigegeben.
 */
export class StatusMarker {
  readonly object = new THREE.Group();
  private readonly sprites: Record<MarkerKind, THREE.Sprite>;
  private readonly textures: THREE.Texture[] = [];

  constructor(height: number) {
    this.sprites = {
      alert: this.makeSprite(MARKS.alert, height),
      counter: this.makeSprite(MARKS.counter, height),
    };
    this.object.add(this.sprites.alert, this.sprites.counter);
    this.show(null);
  }

  show(kind: MarkerKind | null): void {
    this.sprites.alert.visible = kind === 'alert';
    this.sprites.counter.visible = kind === 'counter';
  }

  dispose(): void {
    for (const texture of this.textures) texture.dispose();
    for (const sprite of Object.values(this.sprites)) sprite.material.dispose();
  }

  private makeSprite(
    mark: { readonly text: string; readonly color: string },
    height: number,
  ): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.font = 'bold 104px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 12;
      ctx.strokeStyle = '#1a1a1a';
      ctx.strokeText(mark.text, 64, 68);
      ctx.fillStyle = mark.color;
      ctx.fillText(mark.text, 64, 68);
    }
    const texture = new THREE.CanvasTexture(canvas);
    this.textures.push(texture);
    const material = new THREE.SpriteMaterial({
      map: texture,
      depthTest: false,
      transparent: true,
    });
    const sprite = new THREE.Sprite(material);
    sprite.scale.set(0.35, 0.35, 1);
    sprite.position.set(0, height, 0);
    sprite.renderOrder = 10;
    return sprite;
  }
}
