import { SOUND_GROUPS, type SoundGroup } from '../data/audioData';

/** Ein Schalter je Klanggruppe und einer für die Musik. */
export type SoundKey = SoundGroup | 'music';
export type SoundSettings = Readonly<Record<SoundKey, boolean>>;

export const SOUND_KEYS: readonly SoundKey[] = [...SOUND_GROUPS, 'music'];
export const STORAGE_KEY = 'pelagos.sound';

export const ALL_ON: SoundSettings = {
  swing: true,
  dodge: true,
  impact: true,
  guard: true,
  fall: true,
  music: true,
};

/** Liest die Schalter. Fehlt etwas oder ist es kaputt, bleibt es an. */
export function parseSoundSettings(raw: string | null): SoundSettings {
  if (raw === null) return ALL_ON;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return ALL_ON;
  }
  if (typeof data !== 'object' || data === null) return ALL_ON;
  const record = data as Record<string, unknown>;
  const result: Partial<Record<SoundKey, boolean>> = {};
  for (const key of SOUND_KEYS) {
    result[key] = record[key] !== false;
  }
  return result as SoundSettings;
}

export function withSetting(settings: SoundSettings, key: SoundKey, on: boolean): SoundSettings {
  return { ...settings, [key]: on };
}

/** Der Browser-Speicher, oder `null`, wenn er nicht verfügbar ist (z. B. in Tests). */
export function browserStorage(): Storage | null {
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

export function loadSoundSettings(storage: Storage | null = browserStorage()): SoundSettings {
  if (!storage) return ALL_ON;
  try {
    return parseSoundSettings(storage.getItem(STORAGE_KEY));
  } catch {
    return ALL_ON;
  }
}

export function saveSoundSettings(
  settings: SoundSettings,
  storage: Storage | null = browserStorage(),
): void {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Speicher voll oder gesperrt: die Einstellung gilt nur bis zum Neuladen.
  }
}
