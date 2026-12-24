import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { PropType } from '../data/lookSchemas';

/**
 * Formen der Deko-Props (ART_PASS.md O3) als je eine Geometrie mit Vertexfarben, Fuß bei y = 0.
 * Maße und Farben kommen aus `look.json`; hier steht nur der Aufbau aus Grundformen.
 */

type V3 = readonly [number, number, number];

/** Sammelt eingefärbte, verschobene Teile und fügt sie zu einer Geometrie zusammen. */
export class ShapeKit {
  private readonly parts: THREE.BufferGeometry[] = [];

  add(
    geometry: THREE.BufferGeometry,
    color: string,
    offset: V3,
    rotation: V3 = [0, 0, 0],
    scale: V3 = [1, 1, 1],
  ): void {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (g !== geometry) geometry.dispose();
    const matrix = new THREE.Matrix4().compose(
      new THREE.Vector3(...offset),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)),
      new THREE.Vector3(...scale),
    );
    g.applyMatrix4(matrix);
    const c = new THREE.Color(color);
    const count = g.getAttribute('position').count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) colors.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.deleteAttribute('uv');
    this.parts.push(g);
  }

  build(): THREE.BufferGeometry {
    const merged = mergeGeometries(this.parts);
    for (const part of this.parts.splice(0)) part.dispose();
    return merged;
  }
}

