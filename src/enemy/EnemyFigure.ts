import type * as THREE from 'three';
import { Animator } from '../animation/Animator';
import { attackClipTime } from '../animation/AttackClip';
import { applyOffset, hitFrame, hitPeak, HitSpring } from '../animation/HitReaction';
import type { AttackTimeline } from '../combat/AttackTimeline';
import { clamp01, type Vec3 } from '../core/math';
import type { AnimationsConfig } from '../data/schemas';
import { AwarenessMarker, type AwarenessLook } from '../figure/AwarenessMarker';
import type { FigureRig } from '../figure/FigureRig';
import { FigureShatter } from '../rendering/FigureShatter';

const GLOW_WHITE = 0xffffff;
const GLOW_RED = 0xff3030;
const FLASH_GLOW = 0.45;
/** Höhe der Verdachtsanzeige über der Körpermitte. */
const MARKER_HEIGHT = 1.35;

/** Zustand der Simulation, aus dem die Darstellung folgt. */
export interface EnemyLook {
  readonly attack: AttackTimeline | null;
  /** Clip, wenn kein Angriff läuft. */
  readonly clip: string;
  readonly counterOpen: boolean;
  /** Wachen der Insel, sonst `null`. */
  readonly awareness: AwarenessLook | null;
}

/** Darstellung eines Gegners: Clips, Treffer-Feder, Telegrafie, Symbol, Kontur und Tod. */
export class EnemyFigure {
  private readonly animator: Animator;
  private readonly spring: HitSpring;
  private flashLeft = 0;
  private reacting = false;
  private deadFor: number | null = null;
  private push = { x: 0, z: 0 };
  private floorY = 0;
  private shatter: FigureShatter | null = null;
  private readonly watching = new AwarenessMarker(MARKER_HEIGHT);

  constructor(
    readonly rig: FigureRig,
    private readonly animations: AnimationsConfig,
  ) {
    this.animator = new Animator(animations);
    this.spring = new HitSpring(animations.hitReaction);
    rig.root.add(this.watching.sprite);
  }

  /** Treffer: kurzer Blitz und Federstoß, dazu optional ein Reaktions-Clip. */
  hit(
    push: { readonly x: number; readonly z: number },
    facing: number,
    flashSeconds: number,
    reaction: string | null,
  ): void {
    this.flashLeft = flashSeconds;
    this.push = { x: push.x, z: push.z };
    this.spring.trigger(hitPeak(hitFrame(push, facing), this.animations.hitReaction));
    this.reacting = reaction !== null;
    if (reaction !== null) this.animator.play(reaction);
  }

  /** Tod: erst fällt die Figur, dann zerfällt sie. Wer schon liegt (`fallen`), bleibt liegen. */
  die(floorY: number, fallen: boolean): void {
    this.deadFor = 0;
    this.floorY = floorY;
    this.rig.marker.show(null);
    this.watching.show(null);
    this.rig.setOutline(false);
    if (!fallen) this.animator.play('death');
  }

  update(dt: number, look: EnemyLook): void {
    this.flashLeft = Math.max(0, this.flashLeft - dt);
    this.spring.update(dt);
    if (this.deadFor !== null) {
      this.updateDeath(dt);
      return;
    }
    if (this.reacting && (this.animator.finished || look.attack)) this.reacting = false;
    if (look.attack) {
      const { def, elapsedSeconds } = look.attack;
      this.animator.follow(def.pose, look.attack, attackClipTime(def, elapsedSeconds));
    } else if (!this.reacting) {
      this.animator.setClip(look.clip);
    }
    this.animator.update(dt);
  }

  view(center: Vec3, facing: number, look: EnemyLook): void {
    if (this.shatter) return;
    this.rig.root.position.set(center.x, center.y, center.z);
    this.rig.root.rotation.set(0, facing, 0);
    this.rig.applyPose(applyOffset(this.animator.pose(), this.spring.offset()));
    this.rig.setGlow(...this.glow(look.attack));
    if (this.deadFor !== null) return;
    const windup = look.attack?.phase === 'windup';
    this.rig.marker.show(look.counterOpen ? 'counter' : windup ? 'alert' : null);
    this.rig.setOutline(look.attack !== null);
    this.watching.show(look.awareness);
  }

  dispose(): void {
    this.shatter?.dispose();
    this.shatter = null;
    this.watching.dispose();
    this.rig.dispose();
  }

  private updateDeath(dt: number): void {
    if (this.shatter) {
      this.shatter.update(dt);
      return;
    }
    this.animator.update(dt);
    this.deadFor = (this.deadFor ?? 0) + dt;
    if (this.deadFor < this.animations.shatter.delaySeconds) return;
    const scene: THREE.Object3D | null = this.rig.root.parent;
    if (!scene) return;
    this.shatter = new FigureShatter(scene, this.animations.shatter, this.floorY);
    this.shatter.explode(this.rig.breakParts, this.push);
    this.rig.root.visible = false;
  }

  /** Telegrafie: weiß = parierbar, rot = nur ausweichen. Stärke steigt bis zum Treffer. */
  private glow(attack: AttackTimeline | null): [number | null, number] {
    if (this.flashLeft > 0) return [GLOW_WHITE, FLASH_GLOW];
    if (attack?.phase !== 'windup' || this.deadFor !== null) return [null, 0];
    const progress = clamp01(attack.elapsedSeconds / attack.def.windup);
    return [attack.def.parryable ? GLOW_WHITE : GLOW_RED, 0.05 + 0.25 * progress];
  }
}
