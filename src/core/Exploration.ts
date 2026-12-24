import { Flight } from '../camera/Flight';
import type { CameraPose } from '../camera/OrbitCamera';
import type { ExplorationConfig } from '../data/exploreData';
import { ExploreHud, type CompassMark } from '../ui/ExploreHud';
import { MapScreen, type MapSnapshot } from '../ui/MapScreen';
import { compassOffset, yawTowards } from '../world/bearing';
import { climbRoute, findClimb, type ClimbLink, type ClimbRoute } from '../world/Climbs';
import { Discovery, type Place } from '../world/Discovery';
import type { MapImage } from '../world/MapImage';
import type { SaveGame } from '../save/SaveStore';
import type { Vec3 } from './math';

export interface ExplorePlace extends Place {
  /** Standort der Fußsohlen nach einer Schnellreise. */
  readonly arrive: Vec3;
  readonly vista?: Vec3 | undefined;
}

/** Durchgang an einen anderen Ort; `at` und `to` sind Fußpositionen. */
export interface Portal {
  readonly at: Vec3;
  readonly to: Vec3;
  readonly label: string;
}

/** Alles, was ein Ort an Erkundung bietet. Stammt aus den Daten der Insel. */
export interface ExploreData {
  readonly config: ExplorationConfig;
  readonly places: readonly ExplorePlace[];
  readonly climbs: readonly ClimbLink[];
  readonly portals: readonly Portal[];
  readonly map: MapImage;
}

/** Was die Erkundung vom Spiel wissen und verlangen darf. */
export interface ExploreHost {
  readonly feet: () => Vec3;
  readonly facing: () => number;
  /** Abstand zum nächsten Gegner in Metern, ohne Gegner unendlich. */
  readonly enemyDistance: () => number;
  readonly travel: (feet: Vec3) => void;
  /** Ob die Figur frei steht: nicht kletternd, nicht schwimmend, am Boden. */
  readonly free: () => boolean;
  readonly climb: (route: ClimbRoute, speed: number) => void;
  /** Figur und Kamera in eine Richtung stellen. */
  readonly turn: (yaw: number) => void;
  /** Spiel anhalten, solange Karte oder Kamerafahrt offen sind. */
  readonly hold: (held: boolean) => void;
}

const CARDINALS = [
  ['N', 0],
  ['W', Math.PI / 2],
  ['S', Math.PI],
  ['O', -Math.PI / 2],
] as const;

/** Verbindet Entdecken, Kompass, Karte, Kamerafahrt und Klettern (WORLD_KIT.md §9). */
export class Exploration {
  private readonly discovery: Discovery;
  private readonly hud: ExploreHud;
  private readonly map: MapScreen;
  private flight: Flight | null = null;
  private banner = { title: '', subtitle: '', seconds: 0 };

  constructor(
    private readonly data: ExploreData,
    parent: HTMLElement,
    private readonly host: ExploreHost,
  ) {
    this.discovery = new Discovery(data.places, data.config.leaveFactor);
    this.hud = new ExploreHud(parent);
    this.map = new MapScreen(parent, data.map);
    this.map.onClose = () => {
      this.closeMap();
    };
    this.map.onTravel = (id) => {
      this.travel(id);
    };
  }

  /** Was in den Spielstand gehört, oder `null`, wenn die Figur gerade nicht frei steht. */
  progress(): Omit<SaveGame, 'version' | 'savedAt'> | null {
    if (this.flight || !this.host.free()) return null;
    return { feet: this.host.feet(), facing: this.host.facing(), ...this.discovery.progress() };
  }

  restore(save: SaveGame): void {
    this.discovery.restore(save.known, save.visited);
    this.host.travel(save.feet);
    this.host.turn(save.facing);
  }

  get mapOpen(): boolean {
    return this.map.isOpen;
  }

  get flying(): boolean {
    return this.flight !== null;
  }

  /** Pro Bild: Ortsname, Kompass und Hinweis. `viewYaw` ist die Blickrichtung der Kamera. */
  update(seconds: number, viewYaw: number): void {
    const feet = this.host.feet();
    const arrival = this.discovery.update(feet);
    if (arrival) this.announce(arrival.name, arrival.first ? 'Ort entdeckt' : '');
    this.banner.seconds = Math.max(0, this.banner.seconds - seconds);
    this.hud.setBanner(this.banner.seconds > 0 ? this.banner.title : null, this.banner.subtitle);
    this.hud.setCompass(this.compass(feet, this.flight?.yaw ?? viewYaw));
    this.hud.setHint(this.map.isOpen ? null : this.hint(feet));
  }

  /** Klettert los, wenn eine Kante vor der Figur liegt. */
  tryClimb(): boolean {
    const link = this.climbInReach();
    if (!link) return false;
    const { standoff, speed } = this.data.config.climb;
    this.host.climb(climbRoute(link, standoff), speed);
    return true;
  }

