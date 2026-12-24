import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { FigureModelLook } from '../data/lookSchemas';

/** Ein starres Netz, das an einem Gelenk von `FigureRig` hängt. */
export interface ModelPart {
  readonly joint: string;
  readonly surface: 'matt' | 'metall';
  readonly geometry: THREE.BufferGeometry;
}

/** Modellierte Figur: Netze je Gelenk plus Maße und Glanz aus `look.json` (BAU.md §7.3). */
export interface FigureModel {
  readonly parts: readonly ModelPart[];
  readonly look: FigureModelLook;
}

/** Netze heißen `<gelenk>__<matt|metall>` (siehe tools/blender/export_figure.py). */
export async function loadFigureModel(url: string, look: FigureModelLook): Promise<FigureModel> {
  const gltf = await new GLTFLoader().loadAsync(url);
  const parts: ModelPart[] = [];
  gltf.scene.traverse((object) => {
    const [joint, surface] = object.name.split('__');
    if (joint === undefined || (surface !== 'matt' && surface !== 'metall')) return;
    if (!(object instanceof THREE.Mesh)) return;
    parts.push({ joint, surface, geometry: object.geometry as THREE.BufferGeometry });
  });
  if (parts.length === 0) throw new Error(`Figurenmodell ohne Teile: ${url}`);
  return { parts, look };
}
