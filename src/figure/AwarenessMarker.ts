import * as THREE from 'three';

export interface AwarenessLook {
  readonly state: string;
  readonly meter: number;
}

const STEPS = 20;
const SIZE = 0.55;

/**
 * Anzeige über einer Wache (STEALTH.md §5): ein Bogen, der sich weiß → gelb → rot füllt, mit „?“
 * beim Verdacht und Suchen und „!“ beim Ruf. Im Kampf verschwindet sie. Nur Darstellung.
 */
export class AwarenessMarker {
  readonly sprite: THREE.Sprite;
  private readonly textures = new Map<string, THREE.Texture>();
  private shown = '';

  constructor(height: number) {
    const material = new THREE.SpriteMaterial({ depthTest: false, transparent: true });
    this.sprite = new THREE.Sprite(material);
    this.sprite.scale.set(SIZE, SIZE, 1);
    this.sprite.position.set(0, height, 0);
    this.sprite.renderOrder = 10;
    this.sprite.visible = false;
  }

  show(look: AwarenessLook | null): void {
    const step = Math.round((look?.meter ?? 0) * STEPS);
    const state = look?.state ?? 'patrol';
    const mark = state === 'alert' ? '!' : state === 'suspicious' || state === 'search' ? '?' : '';
    this.sprite.visible = state !== 'combat' && (step > 0 || mark !== '');
    if (!this.sprite.visible) return;
    const key = `${String(step)}${mark}`;
    if (key === this.shown) return;
    this.shown = key;
    this.sprite.material.map = this.texture(key, step / STEPS, mark);
    this.sprite.material.needsUpdate = true;
  }

  dispose(): void {
    for (const texture of this.textures.values()) texture.dispose();
    this.sprite.material.dispose();
  }

  private texture(key: string, meter: number, mark: string): THREE.Texture {
    const cached = this.textures.get(key);
    if (cached) return cached;
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) draw(ctx, meter, mark);
    const texture = new THREE.CanvasTexture(canvas);
    this.textures.set(key, texture);
    return texture;
  }
}

function draw(ctx: CanvasRenderingContext2D, meter: number, mark: string): void {
  const color = meter >= 1 ? '#ff3b2f' : meter >= 0.4 ? '#ffd24a' : '#ffffff';
  const arc = (from: number, to: number, width: number, style: string): void => {
    ctx.beginPath();
    ctx.arc(64, 64, 50, from, to);
    ctx.lineWidth = width;
    ctx.strokeStyle = style;
    ctx.stroke();
  };
  arc(0, Math.PI * 2, 16, 'rgba(20, 20, 20, 0.55)');
  if (meter > 0) arc(-Math.PI / 2, -Math.PI / 2 + meter * Math.PI * 2, 11, color);
  if (!mark) return;
  ctx.font = 'bold 72px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#1a1a1a';
  ctx.strokeText(mark, 64, 68);
  ctx.fillStyle = color;
  ctx.fillText(mark, 64, 68);
}
