/**
 * Coyote-Time und Sprungpuffer (siehe PLAYER_CONTROLLER.md §3.2).
 * Coyote: kurz nach dem Verlassen des Bodens ist noch ein Sprung erlaubt.
 * Puffer: ein Sprungwunsch kurz vor der Landung wird gespeichert.
 */
export class JumpBuffer {
  private coyoteLeft = 0;
  private bufferLeft = 0;

  constructor(
    private readonly coyoteTime: number,
    private readonly bufferTime: number,
  ) {}

  /** Am Anfang jedes Schritts mit dem aktuellen Boden-Status aufrufen. */
  update(dt: number, grounded: boolean): void {
    this.coyoteLeft = grounded ? this.coyoteTime : Math.max(0, this.coyoteLeft - dt);
    this.bufferLeft = Math.max(0, this.bufferLeft - dt);
  }

  /** Sprungtaste gedrückt: Wunsch für `bufferTime` speichern. */
  request(): void {
    this.bufferLeft = this.bufferTime;
  }

  /** True, wenn jetzt ein Sprung startet. Verbraucht Wunsch und Coyote-Zeit. */
  consume(): boolean {
    if (this.bufferLeft <= 0 || this.coyoteLeft <= 0) return false;
    this.bufferLeft = 0;
    this.coyoteLeft = 0;
    return true;
  }

  get canJump(): boolean {
    return this.coyoteLeft > 0;
  }
}
