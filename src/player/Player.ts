import type { Collider } from '@dimforge/rapier3d-compat';
import { approach, approachAngle, clamp01, type Vec3 } from '../core/math';
import type { LocomotionStateName, PlayerConfig } from '../data/schemas';
import { CharacterBody } from '../physics/CharacterBody';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import { JumpBuffer } from './JumpBuffer';
import { jumpVelocity, normalizeDirection, targetSpeed } from './Locomotion';
import { LocomotionState, type LocomotionRules } from './LocomotionState';

/** Wunsch der Eingabe für einen Schritt. Richtung liegt in Weltkoordinaten (Ebene, Kamera bereits berücksichtigt). */
export interface MoveIntent {
  readonly dirX: number;
  readonly dirZ: number;
  readonly intensity: number;
  readonly sprint: boolean;
  readonly crouch: boolean;
  readonly jumpPressed: boolean;
  /** Erzwingt die Horizontalgeschwindigkeit (Ausweichen, Angriff). Ohne Angabe gilt die normale Bewegung. */
  readonly forcedVelocity?: { readonly x: number; readonly z: number };
  /** Blick auf ein Ziel statt in Laufrichtung (Kampfstellung, Angriff). */
  readonly faceYaw?: number;
  /** Faktor auf das Lauftempo (Kampfstellung). */
  readonly speedScale?: number;
}

const FACING_THRESHOLD = 0.05;
const BLOCKED_EPSILON = 1e-4;

/**
 * Spielfigur: Bewegung, Sprung, Zustand und Ausrichtung. Verwendet den CharacterBody für die Physik.
 * Kennt keine Kamera und keine Darstellung. Der Aufrufer liefert Eingaben als MoveIntent.
 */
export class Player {
  private readonly body: CharacterBody;
  private readonly jumps: JumpBuffer;
  private readonly locomotion = new LocomotionState();
  private readonly rules: LocomotionRules;
  private horizontal = { x: 0, z: 0 };
  private verticalVelocity = 0;
  private facing = 0;
  private previousCenter: Vec3;
  private currentCenter: Vec3;

  constructor(
    physics: PhysicsWorld,
    private readonly config: PlayerConfig,
  ) {
    const spawn = { x: config.spawn[0], y: config.spawn[1], z: config.spawn[2] };
    this.body = new CharacterBody(physics, {
      halfHeight: config.capsule.halfHeight,
      radius: config.capsule.radius,
      spawn,
      controller: config.controller,
    });
    this.jumps = new JumpBuffer(config.jump.coyoteTime, config.jump.bufferTime);
    this.rules = {
      landTime: config.landTime,
      idleSpeed: config.intensity.idleSpeed,
      runThreshold: config.intensity.run,
    };
    this.previousCenter = spawn;
    this.currentCenter = spawn;
  }

  /** Körper-Collider der Figur (für Kameraabfragen ausnehmen). */
  get shape(): Collider {
    return this.body.shape;
  }

  get state(): LocomotionStateName {
    return this.locomotion.state;
  }

  /** Blickrichtung der Figur als Gierwinkel (0 = Blick nach −Z). */
  get facingYaw(): number {
    return this.facing;
  }

  get grounded(): boolean {
    return this.body.grounded;
  }

  /** Mittelpunkt vor und nach dem letzten Schritt, für die Interpolation beim Rendern. */
  get centers(): { readonly previous: Vec3; readonly current: Vec3 } {
    return { previous: this.previousCenter, current: this.currentCenter };
  }

  /** Höhe der Fußsohlen über dem Boden. */
  get footY(): number {
    return this.currentCenter.y - (this.config.capsule.halfHeight + this.config.capsule.radius);
  }

  teleport(position: Vec3): void {
    this.body.teleport(position);
    this.horizontal = { x: 0, z: 0 };
    this.verticalVelocity = 0;
    this.previousCenter = position;
    this.currentCenter = position;
  }

  /** Ein fester Simulationsschritt. Die Physik-Welt wird danach vom Aufrufer weitergeschaltet. */
  fixedUpdate(intent: MoveIntent, dt: number): void {
    const { speeds, acceleration, gravity, jump, turnSpeedDeg, intensity } = this.config;
    this.previousCenter = this.currentCenter;

    const wasGrounded = this.body.grounded && this.verticalVelocity <= 0;
    this.jumps.update(dt, wasGrounded);
    if (intent.jumpPressed) this.jumps.request();
    const jumpStarted = this.jumps.consume();
    if (jumpStarted) this.verticalVelocity = jumpVelocity(jump.height, gravity);

    const strength = clamp01(intent.intensity);
    const dir = normalizeDirection(intent.dirX, intent.dirZ);
    const speed =
      targetSpeed(strength, intent.sprint, intent.crouch, speeds, intensity.run) *
      (intent.speedScale ?? 1);
    const goal = { x: dir.x * speed, z: dir.z * speed };
    const accel = (wasGrounded ? acceleration.ground : acceleration.air) * dt;
    if (intent.forcedVelocity) {
      this.horizontal = { x: intent.forcedVelocity.x, z: intent.forcedVelocity.z };
    } else {
      this.horizontal = {
        x: approach(this.horizontal.x, goal.x, accel),
        z: approach(this.horizontal.z, goal.z, accel),
      };
    }

    if (!jumpStarted) {
      if (this.body.grounded && this.verticalVelocity <= 0) {
        this.verticalVelocity = 0;
      } else {
        this.verticalVelocity -= gravity * dt;
      }
    }

    const requested = {
      x: this.horizontal.x * dt,
      y: this.verticalVelocity * dt,
      z: this.horizontal.z * dt,
    };
    const applied = this.body.move(requested);
    if (Math.abs(applied.y - requested.y) > BLOCKED_EPSILON) {
      // Boden oder Decke hat die Bewegung gestoppt: vertikale Geschwindigkeit zurücksetzen.
      this.verticalVelocity = 0;
    }
    this.currentCenter = this.body.center;

    const turn = ((turnSpeedDeg * Math.PI) / 180) * dt;
    if (intent.faceYaw !== undefined) {
      this.facing = approachAngle(this.facing, intent.faceYaw, turn);
    } else if (strength > FACING_THRESHOLD && (dir.x !== 0 || dir.z !== 0)) {
      const target = Math.atan2(-dir.x, -dir.z);
      this.facing = approachAngle(this.facing, target, turn);
    }

    const horizontalSpeed = dt > 0 ? Math.hypot(applied.x, applied.z) / dt : 0;
    this.locomotion.update(
      {
        grounded: this.body.grounded,
        verticalVelocity: this.verticalVelocity,
        horizontalSpeed,
        intensity: strength,
        sprint: intent.sprint,
        crouch: intent.crouch,
        jumpStarted,
      },
      this.rules,
      dt,
    );
  }
}
