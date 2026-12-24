import * as THREE from 'three';
import type { BricksConfig, BrickType } from '../data/worldSchemas';

/**
 * Geometrie je Bausteintyp, Mitte der Unterseite im Ursprung (WORLD_KIT.md §5).
 * Kanten sind gebrochen, damit jeder Stein ein Lichtband bekommt und die Fuge lesbar ist.
 */
export function buildBrickGeometry(type: BrickType, config: BricksConfig): THREE.BufferGeometry {
  const { unit, plate, gap, bevel } = config;
  const w = type.size[0] * unit - gap;
  const h = type.size[1] * plate - gap;
  const d = type.size[2] * unit - gap;
  switch (type.shape) {
    case 'box':
      return extrude(rectangle(w - bevel * 2, d - bevel * 2), h, bevel);
    case 'cylinder':
      return cylinder(w / 2, h, bevel);
    case 'slope':
      return slope(w, h, d);
  }
}

function rectangle(w: number, d: number): THREE.Shape {
  const x = w / 2;
  const y = d / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-x, -y);
  shape.lineTo(x, -y);
  shape.lineTo(x, y);
  shape.lineTo(-x, y);
  return shape;
}

/** Zieht den Grundriss hoch, die Ober- und Unterkanten sind gebrochen. */
function extrude(shape: THREE.Shape, height: number, bevel: number): THREE.BufferGeometry {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: height - bevel * 2,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 1,
    curveSegments: 1,
  });
  geometry.translate(0, 0, bevel);
  geometry.rotateX(-Math.PI / 2);
  geometry.deleteAttribute('uv');
  return geometry;
}

function cylinder(radius: number, height: number, bevel: number): THREE.BufferGeometry {
  const profile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(radius - bevel, 0),
    new THREE.Vector2(radius, bevel),
    new THREE.Vector2(radius, height - bevel),
    new THREE.Vector2(radius - bevel, height),
    new THREE.Vector2(0, height),
  ];
  const smooth = new THREE.LatheGeometry(profile, 12);
  const geometry = smooth.toNonIndexed();
  smooth.dispose();
  geometry.computeVertexNormals();
  geometry.deleteAttribute('uv');
  return geometry;
}

/** Dachstein: unten an −z, oben an +z, mit kleiner Traufkante. */
function slope(w: number, h: number, d: number): THREE.BufferGeometry {
  const lip = h * 0.22;
  const profile = new THREE.Shape();
  profile.moveTo(-d / 2, 0);
  profile.lineTo(d / 2, 0);
  profile.lineTo(d / 2, h);
  profile.lineTo(-d / 2, lip);
  const geometry = new THREE.ExtrudeGeometry(profile, { depth: w, bevelEnabled: false });
  geometry.translate(0, 0, -w / 2);
  geometry.rotateY(-Math.PI / 2);
  geometry.deleteAttribute('uv');
  return geometry;
}
