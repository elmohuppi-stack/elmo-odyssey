export interface Hideout {
  readonly x: number;
  readonly z: number;
  readonly radius: number;
}

/**
 * Verstecke (STEALTH.md §6): Verborgen ist, wer geduckt darin ist und beim Hineingehen nicht
 * gesehen wurde. Reine Logik.
 */
export class Hiding {
  private concealed = false;

  constructor(private readonly spots: readonly Hideout[]) {}

  get hidden(): boolean {
    return this.concealed;
  }

  /** `seen`: Irgendeine Wache sieht den Spieler gerade. */
  update(at: { readonly x: number; readonly z: number }, crouched: boolean, seen: boolean): void {
    const inside =
      crouched && this.spots.some((s) => Math.hypot(at.x - s.x, at.z - s.z) <= s.radius);
    if (!inside) this.concealed = false;
    else if (!seen) this.concealed = true;
  }

  reset(): void {
    this.concealed = false;
  }
}
