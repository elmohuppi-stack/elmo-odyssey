import * as THREE from 'three';
import type { IslandConfig } from '../data/worldSchemas';
import type { Terrain } from '../world/Terrain';

/** Weit hinaus, bis der Dunst das Meer verdeckt. */
const HORIZON = 900;

/**
 * Meer der Insel (WORLD_KIT.md §7): Farbe nach Tiefe, Schaumkante am Ufer und wandernde Lichtflecken
 * im Raster der Bausteine. Eigene Farbe, Licht und Dunst kommen vom Standardmaterial.
 */
export class Water {
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.MeshStandardMaterial;
  private readonly time = { value: 0 };

  constructor(
    scene: THREE.Object3D,
    terrain: Terrain,
    private readonly look: IslandConfig['water'],
  ) {
    this.geometry = buildGeometry(terrain, look.deepAt);
    this.material = new THREE.MeshStandardMaterial({
      roughness: 0.22,
      metalness: 0.05,
      transparent: true,
    });
    this.material.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.time;
      shader.uniforms.uShallow = { value: new THREE.Color(look.shallow) };
      shader.uniforms.uDeep = { value: new THREE.Color(look.deep) };
      shader.uniforms.uFoam = { value: new THREE.Color(look.foam) };
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nattribute float depth;\nvarying float vDepth;\nvarying vec2 vPlane;',
        )
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvDepth = depth;\nvPlane = position.xz;',
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
varying float vDepth;
varying vec2 vPlane;
uniform float uTime;
uniform vec3 uShallow;
uniform vec3 uDeep;
uniform vec3 uFoam;`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
float d = clamp(vDepth, 0.0, 1.0);
vec2 tile = floor(vPlane / 0.8);
float wave = sin(tile.x * 0.55 + uTime) + sin(tile.y * 0.7 - uTime * 0.8)
  + sin((tile.x + tile.y) * 0.31 + uTime * 0.6);
float near = 1.0 - smoothstep(40.0, 130.0, length(vViewPosition));
diffuseColor.rgb = mix(uShallow, uDeep, sqrt(d));
diffuseColor.rgb = mix(diffuseColor.rgb, uFoam, 0.16 * smoothstep(1.9, 2.3, wave) * near);
float shore = 0.05 + 0.03 * sin(uTime * 0.9 + (tile.x - tile.y) * 0.2);
diffuseColor.rgb = mix(diffuseColor.rgb, uFoam, 0.75 * (1.0 - smoothstep(shore * 0.6, shore, d)));
diffuseColor.a = mix(0.72, 0.97, smoothstep(0.0, 0.5, d));`,
        );
    };
    const mesh = new THREE.Mesh(this.geometry, this.material);
    mesh.receiveShadow = true;
    scene.add(mesh);
  }

  update(seconds: number): void {
    this.time.value += seconds * this.look.waveSpeed;
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}

/** Raster über alle Wasserzellen mit der Tiefe je Ecke (0 = Ufer, 1 = tief) und ein Rahmen bis zum Horizont. */
function buildGeometry(terrain: Terrain, deepAt: number): THREE.BufferGeometry {
  const { cells, half, plate } = terrain;
  const { cell } = terrain.config;
  const positions: number[] = [];
  const depths: number[] = [];
  const indices: number[] = [];
  const corners = new Map<number, number>();

  const point = (x: number, z: number, depth: number): number => {
    positions.push(x, 0, z);
    depths.push(depth);
    return depths.length - 1;
  };
  const corner = (ix: number, iz: number): number => {
    const key = iz * (cells + 1) + ix;
    const known = corners.get(key);
    if (known !== undefined) return known;
    const around = [
      terrain.level(ix, iz),
      terrain.level(ix - 1, iz),
      terrain.level(ix, iz - 1),
      terrain.level(ix - 1, iz - 1),
    ];
    const depth = (-Math.max(...around) * plate) / deepAt;
    const index = point(ix * cell - half, iz * cell - half, Math.max(0, depth));
    corners.set(key, index);
    return index;
  };
  const quad = (a: number, b: number, c: number, d: number): void => {
    indices.push(a, b, c, a, c, d);
  };

  for (let iz = 0; iz < cells; iz++) {
    for (let ix = 0; ix < cells; ix++) {
      if (terrain.level(ix, iz) >= 0) continue;
      quad(corner(ix, iz + 1), corner(ix + 1, iz + 1), corner(ix + 1, iz), corner(ix, iz));
    }
  }
  const rect = (x0: number, z0: number, x1: number, z1: number): void => {
    quad(point(x0, z1, 1), point(x1, z1, 1), point(x1, z0, 1), point(x0, z0, 1));
  };
  rect(-HORIZON, half, HORIZON, HORIZON);
  rect(-HORIZON, -HORIZON, HORIZON, -half);
  rect(-HORIZON, -half, -half, half);
  rect(half, -half, HORIZON, half);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('depth', new THREE.Float32BufferAttribute(depths, 1));
  const normals = new Float32Array(positions.length);
  for (let i = 1; i < normals.length; i += 3) normals[i] = 1;
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setIndex(indices);
  return geometry;
}
