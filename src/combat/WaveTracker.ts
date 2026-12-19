export type WaveEvent =
  | { readonly type: 'spawn'; readonly wave: number; readonly enemies: readonly string[] }
  | { readonly type: 'won' };

/**
 * Wellenfolge der Arena (Spezifikation §12). Wartet, spawnt die nächste Welle und meldet den Sieg,
 * wenn die letzte Welle besiegt ist.
 */
export class WaveTracker {
  private index = -1;
  private countdown: number;
  private running = false;
  private won = false;

  constructor(
    private readonly waves: readonly (readonly string[])[],
    private readonly delaySeconds: number,
  ) {
    if (waves.length === 0) throw new Error('Mindestens eine Welle nötig');
    this.countdown = delaySeconds;
  }

  /** Aktuelle Wellennummer ab 1 (0 vor der ersten Welle). */
  get waveNumber(): number {
    return this.index + 1;
  }

  get totalWaves(): number {
    return this.waves.length;
  }

  get finished(): boolean {
    return this.won;
  }

  /** `alive` ist die Anzahl lebender Gegner. Liefert ein Ereignis nur, wenn sich etwas ändert. */
  update(dt: number, alive: number): WaveEvent | null {
    if (this.won) return null;
    if (this.running) {
      if (alive > 0) return null;
      this.running = false;
      if (this.index === this.waves.length - 1) {
        this.won = true;
        return { type: 'won' };
      }
      this.countdown = this.delaySeconds;
      return null;
    }
    this.countdown -= dt;
    if (this.countdown > 0) return null;
    this.index += 1;
    this.running = true;
    const enemies = this.waves[this.index] ?? [];
    return { type: 'spawn', wave: this.index + 1, enemies };
  }

  reset(): void {
    this.index = -1;
    this.countdown = this.delaySeconds;
    this.running = false;
    this.won = false;
  }
}
