export type EnemyMode = 'idle' | 'approach' | 'hold';

export interface EnemyBrainRules {
  readonly detectRange: number;
  readonly attackRange: number;
  readonly cooldownSeconds: number;
}

export interface EnemyBrainInput {
  /** Abstand zum Spieler in Metern (waagerecht). */
  readonly distance: number;
  /** Gegner ist gerade in einem Angriff oder wehrlos. Dann trifft die Entscheidung der Figur nicht zu. */
  readonly busy: boolean;
  /** Reichweite des geplanten Angriffs. Standard: `attackRange`. */
  readonly range?: number;
  /** Innerhalb dieses Abstands wartet der Gegner seine Pause ab, statt heranzulaufen. */
  readonly ring?: number;
  /** Wachen der Insel: Die Wachsamkeit entscheidet, nicht der Abstand. */
  readonly engaged?: boolean;
  /** Der Spieler ist nicht zu sehen: nur hingehen, nicht angreifen. */
  readonly blind?: boolean;
}

export interface EnemyBrainOutput {
  readonly mode: EnemyMode;
  /** Gegner möchte jetzt angreifen. Der Aufrufer holt sich dafür einen Angriffs-Token. */
  readonly wantsAttack: boolean;
}

/**
 * Entscheidungen eines Gegners im Kampf (Spezifikation §7.2). Reine Logik ohne Physik.
 * Erkennt den Spieler innerhalb `detectRange` und verliert ihn erst bei `1,5 ×` dieser Distanz.
 */
export class EnemyBrain {
  private engaged = false;
  private cooldown = 0;

  constructor(private readonly rules: EnemyBrainRules) {}

  get isEngaged(): boolean {
    return this.engaged;
  }

  update(dt: number, input: EnemyBrainInput): EnemyBrainOutput {
    this.cooldown = Math.max(0, this.cooldown - dt);

    if (input.engaged !== undefined) {
      this.engaged = input.engaged;
      if (!this.engaged) return { mode: 'idle', wantsAttack: false };
    } else if (!this.engaged) {
      if (input.distance <= this.rules.detectRange) this.engaged = true;
      else return { mode: 'idle', wantsAttack: false };
    } else if (input.distance > this.rules.detectRange * 1.5) {
      this.engaged = false;
      return { mode: 'idle', wantsAttack: false };
    }

    if (input.busy) return { mode: 'hold', wantsAttack: false };
    if (input.blind) return { mode: 'approach', wantsAttack: false };
    if (this.cooldown > 0 && input.distance <= (input.ring ?? 0)) {
      return { mode: 'hold', wantsAttack: false };
    }
    if (input.distance > (input.range ?? this.rules.attackRange))
      return { mode: 'approach', wantsAttack: false };
    if (this.cooldown > 0) return { mode: 'hold', wantsAttack: false };
    return { mode: 'hold', wantsAttack: true };
  }

  /** Aufruf, wenn ein Angriff vorbei ist. Startet die Pause bis zum nächsten. */
  notifyAttackEnded(pause = this.rules.cooldownSeconds): void {
    this.cooldown = pause;
  }

  /** Pause sofort beenden, z. B. nach einem geblockten Schlag (Gegenangriff). */
  ready(): void {
    this.cooldown = 0;
  }

  reset(): void {
    this.engaged = false;
    this.cooldown = 0;
  }
}
