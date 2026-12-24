import type { Vec3 } from '../core/math';
import type { CameraConfig, CameraModeName } from '../data/schemas';
import type { CameraCollision } from '../physics/CameraCollision';
import { CameraModes } from './CameraModes';
import { OrbitCamera, type CameraPose } from './OrbitCamera';

export interface LookInput {
  /** Mausbewegung seit dem letzten Bild. */
  readonly mouseX: number;
  readonly mouseY: number;
  /** Rechter Stick, je −1 bis 1. */
  readonly stickTurn: number;
  readonly stickDown: number;
}

/** Spielkamera: Orbit um die Figur, Folgen im Kampf, Modusblenden und Wandkollision. */
export class CameraRig {
  private readonly modes: CameraModes;
  private readonly orbit: OrbitCamera;
  /** Sekunden seit der letzten Kamerabewegung des Spielers. */
  private sinceLook = 0;

  constructor(
    private readonly config: CameraConfig,
    private readonly collision: CameraCollision,
  ) {
    this.modes = new CameraModes(config);
    this.orbit = new OrbitCamera(config, config.modes.explore.distance);
  }

  get yaw(): number {
    return this.orbit.yawRad;
  }

  get forwardFlat(): { x: number; z: number } {
    return this.orbit.forwardFlat;
  }

  get rightFlat(): { x: number; z: number } {
    return this.orbit.rightFlat;
  }

  turnTo(yaw: number): void {
    this.orbit.turnTo(yaw);
  }

  /** Drehen mit Maus oder Stick. Im Kampf folgt die Kamera nach kurzer Ruhe dem Gegner. */
  look(input: LookInput, focusYaw: number | null, mode: CameraModeName, seconds: number): void {
    const { lookSpeed, combatFollow } = this.config;
    this.orbit.look(
      input.mouseX * lookSpeed.mouse + input.stickTurn * lookSpeed.stick * seconds,
      input.mouseY * lookSpeed.mouse + input.stickDown * lookSpeed.stick * seconds,
    );
    const turned = input.mouseX !== 0 || input.stickTurn !== 0;
    this.sinceLook = turned ? 0 : this.sinceLook + seconds;
    if (focusYaw !== null && this.sinceLook >= combatFollow.pauseSeconds) {
      this.orbit.follow(focusYaw, seconds);
    }
    this.modes.setMode(mode);
    this.modes.update(seconds);
  }

  /** Kamera zur Figur. `feetY` ist die Höhe der Fußsohlen, `center` die Körpermitte. */
  pose(center: Vec3, feetY: number, seconds: number): CameraPose {
    const params = this.modes.params;
    const { collision } = this.config;
    const pivot: Vec3 = { x: center.x, y: feetY + params.height, z: center.z };
    const origin = this.orbit.pose(pivot, params).target;
    const clearance = this.collision.clearance(
      origin,
      this.orbit.directionToCamera,
      params.distance,
    );
    const limit =
      clearance === Infinity
        ? Infinity
        : Math.max(collision.minDistance, clearance - collision.margin);
    this.orbit.updateDistance(seconds, params.distance, limit);
    return this.orbit.pose(pivot, params);
  }
}
