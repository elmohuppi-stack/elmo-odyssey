import { clamp01, lerp, type Vec3 } from '../core/math';
import type { ClimbRoute } from '../world/Climbs';

/** Führt die Fußposition entlang einer Kletterroute: hoch, dann über die Kante. */
export class Climb {
  private travelled = 0;
  private readonly up: number;
  private readonly over: number;

  constructor(
    readonly route: ClimbRoute,
    private readonly speed: number,
    private readonly from: Vec3,
  ) {
    this.up = Math.max(0.01, route.edge.y - route.bottom.y);
    this.over = Math.hypot(route.top.x - route.edge.x, route.top.z - route.edge.z);
  }

  get done(): boolean {
    return this.travelled >= this.up + this.over;
  }

  /** Ein Schritt. Am Anfang rückt die Figur dabei von ihrem Standort an die Wand. */
  step(dt: number): Vec3 {
    this.travelled += this.speed * dt;
    const { bottom, edge, top } = this.route;
    if (this.travelled < this.up) {
      const t = this.travelled / this.up;
      const settle = clamp01(t * 3);
      return {
        x: lerp(this.from.x, bottom.x, settle),
        y: lerp(this.from.y, edge.y, t),
        z: lerp(this.from.z, bottom.z, settle),
      };
    }
    const t = this.over > 0 ? clamp01((this.travelled - this.up) / this.over) : 1;
    return { x: lerp(edge.x, top.x, t), y: edge.y, z: lerp(edge.z, top.z, t) };
  }
}
