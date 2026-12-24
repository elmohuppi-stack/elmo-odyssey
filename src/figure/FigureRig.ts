import * as THREE from 'three';
import { DEG_TO_RAD } from '../core/math';
import type { Pose } from '../data/schemas';
import type { LookConfig, Outfit } from '../data/lookSchemas';
import type { Proportions } from '../data/motionSchemas';
import { EquipmentVisuals, type FigureMaterials, type HeadFrame } from './EquipmentVisuals';
import { PartBuilder } from './PartBuilder';
import { CapeSway } from '../animation/CapeSway';
import { StatusMarker } from './StatusMarker';
import type { FigureModel } from './FigureModel';

/** Höhen relativ zum Körper-Mittelpunkt (Capsule). Füße liegen bei −0,9 m. */
const FEET_Y = -0.9;
const TORSO_TOP_Y = 0.6;
const SHOULDER_Y = 0.52;
const SHOULDER_X = 0.27;

/** Kopf relativ zum Kopf-Gelenk. Gesicht und Helm leiten sich vom Kopfradius ab. */
const HEAD_RADIUS = 0.26;
const HEAD_SINK = 0.03;
const EYE_RADIUS = HEAD_RADIUS * 0.15;
const EYE_X = HEAD_RADIUS * 0.37;
const EYE_Y = HEAD_RADIUS + 0.02;
const FACE_Z = -(HEAD_RADIUS - 0.03);
const MOUTH_Y = HEAD_RADIUS - 0.1;

/** Parierstange und Klingenspitze unter dem Handgelenk. */
const WEAPON_BASE_Y = -0.15;
const WEAPON_TIP_Y = -0.75;

/**
 * Lage der Waffe in der rechten Faust: Der Griff läuft quer durch die Finger, die Klinge zeigt
 * zum Daumen hinaus. So bleibt die Hand selbst gerade am Unterarm.
 */
const WEAPON_GRIP = new THREE.Quaternion()
  .setFromEuler(new THREE.Euler(0, 0, Math.PI / 2))
  .invert()
  .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)));