export function buildPropGeometry(type: PropType): THREE.BufferGeometry {
  const kit = new ShapeKit();
  const { height: h, radius: r, primary, secondary } = type;
  switch (type.shape) {
    case 'amphora': {
      const profile = [
        [0.45, 0],
        [0.75, 0.12],
        [1.0, 0.38],
        [0.85, 0.62],
        [0.45, 0.78],
        [0.35, 0.9],
        [0.5, 1.0],
      ].map(([x = 0, y = 0]) => new THREE.Vector2(x * r, y * h));
      kit.add(new THREE.LatheGeometry(profile, 16), primary, [0, 0, 0]);
      kit.add(new THREE.CylinderGeometry(r * 1.01, r * 0.98, h * 0.07, 16), secondary, [
        0,
        h * 0.42,
        0,
      ]);
      for (const side of [-1, 1]) {
        kit.add(
          new THREE.TorusGeometry(r * 0.28, r * 0.07, 6, 12, Math.PI),
          primary,
          [side * r * 0.55, h * 0.8, 0],
          [0, 0, (side * -Math.PI) / 2],
        );
      }
      break;
    }
    case 'column': {
      kit.add(new THREE.BoxGeometry(r * 2.6, h * 0.05, r * 2.6), secondary, [0, h * 0.025, 0]);
      kit.add(new THREE.CylinderGeometry(r * 1.1, r * 1.15, h * 0.04, 20), secondary, [
        0,
        h * 0.07,
        0,
      ]);
      kit.add(new THREE.CylinderGeometry(r * 0.9, r, h * 0.82, 16), primary, [0, h * 0.5, 0]);
      kit.add(new THREE.CylinderGeometry(r * 1.2, r * 0.9, h * 0.05, 20), secondary, [
        0,
        h * 0.935,
        0,
      ]);
      kit.add(new THREE.BoxGeometry(r * 2.6, h * 0.04, r * 2.6), secondary, [0, h * 0.98, 0]);
      break;
    }
    case 'brokenColumn': {
      // Sockel, Schaft mit schräger Bruchkante, ein Trümmerstück daneben.
      kit.add(new THREE.BoxGeometry(r * 2.6, h * 0.12, r * 2.6), secondary, [0, h * 0.06, 0]);
      kit.add(new THREE.CylinderGeometry(r * 0.95, r, h * 0.7, 16), primary, [0, h * 0.47, 0]);
      kit.add(
        new THREE.CylinderGeometry(r * 0.95, r * 0.95, h * 0.3, 16),
        primary,
        [r * 0.08, h * 0.88, 0],
        [0, 0, 0.35],
      );
      kit.add(
        new THREE.CylinderGeometry(r * 0.9, r * 0.9, h * 0.35, 12),
        primary,
        [r * 2.1, r * 0.9, r * 0.4],
        [Math.PI / 2, 0.4, 0],
      );
      break;
    }
    case 'olive': {
      kit.add(
        new THREE.CylinderGeometry(r * 0.1, r * 0.16, h * 0.55, 8),
        primary,
        [0, h * 0.27, 0],
        [0, 0, 0.15],
      );
      kit.add(
        new THREE.CylinderGeometry(r * 0.07, r * 0.1, h * 0.3, 8),
        primary,
        [r * 0.2, h * 0.55, 0],
        [0, 0, -0.6],
      );
      const crowns: V3[] = [
        [0, h * 0.72, 0],
        [r * 0.55, h * 0.65, r * 0.2],
        [-r * 0.5, h * 0.66, -r * 0.25],
        [r * 0.1, h * 0.85, -r * 0.35],
      ];
      for (const [i, pos] of crowns.entries()) {
        const s = i === 0 ? 0.62 : 0.48;
        kit.add(new THREE.IcosahedronGeometry(r * s, 1), secondary, pos, [0, i, 0], [1, 0.7, 1]);
      }
      break;
    }
    case 'cypress': {
      kit.add(new THREE.CylinderGeometry(r * 0.12, r * 0.15, h * 0.12, 8), primary, [
        0,
        h * 0.06,
        0,
      ]);
      kit.add(
        new THREE.SphereGeometry(r, 12, 10),
        secondary,
        [0, h * 0.5, 0],
        [0, 0, 0],
        [1, (h * 0.46) / r, 1],
      );
      break;
    }
    case 'bush': {
      const blobs: V3[] = [
        [0, h * 0.45, 0],
        [r * 0.5, h * 0.35, r * 0.1],
        [-r * 0.45, h * 0.35, -r * 0.15],
      ];
      for (const [i, pos] of blobs.entries()) {
        kit.add(
          new THREE.IcosahedronGeometry(r * (i === 0 ? 0.6 : 0.45), 1),
          i === 0 ? primary : secondary,
          pos,
          [0, 0, 0],
          [1, 0.8, 1],
        );
      }
      break;
    }
    case 'rock': {
      kit.add(
        new THREE.DodecahedronGeometry(r),
        primary,
        [0, h * 0.35, 0],
        [0.3, 0.5, 0.2],
        [1, h / r / 1.6, 0.85],
      );
      kit.add(
        new THREE.DodecahedronGeometry(r * 0.5),
        secondary,
        [r * 0.75, h * 0.18, r * 0.3],
        [0.8, 0.2, 0.6],
        [1, 0.8, 1],
      );
      break;
    }
    case 'crate': {
      const side = r * 2;
      const bar = side * 0.14;
      kit.add(new THREE.BoxGeometry(side * 0.94, h * 0.94, side * 0.94), primary, [0, h / 2, 0]);
      for (const x of [-1, 1]) {
        for (const z of [-1, 1]) {
          const at = (side - bar) / 2;
          kit.add(new THREE.BoxGeometry(bar, h, bar), secondary, [x * at, h / 2, z * at]);
        }
        for (const y of [bar / 2, h - bar / 2]) {
          const at = (side - bar) / 2;
          kit.add(new THREE.BoxGeometry(side, bar, bar), secondary, [0, y, x * at]);
          kit.add(new THREE.BoxGeometry(bar, bar, side), secondary, [x * at, y, 0]);
        }
      }
      break;
    }
    case 'pine': {
      // Schirmkiefer: kahler Stamm, flache Krone aus Kissen.
      kit.add(
        new THREE.CylinderGeometry(r * 0.08, r * 0.13, h * 0.75, 8),
        primary,
        [0, h * 0.37, 0],
        [0, 0, 0.05],
      );
      const cushions: V3[] = [
        [0, h * 0.86, 0],
        [r * 0.55, h * 0.78, r * 0.15],
        [-r * 0.5, h * 0.79, r * 0.3],
        [-r * 0.05, h * 0.77, -r * 0.55],
      ];
      for (const [i, pos] of cushions.entries()) {
        const size = r * (i === 0 ? 0.7 : 0.52);
        kit.add(new THREE.IcosahedronGeometry(size, 1), secondary, pos, [0, i, 0], [1, 0.45, 1]);
      }
      break;
    }
    case 'flower': {
      const heads: V3[] = [
        [0, h, 0],
        [r * 0.7, h * 0.8, r * 0.3],
        [-r * 0.5, h * 0.9, r * 0.6],
        [-r * 0.2, h * 0.7, -r * 0.7],
      ];
      for (const [x, y, z] of heads) {
        kit.add(new THREE.CylinderGeometry(0.012, 0.016, y, 4), primary, [x, y / 2, z]);
        kit.add(new THREE.BoxGeometry(0.1, 0.06, 0.1), secondary, [x, y, z], [0.2, x * 9, 0.1]);
      }
      break;
    }
  }
  return kit.build();
}
