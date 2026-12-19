import { clamp01 } from '../core/math';
import type { MoveIntent } from './Player';

export interface StickInput {
  /** Nach rechts positiv, −1..1. */
  readonly x: number;
  /** Nach vorne positiv, −1..1. */
  readonly y: number;
}

export interface CameraFrame {
  readonly forward: { readonly x: number; readonly z: number };
  readonly right: { readonly x: number; readonly z: number };
}

export interface ButtonInput {
  readonly sprint: boolean;
  readonly crouch: boolean;
  readonly jumpPressed: boolean;
}

/**
 * Macht aus Eingabe und Kamerarichtung einen Bewegungswunsch in Weltkoordinaten.
 * „Vorne" ist immer die Blickrichtung der Kamera, nicht die der Figur.
 */
export function buildMoveIntent(
  stick: StickInput,
  camera: CameraFrame,
  buttons: ButtonInput,
): MoveIntent {
  return {
    dirX: camera.right.x * stick.x + camera.forward.x * stick.y,
    dirZ: camera.right.z * stick.x + camera.forward.z * stick.y,
    intensity: clamp01(Math.hypot(stick.x, stick.y)),
    sprint: buttons.sprint,
    crouch: buttons.crouch,
    jumpPressed: buttons.jumpPressed,
  };
}
