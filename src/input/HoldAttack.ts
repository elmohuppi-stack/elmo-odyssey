/** Ab dieser Haltezeit (ms) wird aus dem Angriff ein schwerer. */
export const HEAVY_HOLD_MS = 280;

/**
 * Eine Angriffstaste, zwei Schläge: kurz tippen gibt beim Loslassen den leichten,
 * Halten den schweren, sobald die Zeit erreicht ist.
 */
export class HoldAttack {
  private since: number | null = null;
  private wasDown = false;

  update(down: boolean, now: number): 'light' | 'heavy' | null {
    const started = down && !this.wasDown;
    const released = !down && this.wasDown;
    this.wasDown = down;
    if (started) this.since = now;
    if (this.since === null) return null;
    if (down && now - this.since >= HEAVY_HOLD_MS) {
      this.since = null;
      return 'heavy';
    }
    if (released) {
      this.since = null;
      return 'light';
    }
    return null;
  }
}
