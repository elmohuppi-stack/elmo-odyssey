import { ActionMap, type RawInput } from './ActionMap';
import { GamepadSource } from './GamepadSource';

/**
 * Sammelt Tastatur-, Maus- und Gamepad-Eingaben und wertet die Aktionen einmal pro Frame aus.
 * Aufruf: `attach()` beim Start, `poll()` am Frame-Anfang, Abfragen über `value`/`pressed`.
 *
 * Kurze Tastendrücke, die zwischen zwei Frames beginnen und enden, gehen nicht verloren:
 * sie zählen für den nächsten `poll()` als gedrückt ("Tap").
 */
export class InputManager {
  private readonly heldKeys = new Set<string>();
  private readonly tappedKeys = new Set<string>();
  private readonly heldMouseButtons = new Set<number>();
  private readonly tappedMouseButtons = new Set<number>();
  private mouseDeltaX = 0;
  private mouseDeltaY = 0;
  private readonly gamepad = new GamepadSource();

  private current = new Map<string, number>();
  private previous = new Map<string, number>();
  private mouseDelta = { x: 0, y: 0 };

  private readonly detachFns: Array<() => void> = [];

  constructor(
    private readonly actions: ActionMap,
    private readonly target: HTMLElement,
    private readonly win: Window = window,
  ) {}

  attach(): void {
    const boundKeys = this.actions.boundKeyCodes();

    const onKeyDown = (event: KeyboardEvent): void => {
      if (!event.repeat) this.tappedKeys.add(event.code);
      this.heldKeys.add(event.code);
      if (boundKeys.has(event.code)) event.preventDefault();
    };
    const onKeyUp = (event: KeyboardEvent): void => {
      this.heldKeys.delete(event.code);
    };
    const onMouseDown = (event: MouseEvent): void => {
      this.tappedMouseButtons.add(event.button);
      this.heldMouseButtons.add(event.button);
      if (!this.isPointerLocked()) {
        // Der Browser lehnt die Sperre bei nicht vertrauenswürdigen Klicks ab (z. B. Tests). Das ist kein Fehler des Spiels.
        const locked: unknown = this.target.requestPointerLock();
        if (locked instanceof Promise) locked.catch(() => undefined);
      }
    };
    const onMouseUp = (event: MouseEvent): void => {
      this.heldMouseButtons.delete(event.button);
    };
    const onMouseMove = (event: MouseEvent): void => {
      if (!this.isPointerLocked()) return;
      this.mouseDeltaX += event.movementX;
      this.mouseDeltaY += event.movementY;
    };
    // Rechtsklick ist eine Spielaktion (schwerer Angriff), kein Kontextmenü.
    const onContextMenu = (event: Event): void => {
      event.preventDefault();
    };
    const onBlur = (): void => {
      this.heldKeys.clear();
      this.heldMouseButtons.clear();
    };

    this.win.addEventListener('keydown', onKeyDown);
    this.win.addEventListener('keyup', onKeyUp);
    this.win.addEventListener('blur', onBlur);
    this.target.addEventListener('mousedown', onMouseDown);
    this.target.addEventListener('contextmenu', onContextMenu);
    this.win.addEventListener('mouseup', onMouseUp);
    this.win.addEventListener('mousemove', onMouseMove);

    this.detachFns.push(
      () => {
        this.win.removeEventListener('keydown', onKeyDown);
      },
      () => {
        this.win.removeEventListener('keyup', onKeyUp);
      },
      () => {
        this.win.removeEventListener('blur', onBlur);
      },
      () => {
        this.target.removeEventListener('mousedown', onMouseDown);
      },
      () => {
        this.target.removeEventListener('contextmenu', onContextMenu);
      },
      () => {
        this.win.removeEventListener('mouseup', onMouseUp);
      },
      () => {
        this.win.removeEventListener('mousemove', onMouseMove);
      },
    );
  }

  detach(): void {
    for (const fn of this.detachFns.splice(0)) fn();
  }

  /** Wertet alle Aktionen für diesen Frame aus. Muss genau einmal pro Frame laufen. */
  poll(): void {
    const raw: RawInput = {
      keys: new Set([...this.heldKeys, ...this.tappedKeys]),
      mouseButtons: new Set([...this.heldMouseButtons, ...this.tappedMouseButtons]),
      pad: this.gamepad.read(),
    };
    this.tappedKeys.clear();
    this.tappedMouseButtons.clear();

    const next = new Map<string, number>();
    for (const name of this.actions.actionNames()) {
      next.set(name, this.actions.value(name, raw));
    }
    this.previous = this.current;
    this.current = next;

    this.mouseDelta = { x: this.mouseDeltaX, y: this.mouseDeltaY };
    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;
  }

  value(action: string): number {
    return this.current.get(action) ?? 0;
  }

  isDown(action: string, threshold = 0.5): boolean {
    return this.value(action) >= threshold;
  }

  /** True nur in dem Frame, in dem die Aktion von „aus" auf „an" wechselt. */
  pressed(action: string, threshold = 0.5): boolean {
    const now = this.value(action) >= threshold;
    const before = (this.previous.get(action) ?? 0) >= threshold;
    return now && !before;
  }

  /** Mausbewegung seit dem letzten `poll()` (nur bei gesperrtem Mauszeiger). */
  get pointerDelta(): { readonly x: number; readonly y: number } {
    return this.mouseDelta;
  }

  private isPointerLocked(): boolean {
    return typeof document !== 'undefined' && document.pointerLockElement === this.target;
  }
}
