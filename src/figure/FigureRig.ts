import * as THREE from 'three';
import { DEG_TO_RAD } from '../core/math';
import type { Pose } from '../data/schemas';
import type { LookConfig, Outfit } from '../data/lookSchemas';
import { EquipmentVisuals, type FigureMaterials, type HeadFrame } from './EquipmentVisuals';
import { PartBuilder } from './PartBuilder';
import { CapeSway } from '../animation/CapeSway';
import { StatusMarker } from './StatusMarker';

/** Gelenkhöhen relativ zum Körper-Mittelpunkt (Capsule). Füße liegen bei −0,9 m. */
const FEET_Y = -0.9;
const HIPS_REST_Y = -0.15;
const TORSO_TOP_Y = 0.6;
const SHOULDER_Y = 0.52;
const SHOULDER_X = 0.27;
const HIP_X = 0.12;
const LEG_LENGTH = 0.75;
const ARM_LENGTH = 0.6;
/** Oberarm und Unterarm teilen die Armlänge am Ellbogen. */
const UPPER_ARM = 0.3;
const FOREARM = ARM_LENGTH - UPPER_ARM;
/** Oberschenkel und Unterschenkel teilen die Beinlänge am Knie. */
const THIGH = LEG_LENGTH / 2;
const SHIN = LEG_LENGTH - THIGH;

/** Kopf relativ zum Kopf-Gelenk. Gesicht und Helm leiten sich vom Kopfradius ab. */
const HEAD_RADIUS = 0.26;
const HEAD_SINK = 0.03;
const EYE_RADIUS = HEAD_RADIUS * 0.15;
const EYE_X = HEAD_RADIUS * 0.37;
const EYE_Y = HEAD_RADIUS + 0.02;
const FACE_Z = -(HEAD_RADIUS - 0.03);
const MOUTH_Y = HEAD_RADIUS - 0.1;

/** Farben und Glanz, die für alle Figuren gleich sind. */
export type FigureStyle = Pick<
  LookConfig['figures'],
  'skin' | 'eye' | 'plasticRoughness' | 'secondary'
>;

/**
 * Spielzeugfigur aus starren Teilen in einer Gelenk-Hierarchie (GAME_DESIGN §2.1, ART_PASS.md O4).
 * Kein Skinning: jedes Teil dreht sich um sein Gelenk. Vorderseite ist −Z.
 * Aussehen kommt aus einem Outfit in `look.json`; Helm, Rüstung, Waffe und Schild baut `EquipmentVisuals`.
 */
export class FigureRig {
  readonly root = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly hips = new THREE.Group();
  private readonly torso = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly armL = new THREE.Group();
  private readonly armR = new THREE.Group();
  private readonly legL = new THREE.Group();
  private readonly legR = new THREE.Group();
  private readonly elbowL = new THREE.Group();
  private readonly elbowR = new THREE.Group();
  private readonly wristL = new THREE.Group();
  private readonly wristR = new THREE.Group();
  private readonly kneeL = new THREE.Group();
  private readonly kneeR = new THREE.Group();

  /** Umhang-Gruppe und ihre Nachschwing-Feder (nur mit Umhang). */
  private capeGroup: THREE.Object3D | null = null;
  private capeSway: CapeSway | null = null;
  private outlineMaterial: THREE.MeshBasicMaterial | null = null;
  private readonly outlineShells: THREE.Mesh[] = [];
  /** Symbol über dem Kopf ("!" Angriff, "?" Konter). */
  readonly marker: StatusMarker;
  /** Höhe des Körpers ohne Root-Versatz (Ausgleich für die Skalierung). */
  private bodyBaseY = 0;

  private readonly parts: PartBuilder;
  /** Materialien, die bei Telegrafie und Treffern leuchten. */
  private readonly glowMaterials: THREE.MeshStandardMaterial[];

