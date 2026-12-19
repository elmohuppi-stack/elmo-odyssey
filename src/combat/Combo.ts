/**
 * Kettenzustand der leichten Kombo (Spezifikation §3.3). Zeigt, welcher Schlag als nächstes kommt.
 * Läuft die Kette nach dem Nachlauf nicht weiter, beginnt sie nach `timeoutSeconds` wieder vorn.
 */
export class Combo {
  private next = 0;
  private timer = 0;

  constructor(
    private readonly length: number,
    private readonly timeoutSeconds: number,
  ) {
    if (length < 1) throw new Error('Kombo braucht mindestens einen Schlag');
  }

  /** Index des Schlags, der beim nächsten Angriff gespielt wird. */
  get nextIndex(): number {
    return this.next;
  }

  /** Nimmt den nächsten Schlag: liefert seinen Index und rückt die Kette weiter. */
  take(): number {
    const index = this.next;
    this.next = (this.next + 1) % this.length;
    this.timer = Infinity;
    return index;
  }

  /** Aufruf, wenn ein Angriff der Kette vorbei ist. Startet das Kombo-Timeout. */
  finish(): void {
    this.timer = this.timeoutSeconds;
  }

  /** Läuft nur außerhalb eines Angriffs. Ist das Timeout abgelaufen, beginnt die Kette von vorn. */
  update(dt: number): void {
    if (this.timer === Infinity) return;
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = 0;
      this.next = 0;
    }
  }

  reset(): void {
    this.next = 0;
    this.timer = 0;
  }
}
