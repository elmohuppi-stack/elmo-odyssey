import * as THREE from 'three';
import { DEG_TO_RAD } from '../core/math';
import type { Pose } from '../data/schemas';

/** Gelenkhöhen relativ zum Körper-Mittelpunkt (Capsule). Füße liegen bei −0,9 m. */
const HIPS_REST_Y = -0.15;
const TORSO_TOP_Y = 0.6;
const SHOULDER_Y = 0.52;
const SHOULDER_X = 0.27;
const HIP_X = 0.12;
const LEG_LENGTH = 0.75;
const ARM_LENGTH = 0.6;

/**
 * Kopf und Helm, relativ zum Kopf-Gelenk. Alle Gesichts- und Helmteile leiten sich vom Kopfradius ab.
 * Der Kopf sitzt etwas im Rumpf (kein Hals nötig).
 */
const HEAD_RADIUS = 0.26;
const HEAD_SINK = 0.03;
const HELMET_RADIUS = HEAD_RADIUS + 0.025;
/** Anteil des Halbkreises, der die Kuppel bildet (0–1). Bestimmt die Höhe der Krempe. */
const HELMET_RIM = 0.42;
const HELMET_BRIM_RADIUS = HELMET_RADIUS * Math.sin(HELMET_RIM * Math.PI);
const HELMET_BRIM_Y = HEAD_RADIUS + HELMET_RADIUS * Math.cos(HELMET_RIM * Math.PI);
const EYE_RADIUS = HEAD_RADIUS * 0.15;
const EYE_X = HEAD_RADIUS * 0.37;
const EYE_Y = HEAD_RADIUS + 0.02;
const FACE_Z = -(HEAD_RADIUS - 0.03);
const MOUTH_Y = HEAD_RADIUS - 0.1;

/**
 * Spielzeug-Proportionen: großer Kopf, zylindrischer Rumpf, runde Hände, glatter Kunststoff.
 * Werte stehen vorerst im Code; sie wandern in `look.json`, sobald die Optik-Runde startet (ART_PASS.md).
 */
const PALETTE = {
  skin: 0xf7d2ad,
  tunic: 0xb5452f,
  trim: 0xe0c060,
  legs: 0x2b3a5c,
  shoes: 0x1d1d22,
  helmet: 0xb9c2cc,
  plume: 0xd8343b,
  eye: 0x1d1d22,
} as const;

/** `cheerful` für den Spieler, `grim` für Gegner. */
export type FaceExpression = 'cheerful' | 'grim';

