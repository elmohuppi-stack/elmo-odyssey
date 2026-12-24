import * as THREE from 'three';
import { clamp01 } from '../core/math';
import { hash2, valueNoise } from '../core/Random';
import type { SceneryConfig } from '../data/sceneryData';
import type { IslandConfig, Surface } from '../data/worldSchemas';

/**
 * Farbe des Bodens an einer Stelle: die Grundfarben der Oberfläche fließen ineinander,
 * darüber liegen große Flecken. Gelände und Gras benutzen dieselbe Farbe.
 */
export class GroundColor {
  private readonly tops = new Map<string, THREE.Color[]>();
  private readonly sides = new Map<string, THREE.Color>();
  private readonly patches: Array<
    SceneryConfig['ground']['patches'][number] & { tint: THREE.Color }
  >;

  constructor(
    surfaces: IslandConfig['surfaces'],
    private readonly ground: SceneryConfig['ground'],
  ) {
    for (const [name, look] of Object.entries(surfaces)) {
      this.tops.set(
        name,
        look.top.map((color) => new THREE.Color(color)),
      );
      this.sides.set(name, new THREE.Color(look.side));
    }
    this.patches = ground.patches.map((p) => ({ ...p, tint: new THREE.Color(p.color) }));
  }

  top(surface: Surface, x: number, z: number, out = new THREE.Color()): THREE.Color {
    const colors = this.tops.get(surface);
    if (!colors?.[0]) throw new Error(`Farben für Oberfläche "${surface}" fehlen`);
    const { seed, baseScale, jitter } = this.ground;
    // Rauschwerte häufen sich um die Mitte, deshalb gespreizt.
    const noise = clamp01((valueNoise(seed, x / baseScale, z / baseScale) - 0.5) * 1.8 + 0.5);
    const at = noise * (colors.length - 1);
    const low = Math.floor(at);
    out.copy(colors[low] ?? colors[0]).lerp(colors[low + 1] ?? colors[low] ?? colors[0], at - low);
    for (const p of this.patches) {
      if (p.surface !== surface) continue;
      const value = valueNoise(p.seed, x / p.scale, z / p.scale);
      const t = clamp01((value - p.from) / (p.to - p.from));
      if (t > 0) out.lerp(p.tint, t * t * (3 - 2 * t) * p.strength);
    }
    const roll = hash2(seed, Math.floor(x * 7), Math.floor(z * 7));
    return out.multiplyScalar(1 + (roll - 0.5) * 2 * jitter);
  }

  side(surface: Surface): THREE.Color {
    const color = this.sides.get(surface);
    if (!color) throw new Error(`Farben für Oberfläche "${surface}" fehlen`);
    return color;
  }
}
