import type { LocomotionStateName } from '../data/schemas';

export interface LocomotionInput {
  readonly grounded: boolean;
  readonly verticalVelocity: number;
  readonly horizontalSpeed: number;
  readonly intensity: number;
  readonly sprint: boolean;
  readonly crouch: boolean;
  readonly jumpStarted: boolean;
}

export interface LocomotionRules {
  readonly landTime: number;
  readonly idleSpeed: number;
  readonly runThreshold: number;
}

/**
 * Bewegungszustand der Figur (idle, walk, run, sprint, crouch, jump, fall, land).
 * Rein logisch: keine Physik, keine Darstellung. Siehe PLAYER_CONTROLLER.md §3.1.
 */
export class LocomotionState {
  private current: LocomotionStateName = 'idle';
  private landLeft = 0;

  get state(): LocomotionStateName {
    return this.current;
  }

  /** Zustand, den die Figur selbst bestimmt (Klettern, Wasser). */
  force(state: LocomotionStateName): void {
    this.current = state;
    this.landLeft = 0;
  }

  update(input: LocomotionInput, rules: LocomotionRules, dt: number): LocomotionStateName {
    if (input.jumpStarted) {
      this.current = 'jump';
      this.landLeft = 0;
      return this.current;
    }

    if (!input.grounded) {
      this.current = input.verticalVelocity > 0 ? 'jump' : 'fall';
      this.landLeft = 0;
      return this.current;
    }

    if (this.current === 'jump' || this.current === 'fall') {
      this.current = 'land';
      this.landLeft = rules.landTime;
      return this.current;
    }

    if (this.current === 'land') {
      this.landLeft -= dt;
      if (this.landLeft > 0) return this.current;
    }

    this.current = groundState(input, rules);
    return this.current;
  }
}

function groundState(input: LocomotionInput, rules: LocomotionRules): LocomotionStateName {
  if (input.crouch) return 'crouch';
  if (input.intensity === 0) {
    return input.horizontalSpeed < rules.idleSpeed ? 'idle' : 'walk';
  }
  if (input.intensity < rules.runThreshold) return 'walk';
  return input.sprint ? 'sprint' : 'run';
}
