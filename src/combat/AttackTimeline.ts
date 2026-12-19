import type { AttackDef } from '../data/combatSchemas';

/** Toleranz gegen Rundungsfehler bei Phasengrenzen (Sekunden). */
const EPS = 1e-9;

export type AttackPhase = 'windup' | 'active' | 'recovery' | 'done';

/**
 * Ablauf eines Angriffs: vorlauf → Trefferzeit → Nachlauf (Spezifikation §3.2).
 * Merkt sich, welche Ziele schon getroffen wurden, damit jedes Ziel nur einmal getroffen wird.
 */
export class AttackTimeline {
  private elapsed = 0;
  private readonly hitTargets = new Set<string>();

  constructor(readonly def: AttackDef) {}

  get totalSeconds(): number {
    return this.def.windup + this.def.active + this.def.recovery;
  }

  get elapsedSeconds(): number {
    return this.elapsed;
  }

  get phase(): AttackPhase {
    const { windup, active, recovery } = this.def;
    if (this.elapsed < windup - EPS) return 'windup';
    if (this.elapsed < windup + active - EPS) return 'active';
    if (this.elapsed < windup + active + recovery - EPS) return 'recovery';
    return 'done';
  }

  get finished(): boolean {
    return this.phase === 'done';
  }

  /** Sekunden bis zum Beginn der Trefferzeit. 0, wenn sie schon läuft oder vorbei ist. */
  get secondsToImpact(): number {
    return Math.max(0, this.def.windup - this.elapsed);
  }

  /** Anteil des Nachlaufs, der schon vergangen ist (0–1). */
  get recoveryProgress(): number {
    const { recovery } = this.def;
    if (recovery <= 0) return 1;
    const start = this.def.windup + this.def.active;
    return Math.min(1, Math.max(0, (this.elapsed - start) / recovery));
  }

  /** Ob ein Cancel in `dodge` oder `light` schon erlaubt ist. Vorlauf und Trefferzeit: nie. */
  canCancel(kind: 'dodge' | 'light'): boolean {
    const phase = this.phase;
    if (phase === 'done') return true;
    if (phase !== 'recovery') return false;
    return this.recoveryProgress >= this.def.cancelInto[kind] - EPS;
  }

  update(dt: number): void {
    this.elapsed += dt;
  }

  /** Trefferzeit läuft: Hitbox ist aktiv. */
  get hitActive(): boolean {
    return this.phase === 'active';
  }

  /** Ob ein Ziel in diesem Angriff schon getroffen wurde. */
  wasHit(targetId: string): boolean {
    return this.hitTargets.has(targetId);
  }

  /** Markiert ein Ziel als getroffen. Liefert false, wenn es in diesem Angriff schon getroffen wurde. */
  markHit(targetId: string): boolean {
    if (this.hitTargets.has(targetId)) return false;
    this.hitTargets.add(targetId);
    return true;
  }
}