  private climbInReach(): ClimbLink | null {
    if (!this.host.free()) return null;
    const { climb } = this.data.config;
    return findClimb(this.data.climbs, this.host.feet(), this.host.facing(), climb);
  }

  /** Taste „Benutzen“. */
  interact(viewYaw: number): void {
    if (this.flight) {
      this.stopFlight();
      return;
    }
    const portal = this.portalNear(this.host.feet());
    if (portal) {
      this.hud.flash();
      this.host.travel(portal.to);
      return;
    }
    const vista = this.vistaNear(this.host.feet());
    if (!vista) return;
    this.flight = new Flight(vista, viewYaw, this.data.config.flight);
    this.host.hold(true);
  }

  /** Kamera während der Fahrt, sonst null. */
  flightPose(seconds: number): CameraPose | null {
    if (!this.flight) return null;
    const pose = this.flight.advance(seconds);
    if (this.flight.done) this.stopFlight();
    return pose;
  }

  stopFlight(): void {
    if (!this.flight) return;
    this.flight = null;
    this.discovery.revealAll();
    this.announce('Die Küste liegt vor dir', 'Alle Orte stehen auf Karte und Kompass');
    this.host.hold(false);
  }

  toggleMap(): void {
    if (this.map.isOpen) {
      this.closeMap();
      return;
    }
    if (this.flight) return;
    // Zum Anklicken braucht es den Mauszeiger.
    document.exitPointerLock();
    this.host.hold(true);
    this.map.show(this.snapshot());
  }

  closeMap(): void {
    if (!this.map.isOpen) return;
    this.map.hide();
    this.host.hold(false);
  }

  dispose(): void {
    this.hud.dispose();
    this.map.dispose();
  }

  private travel(id: string): void {
    const place = this.data.places.find((p) => p.id === id);
    if (!place || !this.discovery.visited(id) || this.blocked()) return;
    this.closeMap();
    this.host.travel(place.arrive);
  }

  private blocked(): boolean {
    return this.host.enemyDistance() < this.data.config.travelBlockedRadius;
  }

  private announce(title: string, subtitle: string): void {
    this.banner = { title, subtitle, seconds: this.data.config.bannerSeconds };
  }

  private portalNear(feet: Vec3): Portal | null {
    const radius = this.data.config.interactRadius;
    if (!this.host.free()) return null;
    return (
      this.data.portals.find(
        ({ at }) =>
          Math.abs(feet.y - at.y) <= radius && Math.hypot(feet.x - at.x, feet.z - at.z) <= radius,
      ) ?? null
    );
  }

  private vistaNear(feet: Vec3): Vec3 | null {
    if (!this.host.free()) return null;
    const radius = this.data.config.interactRadius;
    for (const { vista } of this.data.places) {
      if (!vista || Math.abs(feet.y - vista.y) > radius) continue;
      if (Math.hypot(feet.x - vista.x, feet.z - vista.z) <= radius) return vista;
    }
    return null;
  }

  private hint(feet: Vec3): string | null {
    if (this.flight) return 'X: Fahrt beenden';
    const portal = this.portalNear(feet);
    if (portal) return `X: ${portal.label}`;
    if (this.vistaNear(feet)) return 'X: Umschauen';
    return this.climbInReach() ? 'Leertaste: Klettern' : null;
  }

  private compass(feet: Vec3, viewYaw: number): CompassMark[] {
    const fov = (this.data.config.compass.fovDeg * Math.PI) / 180;
    const marks: CompassMark[] = [];
    const add = (yaw: number, label: string, cardinal: boolean): void => {
      const offset = compassOffset(viewYaw, yaw, fov);
      if (offset !== null) marks.push({ offset, label, cardinal });
    };
    for (const [label, yaw] of CARDINALS) add(yaw, label, true);
    for (const place of this.data.places) {
      const distance = Math.hypot(place.x - feet.x, place.z - feet.z);
      if (!this.discovery.known(place.id) || distance <= place.radius) continue;
      add(yawTowards(feet, place), `◆ ${String(Math.round(distance))} m`, false);
    }
    return marks;
  }

  private snapshot(): MapSnapshot {
    const { half } = this.data.map;
    const u = (value: number): number => (value + half) / (2 * half);
    const feet = this.host.feet();
    return {
      player: { u: u(feet.x), v: u(feet.z), yaw: this.host.facing() },
      markers: this.data.places.map((p) => ({
        id: p.id,
        name: p.name,
        u: u(p.x),
        v: u(p.z),
        known: this.discovery.known(p.id),
        visited: this.discovery.visited(p.id),
      })),
      blocked: this.blocked() ? 'Gegner in der Nähe: Schnellreise ist gerade nicht möglich.' : null,
    };
  }
}
