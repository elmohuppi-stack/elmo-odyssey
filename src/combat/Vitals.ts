export interface VitalsRules {
  readonly maxHealth: number;
  /** 0 = keine Haltungsleiste. */
  readonly maxStance: number;
  readonly regenPerSecond: number;
  readonly regenDelay: number;
}

/**
 * Leben und Haltung einer Figur (Spezifikation §6). Haltung regeneriert nach einer Pause ohne Schaden.
 * Ist sie leer, gilt die Haltung als gebrochen und die Figur wird wehrlos.
 */
export class Vitals {
  private hp: number;
  private stanceValue: number;
  /** Sekunden seit dem letzten Haltungsschaden, begrenzt auf die Regenerationspause. */
  private sinceStanceHit: number;

  constructor(private readonly rules: VitalsRules) {
    this.hp = rules.maxHealth;
    this.stanceValue = rules.maxStance;
    this.sinceStanceHit = rules.regenDelay;
  }

  get health(): number {
    return this.hp;
  }

  get maxHealth(): number {
    return this.rules.maxHealth;
  }

  get stance(): number {
    return this.stanceValue;
  }

  get maxStance(): number {
    return this.rules.maxStance;
  }

  get dead(): boolean {
    return this.hp <= 0;
  }

  get stanceBroken(): boolean {
    return this.rules.maxStance > 0 && this.stanceValue <= 0;
  }

  takeDamage(amount: number): void {
    this.hp = Math.max(0, this.hp - Math.max(0, amount));
  }

  /** Zieht Haltung ab. Liefert true, wenn die Haltung dadurch gerade gebrochen ist. */
  takeStanceDamage(amount: number): boolean {
    if (this.rules.maxStance <= 0 || this.stanceBroken) return false;
    this.stanceValue = Math.max(0, this.stanceValue - Math.max(0, amount));
    this.sinceStanceHit = 0;
    return this.stanceBroken;
  }

  /** Setzt die Haltung nach einer Wehrlosigkeit zurück. */
  restoreStance(): void {
    this.stanceValue = this.rules.maxStance;
    this.sinceStanceHit = this.rules.regenDelay;
  }

  update(dt: number): void {
    const before = this.sinceStanceHit;
    const after = before + dt;
    this.sinceStanceHit = Math.min(after, this.rules.regenDelay);
    if (this.rules.maxStance <= 0 || this.stanceBroken) return;
    // Nur der Teil des Schritts nach Ablauf der Pause zählt für die Regeneration.
    const regenSeconds = after - Math.max(before, this.rules.regenDelay);
    if (regenSeconds <= 0) return;
    this.stanceValue = Math.min(
      this.rules.maxStance,
      this.stanceValue + this.rules.regenPerSecond * regenSeconds,
    );
  }

  reset(): void {
    this.hp = this.rules.maxHealth;
    this.stanceValue = this.rules.maxStance;
    this.sinceStanceHit = this.rules.regenDelay;
  }
}
