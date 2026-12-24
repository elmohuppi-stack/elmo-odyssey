import type * as THREE from 'three';

/** Gemeinsame Uhr für alles, was sich im Wind bewegt. */
export const windTime = { value: 0 };

export interface WindOptions {
  readonly strength: number;
  /** Höhe, ab der der Ausschlag wächst; darunter steht alles still. */
  readonly base?: number;
  /** Instanzen schrumpfen zwischen diesen Abständen zur Kamera weg. */
  readonly fade?: readonly [number, number];
}

/**
 * Lässt Instanzen eines Materials im Wind schwanken (Vertex-Shader, keine CPU-Last).
 * Nur für `InstancedMesh`.
 */
export function addWind(material: THREE.Material, { strength, base = 0, fade }: WindOptions): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windTime;
    shader.uniforms.uWind = { value: strength };
    shader.uniforms.uWindBase = { value: base };
    shader.uniforms.uFade = { value: fade ?? [1e5, 2e5] };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uWindTime;
uniform float uWind;
uniform float uWindBase;
uniform float uFade[2];`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
#ifdef USE_INSTANCING
  vec3 origin = instanceMatrix[3].xyz;
  float sway = sin(uWindTime * 1.5 + origin.x * 0.23 + origin.z * 0.17)
    + 0.35 * sin(uWindTime * 3.3 + origin.x * 1.1 + origin.z * 0.7);
  // Windrichtung der Welt in den gedrehten Raum der Instanz zurückrechnen.
  vec3 dir = vec3(1.0, 0.0, 0.45) * mat3(instanceMatrix);
  dir /= dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz);
  transformed += dir * sway * uWind * max(position.y - uWindBase, 0.0);
  float away = distance(origin.xz, cameraPosition.xz);
  transformed *= 1.0 - smoothstep(uFade[0], uFade[1], away);
#endif`,
      );
  };
}
