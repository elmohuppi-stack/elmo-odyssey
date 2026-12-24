import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import captainUrl from '../assets/captain.glb?url';
import heavyUrl from '../assets/heavy.glb?url';
import heroUrl from '../assets/hero.glb?url';
import soldierUrl from '../assets/soldier.glb?url';
import type { FigureModelLook, ModelName } from '../data/lookSchemas';

const URLS: Record<ModelName, string> = {
  hero: heroUrl,
  soldier: soldierUrl,
  captain: captainUrl,
  heavy: heavyUrl,
};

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
async function load(name: ModelName, look: FigureModelLook): Promise<FigureModel> {
  const gltf = await new GLTFLoader().loadAsync(URLS[name]);
  const parts: ModelPart[] = [];
  gltf.scene.traverse((object) => {
    const [joint, surface] = object.name.split('__');
    if (joint === undefined || (surface !== 'matt' && surface !== 'metall')) return;
    if (!(object instanceof THREE.Mesh)) return;
    parts.push({ joint, surface, geometry: object.geometry as THREE.BufferGeometry });
  });
  if (parts.length === 0) throw new Error(`Figurenmodell ohne Teile: ${name}`);
  return { parts, look };
}

/** Lädt alle Modelle, die in `look.json` vorkommen. Fehlt der Glanz eines Modells, ist das ein Fehler. */
export async function loadFigureModels(
  looks: Partial<Record<ModelName, FigureModelLook>>,
): Promise<Map<ModelName, FigureModel>> {
  const entries = Object.entries(looks) as Array<[ModelName, FigureModelLook]>;
  const models = await Promise.all(
    entries.map(async ([name, look]) => [name, await load(name, look)] as const),
  );
  return new Map(models);
}
