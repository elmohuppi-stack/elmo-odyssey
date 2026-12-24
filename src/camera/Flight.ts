import { DEG_TO_RAD, clamp01, type Vec3 } from '../core/math';
import type { ExplorationConfig } from '../data/exploreData';
import type { CameraPose } from './OrbitCamera';

/** Kamerafahrt am Aussichtspunkt: einmal rundum mit Blick ins Land, sanft an- und auslaufend. */
export class Flight {
  private elapsed = 0;
  private heading: number;

  constructor(
    private readonly center: Vec3,
    private readonly startYaw: number,
    private readonly config: ExplorationConfig['flight'],
  ) {
    this.heading = startYaw;
  }

  /** Blickrichtung der Fahrt, für den Kompass. */
  get yaw(): number {
    return this.heading;
  }

  get done(): boolean {
    return this.elapsed >= this.config.seconds;
  }

  advance(seconds: number): CameraPose {
    this.elapsed += seconds;
    const { radius, height, sweepDeg, lookAhead, ease } = this.config;
    const t = easeEnds(clamp01(this.elapsed / this.config.seconds), ease);
    const yaw = this.startYaw + sweepDeg * DEG_TO_RAD * t;
    this.heading = yaw;
    const dir = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
    return {
      position: {
        x: this.center.x - dir.x * radius,
        y: this.center.y + height,
        z: this.center.z - dir.z * radius,
      },
      target: {
        x: this.center.x + dir.x * lookAhead,
        y: this.center.y - height,
        z: this.center.z + dir.z * lookAhead,
      },
    };
  }
}

/** Gleichmäßige Fahrt mit parabelförmigem Anlauf und Auslauf über den Anteil `ease`. */
function easeEnds(t: number, ease: number): number {
  if (ease <= 0) return t;
  const speed = 1 / (1 - ease);
  if (t < ease) return (speed * t * t) / (2 * ease);
  if (t > 1 - ease) return 1 - (speed * (1 - t) ** 2) / (2 * ease);
  return speed * (t - ease / 2);
}
