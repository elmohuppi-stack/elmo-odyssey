import type { Random } from '../core/Random';
import type { StealthConfig } from '../data/stealthData';
import type { NavPoint } from './NavGrid';
import type { Sight } from './Perception';

export type AwarenessState = 'patrol' | 'suspicious' | 'search' | 'return' | 'alert' | 'combat';

export interface AwarenessRules {
  readonly awareness: StealthConfig['awareness'];
  readonly decaySeconds: number;
  readonly waryFactor: number;
}

export interface Percept {
  readonly at: NavPoint;
  readonly sight: Sight;
  /** Wo der Spieler ist; nur gültig, wenn `sight.visible`. */
  readonly seenAt: NavPoint;
  /** Ort eines gehörten Geräuschs. */
  readonly heard: NavPoint | null;
}

/** Wachsamkeit einer Wache (STEALTH.md §3). Reine Logik. */
export class Awareness {
  private current: AwarenessState = 'patrol';
  private level = 0;
  private elapsed = 0;
  private idle = 0;
  private known: NavPoint;
  private wary = false;
  /** Suche: aktuelles Ziel, Zeit unterwegs, Umschauen und Zahl der Punkte. */
  private point: NavPoint | null = null;
  private travel = 0;
  private looking = 0;
  private visited = 0;
  private calls = false;

  constructor(
    private readonly rules: AwarenessRules,
    private readonly home: NavPoint,
    private readonly random: Random,
  ) {
    this.known = home;
  }

  get state(): AwarenessState {
    return this.current;
  }

  /** Erkennung 0 bis 1. */
  get meter(): number {
    return this.level;
  }

  /** Letzter Ort, an dem der Spieler wahrgenommen wurde. */
  get lastKnown(): NavPoint {
    return this.known;
  }

  /** Wohin die Wache beim Suchen oder Zurückgehen läuft. `null` = stehen. */
  get goal(): NavPoint | null {
    if (this.current === 'return') return this.home;
    return this.current === 'search' ? this.point : null;
  }

  /** Wahr genau einmal nach einem Ruf: Wachen in der Nähe sind zu alarmieren. */
  takeCall(): boolean {
    const call = this.calls;
    this.calls = false;
    return call;
  }

  /** Ein Ruf einer anderen Wache: sofort in den Kampf, ohne selbst zu rufen. */
  alarm(at: NavPoint): void {
    if (this.current === 'combat' || this.current === 'alert') return;
    this.known = at;
    this.enter('combat');
  }

  /** Die Wache wird getroffen. Ein Treffer während des Rufs unterbricht ihn. */
  struck(from: NavPoint): void {
    this.known = from;
    if (this.current === 'combat') return;
    this.enter(this.current === 'alert' ? 'combat' : 'alert');
  }

  update(dt: number, percept: Percept): void {
    const { sight, seenAt, heard, at } = percept;
    const rules = this.rules.awareness;
    this.elapsed += dt;
    if (sight.visible) {
      this.known = seenAt;
      const boost = this.wary ? this.rules.waryFactor : 1;
      this.level = Math.min(1, this.level + sight.rate * boost * dt);
    } else {
      this.level = Math.max(0, this.level - dt / this.rules.decaySeconds);
      if (heard) this.known = heard;
    }
    this.idle = sight.visible || heard ? 0 : this.idle + dt;

    switch (this.current) {
      case 'patrol':
      case 'return':
        if (heard) {
          this.level = Math.max(this.level, rules.suspicion);
          this.enter(this.current === 'patrol' ? 'suspicious' : 'search');
        } else if (sight.visible && this.level >= rules.suspicion) this.enter('suspicious');
        else if (this.current === 'return' && distance(at, this.home) <= rules.arriveRadius) {
          this.enter('patrol');
        }
        break;
      case 'suspicious':
        if (this.level >= 1) this.enter('alert');
        else if (heard && this.elapsed >= rules.reactSeconds) this.enter('search');
        else if (this.idle >= rules.calmSeconds) this.enter('patrol');
        break;
      case 'search':
        if (this.level >= 1) this.enter('alert');
        else if (this.idle >= rules.searchSeconds) this.enter('return');
        else this.search(dt, at, heard !== null || sight.visible);
        break;
      case 'alert':
        if (this.elapsed >= rules.alertSeconds) {
          this.calls = true;
          this.enter('combat');
        }
        break;
      case 'combat':
        this.level = 1;
        if (sight.visible) this.elapsed = 0;
        else if (this.elapsed >= rules.loseSeconds) this.enter('search');
        break;
    }
  }

  private enter(state: AwarenessState): void {
    this.current = state;
    this.elapsed = 0;
    this.idle = 0;
    if (state === 'alert' || state === 'combat') {
      this.level = 1;
      this.wary = true;
    }
    if (state === 'search') {
      this.level = Math.min(this.level, this.rules.awareness.suspicion);
      this.head(this.known);
      this.visited = 0;
    }
  }

  private head(point: NavPoint): void {
    this.point = point;
    this.travel = 0;
    this.looking = 0;
  }

  /** Zur letzten bekannten Stelle, dort umschauen, dann ein paar Punkte in der Nähe. */
  private search(dt: number, at: NavPoint, fresh: boolean): void {
    const rules = this.rules.awareness;
    if (fresh) {
      this.head(this.known);
      this.visited = 0;
      return;
    }
    if (this.point) {
      this.travel += dt;
      const there = distance(at, this.point) <= rules.arriveRadius;
      if (there || this.travel >= rules.travelSeconds) this.point = null;
      return;
    }
    this.looking += dt;
    if (this.looking < rules.lookSeconds || this.visited >= rules.searchPoints) return;
    this.visited += 1;
    const angle = this.random() * Math.PI * 2;
    const radius = rules.searchRadius * (0.5 + this.random() * 0.5);
    this.head({
      x: this.known.x + Math.cos(angle) * radius,
      z: this.known.z + Math.sin(angle) * radius,
    });
  }
}

function distance(a: NavPoint, b: NavPoint): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}
