/**
 * Kamera-Ruck bei Treffern (Spezifikation §9). Ein kurzer, abklingender Versatz der Kamera.
 * Bewusst außerhalb der Simulation: der Zufall beeinflusst nur die Darstellung.
 */
export class CameraShake {
  private amplitude = 0;
  private left = 0;
  private total = 0;

  trigger(amplitude: number, seconds: number): void {
    if (seconds <= 0 || amplitude <= 0) return;
    // Ein stärkerer Ruck ersetzt einen laufenden, ein schwächerer nicht.
    if (this.currentStrength() > amplitude) return;
    this.amplitude = amplitude;
    this.left = seconds;
    this.total = seconds;
  }

  private currentStrength(): number {
    return this.left > 0 ? this.amplitude * (this.left / this.total) : 0;
  }

  update(dt: number): void {
    this.left = Math.max(0, this.left - dt);
  }

  /** Versatz in Metern für die Kamera (rechts/oben im Kamerabild). */
  offset(random: () => number = Math.random): { readonly x: number; readonly y: number } {
    if (this.left <= 0) return { x: 0, y: 0 };
    const strength = this.amplitude * (this.left / this.total);
    return { x: (random() * 2 - 1) * strength, y: (random() * 2 - 1) * strength };
  }

  reset(): void {
    this.left = 0;
  }
}
