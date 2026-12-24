/**
 * Waffe und Schild gezogen oder verstaut. Die Taste schaltet um, ein Kampfbefehl zieht sofort.
 * Mitten in Angriff, Block oder Ausweichen (`busy`) wird nicht weggesteckt.
 */
export class WeaponStance {
  drawn = false;

  update(toggled: boolean, combatCommand: boolean, busy: boolean): void {
    if (combatCommand) this.drawn = true;
    else if (toggled && !busy) this.drawn = !this.drawn;
  }

  reset(): void {
    this.drawn = false;
  }
}
