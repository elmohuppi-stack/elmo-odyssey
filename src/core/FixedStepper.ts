/**
 * Fester Simulationstakt mit Akkumulator (siehe BAU §4).
 * Reine Logik ohne Zeitquelle – die Frame-Zeit wird von außen übergeben.
 */
export class FixedStepper {
  private accumulator = 0;

  constructor(
    readonly stepSeconds: number,
    private readonly maxFrameSeconds: number,
  ) {
    if (stepSeconds <= 0) throw new Error('stepSeconds muss > 0 sein');
    if (maxFrameSeconds <= 0) throw new Error('maxFrameSeconds muss > 0 sein');
  }

  /** Nimmt die (bereits skalierte) Frame-Zeit entgegen und liefert die Anzahl auszuführender Schritte. */
  consume(frameSeconds: number): number {
    const clamped = Math.min(Math.max(frameSeconds, 0), this.maxFrameSeconds);
    this.accumulator += clamped;
    let steps = 0;
    while (this.accumulator >= this.stepSeconds) {
      this.accumulator -= this.stepSeconds;
      steps++;
    }
    return steps;
  }

  /** Anteil des nächsten Schritts (0..1) für die Interpolation beim Rendern. */
  get alpha(): number {
    return this.accumulator / this.stepSeconds;
  }

  reset(): void {
    this.accumulator = 0;
  }
}
