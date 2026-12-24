import * as THREE from 'three';
import type { Outfit, WeaponKind } from '../data/lookSchemas';
import type { PartBuilder } from './PartBuilder';

/**
 * Griff-Drehung für Waffen: Die Klinge zeigt vom Handgelenk nach unten (vom Arm weg), leicht nach
 * vorn. So hängt die Waffe in Ruhe am Bein, und beim Vorstoßen zeigt sie zum Gegner.
 */
const HAND_BLADE_DOWN = Math.PI;

/** Grundmaterialien einer Figur, gebaut von `FigureRig`. */
export interface FigureMaterials {
  readonly skin: THREE.MeshStandardMaterial;
  readonly tunic: THREE.MeshStandardMaterial;
  readonly trim: THREE.MeshStandardMaterial;
  readonly legs: THREE.MeshStandardMaterial;
  readonly sandals: THREE.MeshStandardMaterial;
  readonly metal: THREE.MeshStandardMaterial;
  readonly dark: THREE.MeshStandardMaterial;
}

/** Maße des Kopfes, aus denen sich die Ausrüstung ableitet. */
export interface HeadFrame {
  readonly radius: number;
  readonly faceZ: number;
}

const WOOD = '#7a5230';
const SCABBARD = '#4a2a1a';
const PTERYGES_COUNT = 12;
/** Kuppel-Anteil des Helms (0–1 des Halbkreises), bestimmt die Höhe der Krempe. */
const HELMET_RIM = 0.42;

/**
 * Sichtbare Ausrüstung im Stil griechischer Krieger (ART_PASS.md O4): Hoplitenhelm, Brustpanzer
 * mit Streifenrock, Umhang, Beinschienen, Waffe und Rundschild. Nur Darstellung, keine Spielwerte.
 */
export class EquipmentVisuals {
  constructor(
    private readonly p: PartBuilder,
    private readonly m: FigureMaterials,
    private readonly f: HeadFrame,
  ) {}

  /** Helm mit Krempe, Nackenschutz, Wangenklappen, Nasenschiene und Kamm je Stil. */
  helmet(head: THREE.Object3D, outfit: Outfit): void {
    const { p, m, f } = this;
    const r = f.radius + 0.025;
    const center = f.radius;
    p.add(
      head,
      new THREE.SphereGeometry(r, 28, 12, 0, Math.PI * 2, 0, Math.PI * HELMET_RIM),
      m.metal,
      [0, center, 0],
    );
    const brimRadius = r * Math.sin(HELMET_RIM * Math.PI);
    const brimY = center + r * Math.cos(HELMET_RIM * Math.PI);
    p.add(
      head,
      new THREE.TorusGeometry(brimRadius, 0.022, 8, 28),
      m.metal,
      [0, brimY, 0],
      [Math.PI / 2, 0, 0],
    );
    // Nackenschutz: hintere Kugelschale bis unter die Ohren.
    p.add(
      head,
      new THREE.SphereGeometry(
        r,
        24,
        12,
        Math.PI * 0.15,
        Math.PI * 0.7,
        Math.PI * 0.3,
        Math.PI * 0.4,
      ),
      m.metal,
      [0, center, 0],
    );
    // Wangenklappen außen am Gesicht, Nasenschiene zwischen den Augen.
    for (const side of [-1, 1]) {
      p.box(
        head,
        [0.035, 0.13, 0.11],
        m.metal,
        [side * 0.24, center - 0.04, -0.09],
        [0, side * 0.36, 0],
      );
    }
    p.box(head, [0.035, 0.11, 0.03], m.metal, [0, center + 0.04, f.faceZ - 0.035]);

    if (outfit.helmet === 'plain') {
      p.sphere(head, 0.035, m.metal, [0, center + r, 0]);
      return;
    }
    const crest = this.p.plastic(outfit.crest);
    const geometry = new THREE.CylinderGeometry(0.22, 0.22, 0.06, 24, 1, false, 0, Math.PI);
    geometry.rotateZ(Math.PI / 2);
    geometry.scale(1, 0.85, 1);
    if (outfit.helmet === 'crestCross') geometry.rotateY(Math.PI / 2);
    p.add(head, geometry, crest, [0, center + r - 0.04, 0.02]);
    p.box(head, [0.05, 0.05, 0.05], m.metal, [0, center + r - 0.01, 0]);
  }

  beard(head: THREE.Object3D, color: string, mouthY: number): void {
    const cone = new THREE.ConeGeometry(0.15, 0.26, 12);
    cone.rotateX(Math.PI);
    this.p.add(head, cone, this.p.plastic(color), [0, mouthY - 0.1, this.f.faceZ + 0.06]);
  }

  /** Brustpanzer über der Tunika und Streifenrock (Pteryges) darunter. */
  armor(torso: THREE.Object3D): void {
    const { p, m } = this;
    p.cylinder(torso, 0.268, 0.25, 0.44, m.metal, [0, 0.37, 0], undefined, 0.66);
    // Angedeutete Brustplatten.
    for (const side of [-1, 1]) {
      const plate = p.sphere(torso, 0.1, m.metal, [side * 0.09, 0.45, -0.13]);
      plate.scale.set(1, 0.7, 0.45);
    }
    for (let i = 0; i < PTERYGES_COUNT; i++) {
      const a = (i / PTERYGES_COUNT) * Math.PI * 2;
      p.box(
        torso,
        [0.085, 0.2, 0.025],
        m.trim,
        [0.255 * Math.sin(a), -0.07, -0.165 * Math.cos(a)],
        [0, -a, 0],
      );
    }
  }

