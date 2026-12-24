import { capsulesOverlap, type Capsule } from '../combat/HitGeometry';
import type { Vec3 } from '../core/math';
import type { BreakablesConfig } from '../data/breakableData';

/** Ein zerstörbares Ding: Mitte der Unterseite, Drehung und halbe Maße. */
export interface BreakableSpot {
  readonly type: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly scale: number;
  readonly half: Vec3;
}

export interface Breakable extends BreakableSpot {
  readonly id: number;
}

export interface Strike {
  readonly weapon: Capsule;
  readonly damage: number;
  /** Der laufende Angriff: jedes Ding wird von ihm höchstens einmal getroffen. */
  readonly swing: object;
}

export interface StrikeHit {
  readonly item: Breakable;
  /** Mitte des Dings, z. B. für Funken. */
  readonly point: Vec3;
  readonly broke: boolean;
}

/** Kleinster Trefferradius eines Tors, auch wenn es dünn ist. */
const FLAT_RADIUS = 0.15;

/** Lebenspunkte aller zerstörbaren Dinge. Reine Logik; Kollision und Bild folgen den Treffern. */
export class Breakables {
  readonly items: readonly Breakable[];
  private readonly health = new Map<number, number>();
  private readonly struck = new WeakMap<object, Set<number>>();

  constructor(
    spots: readonly BreakableSpot[],
    private readonly types: BreakablesConfig['types'],
    private readonly margin = 0,
  ) {
    this.items = spots.map((spot, id) => ({ ...spot, id }));
    this.reset();
  }

  intact(item: Breakable): boolean {
    return (this.health.get(item.id) ?? 0) > 0;
  }

  strike({ weapon, damage, swing }: Strike): StrikeHit[] {
    let seen = this.struck.get(swing);
    if (!seen) this.struck.set(swing, (seen = new Set()));
    const reach = { ...weapon, radius: weapon.radius + this.margin };
    const hits: StrikeHit[] = [];
    for (const item of this.items) {
      if (!this.intact(item) || seen.has(item.id)) continue;
      if (!capsulesOverlap(reach, hitShape(item))) continue;
      seen.add(item.id);
      const left = (this.health.get(item.id) ?? 0) - damage;
      this.health.set(item.id, left);
      const point = { x: item.x, y: item.y + item.half.y, z: item.z };
      hits.push({ item, point, broke: left <= 0 });
    }
    return hits;
  }

  /** Alles wieder instand setzen. */
  reset(): void {
    for (const item of this.items) {
      this.health.set(item.id, this.types[item.type]?.health ?? 1);
    }
  }
}

/** Breite, flache Dinge sind eine liegende Kapsel, alle anderen eine stehende. */
function hitShape({ x, y, z, yaw, half }: Breakable): Capsule {
  if (half.x > half.z * 2) {
    const ax = Math.cos(yaw) * half.x;
    const az = -Math.sin(yaw) * half.x;
    const mid = y + half.y;
    return {
      a: { x: x - ax, y: mid, z: z - az },
      b: { x: x + ax, y: mid, z: z + az },
      radius: Math.max(half.z, FLAT_RADIUS),
    };
  }
  const radius = Math.min(half.x, half.y);
  return {
    a: { x, y: y + radius, z },
    // Bis zur Oberkante: Die Waffe schwingt auf Brusthöhe, also über niedrige Kisten hinweg.
    b: { x, y: y + half.y * 2, z },
    radius,
  };
}
