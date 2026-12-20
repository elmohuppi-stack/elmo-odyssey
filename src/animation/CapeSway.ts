export interface CapeSwayConfig {
  readonly capeStiffness: number;
  readonly capeDamping: number;
  readonly capeLagSeconds: number;
  readonly capeMaxDeg: number;
}

/**
 * Nebenbewegung des Umhangs: eine gedämpfte Feder, die dem Oberkörper hinterherschwingt.
 * Bewegt sich der Oberkörper nach vorn, bleibt der Umhang kurz zurück. Winkel in Grad.
 */
export class CapeSway {
  private angle = 0;
  private velocity = 0;
  private lastTorso: number | null = null;

  constructor(private readonly config: CapeSwayConfig) {}

  /** Ein Schritt mit `dt` Sekunden und dem aktuellen Oberkörperwinkel (Grad, x-Achse). */
  step(dt: number, torsoDeg: number): number {
    if (dt <= 0) return this.angle;
    const torsoRate = this.lastTorso === null ? 0 : (torsoDeg - this.lastTorso) / dt;
    this.lastTorso = torsoDeg;
    const limit = this.config.capeMaxDeg;
    const target = Math.min(Math.max(torsoRate * this.config.capeLagSeconds, -limit), limit);
    const acceleration =
      -this.config.capeStiffness * (this.angle - target) - this.config.capeDamping * this.velocity;
    this.velocity += acceleration * dt;
    this.angle += this.velocity * dt;
    return this.angle;
  }
}
