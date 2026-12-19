/** Dünne Hülle um requestAnimationFrame. Liefert die vergangene Zeit pro Frame in Sekunden. */
export class GameLoop {
  private lastTimestamp: number | undefined;
  private handle: number | undefined;

  constructor(private readonly onFrame: (deltaSeconds: number) => void) {}

  get running(): boolean {
    return this.handle !== undefined;
  }

  start(): void {
    if (this.running) return;
    this.lastTimestamp = undefined;
    this.handle = requestAnimationFrame(this.frame);
  }

  stop(): void {
    if (this.handle !== undefined) {
      cancelAnimationFrame(this.handle);
      this.handle = undefined;
    }
    this.lastTimestamp = undefined;
  }

  private readonly frame = (timestamp: number): void => {
    const delta = this.lastTimestamp === undefined ? 0 : (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    this.onFrame(Math.max(delta, 0));
    this.handle = requestAnimationFrame(this.frame);
  };
}
