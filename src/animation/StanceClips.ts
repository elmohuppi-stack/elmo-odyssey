import type { CombatConfig } from '../data/combatSchemas';

type DirectionClips = CombatConfig['player']['stance']['clips'];

/** Bewegung relativ zur Blickrichtung: `forward` > 0 nach vorn, `side` > 0 nach rechts. */
export interface LocalMove {
  readonly forward: number;
  readonly side: number;
}

/** Weltrichtung in die Blickrichtung `yaw` umrechnen (0 = Blick nach −Z). */
export function toLocalMove(x: number, z: number, yaw: number): LocalMove {
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  return { forward: -x * sin - z * cos, side: x * cos - z * sin };
}

/** Clip für die Laufrichtung in Kampfstellung. Seitwärts gewinnt, sobald der Seitenanteil größer ist. */
export function directionClip(move: LocalMove, clips: DirectionClips): string {
  if (Math.hypot(move.forward, move.side) < 1e-3) return clips.idle;
  if (Math.abs(move.side) > Math.abs(move.forward)) return move.side > 0 ? clips.right : clips.left;
  return move.forward > 0 ? clips.forward : clips.back;
}
