import * as THREE from 'three';
import type { GameConfig } from '../data/schemas';
import type { Vec3 } from '../core/math';

export type RenderingConfig = GameConfig['rendering'];

/** Besitzt WebGL-Renderer, Szene und Kamera. Keine Spiellogik: die Kamera setzt der Aufrufer. */
export class Renderer {
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  private readonly webgl: THREE.WebGLRenderer;
  private readonly onResize = (): void => {
    this.resize();
  };

  constructor(canvas: HTMLCanvasElement, config: RenderingConfig) {
    this.webgl = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.webgl.shadowMap.enabled = true;
    this.webgl.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = new THREE.Color(config.background);

    this.camera = new THREE.PerspectiveCamera(config.fov, 1, 0.1, 300);
    this.addLights();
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

  render(): void {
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

  private addLights(): void {
    const hemisphere = new THREE.HemisphereLight(0xffffff, 0x8a7a5a, 1.2);
    this.scene.add(hemisphere);

    const sun = new THREE.DirectionalLight(0xffffff, 2);
    sun.position.set(12, 25, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -30;
    sun.shadow.camera.right = 30;
    sun.shadow.camera.top = 30;
    sun.shadow.camera.bottom = -30;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 90;
    this.scene.add(sun);
  }
}
