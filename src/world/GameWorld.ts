import type { Vec3 } from '../core/math';
import type { Strike, StrikeHit } from './Breakables';

/**
 * Was `Game` von der Welt wissen muss (BAU §8.4): Kollision um den Spieler bereithalten und die
 * Umgebung zeichnen. `ArenaWorld` steht fest, `IslandWorld` lädt Chunks nach.
 */
export interface GameWorld {
  /** Vor jedem Simulationsschritt, mit der Mitte des Spielers. */
  fixedUpdate(player: Vec3): void;
  /** Pro Bild, `seconds` in Echtzeit. */
  frame(seconds: number, player: Vec3): void;
  /** Wassertiefe an einer Stelle in Metern; auf dem Trockenen 0 oder weniger. */
  depth(x: number, z: number): number;
  /** Ein Schlag gegen Zerbrechliches. Liefert, was er getroffen hat. */
  strike(strike: Strike): readonly StrikeHit[];
  /** Neustart: Zerbrochenes ist wieder heil. */
  reset(): void;
  /** Alles um einen Punkt sofort laden (Start, Neustart). */
  settle(at: Vec3): void;
  dispose(): void;
}
