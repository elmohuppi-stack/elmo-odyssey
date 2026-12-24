import { clamp } from '../core/math';

/** Teilschritt der Feder und längstes berücksichtigtes Bild (s). */
const SUB_STEP = 1 / 120;
const MAX_DT = 0.25;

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
    const { capeMaxDeg, capeLagSeconds, capeStiffness, capeDamping } = this.config;
    const target = clamp(torsoRate * capeLagSeconds, -capeMaxDeg, capeMaxDeg);
    // Lange Bilder in kleine Schritte teilen, sonst schaukelt sich die Feder auf.
    const total = Math.min(dt, MAX_DT);
    const steps = Math.ceil(total / SUB_STEP);
    const h = total / steps;
    for (let i = 0; i < steps; i++) {
      this.velocity += (-capeStiffness * (this.angle - target) - capeDamping * this.velocity) * h;
      this.angle += this.velocity * h;
    }
    this.angle = clamp(this.angle, -capeMaxDeg, capeMaxDeg);
    return this.angle;
  }
}