  /**
   * Umhang am Rücken mit Spangen an den Schultern. Der Umhang hängt an einer eigenen Gruppe
   * am Schulteransatz, damit er nachschwingen kann. Die Gruppe wird zurückgegeben.
   */
  cape(torso: THREE.Object3D, color: string): THREE.Group {
    const { p, m } = this;
    const pivot = new THREE.Group();
    pivot.position.set(0, 0.56, 0.15);
    torso.add(pivot);
    p.box(pivot, [0.44, 0.85, 0.03], p.plastic(color), [0, -0.4, 0.04], [-0.1, 0, 0]);
    for (const side of [-1, 1]) p.sphere(pivot, 0.045, m.metal, [side * 0.19, 0, 0]);
    return pivot;
  }

  /** Beinschiene über dem Unterschenkel. */
  /** Beinschiene am Knie-Gelenk; `centerY` und `height` in Metern relativ zum Knie. */
  greave(knee: THREE.Object3D, centerY: number, height: number): void {
    // Rundes Schienenrohr um den Unterschenkel.
    this.p.cylinder(knee, 0.11, 0.095, height, this.m.metal, [0, centerY, 0]);
  }

  /** Waffe in der rechten Hand. Steht in Ruhe leicht nach vorn geneigt. */
  weapon(arm: THREE.Object3D, kind: WeaponKind): THREE.Group | null {
    if (kind === 'none') return null;
    const { p, m } = this;
    const grip = new THREE.Group();
    grip.position.set(0, -0.01, 0);
    arm.add(grip);
    const wood = p.plastic(WOOD);
    if (kind === 'spear') {
      grip.rotation.x = HAND_BLADE_DOWN + 0.15;
      p.cylinder(grip, 0.025, 0.025, 1.9, wood, [0, 0.35, 0]);
      p.add(grip, new THREE.ConeGeometry(0.055, 0.24, 4), m.metal, [0, 1.42, 0]);
      p.cylinder(grip, 0.03, 0.03, 0.06, m.metal, [0, -0.6, 0]);
    } else if (kind === 'sword') {
      grip.rotation.x = HAND_BLADE_DOWN;
      p.cylinder(grip, 0.03, 0.03, 0.16, wood, [0, 0, 0]);
      p.box(grip, [0.2, 0.04, 0.06], m.trim, [0, 0.1, 0]);
      p.box(grip, [0.075, 0.55, 0.025], m.metal, [0, 0.4, 0]);
      p.add(
        grip,
        new THREE.ConeGeometry(0.053, 0.1, 4),
        m.metal,
        [0, 0.72, 0],
        [0, Math.PI / 4, 0],
      );
    } else {
      grip.rotation.x = HAND_BLADE_DOWN + 0.2;
      p.cylinder(grip, 0.13, 0.05, 0.85, wood, [0, 0.3, 0]);
      p.cylinder(grip, 0.14, 0.14, 0.05, m.metal, [0, 0.62, 0]);
    }
    return grip;
  }

  /** Schwert in der Scheide an der linken Hüfte, Griff nach vorn oben. */
  sheathedSword(hips: THREE.Object3D): THREE.Group {
    const { p, m } = this;
    const group = new THREE.Group();
    group.position.set(-0.27, 0.02, -0.03);
    group.rotation.x = Math.PI - 0.5;
    hips.add(group);
    const leather = p.plastic(SCABBARD);
    p.cylinder(group, 0.03, 0.03, 0.16, p.plastic(WOOD), [0, -0.05, 0]);
    p.box(group, [0.06, 0.04, 0.16], m.trim, [0, 0.05, 0]);
    p.box(group, [0.05, 0.56, 0.095], leather, [0, 0.35, 0]);
    p.box(group, [0.06, 0.05, 0.105], m.metal, [0, 0.62, 0]);
    return group;
  }

  /** Rundschild an der linken Hand, Vorderseite auf dem Handrücken. Emblem: Sonnenscheibe. */
  shield(arm: THREE.Object3D, colors: NonNullable<Outfit['shield']>): THREE.Group {
    const group = this.roundShield(colors);
    group.position.set(-0.11, 0.06, 0);
    arm.add(group);
    return group;
  }

  /** Derselbe Schild am Rücken, Vorderseite nach hinten. */
  slungShield(torso: THREE.Object3D, colors: NonNullable<Outfit['shield']>): THREE.Group {
    const group = this.roundShield(colors);
    group.position.set(0, 0.27, 0.23);
    group.rotation.y = Math.PI / 2;
    torso.add(group);
    return group;
  }

  /** Schild mit Vorderseite nach −X, Mitte im Ursprung der Gruppe. */
  private roundShield(colors: NonNullable<Outfit['shield']>): THREE.Group {
    const { p, m } = this;
    const group = new THREE.Group();
    const face = p.plastic(colors.face);
    const emblem = p.plastic(colors.emblem);
    p.cylinder(group, 0.33, 0.33, 0.05, face, [0, 0, 0], [0, 0, Math.PI / 2]);
    p.add(
      group,
      new THREE.TorusGeometry(0.33, 0.028, 8, 32),
      m.metal,
      [0, 0, 0],
      [0, Math.PI / 2, 0],
    );
    p.cylinder(group, 0.09, 0.09, 0.02, emblem, [-0.03, 0, 0], [0, 0, Math.PI / 2]);
    p.add(
      group,
      new THREE.TorusGeometry(0.17, 0.016, 6, 24),
      emblem,
      [-0.03, 0, 0],
      [0, Math.PI / 2, 0],
    );
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      p.box(
        group,
        [0.02, 0.06, 0.025],
        emblem,
        [-0.03, 0.12 * Math.cos(a), 0.12 * Math.sin(a)],
        [a, 0, 0],
      );
    }
    return group;
  }
}
