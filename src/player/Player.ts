import type { Collider } from '@dimforge/rapier3d-compat';
import { approach, approachAngle, clamp, clamp01, type Vec3 } from '../core/math';
import type { LocomotionStateName, PlayerConfig } from '../data/schemas';
import { CharacterBody } from '../physics/CharacterBody';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import type { ClimbRoute } from '../world/Climbs';
import { Climb } from './Climb';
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

/** Wassertiefe an einer Stelle in Metern; auf dem Trockenen 0 oder weniger. Meeresspiegel ist y = 0. */
export interface WaterQuery {
  depth(x: number, z: number): number;
}

/** Tiefer als dieser Anteil der Schwimmtiefe müssen die Füße sein, sonst steht die Figur darüber. */
const SUBMERGED = 0.5;
/** Höchste Geschwindigkeit beim Auftauchen und wie hart der Sturz ins Wasser bremst. */
const RISE = 2;
const WATER_BRAKE = 25;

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
  private climb: Climb | null = null;
  private inWater = false;

  constructor(
    physics: PhysicsWorld,
    private readonly config: PlayerConfig,
    private readonly water: WaterQuery | null = null,
  ) {
    const spawn = { x: config.spawn[0], y: config.spawn[1], z: config.spawn[2] };
    this.body = new CharacterBody(physics, {
      halfHeight: config.capsule.halfHeight,
      radius: config.capsule.radius,
      spawn,
      controller: config.controller,
      swims: water !== null,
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

  /** Setzt die Blickrichtung ohne Drehbewegung (Spielstand laden). */
  face(yaw: number): void {
    this.facing = yaw;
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
    return this.currentCenter.y - this.halfTotal;
  }

  /** Position der Fußsohlen. */
  get feet(): Vec3 {
    return { x: this.currentCenter.x, y: this.footY, z: this.currentCenter.z };
  }

  /** Hände sind beschäftigt: kein Kampf. */
  get disarmed(): boolean {
    return this.climb !== null || this.inWater;
  }

  get swimming(): boolean {
    return this.inWater;
  }

  get climbing(): boolean {
    return this.climb !== null;
  }

  /** Beginnt zu klettern. Der Weg ist fest, Kollisionen ruhen solange. */
  startClimb(route: ClimbRoute, speed: number): void {
    this.climb = new Climb(route, speed, this.feet);
  }

  private get halfTotal(): number {
    return this.config.capsule.halfHeight + this.config.capsule.radius;
  }

  teleport(position: Vec3): void {
    this.climb = null;
    this.inWater = false;
    this.body.teleport(position);
    this.horizontal = { x: 0, z: 0 };
    this.verticalVelocity = 0;
    this.previousCenter = position;
    this.currentCenter = position;
  }

  /** Ein fester Simulationsschritt. Die Physik-Welt wird danach vom Aufrufer weitergeschaltet. */
  fixedUpdate(intent: MoveIntent, dt: number): void {
    const { speeds, acceleration, gravity, jump, intensity } = this.config;
    this.previousCenter = this.currentCenter;
    if (this.climb) {
      this.climbStep(this.climb, dt);
      return;
    }
    this.inWater = this.isAfloat();
    if (this.inWater) {
      this.swimStep(intent, dt);
      return;
    }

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

    this.turnTowards(intent, dir, dt);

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

  private turnTowards(intent: MoveIntent, dir: { x: number; z: number }, dt: number): void {
    const turn = ((this.config.turnSpeedDeg * Math.PI) / 180) * dt;
    if (intent.faceYaw !== undefined) {
      this.facing = approachAngle(this.facing, intent.faceYaw, turn);
    } else if (clamp01(intent.intensity) > FACING_THRESHOLD && (dir.x !== 0 || dir.z !== 0)) {
      this.facing = approachAngle(this.facing, Math.atan2(-dir.x, -dir.z), turn);
    }
  }

  private isAfloat(): boolean {
    if (!this.water) return false;
    const { depth } = this.config.swim;
    const { x, z } = this.currentCenter;
    return this.water.depth(x, z) >= depth && this.footY <= -depth * SUBMERGED;
  }

  /** Treibt zur Schwimmhöhe. Vor flachem Grund hebt sich die Figur, damit sie herauslaufen kann. */
  private swimStep(intent: MoveIntent, dt: number): void {
    const { swim, acceleration } = this.config;
    const dir = normalizeDirection(intent.dirX, intent.dirZ);
    const strength = clamp01(intent.intensity);
    const speed = strength * (intent.sprint ? swim.sprintSpeed : swim.speed);
    const accel = acceleration.air * dt;
    this.horizontal = {
      x: approach(this.horizontal.x, dir.x * speed, accel),
      z: approach(this.horizontal.z, dir.z * speed, accel),
    };
    const { x, z } = this.currentCenter;
    const ahead = this.water?.depth(x + dir.x * swim.lookAhead, z + dir.z * swim.lookAhead) ?? 0;
    const here = this.water?.depth(x, z) ?? 0;
    const level = -Math.min(swim.depth, here, strength > 0 ? ahead : here);
    const wanted = clamp((level - this.footY) * swim.buoyancy, -RISE, RISE);
    this.verticalVelocity = approach(this.verticalVelocity, wanted, WATER_BRAKE * dt);
    const requested = {
      x: this.horizontal.x * dt,
      y: this.verticalVelocity * dt,
      z: this.horizontal.z * dt,
    };
    const applied = this.body.move(requested);
    if (Math.abs(applied.y - requested.y) > BLOCKED_EPSILON) this.verticalVelocity = 0;
    this.currentCenter = this.body.center;
    this.turnTowards(intent, dir, dt);
    this.locomotion.force(strength > FACING_THRESHOLD ? 'swim' : 'tread');
  }

  private climbStep(climb: Climb, dt: number): void {
    const feet = climb.step(dt);
    const center = { x: feet.x, y: feet.y + this.halfTotal, z: feet.z };
    this.body.teleport(center);
    this.currentCenter = center;
    const turn = ((this.config.turnSpeedDeg * Math.PI) / 180) * dt;
    this.facing = approachAngle(this.facing, climb.route.yaw, turn);
    this.locomotion.force('climb');
    if (!climb.done) return;
    this.climb = null;
    this.verticalVelocity = 0;
    this.horizontal = { x: 0, z: 0 };
  }
}
