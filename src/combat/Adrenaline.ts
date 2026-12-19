/**
 * Adrenalin in Segmenten (GAME_DESIGN §4.6). Wert von 0 bis `segments`, Gewinn durch Kampf.
 */
export class Adrenaline {
  private amount = 0;

  constructor(readonly segments: number) {}

  get value(): number {
    return this.amount;
  }

  /** Gewinn; der Wert wird bei `segments` gedeckelt. */
  gain(amount: number): void {
    this.amount = Math.min(this.segments, this.amount + Math.max(0, amount));
  }

  /** Verbrauch, nur wenn genug vorhanden ist. Liefert true bei Erfolg. */
  spend(amount: number): boolean {
    if (amount > this.amount) return false;
    this.amount -= amount;
    return true;
  }

  reset(): void {
    this.amount = 0;
  }
}
