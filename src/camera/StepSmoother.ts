export interface StepSmoothing {
  /** Höhensprünge ab dieser Größe (m je Schritt) gelten als Stufe, kleinere als Rampe. */
  readonly minStep: number;
  /** So schnell gleitet die Darstellung nach (1/s). */
  readonly rate: number;
}

/**
 * Lässt Figur und Kamera über Höhenstufen gleiten. Nur Darstellung: Die Simulation steht sofort oben,
 * `offset` ist der abklingende Rückstand in Metern.
 */
export class StepSmoother {
  private value = 0;
  private wasGrounded = false;

  constructor(private readonly config: StepSmoothing) {}

  get offset(): number {
    return this.value;
  }

  /** Nach jedem Simulationsschritt mit der tatsächlichen Höhenänderung. */
  step(deltaY: number, grounded: boolean, dt: number): void {
    if (grounded && this.wasGrounded && Math.abs(deltaY) >= this.config.minStep) {
      this.value -= deltaY;
    }
    this.wasGrounded = grounded;
    this.value *= Math.exp(-this.config.rate * dt);
  }

  reset(): void {
    this.value = 0;
    this.wasGrounded = false;
  }
}
