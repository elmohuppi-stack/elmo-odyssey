import * as THREE from 'three';
import type { GameConfig } from '../data/schemas';
import type { Vec3 } from '../core/math';
import type { LookConfig } from '../data/lookSchemas';
import { Lighting, type Ambience } from './Lighting';

export type RenderingConfig = GameConfig['rendering'];

/** Besitzt WebGL-Renderer, Szene und Kamera. Keine Spiellogik: die Kamera setzt der Aufrufer. */
export class Renderer {
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  private readonly webgl: THREE.WebGLRenderer;
  private readonly lighting: Lighting;
  private readonly onResize = (): void => {
    this.resize();
  };

  constructor(canvas: HTMLCanvasElement, config: RenderingConfig, look: LookConfig) {
    this.webgl = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.webgl.shadowMap.enabled = true;
    this.webgl.shadowMap.type = THREE.PCFShadowMap;
    this.webgl.toneMapping = THREE.ACESFilmicToneMapping;
    this.webgl.toneMappingExposure = look.renderer.toneMappingExposure;

    this.camera = new THREE.PerspectiveCamera(config.fov, 1, 0.1, 600);
    this.lighting = new Lighting(this.scene, look);
    this.resize();
    window.addEventListener('resize', this.onResize);
  }

  /** Weltpunkt auf Bildschirmkoordinaten (CSS-Pixel) abbilden. `visible` = vor der Kamera. */
  toScreen(point: Vec3, width: number, height: number): { x: number; y: number; visible: boolean } {
    const v = new THREE.Vector3(point.x, point.y, point.z).project(this.camera);
    return {
      x: ((v.x + 1) / 2) * width,
      y: ((1 - v.y) / 2) * height,
      visible: v.z > -1 && v.z < 1,
    };
  }

  /** Schatten folgen diesem Punkt. Ohne Aufruf liegen sie um den Ursprung. */
  focusShadow(point: Vec3): void {
    this.lighting.focusShadow(point.x, point.y, point.z);
  }

  /** Licht eines Innenraums, `null` für Tageslicht. */
  setAmbience(ambience: Ambience | null): void {
    this.lighting.setAmbience(ambience);
  }

  render(): void {
    this.lighting.follow(this.camera);
    this.webgl.render(this.scene, this.camera);
  }

  get drawCalls(): number {
    return this.webgl.info.render.calls;
  }

  get triangles(): number {
    return this.webgl.info.render.triangles;
  }

  dispose(): void {
    window.removeEventListener('resize', this.onResize);
    this.lighting.dispose();
    this.webgl.dispose();
  }

  private resize(): void {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.webgl.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.webgl.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }
}
