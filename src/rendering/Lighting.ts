import * as THREE from 'three';
import type { LookConfig } from '../data/lookSchemas';

const SKY_RADIUS = 250;

/**
 * Licht, Himmelskuppel und Dunst (ART_PASS.md O1). Alle Werte stammen aus `look.json`.
 * Die Kuppel folgt der Kamera, damit der Horizont immer gleich weit weg wirkt.
 */
export class Lighting {
  private readonly sky: THREE.Mesh;
  private readonly skyGeometry: THREE.SphereGeometry;
  private readonly skyMaterial: THREE.MeshBasicMaterial;

  constructor(scene: THREE.Scene, look: LookConfig) {
    const { lights, fog } = look;
    scene.background = new THREE.Color(look.sky.horizon);
    scene.fog = new THREE.Fog(fog.color, fog.near, fog.far);

    const hemisphere = new THREE.HemisphereLight(
      lights.hemisphere.sky,
      lights.hemisphere.ground,
      lights.hemisphere.intensity,
    );
    scene.add(hemisphere);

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
    scene.add(light);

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

  /** Kuppel mit der Kamera mitführen. Pro Frame vor dem Rendern aufrufen. */
  follow(camera: THREE.Camera): void {
    this.sky.position.copy(camera.position);
  }

  dispose(): void {
    this.skyGeometry.dispose();
    this.skyMaterial.dispose();
  }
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