/** Farben und Glanz, die für alle Figuren gleich sind. */
export type FigureStyle = Pick<
  LookConfig['figures'],
  'skin' | 'eye' | 'plasticRoughness' | 'secondary' | 'proportions'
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
  private readonly ankleL = new THREE.Group();
  private readonly ankleR = new THREE.Group();
  /** Kopfteile, kleiner skaliert als das Gelenk selbst. */
  private readonly skull = new THREE.Group();
  private readonly size: Proportions;
  /** Beckenhöhe in Ruhe: Beinlänge plus Fuß über dem Boden. */
  private readonly hipsRestY: number;

  /** Umhang-Gruppe und ihre Nachschwing-Feder (nur mit Umhang). */
  private capeGroup: THREE.Object3D | null = null;
  private capeSway: CapeSway | null = null;
  /** Waffe und Schild in den Händen bzw. verstaut am Körper. */
  private readonly inHand: THREE.Object3D[] = [];
  private readonly stowed: THREE.Object3D[] = [];
  private outlineMaterial: THREE.MeshBasicMaterial | null = null;
  private readonly modelMaterials: THREE.MeshStandardMaterial[] = [];
  private readonly outlineShells: THREE.Mesh[] = [];
  private weaponGrip = new THREE.Group();
  /** Symbol über dem Kopf ("!" Angriff, "?" Konter). */
  readonly marker: StatusMarker;
  /** Höhe des Körpers ohne Root-Versatz (Ausgleich für die Skalierung). */
  private bodyBaseY = 0;

  private readonly parts: PartBuilder;
  /** Materialien, die bei Telegrafie und Treffern leuchten. */
  private readonly glowMaterials: THREE.MeshStandardMaterial[];

  constructor(
    outfit: Outfit,
    style: FigureStyle,
    private readonly model: FigureModel | null = null,
  ) {
    this.parts = new PartBuilder(style.plasticRoughness);
    this.size = style.proportions;
    this.hipsRestY = FEET_Y + this.size.legLength + this.size.soleDrop;
    this.buildHierarchy(outfit.scale);
    this.marker = new StatusMarker(
      (this.hipsRestY + TORSO_TOP_Y + HEAD_RADIUS * 2 * this.size.headScale + 0.35) * outfit.scale,
    );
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

    if (!model) {
      this.buildBody(m);
      this.buildFace(outfit, m);
    }

    const frame: HeadFrame = {
      radius: HEAD_RADIUS,
      faceZ: FACE_Z,
    };
    const equipment = new EquipmentVisuals(this.parts, m, frame);
    if (outfit.cape !== null) this.capeGroup = equipment.cape(this.torso, outfit.cape);
    // Die modellierte Figur bringt Kopf, Rüstung und Beinschienen selbst mit.
    if (!model) {
      equipment.helmet(this.skull, outfit);
      if (outfit.beard !== null) equipment.beard(this.skull, outfit.beard, MOUTH_Y);
      if (outfit.armor) equipment.armor(this.torso);
    }
    if (outfit.greaves && !model) {
      const shin = this.size.legLength / 2;
      equipment.greave(this.kneeL, -shin * 0.45, shin * 0.84);
      equipment.greave(this.kneeR, -shin * 0.45, shin * 0.84);
    }
    const gripY = -(model?.look.gripDrop ?? 0);
    this.weaponGrip = this.gripAt(this.wristR, gripY);
    this.weaponGrip.quaternion.copy(WEAPON_GRIP);
    const held = equipment.weapon(this.weaponGrip, outfit.weapon);
    if (held) this.inHand.push(held);
    if (outfit.weapon === 'sword') this.stowed.push(equipment.sheathedSword(this.hips));
    if (outfit.shield !== null) {
      this.inHand.push(equipment.shield(this.gripAt(this.wristL, gripY), outfit.shield));
      this.stowed.push(equipment.slungShield(this.torso, outfit.shield));
    }
    this.glowMaterials = this.parts.bake(this.body);
    // Erst nach `bake`: die Modellnetze bringen ihre Farben je Punkt mit.
    this.attachModel();
    this.glowMaterials.push(...this.modelMaterials);
    this.outlineMaterial = new THREE.MeshBasicMaterial({
      color: style.secondary.outlineColor,
      side: THREE.BackSide,
    });
    this.buildOutlines(style.secondary.outlineScale);
    this.capeSway = new CapeSway(style.secondary);
    this.setArmed(true);
  }

  /** Waffe und Schild in den Händen oder verstaut. */
  setArmed(armed: boolean): void {
    for (const object of this.inHand) object.visible = armed;
    for (const object of this.stowed) object.visible = !armed;
  }

  /** Setzt alle Gelenke auf eine Pose. Winkel in Grad, Versatz in Metern. `dt` für die Nebenbewegung. */
  applyPose(pose: Pose, dt = 1 / 60): void {
    this.body.position.set(pose.root[0], this.bodyBaseY + pose.root[1], pose.root[2]);
    this.hips.position.y = this.hipsRestY + pose.hipsY;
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
    setJoint(this.ankleL, pose.ankleL);
    setJoint(this.ankleR, pose.ankleR);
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

  /** Klinge in Weltkoordinaten: Parierstange und Spitze (die Waffe zeigt vom Handgelenk nach unten). */
  weaponBlade(): { base: THREE.Vector3; tip: THREE.Vector3 } {
    this.weaponGrip.updateWorldMatrix(true, false);
    return {
      base: this.weaponGrip.localToWorld(new THREE.Vector3(0, WEAPON_BASE_Y, 0)),
      tip: this.weaponGrip.localToWorld(new THREE.Vector3(0, WEAPON_TIP_Y, 0)),
    };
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
    for (const material of this.modelMaterials) material.dispose();
    this.parts.dispose();
  }

  /** Haltepunkt unter dem Handgelenk, an dem Waffe oder Schild sitzen. */
  private gripAt(wrist: THREE.Group, y: number): THREE.Group {
    const grip = new THREE.Group();
    grip.position.y = y;
    wrist.add(grip);
    return grip;
  }

  /** Hängt die Netze der modellierten Figur an die Gelenke. Geometrien sind geteilt. */
  private attachModel(): void {
    if (!this.model) return;
    const joints: Record<string, THREE.Object3D> = {
      hips: this.hips,
      torso: this.torso,
      head: this.head,
      armL: this.armL,
      armR: this.armR,
      elbowL: this.elbowL,
      elbowR: this.elbowR,
      wristL: this.wristL,
      wristR: this.wristR,
      legL: this.legL,
      legR: this.legR,
      kneeL: this.kneeL,
      kneeR: this.kneeR,
      ankleL: this.ankleL,
      ankleR: this.ankleR,
    };
    const surfaces = new Map<string, THREE.MeshStandardMaterial>();
    for (const part of this.model.parts) {
      const joint = joints[part.joint];
      if (!joint) throw new Error(`Unbekanntes Gelenk im Figurenmodell: ${part.joint}`);
      let material = surfaces.get(part.surface);
      if (!material) {
        material = new THREE.MeshStandardMaterial({
          vertexColors: true,
          ...this.model.look.surfaces[part.surface],
        });
        surfaces.set(part.surface, material);
        this.modelMaterials.push(material);
      }
      const mesh = new THREE.Mesh(part.geometry, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      joint.add(mesh);
    }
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
      const geometry = object.geometry as THREE.BufferGeometry;
      const shell = new THREE.Mesh(geometry, material);
      shell.scale.setScalar(scale);
      // Um die Mitte des Teils vergrößern, nicht um das Gelenk, sonst verrutscht die Kontur.
      geometry.computeBoundingBox();
      geometry.boundingBox?.getCenter(shell.position).multiplyScalar(1 - scale);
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
    this.hips.position.y = this.hipsRestY;
    const { legLength, armLength, hipWidth, headScale } = this.size;
    this.hips.add(this.torso, this.legL, this.legR);
    this.torso.add(this.head, this.armL, this.armR);
    this.armL.add(this.elbowL);
    this.armR.add(this.elbowR);
    this.elbowL.add(this.wristL);
    this.elbowR.add(this.wristR);
    for (const joint of [this.elbowL, this.elbowR, this.wristL, this.wristR]) {
      joint.position.y = -armLength / 2;
    }
    this.legL.add(this.kneeL);
    this.legR.add(this.kneeR);
    this.kneeL.add(this.ankleL);
    this.kneeR.add(this.ankleR);
    for (const joint of [this.kneeL, this.kneeR, this.ankleL, this.ankleR]) {
      joint.position.y = -legLength / 2;
    }
    this.head.add(this.skull);
    this.skull.scale.setScalar(headScale);
    const look = this.model?.look;
    const shoulderX = look?.shoulderX ?? SHOULDER_X;
    const shoulderY = look?.shoulderY ?? SHOULDER_Y;
    const hipX = look?.hipWidth ?? hipWidth;
    this.head.position.y = look?.headY ?? TORSO_TOP_Y - HEAD_SINK;
    this.armL.position.set(-shoulderX, shoulderY, 0);
    this.armR.position.set(shoulderX, shoulderY, 0);
    this.legL.position.set(-hipX, 0, 0);
    this.legR.position.set(hipX, 0, 0);
  }

  private buildBody(m: FigureMaterials): void {
    const p = this.parts;
    // Rumpf: Zylinder, von vorn schmaler als breit (flache Brust), Gürtel und Hüftteil.
    p.cylinder(this.torso, 0.25, 0.23, 0.6, m.tunic, [0, 0.3, 0], undefined, 0.62);
    p.cylinder(this.torso, 0.255, 0.255, 0.07, m.trim, [0, 0.03, 0], undefined, 0.64);
    p.box(this.hips, [0.44, 0.12, 0.26], m.tunic, [0, -0.02, 0]);

    // Kopf: großer Ball, kurzer Hals.
    p.cylinder(this.head, 0.09, 0.1, 0.08, m.skin, [0, 0.0, 0]);
    p.sphere(this.skull, HEAD_RADIUS, m.skin, [0, HEAD_RADIUS, 0]);

    const armPart = this.size.armLength / 2;
    const { soleDrop, heelZ, toeZ } = this.size;
    const legPart = this.size.legLength / 2;
    // Arme: Oberarm, Ellbogen, Unterarm, runde Hand am Handgelenk.
    const arms = [
      [this.armL, this.elbowL, this.wristL],
      [this.armR, this.elbowR, this.wristR],
    ] as const;
    for (const [arm, elbow, wrist] of arms) {
      p.sphere(arm, 0.085, m.tunic, [0, 0, 0]);
      p.cylinder(arm, 0.075, 0.068, armPart, m.tunic, [0, -armPart / 2, 0]);
      p.sphere(elbow, 0.068, m.tunic, [0, 0, 0]);
      p.cylinder(elbow, 0.068, 0.062, armPart, m.tunic, [0, -armPart / 2, 0]);
      p.sphere(wrist, 0.072, m.skin, [0, -0.01, 0]);
    }

    // Beine: kastig wie bei Spielzeugfiguren, Knie als Gelenk, Sandalen am Fuß.
    const legs = [
      [this.legL, this.kneeL, this.ankleL],
      [this.legR, this.kneeR, this.ankleR],
    ] as const;
    for (const [leg, knee, ankle] of legs) {
      // Oberschenkel und Unterschenkel als runde Zylinder, Hüfte, Knie und Wade als Kugeln.
      p.sphere(leg, 0.11, m.legs, [0, 0, 0]);
      p.cylinder(leg, 0.11, 0.095, legPart, m.legs, [0, -legPart / 2, 0]);
      p.sphere(knee, 0.095, m.legs, [0, 0, 0]);
      p.cylinder(knee, 0.09, 0.07, legPart, m.legs, [0, -legPart / 2, 0]);
      p.sphere(knee, 0.11, m.legs, [0, -legPart * 0.4, 0]);
      p.box(ankle, [0.2, 0.1, heelZ - toeZ], m.sandals, [0, 0.05 - soleDrop, (heelZ + toeZ) / 2]);
    }
  }

  /** Augen und Mund: `cheerful` lächelt, `grim` runzelt die Stirn. */
  private buildFace(outfit: Outfit, m: FigureMaterials): void {
    const p = this.parts;
    p.sphere(this.skull, EYE_RADIUS, m.dark, [-EYE_X, EYE_Y, FACE_Z]);
    p.sphere(this.skull, EYE_RADIUS, m.dark, [EYE_X, EYE_Y, FACE_Z]);
    const grim = outfit.expression === 'grim';
    const mouth = new THREE.TorusGeometry(EYE_X * 0.6, 0.012, 8, 14, Math.PI);
    p.add(
      this.skull,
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
