import type { Vec3 } from '../core/math';
import type { AiView } from '../debug/AiDebug';
import type { StealthSystem } from '../stealth/StealthSystem';
import type { HudEnemy, HudSnapshot } from '../ui/Hud';
import type { StealthSnapshot } from '../ui/StealthHud';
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
  const shown = combat.enemyViews().filter((e) => e.engaged || e.health < e.maxHealth);
  const enemies: HudEnemy[] = shown.map((view) => {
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

/** Wachen mit Verdacht und ob der Spieler verborgen ist (nur lesen). */
export function stealthSnapshot(
  combat: CombatSystem,
  hidden: boolean,
  project: (point: Vec3) => ScreenPoint,
): StealthSnapshot {
  const watchers = combat
    .guards()
    .filter((g) => g.state !== 'combat' && g.meter > 0)
    .map((g) => ({ ...project(g.center), meter: g.meter }));
  return { watchers, hidden };
}

/** Alles für die KI-Anzeige im Debug-Overlay. */
export function aiSnapshot(combat: CombatSystem, stealth: StealthSystem | null): AiView {
  const sight = stealth?.rules.sight;
  return {
    paths: combat.paths(),
    guards: combat.guards(),
    noises: stealth?.lastNoises ?? [],
    cone: sight ? { degrees: sight.coneDeg, range: sight.range } : null,
  };
}

/** Zustände der Wachen als Text, z. B. „patrol 3, search 1“. */
export function guardSummary(combat: CombatSystem): string {
  const count = new Map<string, number>();
  for (const { state } of combat.guards()) count.set(state, (count.get(state) ?? 0) + 1);
  return [...count].map(([state, n]) => `${state} ${String(n)}`).join(', ');
}
