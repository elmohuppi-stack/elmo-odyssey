import * as THREE from 'three';

/** Weg eines Gegners in Höhe seiner Mitte. */
export interface AiPath {
  readonly y: number;
  readonly points: ReadonlyArray<{ readonly x: number; readonly z: number }>;
}

export interface AiGuard {
  readonly center: { readonly x: number; readonly y: number; readonly z: number };
  readonly yaw: number;
  readonly state: string;
}

export interface AiNoise {
  readonly x: number;
  readonly z: number;
  readonly radius: number;
}

export interface AiView {
  readonly paths: readonly AiPath[];
  readonly guards: readonly AiGuard[];
  readonly noises: readonly AiNoise[];
  /** Kegel der Wachen: Öffnung in Grad und Reichweite. */
  readonly cone: { readonly degrees: number; readonly range: number } | null;
}

const COLORS: Record<string, string> = {
  patrol: '#ffffff',
  return: '#ffffff',
  suspicious: '#ffe14a',
  search: '#ff9d2a',
  alert: '#ff3b2f',
  combat: '#ff3b2f',
};
const PATH_COLOR = '#ff3fd0';
const NOISE_COLOR = '#4ad8ff';
const SEGMENTS = 24;

/** Zeichnet Wege, Sichtkegel (Farbe = Zustand) und Geräusche als Linien, auch durch Wände. */
export class AiDebug {
  private readonly geometry = new THREE.BufferGeometry();
  private readonly lines: THREE.LineSegments;

  constructor(scene: THREE.Scene) {
    const material = new THREE.LineBasicMaterial({ vertexColors: true, depthTest: false });
    this.lines = new THREE.LineSegments(this.geometry, material);
    this.lines.frustumCulled = false;
    this.lines.renderOrder = 10;
    this.lines.visible = false;
    scene.add(this.lines);
  }

  set visible(value: boolean) {
    this.lines.visible = value;
  }

  update(view: () => AiView): void {
    if (!this.lines.visible) return;
    const vertices: number[] = [];
    const colors: number[] = [];
    const color = new THREE.Color();
    type Point = readonly [number, number, number];
    const line = (a: Point, b: Point, hex: string): void => {
      vertices.push(...a, ...b);
      color.set(hex);
      colors.push(color.r, color.g, color.b, color.r, color.g, color.b);
    };
    const { paths, guards, noises, cone } = view();
    for (const { y, points } of paths) {
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1];
        const b = points[i];
        if (a && b) line([a.x, y, a.z], [b.x, y, b.z], PATH_COLOR);
      }
    }
    for (const { center, yaw, state } of cone ? guards : []) {
      const hex = COLORS[state] ?? PATH_COLOR;
      const half = ((cone?.degrees ?? 0) * Math.PI) / 360;
      const at = (i: number): Point => {
        const angle = yaw - half + (2 * half * i) / SEGMENTS;
        const range = cone?.range ?? 0;
        return [center.x - Math.sin(angle) * range, center.y, center.z - Math.cos(angle) * range];
      };
      const eye: Point = [center.x, center.y, center.z];
      line(eye, at(0), hex);
      line(eye, at(SEGMENTS), hex);
      for (let i = 0; i < SEGMENTS; i++) line(at(i), at(i + 1), hex);
    }
    const height = guards[0]?.center.y ?? 0;
    for (const { x, z, radius } of noises) {
      const at = (i: number): Point => {
        const angle = (i / SEGMENTS) * Math.PI * 2;
        return [x + Math.cos(angle) * radius, height, z + Math.sin(angle) * radius];
      };
      for (let i = 0; i < SEGMENTS; i++) line(at(i), at(i + 1), NOISE_COLOR);
    }
    this.geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    this.geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  }

  dispose(): void {
    this.geometry.dispose();
    (this.lines.material as THREE.Material).dispose();
  }
}
