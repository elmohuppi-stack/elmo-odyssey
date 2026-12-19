import * as THREE from 'three';
import { DEG_TO_RAD } from '../core/math';
import type { Pose } from '../data/schemas';

/** Gelenkhöhen relativ zum Körper-Mittelpunkt (Capsule). Füße liegen bei −0,9 m. */
const HIPS_REST_Y = -0.15;
const TORSO_TOP_Y = 0.6;
const SHOULDER_Y = 0.55;
const SHOULDER_X = 0.36;
const HIP_X = 0.12;
const LEG_LENGTH = 0.75;
const ARM_LENGTH = 0.6;

const PALETTE = {
  skin: 0xf0c49b,
  tunic: 0xb5452f,
  trim: 0xe0c060,
  legs: 0x4a5a7a,
  helmet: 0x9aa3ad,
} as const;

/**
 * Klötzchenfigur aus starren Teilen in einer Gelenk-Hierarchie (GAME_DESIGN §2.1, PLAYER_CONTROLLER.md §6).
 * Kein Skinning: jedes Teil dreht sich um sein Gelenk. Vorderseite ist −Z.
 */
export class FigureRig {
  readonly root = new THREE.Group();
  private readonly hips = new THREE.Group();
  private readonly torso = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly armL = new THREE.Group();
  private readonly armR = new THREE.Group();
  private readonly legL = new THREE.Group();
  private readonly legR = new THREE.Group();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly tunicMaterial: THREE.MeshStandardMaterial;

  /** `tunic` färbt die Tunika, damit Gegner von der Spielerfigur zu unterscheiden sind. */
  constructor(tunic: number = PALETTE.tunic) {
    this.root.add(this.hips);
    this.hips.position.y = HIPS_REST_Y;
    this.hips.add(this.torso, this.legL, this.legR);
    this.torso.position.y = 0;
    this.torso.add(this.head, this.armL, this.armR);
    this.head.position.y = TORSO_TOP_Y;
    this.armL.position.set(-SHOULDER_X, SHOULDER_Y, 0);
    this.armR.position.set(SHOULDER_X, SHOULDER_Y, 0);
    this.legL.position.set(-HIP_X, 0, 0);
    this.legR.position.set(HIP_X, 0, 0);

    const skin = this.material(PALETTE.skin);
    const tunicMat = this.material(tunic);
    this.tunicMaterial = tunicMat;
    const trim = this.material(PALETTE.trim);
    const legs = this.material(PALETTE.legs);
    const helmet = this.material(PALETTE.helmet);

    this.addPart(this.torso, [0.5, 0.6, 0.28], [0, 0.3, 0], tunicMat);
    this.addPart(this.torso, [0.52, 0.06, 0.3], [0, 0.03, 0], trim);
    this.addPart(this.head, [0.3, 0.3, 0.3], [0, 0.15, 0], skin);
    this.addPart(this.head, [0.34, 0.1, 0.34], [0, 0.3, 0], helmet);
    this.addPart(this.armL, [0.14, ARM_LENGTH, 0.14], [0, -ARM_LENGTH / 2, 0], tunicMat);
    this.addPart(this.armR, [0.14, ARM_LENGTH, 0.14], [0, -ARM_LENGTH / 2, 0], tunicMat);
    this.addPart(this.legL, [0.18, LEG_LENGTH, 0.2], [0, -LEG_LENGTH / 2, 0], legs);
    this.addPart(this.legR, [0.18, LEG_LENGTH, 0.2], [0, -LEG_LENGTH / 2, 0], legs);

    this.root.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
  }

  /** Setzt alle Gelenke auf eine Pose. Winkel in Grad. */
  applyPose(pose: Pose): void {
    this.hips.position.y = HIPS_REST_Y + pose.hipsY;
    setJoint(this.torso, pose.torso);
    setJoint(this.head, pose.head);
    setJoint(this.armL, pose.armL);
    setJoint(this.armR, pose.armR);
    setJoint(this.legL, pose.legL);
    setJoint(this.legR, pose.legR);
  }

  /** Leuchtfarbe für Telegrafie und Treffer. `null` schaltet das Leuchten aus. */
  setGlow(color: number | null, intensity: number): void {
    if (color === null || intensity <= 0) {
      this.tunicMaterial.emissive.setHex(0x000000);
      this.tunicMaterial.emissiveIntensity = 0;
      return;
    }
    this.tunicMaterial.emissive.setHex(color);
    this.tunicMaterial.emissiveIntensity = intensity;
  }

  dispose(): void {
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.materials) material.dispose();
  }

  private material(color: number): THREE.MeshStandardMaterial {
    const material = new THREE.MeshStandardMaterial({ color });
    this.materials.push(material);
    return material;
  }

  private addPart(
    parent: THREE.Object3D,
    size: [number, number, number],
    offset: [number, number, number],
    material: THREE.Material,
  ): void {
    const geometry = new THREE.BoxGeometry(size[0], size[1], size[2]);
    this.geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(offset[0], offset[1], offset[2]);
    parent.add(mesh);
  }
}

function setJoint(group: THREE.Object3D, degrees: readonly [number, number, number]): void {
  group.rotation.set(degrees[0] * DEG_TO_RAD, degrees[1] * DEG_TO_RAD, degrees[2] * DEG_TO_RAD);
}
