import type { Vec3 } from '../core/math';
import type { StealthConfig } from '../data/stealthData';

export type SightRules = StealthConfig['sight'];

export interface Observer {
  /** Körpermitte. */
  readonly center: Vec3;
  /** Gierwinkel, 0 = Blick nach −Z. */
  readonly yaw: number;
}

export interface Quarry {
  readonly center: Vec3;
  readonly crouched: boolean;
  /** Im Versteck: unsichtbar, außer ganz nah. */
  readonly hidden: boolean;
}

export type LineClear = (from: Vec3, to: Vec3) => boolean;

export interface Sight {
  readonly visible: boolean;
  /** Füllung der Erkennung je Sekunde, solange sichtbar. */
  readonly rate: number;
}

export const UNSEEN: Sight = { visible: false, rate: 0 };

/** Im Versteck sieht man den Spieler erst aus dieser Nähe. */
const HIDDEN_RANGE = 2;

/** Sieht die Wache den Spieler? `allRound` gilt im Kampf: Dann zählt der Blickkegel nicht. */
export function see(
  rules: SightRules,
  observer: Observer,
  quarry: Quarry,
  lineClear: LineClear,
  allRound: boolean,
): Sight {
  const { center, yaw } = observer;
  const dx = quarry.center.x - center.x;
  const dz = quarry.center.z - center.z;
  const distance = Math.hypot(dx, dz);
  let range = rules.range * (quarry.crouched ? rules.crouchRange : 1);
  if (quarry.hidden) range = HIDDEN_RANGE;
  if (distance > range) return UNSEEN;

  const half = (rules.coneDeg * Math.PI) / 360;
  const forward = (-Math.sin(yaw) * dx - Math.cos(yaw) * dz) / Math.max(distance, 1e-6);
  const angle = Math.acos(Math.min(1, Math.max(-1, forward)));
  if (!allRound && angle > half) return UNSEEN;

  const eye = { x: center.x, y: center.y + rules.eyeHeight, z: center.z };
  const heights = quarry.crouched ? rules.crouchTargetHeights : rules.targetHeights;
  const clear = heights.some((height) =>
    lineClear(eye, { x: quarry.center.x, y: quarry.center.y + height, z: quarry.center.z }),
  );
  if (!clear) return UNSEEN;

  const far = Math.max(range - rules.nearDistance, 1e-6);
  const t = Math.min(1, Math.max(0, (distance - rules.nearDistance) / far));
  const seconds = rules.nearSeconds + (rules.farSeconds - rules.nearSeconds) * t;
  const edge = 1 + (rules.edgeFactor - 1) * Math.min(1, angle / half);
  return { visible: true, rate: 1 / (seconds * edge) };
}