  constructor(outfit: Outfit, style: FigureStyle) {
    this.parts = new PartBuilder(style.plasticRoughness);
    this.buildHierarchy(outfit.scale);
    this.marker = new StatusMarker((TORSO_TOP_Y + HEAD_RADIUS * 2 + 0.2) * outfit.scale);
    this.root.add(this.marker.object);

    const m: FigureMaterials = {
      skin: this.parts.plastic(style.skin),
      tunic: this.parts.plastic(outfit.tunic),
      trim: this.parts.plastic(outfit.trim),
      legs: this.parts.plastic(outfit.legs),
      sandals: this.parts.plastic(outfit.sandals),
      metal: this.parts.plastic(outfit.metal.color, {
        metalness: outfit.metal.metalness,
        roughness: outfit.metal.roughness,
      }),
      dark: this.parts.plastic(style.eye),
    };

    this.buildBody(m);
    this.buildFace(outfit, m);

    const frame: HeadFrame = {
      radius: HEAD_RADIUS,
      faceZ: FACE_Z,
      armLength: ARM_LENGTH,
      upperArmLength: UPPER_ARM,
    };
    const equipment = new EquipmentVisuals(this.parts, m, frame);
    equipment.helmet(this.head, outfit);
    if (outfit.beard !== null) equipment.beard(this.head, outfit.beard, MOUTH_Y);
    if (outfit.armor) equipment.armor(this.torso);
    if (outfit.cape !== null) this.capeGroup = equipment.cape(this.torso, outfit.cape);
    if (outfit.greaves) {
      equipment.greave(this.kneeL, -0.15, SHIN * 0.84);
      equipment.greave(this.kneeR, -0.15, SHIN * 0.84);
    }
    equipment.weapon(this.wristR, outfit.weapon);
    if (outfit.shield !== null) equipment.shield(this.elbowL, outfit.shield);
    this.glowMaterials = this.parts.bake(this.body);
    this.outlineMaterial = new THREE.MeshBasicMaterial({
      color: style.secondary.outlineColor,
      side: THREE.BackSide,
    });
    this.buildOutlines(style.secondary.outlineScale);
    this.capeSway = new CapeSway(style.secondary);
  }

  /** Setzt alle Gelenke auf eine Pose. Winkel in Grad, Versatz in Metern. `dt` für die Nebenbewegung. */
  applyPose(pose: Pose, dt = 1 / 60): void {
    this.body.position.set(pose.root[0], this.bodyBaseY + pose.root[1], pose.root[2]);
    this.hips.position.y = HIPS_REST_Y + pose.hipsY;
    setJoint(this.hips, pose.hipsRot);
    setJoint(this.torso, pose.torso);
    if (this.capeGroup && this.capeSway) {
      this.capeGroup.rotation.x = this.capeSway.step(dt, pose.torso[0]) * DEG_TO_RAD;
    }
    setJoint(this.head, pose.head);
    setJoint(this.armL, pose.armL);
    setJoint(this.armR, pose.armR);
    setJoint(this.elbowL, pose.elbowL);
    setJoint(this.elbowR, pose.elbowR);
    setJoint(this.wristL, pose.wristL);
    setJoint(this.wristR, pose.wristR);
    setJoint(this.legL, pose.legL);
    setJoint(this.legR, pose.legR);
    setJoint(this.kneeL, pose.kneeL);
    setJoint(this.kneeR, pose.kneeR);
  }

  /** Leuchtfarbe für Telegrafie und Treffer. `null` schaltet das Leuchten aus. */
  setGlow(color: number | null, intensity: number): void {
    for (const material of this.glowMaterials) {
      if (color === null || intensity <= 0) {
        material.emissive.setHex(0x000000);
        material.emissiveIntensity = 0;
      } else {
        material.emissive.setHex(color);
        material.emissiveIntensity = intensity;
      }
    }
  }

  /** Weltposition der Waffenspitze (rechte Hand, Waffe zeigt nach unten). */
  weaponTip(): THREE.Vector3 {
    this.wristR.updateWorldMatrix(true, false);
    return this.wristR.localToWorld(new THREE.Vector3(0, -0.2, 0));
  }

  /** Gelenkteile, die beim Zerfall als eigene Stücke losfliegen (Kopf zuerst). */
  get breakParts(): readonly THREE.Object3D[] {
    return [this.head, this.torso, this.armL, this.armR, this.legL, this.legR];
  }

  /** Kontur ein- oder ausschalten (angreifende Gegner). */
  setOutline(on: boolean): void {
    for (const shell of this.outlineShells) shell.visible = on;
  }

  dispose(): void {
    this.marker.dispose();
    this.outlineMaterial?.dispose();
    this.parts.dispose();
  }

  /** Hülle je Teil: gleiche Geometrie, etwas größer, nur die Rückseite sichtbar. Ergibt eine Kontur. */
  private buildOutlines(scale: number): void {
    const material = this.outlineMaterial;
    if (!material) return;
    const objects: THREE.Object3D[] = [];
    this.body.traverse((object) => {
      objects.push(object);
    });
    for (const object of objects) {
      if (!(object instanceof THREE.Mesh)) continue;
      const shell = new THREE.Mesh(object.geometry as THREE.BufferGeometry, material);
      shell.scale.setScalar(scale);
      shell.castShadow = false;
      shell.visible = false;
      object.add(shell);
      this.outlineShells.push(shell);
    }
  }

