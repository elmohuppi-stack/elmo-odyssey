import * as THREE from 'three';
import { seededRandom } from '../core/Random';
import type { LookConfig } from '../data/lookSchemas';

const SKY_RADIUS = 250;
const RIDGE_STEPS = 96;

const vertexShader = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const fragmentShader = /* glsl */ `
uniform vec3 uHorizon;
uniform vec3 uZenith;
uniform vec3 uSunColor;
uniform vec3 uSunDir;
uniform vec3 uCloudColor;
uniform float uBlend;
uniform float uSunSize;
uniform float uGlow;
uniform float uCover;
uniform float uSoftness;
uniform float uSpeed;
uniform float uOpacity;
uniform float uTime;
varying vec3 vDir;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.55;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = p * 2.13 + 7.3;
    a *= 0.48;
  }
  return v;
}

void main() {
  vec3 dir = normalize(vDir);
  float up = max(dir.y, 0.0);
  vec3 color = mix(uHorizon, uZenith, smoothstep(0.0, uBlend, up));
  float sun = max(dot(dir, uSunDir), 0.0);
  color += uSunColor * pow(sun, 12.0) * uGlow;
  color = mix(color, uSunColor, smoothstep(uSunSize, uSunSize + 0.0003, sun));
  // Wolken als Rauschen auf einer gedachten Decke, sie ziehen langsam.
  vec2 uv = dir.xz / (up + 0.18) * 1.6 + vec2(uTime * uSpeed, uTime * uSpeed * 0.4);
  float cloud = smoothstep(uCover, uCover + uSoftness, fbm(uv)) * smoothstep(0.02, 0.2, up);
  color = mix(color, uCloudColor, cloud * uOpacity);
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}`;

/**
 * Himmelskuppel mit Verlauf, Sonne und ziehenden Wolken, davor ferne Inseln als Silhouetten.
 * Folgt der Kamera, ist also immer gleich weit weg. Schreibt keine Tiefe: alles andere liegt davor.
 */
export class SkyDome {
  readonly group = new THREE.Group();
  private readonly material: THREE.ShaderMaterial;
  private readonly dome: THREE.Mesh;
  private readonly disposables: Array<{ dispose(): void }> = [];

  constructor(sky: LookConfig['sky'], sunDirection: THREE.Vector3) {
    const color = (hex: string): { value: THREE.Color } => ({ value: new THREE.Color(hex) });
    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uHorizon: color(sky.horizon),
        uZenith: color(sky.zenith),
        uSunColor: color(sky.sun.color),
        uSunDir: { value: sunDirection.clone().normalize() },
        uCloudColor: color(sky.clouds.color),
        uBlend: { value: sky.blend },
        uSunSize: { value: sky.sun.size },
        uGlow: { value: sky.sun.glow },
        uCover: { value: sky.clouds.cover },
        uSoftness: { value: sky.clouds.softness },
        uSpeed: { value: sky.clouds.speed },
        uOpacity: { value: sky.clouds.opacity },
        uTime: { value: 0 },
      },
    });
    const geometry = new THREE.SphereGeometry(SKY_RADIUS, 32, 16);
    this.dome = this.add(geometry, this.material, -10);
    this.disposables.push(geometry, this.material);

    const horizon = new THREE.Color(sky.horizon);
    const far = new THREE.Color(sky.ridges.color);
    // Von hinten nach vorn zeichnen.
    sky.ridges.layers.forEach((layer, i) => {
      const ring = ridgeGeometry(layer.seed, layer.radius, layer.height);
      const material = new THREE.MeshBasicMaterial({
        color: horizon.clone().lerp(far, layer.tint),
        side: THREE.DoubleSide,
        fog: false,
        depthWrite: false,
        toneMapped: false,
      });
      this.add(ring, material, -9 + i);
      this.disposables.push(ring, material);
    });
  }

  follow(camera: THREE.Camera, seconds: number): void {
    this.group.position.set(camera.position.x, 0, camera.position.z);
    this.dome.position.y = camera.position.y;
    const time = this.material.uniforms.uTime;
    if (time) time.value = seconds;
  }

  dispose(): void {
    for (const item of this.disposables.splice(0)) item.dispose();
  }

  private add(geometry: THREE.BufferGeometry, material: THREE.Material, order: number): THREE.Mesh {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    this.group.add(mesh);
    return mesh;
  }
}

/** Ring aus gezackten Kuppen; dazwischen sinkt er unter den Horizont, so entstehen Inseln. */
function ridgeGeometry(seed: number, radius: number, height: number): THREE.BufferGeometry {
  const random = seededRandom(seed);
  let level = 0;
  const heights = Array.from({ length: RIDGE_STEPS }, () => {
    level = Math.min(1, Math.max(-0.5, level + (random() - 0.5) * 0.6));
    return Math.max(-0.1, level) * height;
  });
  const vertices: number[] = [];
  for (let i = 0; i < RIDGE_STEPS; i++) {
    const a = (i / RIDGE_STEPS) * Math.PI * 2;
    const b = ((i + 1) / RIDGE_STEPS) * Math.PI * 2;
    const [ax, az] = [Math.cos(a) * radius, Math.sin(a) * radius];
    const [bx, bz] = [Math.cos(b) * radius, Math.sin(b) * radius];
    const ha = heights[i] ?? 0;
    const hb = heights[(i + 1) % RIDGE_STEPS] ?? 0;
    vertices.push(ax, -40, az, bx, -40, bz, ax, ha, az);
    vertices.push(bx, -40, bz, bx, hb, bz, ax, ha, az);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  return geometry;
}
