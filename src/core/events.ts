/** Befehle aus der Debug-UI an das Spiel. Die UI verändert nie Spielobjekte direkt. */
export type DebugCommand =
  | { type: 'setPaused'; paused: boolean }
  | { type: 'step' }
  | { type: 'setTimeScale'; scale: number }
  | { type: 'resetPlayer' }
  | { type: 'setPhysicsDebug'; visible: boolean }
  | { type: 'setAiDebug'; visible: boolean }
  | { type: 'previewClip'; clip: string | null; speed: number };

export interface SimState {
  paused: boolean;
  timeScale: number;
}

/** Ereignisse im Spiel. UI abonniert, sendet Befehle über `debug:command`. */
export interface GameEvents {
  'sim:state': SimState;
  'debug:command': DebugCommand;
}
