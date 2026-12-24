/** Schleichen als Umschalter: einmal tippen ein, noch einmal aus. Springen und Sprinten richten auf. */
export class CrouchToggle {
  active = false;

  update(tapped: boolean, standUp: boolean): void {
    if (tapped) this.active = !this.active;
    else if (standUp) this.active = false;
  }

  reset(): void {
    this.active = false;
  }
}
