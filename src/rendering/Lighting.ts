import * as THREE from 'three';
import type { LookConfig } from '../data/lookSchemas';

const SKY_RADIUS = 250;

/**
 * Licht, Himmelskuppel und Dunst (ART_PASS.md O1). Alle Werte stammen aus `look.json`.
 * Die Kuppel folgt der Kamera, damit der Horizont immer gleich weit weg wirkt.
 */
export class Lighting {
  private readonly scene: THREE.Scene;
  private readonly sky: THREE.Mesh;
  private readonly skyGeometry: THREE.SphereGeometry;
  private readonly skyMaterial: THREE.MeshBasicMaterial;
  private readonly sun: THREE.DirectionalLight;
  private readonly hemisphere: THREE.HemisphereLight;
  private readonly daylight: { fog: THREE.Fog; background: THREE.Color; sun: number; sky: number };
  private readonly sunOffset = new THREE.Vector3();
  /** Kantenlänge eines Schattenpixels: In diesen Schritten wandert der Schatten mit, sonst flimmert er. */
  private readonly shadowTexel: number;

  constructor(scene: THREE.Scene, look: LookConfig) {
    const { lights, fog } = look;
    const background = new THREE.Color(look.sky.horizon);
    const haze = new THREE.Fog(fog.color, fog.near, fog.far);
    scene.background = background;
    scene.fog = haze;

    const hemisphere = new THREE.HemisphereLight(
      lights.hemisphere.sky,
      lights.hemisphere.ground,
      lights.hemisphere.intensity,
    );
    scene.add(hemisphere);
    this.hemisphere = hemisphere;

    const { sun } = lights;
    const light = new THREE.DirectionalLight(sun.color, sun.intensity);
    const dir = new THREE.Vector3(...sun.direction).normalize();
    light.position.copy(dir.multiplyScalar(sun.shadowRange * 1.2));
    light.castShadow = true;
    light.shadow.mapSize.set(sun.shadowMapSize, sun.shadowMapSize);
    const cam = light.shadow.camera;
    cam.left = -sun.shadowRange;
    cam.right = sun.shadowRange;
    cam.top = sun.shadowRange;
    cam.bottom = -sun.shadowRange;
    cam.near = 1;
    cam.far = sun.shadowRange * 3;
    light.shadow.bias = -0.0006;
    light.shadow.normalBias = 0.03;
    this.sun = light;
    this.sunOffset.copy(light.position);
    this.shadowTexel = (sun.shadowRange * 2) / sun.shadowMapSize;
    scene.add(light, light.target);

    this.daylight = {
      fog: haze,
      background,
      sun: sun.intensity,
      sky: lights.hemisphere.intensity,
    };
    this.scene = scene;
    this.skyGeometry = buildSkyGeometry(look.sky);
    this.skyMaterial = new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
      toneMapped: false,
    });
    this.sky = new THREE.Mesh(this.skyGeometry, this.skyMaterial);
    this.sky.renderOrder = -1;
    this.sky.frustumCulled = false;
    scene.add(this.sky);
  }

  /** Innenraum: eigener Hintergrund und Dunst, wenig Tageslicht. `null` = wieder draußen. */
  setAmbience(indoor: Ambience | null): void {
    const day = this.daylight;
    this.scene.fog = indoor
      ? new THREE.Fog(indoor.background, indoor.fogNear, indoor.fogFar)
      : day.fog;
    this.scene.background = indoor ? new THREE.Color(indoor.background) : day.background;
    this.sun.intensity = day.sun * (indoor?.sun ?? 1);
    this.hemisphere.intensity = day.sky * (indoor?.sky ?? 1);
    this.sky.visible = indoor === null;
  }

  /** Kuppel mit der Kamera mitführen. Pro Frame vor dem Rendern aufrufen. */
  follow(camera: THREE.Camera): void {
    this.sky.position.copy(camera.position);
  }

  /** Schattenbereich um einen Punkt legen, z. B. den Spieler auf der Insel. */
  focusShadow(x: number, y: number, z: number): void {
    const forward = this.sunOffset.clone().normalize();
    const right = new THREE.Vector3(0, 1, 0).cross(forward).normalize();
    const up = forward.clone().cross(right);
    const point = new THREE.Vector3(x, y, z);
    const snap = (axis: THREE.Vector3): number =>
      Math.round(point.dot(axis) / this.shadowTexel) * this.shadowTexel;
    this.sun.target.position
      .set(0, 0, 0)
      .addScaledVector(right, snap(right))
      .addScaledVector(up, snap(up))
      .addScaledVector(forward, point.dot(forward));
    this.sun.position.copy(this.sun.target.position).add(this.sunOffset);
  }

  dispose(): void {
    this.skyGeometry.dispose();
    this.skyMaterial.dispose();
  }
}

export interface Ambience {
  readonly background: string;
  readonly fogNear: number;
  readonly fogFar: number;
  /** Anteil von Sonne und Himmelslicht. */
  readonly sun: number;
  readonly sky: number;
}

/** Kugel mit Vertexfarben: Horizont unten, Zenit oben. Unter dem Horizont bleibt die Horizontfarbe. */
function buildSkyGeometry(sky: LookConfig['sky']): THREE.SphereGeometry {
  const geometry = new THREE.SphereGeometry(SKY_RADIUS, 32, 16);
  const horizon = new THREE.Color(sky.horizon);
  const zenith = new THREE.Color(sky.zenith);
  const position = geometry.getAttribute('position');
  const colors = new Float32Array(position.count * 3);
  const color = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const height = Math.max(0, position.getY(i) / SKY_RADIUS);
    const t = Math.min(1, height / sky.blend);
    color.copy(horizon).lerp(zenith, t * t * (3 - 2 * t));
    colors.set([color.r, color.g, color.b], i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}
