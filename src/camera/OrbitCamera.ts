import { DEG_TO_RAD, clamp, smoothTowards, wrapAngle, type Vec3 } from '../core/math';
import type { CameraConfig } from '../data/schemas';
import type { ModeParams } from './CameraModes';

export interface CameraPose {
  readonly position: Vec3;
  readonly target: Vec3;
}

/**
 * Orbitkamera hinter der Figur: Gierwinkel, Neigung und Abstand.
 * Rein mathematisch. Die Wandkollision liefert die Begrenzung von außen (`limit`).
 */
export class OrbitCamera {
  private yaw: number;
  private pitch: number;
  private distance: number;

  constructor(
    private readonly config: CameraConfig,
    initialDistance: number,
  ) {
    this.yaw = config.startYawDeg * DEG_TO_RAD;
    this.pitch = config.startPitchDeg * DEG_TO_RAD;
    this.distance = initialDistance;
  }

  get yawRad(): number {
    return this.yaw;
  }

  get pitchRad(): number {
    return this.pitch;
  }

  get currentDistance(): number {
    return this.distance;
  }

  /** Blickrichtung auf der Ebene (vom Auge aus gesehen). Einheitsvektor. */
  get forwardFlat(): { x: number; z: number } {
    return { x: -Math.sin(this.yaw), z: -Math.cos(this.yaw) };
  }

  /** Rechts auf der Ebene. Einheitsvektor. */
  get rightFlat(): { x: number; z: number } {
    return { x: Math.cos(this.yaw), z: -Math.sin(this.yaw) };
  }

  /** Richtung vom Blickpunkt zur Kamera (Einheitsvektor). */
  get directionToCamera(): Vec3 {
    const cosPitch = Math.cos(this.pitch);
    return {
      x: Math.sin(this.yaw) * cosPitch,
      y: Math.sin(this.pitch),
      z: Math.cos(this.yaw) * cosPitch,
    };
  }

  /** Stellt die Kamera sofort hinter eine Blickrichtung (Spielstand laden). */
  turnTo(yaw: number): void {
    this.yaw = yaw;
  }

  /**
   * Drehung in Grad/Radiant pro Eingabe. `turnRight` > 0 dreht nach rechts,
   * `lookDown` > 0 neigt nach unten. Die Neigung bleibt in den Grenzen.
   */
  look(turnRight: number, lookDown: number): void {
    this.yaw -= turnRight;
    const [min, max] = this.config.pitchLimitsDeg;
    this.pitch = clamp(this.pitch + lookDown, min * DEG_TO_RAD, max * DEG_TO_RAD);
  }

  /**
   * Dreht sich sanft so, dass ein Gegner in Richtung `yaw` schräg neben der Figur steht:
   * nicht aus dem Bild und nicht verdeckt. Zwischen den Grenzwinkeln bleibt die Kamera beim Spieler.
   */
  follow(yaw: number, dt: number): void {
    const { minDeg, maxDeg, rate } = this.config.combatFollow;
    const diff = wrapAngle(yaw - this.yaw);
    // Die Figur steht links im Bild, deshalb gehört der Gegner im Zweifel nach rechts.
    const side = diff > 0 ? 1 : -1;
    const wanted = side * clamp(Math.abs(diff), minDeg * DEG_TO_RAD, maxDeg * DEG_TO_RAD);
    this.yaw += (diff - wanted) * (1 - Math.exp(-rate * dt));
  }

  /** Blickpunkt und Kameraposition für einen Blickpunkt auf dem Pivot (Höhe bereits eingerechnet). */
  pose(pivot: Vec3, mode: ModeParams): CameraPose {
    const right = this.rightFlat;
    const target: Vec3 = {
      x: pivot.x + right.x * mode.shoulder,
      y: pivot.y,
      z: pivot.z + right.z * mode.shoulder,
    };
    const dir = this.directionToCamera;
    return {
      target,
      position: {
        x: target.x + dir.x * this.distance,
        y: target.y + dir.y * this.distance,
        z: target.z + dir.z * this.distance,
      },
    };
  }

  /**
   * Abstand nachführen. `desired` ist der Wunschabstand, `limit` der von der Wandkollision
   * erlaubte Höchstabstand. Hindernisse wirken sofort (sonst ragt die Kamera kurz in die Wand),
   * Wunschänderungen werden geglättet: schnell näher, langsam zurück.
   */
  updateDistance(dt: number, desired: number, limit: number): void {
    const target = Math.min(desired, limit);
    if (limit < this.distance) {
      this.distance = target;
      return;
    }
    const { zoomIn, zoomOut } = this.config.smoothing;
    const rate = target < this.distance ? zoomIn : zoomOut;
    this.distance = smoothTowards(this.distance, target, rate, dt);
  }
}