  /** Gelenke verbinden. `scale` vergrößert nur das Bild; die Füße bleiben auf dem Boden. */
  private buildHierarchy(scale: number): void {
    this.root.add(this.body);
    this.body.scale.setScalar(scale);
    this.bodyBaseY = -FEET_Y * (scale - 1);
    this.body.position.y = this.bodyBaseY;
    this.body.add(this.hips);
    this.hips.position.y = HIPS_REST_Y;
    this.hips.add(this.torso, this.legL, this.legR);
    this.torso.add(this.head, this.armL, this.armR);
    this.armL.add(this.elbowL);
    this.armR.add(this.elbowR);
    this.elbowL.add(this.wristL);
    this.elbowR.add(this.wristR);
    this.elbowL.position.y = -UPPER_ARM;
    this.elbowR.position.y = -UPPER_ARM;
    this.wristL.position.y = -FOREARM;
    this.wristR.position.y = -FOREARM;
    this.legL.add(this.kneeL);
    this.legR.add(this.kneeR);
    this.kneeL.position.y = -THIGH;
    this.kneeR.position.y = -THIGH;
    this.head.position.y = TORSO_TOP_Y - HEAD_SINK;
    this.armL.position.set(-SHOULDER_X, SHOULDER_Y, 0);
    this.armR.position.set(SHOULDER_X, SHOULDER_Y, 0);
    this.legL.position.set(-HIP_X, 0, 0);
    this.legR.position.set(HIP_X, 0, 0);
  }

  private buildBody(m: FigureMaterials): void {
    const p = this.parts;
    // Rumpf: Zylinder, von vorn schmaler als breit (flache Brust), Gürtel und Hüftteil.
    p.cylinder(this.torso, 0.25, 0.23, 0.6, m.tunic, [0, 0.3, 0], undefined, 0.62);
    p.cylinder(this.torso, 0.255, 0.255, 0.07, m.trim, [0, 0.03, 0], undefined, 0.64);
    p.box(this.hips, [0.44, 0.12, 0.26], m.tunic, [0, -0.02, 0]);

    // Kopf: großer Ball, kurzer Hals.
    p.cylinder(this.head, 0.09, 0.1, 0.08, m.skin, [0, 0.0, 0]);
    p.sphere(this.head, HEAD_RADIUS, m.skin, [0, HEAD_RADIUS, 0]);

    // Arme: Oberarm, Ellbogen, Unterarm, runde Hand am Handgelenk.
    const arms = [
      [this.armL, this.elbowL, this.wristL],
      [this.armR, this.elbowR, this.wristR],
    ] as const;
    for (const [arm, elbow, wrist] of arms) {
      p.sphere(arm, 0.085, m.tunic, [0, 0, 0]);
      p.cylinder(arm, 0.075, 0.068, UPPER_ARM, m.tunic, [0, -UPPER_ARM / 2, 0]);
      p.sphere(elbow, 0.068, m.tunic, [0, 0, 0]);
      p.cylinder(elbow, 0.068, 0.062, FOREARM, m.tunic, [0, -FOREARM / 2, 0]);
      p.sphere(wrist, 0.072, m.skin, [0, -0.01, 0]);
    }

    // Beine: kastig wie bei Spielzeugfiguren, Knie als Gelenk, Sandalen am Fuß.
    const legs = [
      [this.legL, this.kneeL],
      [this.legR, this.kneeR],
    ] as const;
    for (const [leg, knee] of legs) {
      p.box(leg, [0.2, THIGH, 0.24], m.legs, [0, -THIGH / 2, 0]);
      p.box(knee, [0.2, SHIN, 0.24], m.legs, [0, -SHIN / 2, 0]);
      p.box(knee, [0.21, 0.1, 0.32], m.sandals, [0, -SHIN - 0.02, -0.04]);
    }
  }

  /** Augen und Mund: `cheerful` lächelt, `grim` runzelt die Stirn. */
  private buildFace(outfit: Outfit, m: FigureMaterials): void {
    const p = this.parts;
    p.sphere(this.head, EYE_RADIUS, m.dark, [-EYE_X, EYE_Y, FACE_Z]);
    p.sphere(this.head, EYE_RADIUS, m.dark, [EYE_X, EYE_Y, FACE_Z]);
    const grim = outfit.expression === 'grim';
    const mouth = new THREE.TorusGeometry(EYE_X * 0.6, 0.012, 8, 14, Math.PI);
    p.add(
      this.head,
      mouth,
      m.dark,
      [0, grim ? MOUTH_Y - 0.02 : MOUTH_Y, FACE_Z],
      [0, 0, grim ? 0 : Math.PI],
    );
  }
}

function setJoint(group: THREE.Object3D, degrees: readonly [number, number, number]): void {
  group.rotation.set(degrees[0] * DEG_TO_RAD, degrees[1] * DEG_TO_RAD, degrees[2] * DEG_TO_RAD);
}
