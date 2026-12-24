import type { Vec3 } from '../core/math';
import type { HudEnemy, HudSnapshot } from '../ui/Hud';
import type { CombatSystem } from './CombatSystem';
import type { EnemyProgress } from './EnemySource';
import type { PlayerCombat } from './PlayerCombat';

export interface ScreenPoint {
  readonly x: number;
  readonly y: number;
  readonly visible: boolean;
}

/** Höhe der Lebensleiste über der Körpermitte. */
const BAR_HEIGHT = 1.45;

/** Fasst den Kampfzustand für das HUD zusammen (nur lesen). */
export function hudSnapshot(
  playerCombat: PlayerCombat,
  combat: CombatSystem,
  progress: EnemyProgress,
  project: (point: Vec3) => ScreenPoint,
): HudSnapshot {
  const enemies: HudEnemy[] = combat.enemyViews().map((view) => {
    const { x, y, z } = view.center;
    return {
      ...project({ x, y: y + BAR_HEIGHT, z }),
      health: view.health,
      maxHealth: view.maxHealth,
      stance: view.stance,
      maxStance: view.maxStance,
    };
  });
  const dead = playerCombat.state === 'dead';
  return {
    health: playerCombat.vitals.health,
    maxHealth: playerCombat.vitals.maxHealth,
    stance: playerCombat.vitals.stance,
    maxStance: playerCombat.vitals.maxStance,
    adrenaline: playerCombat.adrenaline.value,
    adrenalineSegments: playerCombat.adrenaline.segments,
    wave: progress.wave,
    totalWaves: progress.total,
    message: dead ? 'Gefallen' : progress.finished ? 'Sieg' : null,
    enemies,
  };
}
