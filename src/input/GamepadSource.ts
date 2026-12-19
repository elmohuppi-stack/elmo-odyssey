import type { PadState } from './ActionMap';

/** Liest den ersten verbundenen Gamepad über die Gamepad-API aus. */
export class GamepadSource {
  read(): PadState | null {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return null;
    }
    for (const pad of navigator.getGamepads()) {
      if (!pad?.connected) continue;
      return {
        buttons: pad.buttons.map((button) => button.pressed),
        axes: [...pad.axes],
      };
    }
    return null;
  }
}
