import type { Binding, ControlsConfig } from '../data/schemas';

export interface PadState {
  readonly buttons: readonly boolean[];
  readonly axes: readonly number[];
}

/** Roheingaben eines Frames. Kein DOM-Bezug, damit die Zuordnung testbar bleibt. */
export interface RawInput {
  readonly keys: ReadonlySet<string>;
  readonly mouseButtons: ReadonlySet<number>;
  readonly pad: PadState | null;
}

export const EMPTY_INPUT: RawInput = {
  keys: new Set(),
  mouseButtons: new Set(),
  pad: null,
};

/** Ordnet Aktionen (aus `controls.json`) ihre Eingaben zu und liefert Werte von 0 bis 1. */
export class ActionMap {
  private readonly actionBindings: ReadonlyMap<string, readonly Binding[]>;

  constructor(private readonly config: ControlsConfig) {
    this.actionBindings = new Map(Object.entries(config.actions));
  }

  actionNames(): string[] {
    return [...this.actionBindings.keys()];
  }

  /** Alle Tastencodes, die an eine Aktion gebunden sind (z. B. für preventDefault). */
  boundKeyCodes(): Set<string> {
    const codes = new Set<string>();
    for (const bindings of this.actionBindings.values()) {
      for (const binding of bindings) {
        if (binding.type === 'key') codes.add(binding.code);
      }
    }
    return codes;
  }

  /** Höchster Wert aller Bindungen der Aktion, 0 wenn nichts gedrückt ist. */
  value(action: string, input: RawInput): number {
    const bindings = this.actionBindings.get(action);
    if (!bindings) throw new Error(`Unbekannte Aktion: ${action}`);
    let best = 0;
    for (const binding of bindings) {
      best = Math.max(best, this.bindingValue(binding, input));
    }
    return best;
  }

  private bindingValue(binding: Binding, input: RawInput): number {
    switch (binding.type) {
      case 'key':
        return input.keys.has(binding.code) ? 1 : 0;
      case 'mouse':
        return input.mouseButtons.has(binding.button) ? 1 : 0;
      case 'pad':
        return input.pad?.buttons[binding.button] ? 1 : 0;
      case 'padAxis': {
        const raw = (input.pad?.axes[binding.axis] ?? 0) * binding.sign;
        return applyDeadzone(raw, this.config.deadzone);
      }
    }
  }
}

/** Skaliert einen Achsenwert so, dass alles unterhalb der Totzone 0 ist und 1 bei Vollausschlag. */
export function applyDeadzone(raw: number, deadzone: number): number {
  const magnitude = Math.abs(raw);
  if (magnitude <= deadzone) return 0;
  if (deadzone >= 1) return 0;
  const scaled = (magnitude - deadzone) / (1 - deadzone);
  return Math.min(scaled, 1);
}
