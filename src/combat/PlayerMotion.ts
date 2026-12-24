import { attackClipTime } from '../animation/AttackClip';
import { directionClip, toLocalMove } from '../animation/StanceClips';
import type { CombatConfig } from '../data/combatSchemas';
import type { PlayerCombat } from './PlayerCombat';

/** Was die Spielerfigur gerade spielt. `token` wechselt, wenn derselbe Clip neu beginnt. */
export interface Motion {
  readonly clip: string;
  readonly token: unknown;
  /** Feste Clip-Zeit (Angriffe folgen der Simulation) oder null für freies Abspielen. */
  readonly time: number | null;
}

interface OneShot {
  readonly clip: string;
  left: number;
}

const GUARD_HIT_SECONDS = 0.4;

/** Übersetzt den Kampfzustand des Spielers in Clips. Nur Darstellung, keine Spiellogik. */
export class PlayerMotion {
  private oneShot: OneShot | null = null;
  private dodgeClip: string;
  private dodgeToken = {};

  constructor(
    private readonly combat: PlayerCombat,
    private readonly config: CombatConfig['player'],
  ) {
    this.dodgeClip = config.dodge.clips.back;
  }

  /** Ausweichen beginnt: Clip nach Richtung relativ zum Blick. */
  startDodge(dirX: number, dirZ: number, facingYaw: number): void {
    const { clips } = this.config.dodge;
    this.dodgeClip = directionClip(toLocalMove(dirX, dirZ, facingYaw), {
      ...clips,
      idle: clips.back,
    });
    this.dodgeToken = {};
  }

  /** Schild fängt einen Treffer ab (Block oder Parade). */
  guardHit(): void {
    this.oneShot = { clip: 'guardHit', left: GUARD_HIT_SECONDS };
  }

  update(dt: number): void {
    if (!this.oneShot) return;
    this.oneShot.left -= dt;
    if (this.oneShot.left <= 0) this.oneShot = null;
  }

  /**
   * Aktueller Clip oder null, wenn der normale Bewegungszustand gilt.
   * `stance`: Bewegungswunsch in Weltkoordinaten, falls die Kampfstellung aktiv ist.
   */
  current(stance: { readonly x: number; readonly z: number } | null, yaw: number): Motion | null {
    const attack = this.combat.attack;
    const state = this.combat.state;
    if (attack && state === 'attack') {
      return {
        clip: attack.def.pose,
        token: attack,
        time: attackClipTime(attack.def, attack.elapsedSeconds),
      };
    }
    if (state === 'dodge') return { clip: this.dodgeClip, token: this.dodgeToken, time: null };
    if (state === 'dead') return free('death');
    if (state === 'stagger') return free('dazed');
    if (state === 'hurt') return free('hitLight');
    if (this.oneShot) return { clip: this.oneShot.clip, token: this.oneShot, time: null };
    if (state === 'guard') return free('guard');
    if (stance)
      return free(directionClip(toLocalMove(stance.x, stance.z, yaw), this.config.stance.clips));
    return null;
  }
}

function free(clip: string): Motion {
  return { clip, token: clip, time: null };
}
