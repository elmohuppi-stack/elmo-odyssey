export const MIN_TIME_SCALE = 0;
export const MAX_TIME_SCALE = 1;

/**
 * Steuert Pause, Zeitlupe und Einzelschritt der Simulation.
 * Hit-Stop und Zeitlupe aus dem Kampf nutzen später dieselbe Skalierung.
 */
export class TimeControl {
  private _paused = false;
  private _scale = 1;
  private singleStepPending = false;

  get paused(): boolean {
    return this._paused;
  }

  get scale(): number {
    return this._scale;
  }

  setPaused(paused: boolean): void {
    this._paused = paused;
  }

  togglePaused(): boolean {
    this._paused = !this._paused;
    return this._paused;
  }

  setScale(scale: number): void {
    this._scale = Math.min(Math.max(scale, MIN_TIME_SCALE), MAX_TIME_SCALE);
  }

  /** Fordert genau einen Simulationsschritt an (auch im Pausenzustand). */
  requestSingleStep(): void {
    this.singleStepPending = true;
  }

  /** Wandelt rohe Frame-Zeit in simulierte Zeit um (0 bei Pause). */
  scaledFrameSeconds(rawSeconds: number): number {
    return this._paused ? 0 : rawSeconds * this._scale;
  }

  /** Liefert true, wenn ein Einzelschritt angefordert war, und verbraucht die Anforderung. */
  takeSingleStep(): boolean {
    if (!this.singleStepPending) return false;
    this.singleStepPending = false;
    return true;
  }
}
