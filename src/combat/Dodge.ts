export interface DodgeRules {
  readonly duration: number;
  readonly invulnerable: number;
  readonly perfectWindow: number;
  /** Ab dieser Zeit darf ein Angriff das Ausweichen abbrechen. Ohne Angabe: gar nicht. */
  readonly attackFrom?: number;
}

/**
 * Ausweichen (Spezifikation §5.3): 0,5 s Dauer, die ersten 0,2 s unverwundbar.
 * Perfekt ist ein Ausweichen, das kurz vor dem Treffer eines Angriffs begonnen wird.
 */
export class Dodge {
  private elapsed = -1;
  private perfectStart = false;

  constructor(private readonly rules: DodgeRules) {}

  get active(): boolean {
    return this.elapsed >= 0;
  }

  get invulnerable(): boolean {
    return this.active && this.elapsed < this.rules.invulnerable;
  }

  /** Ob ein Angriff das laufende Ausweichen jetzt abbrechen darf. */
  get attackAllowed(): boolean {
    return this.active && this.elapsed >= (this.rules.attackFrom ?? Infinity);
  }

  /** Ob das aktuelle Ausweichen beim Start in das perfekte Fenster fiel. */
  get perfect(): boolean {
    return this.perfectStart;
  }

  /**
   * Startet das Ausweichen. `secondsToImpact` ist die Zeit bis zum nächsten Treffer, der
   * den Spieler träfe (null, wenn keiner ansteht). Liegt sie im perfekten Fenster, gilt es als perfekt.
   */
  start(secondsToImpact: number | null): boolean {
    if (this.active) return false;
    this.elapsed = 0;
    this.perfectStart =
      secondsToImpact !== null &&
      secondsToImpact > 0 &&
      secondsToImpact <= this.rules.perfectWindow;
    return true;
  }

  update(dt: number): void {
    if (!this.active) return;
    this.elapsed += dt;
    if (this.elapsed >= this.rules.duration) {
      this.elapsed = -1;
      this.perfectStart = false;
    }
  }

  /** Abbruch (z. B. bei Tod). */
  cancel(): void {
    this.elapsed = -1;
    this.perfectStart = false;
  }
}
