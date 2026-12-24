import type { Vec3 } from '../core/math';

export interface Place {
  readonly id: string;
  readonly name: string;
  readonly x: number;
  readonly z: number;
  readonly radius: number;
}

export interface Arrival {
  readonly name: string;
  /** Erster Besuch. */
  readonly first: boolean;
}

/**
 * Welche Orte der Spieler kennt (auf Karte und Kompass) und welche er besucht hat
 * (Ziel der Schnellreise). Der Spielstand merkt sich beides.
 */
export class Discovery {
  private readonly knownIds = new Set<string>();
  private readonly visitedIds = new Set<string>();
  private current: Place | null = null;

  constructor(
    readonly places: readonly Place[],
    private readonly leaveFactor: number,
  ) {}

  known(id: string): boolean {
    return this.knownIds.has(id);
  }

  visited(id: string): boolean {
    return this.visitedIds.has(id);
  }

  /** Stand für den Spielstand. */
  progress(): { known: string[]; visited: string[] } {
    return { known: [...this.knownIds], visited: [...this.visitedIds] };
  }

  restore(known: readonly string[], visited: readonly string[]): void {
    for (const id of known) this.knownIds.add(id);
    for (const id of visited) this.visitedIds.add(id);
  }

  /** Meldet das Betreten eines Orts einmal. Kurz hinter dem Rand gilt er noch als derselbe. */
  update(position: Vec3): Arrival | null {
    const within = (place: Place, factor: number): boolean =>
      Math.hypot(position.x - place.x, position.z - place.z) <= place.radius * factor;
    if (this.current && within(this.current, this.leaveFactor)) return null;
    this.current = this.places.find((place) => within(place, 1)) ?? null;
    if (!this.current) return null;
    const { id, name } = this.current;
    const first = !this.visitedIds.has(id);
    this.visitedIds.add(id);
    this.knownIds.add(id);
    return { name, first };
  }

  /** Aussichtspunkt: alle Orte werden bekannt. */
  revealAll(): void {
    for (const place of this.places) this.knownIds.add(place.id);
  }
}
