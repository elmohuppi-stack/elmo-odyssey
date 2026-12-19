/**
 * Combat Director v1 (Spezifikation §7.3): vergibt Angriffs-Tokens. Höchstens `maxAttackers`
 * Gegner greifen gleichzeitig an. Wer keinen Token hat, wartet im Abstand.
 */
export class Director {
  private readonly holders = new Set<string>();

  constructor(readonly maxAttackers: number) {
    if (maxAttackers < 1) throw new Error('Mindestens ein Angriffs-Token nötig');
  }

  /** Liefert true, wenn `id` jetzt einen Token hält (neu vergeben oder schon vorhanden). */
  request(id: string): boolean {
    if (this.holders.has(id)) return true;
    if (this.holders.size >= this.maxAttackers) return false;
    this.holders.add(id);
    return true;
  }

  release(id: string): void {
    this.holders.delete(id);
  }

  holds(id: string): boolean {
    return this.holders.has(id);
  }

  get inUse(): number {
    return this.holders.size;
  }

  reset(): void {
    this.holders.clear();
  }
}
