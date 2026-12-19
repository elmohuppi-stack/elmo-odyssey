/**
 * Zeiteffekte für Treffer und perfektes Ausweichen (Spezifikation §9).
 * Hit-Stop friert die Simulation kurz ein, Zeitlupe verlangsamt sie. Die Darstellung läuft weiter.
 */
export class TimeEffects {
  private freezeLeft = 0;
  private slowLeft = 0;
  private slowScale = 1;

  /** Friert die Kampfsimulation für `seconds` ein. Längere Stopps ersetzen kürzere nicht. */
  addHitStop(seconds: number): void {
    this.freezeLeft = Math.max(this.freezeLeft, seconds);
  }

  /** Verlangsamt die Kampfsimulation für `seconds` auf `scale`. */
  addSlowMotion(seconds: number, scale: number): void {
    this.slowLeft = Math.max(this.slowLeft, seconds);
    this.slowScale = scale;
  }

  /**
   * Multiplikator für die Simulationszeit dieses Schritts. Verbraucht die Restzeit der Effekte.
   * 0 während Hit-Stop, sonst die Zeitlupe oder 1.
   */
  advance(dt: number): number {
    if (this.freezeLeft > 0) {
      this.freezeLeft = Math.max(0, this.freezeLeft - dt);
      return 0;
    }
    if (this.slowLeft > 0) {
      this.slowLeft = Math.max(0, this.slowLeft - dt);
      return this.slowScale;
    }
    return 1;
  }

  get frozen(): boolean {
    return this.freezeLeft > 0;
  }

  /** Zeitlupe läuft gerade (für die Darstellung, nicht für die Simulation). */
  get slowed(): boolean {
    return this.slowLeft > 0 && this.freezeLeft <= 0;
  }

  reset(): void {
    this.freezeLeft = 0;
    this.slowLeft = 0;
    this.slowScale = 1;
  }
}
