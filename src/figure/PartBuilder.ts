import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type Offset = readonly [number, number, number];
export type Rotation = readonly [number, number, number];

/** Teile mit kleinerem Umkreis (m) werfen keinen Schatten. */
const MIN_SHADOW_RADIUS = 0.17;

/**
 * Baut die Kunststoffteile einer Figur und merkt sich Geometrien und Materialien für `dispose`.
 * Jedes Teil wirft und empfängt Schatten. `bake` fasst die Teile danach pro Gelenk zusammen,
 * damit eine Figur nur wenige Draw Calls kostet.
 */
export class PartBuilder {
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  constructor(private readonly roughness: number) {}

  /** Kunststoff in einer Farbe ("#rrggbb"). */
  plastic(
    color: string,
    extra: Partial<THREE.MeshStandardMaterialParameters> = {},
  ): THREE.MeshStandardMaterial {
    const material = new THREE.MeshStandardMaterial({ color, roughness: this.roughness, ...extra });
    this.materials.push(material);
    return material;
  }

  /** Hängt ein Teil an `parent`. Rotation in Radiant. */
  add(
    parent: THREE.Object3D,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    offset: Offset,
    rotation: Rotation = [0, 0, 0],
  ): THREE.Mesh {
    this.geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(offset[0], offset[1], offset[2]);
    mesh.rotation.set(rotation[0], rotation[1], rotation[2]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  box(
    parent: THREE.Object3D,
    size: Offset,
    material: THREE.Material,
    offset: Offset,
    rotation?: Rotation,
  ): THREE.Mesh {
    return this.add(
      parent,
      new THREE.BoxGeometry(size[0], size[1], size[2]),
      material,
      offset,
      rotation,
    );
  }

  sphere(
    parent: THREE.Object3D,
    radius: number,
    material: THREE.Material,
    offset: Offset,
  ): THREE.Mesh {
    return this.add(parent, new THREE.SphereGeometry(radius, 24, 16), material, offset);
  }

  cylinder(
    parent: THREE.Object3D,
    radiusTop: number,
    radiusBottom: number,
    height: number,
    material: THREE.Material,
    offset: Offset,
    rotation?: Rotation,
    depthScale = 1,
  ): THREE.Mesh {
    const geometry = new THREE.CylinderGeometry(radiusTop, radiusBottom, height, 20);
    if (depthScale !== 1) geometry.scale(1, 1, depthScale);
    return this.add(parent, geometry, material, offset, rotation);
  }

  /**
   * Fasst alle Teile, die direkt an derselben Gruppe hängen, zu einem Mesh je Oberfläche
   * (Glanz/Metall) zusammen. Farben wandern in Vertexfarben. Liefert die neuen Materialien,
   * z. B. für das Leuchten der Telegrafie.
   */
  bake(root: THREE.Object3D): THREE.MeshStandardMaterial[] {
    const oldGeometries = this.geometries.splice(0);
    const oldMaterials = this.materials.splice(0);
    const surfaces = new Map<string, THREE.MeshStandardMaterial>();
    const groups: THREE.Object3D[] = [];
    root.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) groups.push(object);
    });
    for (const group of groups) {
      const buckets = new Map<string, THREE.BufferGeometry[]>();
      for (const child of [...group.children]) {
        if (!(child instanceof THREE.Mesh)) continue;
        const part = child as THREE.Mesh;
        const material = part.material as THREE.MeshStandardMaterial;
        const key = `${String(material.metalness)}|${String(material.roughness)}`;
        if (!surfaces.has(key)) {
          surfaces.set(
            key,
            this.track(
              new THREE.MeshStandardMaterial({
                vertexColors: true,
                metalness: material.metalness,
                roughness: material.roughness,
              }),
            ),
          );
        }
        const bucket = buckets.get(key) ?? [];
        bucket.push(colored(part, material.color));
        buckets.set(key, bucket);
        group.remove(child);
      }
      for (const [key, parts] of buckets) {
        const merged = mergeGeometries(parts);
        for (const part of parts) part.dispose();
        const material = surfaces.get(key);
        if (material === undefined) throw new Error(`Oberfläche ${key} fehlt`);
        this.geometries.push(merged);
        const mesh = new THREE.Mesh(merged, material);
        // Kleine Teile verschwinden im Schatten des Körpers und kosten sonst nur Zeichenaufrufe.
        merged.computeBoundingSphere();
        mesh.castShadow = (merged.boundingSphere?.radius ?? 0) > MIN_SHADOW_RADIUS;
        mesh.receiveShadow = true;
        group.add(mesh);
      }
    }
    for (const geometry of oldGeometries) geometry.dispose();
    for (const material of oldMaterials) material.dispose();
    return [...surfaces.values()];
  }

  private track(material: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
    this.materials.push(material);
    return material;
  }

  dispose(): void {
    for (const geometry of this.geometries.splice(0)) geometry.dispose();
    for (const material of this.materials.splice(0)) material.dispose();
  }
}

/** Kopie der Geometrie in Gruppen-Koordinaten, nicht indiziert, mit Vertexfarbe. */
function colored(mesh: THREE.Mesh, color: THREE.Color): THREE.BufferGeometry {
  mesh.updateMatrix();
  const source = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
  source.applyMatrix4(mesh.matrix);
  const count = source.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colors.set([color.r, color.g, color.b], i * 3);
  source.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return source;
}
