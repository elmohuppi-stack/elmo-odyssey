/** Kampftasten, die vorgemerkt werden können. */
export type CombatAction = 'light' | 'heavy' | 'dodge' | 'parry';

const ACTIONS: readonly CombatAction[] = ['light', 'heavy', 'dodge', 'parry'];

/**
 * Merkt Kampftasten kurz vor. Ein zu früh gedrückter Schlag wirkt, sobald er erlaubt ist.
 * Die Parade gilt nur im nächsten Schritt, weil ihr Zeitfenster sonst länger würde.
 */
export class InputBuffer {
  private readonly left = new Map<CombatAction, number>();

  constructor(private readonly seconds: number) {}

  press(action: CombatAction): void {
    // Nur die letzte Taste zählt, sonst kämen nach einer Kombo noch alte Eingaben.
    if (action !== 'parry') this.left.clear();
    this.left.set(action, this.seconds);
  }

  get pressed(): Record<CombatAction, boolean> {
    return Object.fromEntries(ACTIONS.map((a) => [a, this.left.has(a)])) as Record<
      CombatAction,
      boolean
    >;
  }

  /** Nach einem Schritt: verbrauchte Tasten löschen, übrige altern lassen. */
  advance(dt: number, used: { readonly attack: boolean; readonly dodge: boolean }): void {
    this.left.delete('parry');
    if (used.attack) {
      this.left.delete('light');
      this.left.delete('heavy');
    }
    if (used.dodge) this.left.delete('dodge');
    for (const [action, seconds] of this.left) {
      if (seconds <= dt) this.left.delete(action);
      else this.left.set(action, seconds - dt);
    }
  }

  clear(): void {
    this.left.clear();
  }
}