const ROUGHNESS = 0.38;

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
  constructor(tunic: number = PALETTE.tunic, expression: FaceExpression = 'cheerful') {
    this.root.add(this.hips);
    this.hips.position.y = HIPS_REST_Y;
    this.hips.add(this.torso, this.legL, this.legR);
    this.torso.position.y = 0;
    this.torso.add(this.head, this.armL, this.armR);
    this.head.position.y = TORSO_TOP_Y - HEAD_SINK;
    this.armL.position.set(-SHOULDER_X, SHOULDER_Y, 0);
    this.armR.position.set(SHOULDER_X, SHOULDER_Y, 0);
    this.legL.position.set(-HIP_X, 0, 0);
    this.legR.position.set(HIP_X, 0, 0);

    const skin = this.material(PALETTE.skin);
    const tunicMat = this.material(tunic);
    this.tunicMaterial = tunicMat;
    const trim = this.material(PALETTE.trim);
    const legs = this.material(PALETTE.legs);
    const shoes = this.material(PALETTE.shoes);
    const helmet = this.material(PALETTE.helmet, { metalness: 0.5, roughness: 0.3 });
    const plume = this.material(PALETTE.plume);
    const eye = this.material(PALETTE.eye);

    // Rumpf: Zylinder, von vorn schmaler als breit (flache Brust).
    this.addTorso(tunicMat, trim);

    // Kopf: großer Ball mit Gesicht. Der Helm ist eine Kuppel mit Krempe und Kamm; er verdeckt das Haar.
    this.addSphere(this.head, HEAD_RADIUS, [0, HEAD_RADIUS, 0], skin);
    this.addDome(this.head, HELMET_RADIUS, HELMET_RIM, helmet);
    this.addTorus(
      this.head,
      HELMET_BRIM_RADIUS,
      0.022,
      [0, HELMET_BRIM_Y, 0],
      helmet,
      Math.PI * 2,
      Math.PI / 2,
      0,
      0,
    );
    this.addCone(this.head, 0.05, 0.2, [0, HEAD_RADIUS + HELMET_RADIUS + 0.04, 0], plume);
    this.addSphere(this.head, EYE_RADIUS, [-EYE_X, EYE_Y, FACE_Z], eye);
    this.addSphere(this.head, EYE_RADIUS, [EYE_X, EYE_Y, FACE_Z], eye);
    this.addFaceDetails(expression, eye);

    // Arme mit runden Schultern und runden Händen am Ende.
    for (const arm of [this.armL, this.armR]) {
      this.addSphere(arm, 0.085, [0, 0, 0], tunicMat);
      this.addCylinder(arm, 0.075, 0.065, ARM_LENGTH, [0, -ARM_LENGTH / 2, 0], tunicMat);
      this.addSphere(arm, 0.07, [0, -ARM_LENGTH - 0.01, 0], skin);
    }

    // Beine mit Schuhen am Fuß.
    for (const leg of [this.legL, this.legR]) {
      this.addCylinder(leg, 0.095, 0.085, LEG_LENGTH, [0, -LEG_LENGTH / 2, 0], legs);
      this.addPart(leg, [0.2, 0.1, 0.3], [0, -LEG_LENGTH - 0.02, 0.04], shoes);
    }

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

  private material(
    color: number,
    extra: Partial<THREE.MeshStandardMaterialParameters> = {},
  ): THREE.MeshStandardMaterial {
    const material = new THREE.MeshStandardMaterial({ color, roughness: ROUGHNESS, ...extra });
    this.materials.push(material);
    return material;
  }

  private track<T extends THREE.BufferGeometry>(geometry: T): T {
    this.geometries.push(geometry);
    return geometry;
  }

  private place(
    parent: THREE.Object3D,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    offset: readonly number[],
  ): void {
    const mesh = new THREE.Mesh(this.track(geometry), material);
    mesh.position.set(offset[0] ?? 0, offset[1] ?? 0, offset[2] ?? 0);
    parent.add(mesh);
  }

  private addTorso(tunic: THREE.Material, trim: THREE.Material): void {
    const body = new THREE.CylinderGeometry(0.25, 0.23, 0.6, 20);
    body.scale(1, 1, 0.62);
    this.place(this.torso, body, tunic, [0, 0.3, 0]);
    const belt = new THREE.CylinderGeometry(0.255, 0.255, 0.07, 20);
    belt.scale(1, 1, 0.64);
    this.place(this.torso, belt, trim, [0, 0.03, 0]);
  }

  /** Mund je Ausdruck: `cheerful` lächelt, `grim` runzelt die Stirn. Augen sind für beide gleich. */
  private addFaceDetails(expression: FaceExpression, eye: THREE.Material): void {
    if (expression === 'grim') {
      this.addTorus(
        this.head,
        EYE_X * 0.6,
        0.012,
        [0, MOUTH_Y - 0.02, FACE_Z],
        eye,
        Math.PI,
        0,
        0,
        0,
      );
    } else {
      this.addTorus(
        this.head,
        EYE_X * 0.6,
        0.012,
        [0, MOUTH_Y, FACE_Z],
        eye,
        Math.PI,
        0,
        0,
        Math.PI,
      );
    }
  }

  private addSphere(
    parent: THREE.Object3D,
    radius: number,
    offset: readonly number[],
    material: THREE.Material,
  ): void {
    this.place(parent, new THREE.SphereGeometry(radius, 24, 16), material, offset);
  }

  /** Kuppel über dem Kopf: obere Kugelhälfte, die bis zur Krempe reicht. `rim` ist der Anteil des Halbkreises (0–1). */
  private addDome(
    parent: THREE.Object3D,
    radius: number,
    rim: number,
    material: THREE.Material,
  ): void {
    const geometry = new THREE.SphereGeometry(radius, 24, 12, 0, Math.PI * 2, 0, Math.PI * rim);
    this.place(parent, geometry, material, [0, HEAD_RADIUS, 0]);
  }

  private addCone(
    parent: THREE.Object3D,
    radius: number,
    height: number,
    offset: readonly number[],
    material: THREE.Material,
  ): void {
    const cone = new THREE.ConeGeometry(radius, height, 10);
    cone.rotateX(-0.35);
    this.place(parent, cone, material, offset);
  }

  private addCylinder(
    parent: THREE.Object3D,
    rTop: number,
    rBottom: number,
    height: number,
    offset: readonly number[],
    material: THREE.Material,
  ): void {
    this.place(parent, new THREE.CylinderGeometry(rTop, rBottom, height, 14), material, offset);
  }

  /** Torus als Bogen, z. B. Mund oder C-Hand. Rotation in Radiant: x, y, z, Bogenlänge (Bogen) ist im Torus gewählt. */
  private addTorus(
    parent: THREE.Object3D,
    radius: number,
    tube: number,
    offset: readonly number[],
    material: THREE.Material,
    arc: number,
    rotX: number,
    rotY: number,
    rotZ: number,
  ): void {
    const geometry = new THREE.TorusGeometry(radius, tube, 8, 14, arc);
    geometry.rotateX(rotX);
    geometry.rotateY(rotY);
    geometry.rotateZ(rotZ);
    this.place(parent, geometry, material, offset);
  }

  private addPart(
    parent: THREE.Object3D,
    size: [number, number, number],
    offset: [number, number, number],
    material: THREE.Material,
  ): void {
    this.place(parent, new THREE.BoxGeometry(size[0], size[1], size[2]), material, offset);
  }
}

function setJoint(group: THREE.Object3D, degrees: readonly [number, number, number]): void {
  group.rotation.set(degrees[0] * DEG_TO_RAD, degrees[1] * DEG_TO_RAD, degrees[2] * DEG_TO_RAD);
}
