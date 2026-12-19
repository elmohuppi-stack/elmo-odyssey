export interface DefenseRules {
  /** Paradefenster in Sekunden: Tastendruck höchstens so viel vor dem Treffer. */
  readonly parryWindow: number;
  /** Haltedauer in Sekunden, ab der Parieren zu Blocken wird. */
  readonly blockHoldSeconds: number;
}

/**
 * Parier- und Blockzustand des Spielers (Spezifikation §5.3).
 * Parieren wird beim Treffer geprüft: `parryOpen` gilt, wenn der Tastendruck höchstens
 * `parryWindow` Sekunden zurückliegt. Eine Parade verbraucht das Fenster.
 */
export class Defense {
  private parryAge = Infinity;
  private guardTime = 0;

  constructor(private readonly rules: DefenseRules) {}

  /** Tastendruck Parieren/Blocken (Flanke, nicht gehalten). */
  pressParry(): void {
    this.parryAge = 0;
  }

  /** Taste gehalten (Blockzustand misst die Haltedauer). */
  update(dt: number, guardHeld: boolean): void {
    this.parryAge += dt;
    this.guardTime = guardHeld ? this.guardTime + dt : 0;
  }

  get parryOpen(): boolean {
    return this.parryAge <= this.rules.parryWindow;
  }

  get blocking(): boolean {
    return this.guardTime >= this.rules.blockHoldSeconds;
  }

  /** Verbraucht das Paradefenster nach einer erfolgreichen Parade. */
  consumeParry(): void {
    this.parryAge = Infinity;
  }

  reset(): void {
    this.parryAge = Infinity;
    this.guardTime = 0;
  }
}
