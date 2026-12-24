import { SOUND_GROUPS, type SoundGroup } from '../data/audioData';

/** Ein Schalter je Klanggruppe, einer für Wind und Meer und einer für die Musik. */
export type SoundKey = SoundGroup | 'ambient' | 'music';
export type SoundSettings = Readonly<Record<SoundKey, boolean>>;

export const SOUND_KEYS: readonly SoundKey[] = [...SOUND_GROUPS, 'ambient', 'music'];
export const STORAGE_KEY = 'pelagos.sound';

/** Standard: alle Klänge an, die Musik aus. */
export const DEFAULT_SETTINGS: SoundSettings = {
  swing: true,
  dodge: true,
  impact: true,
  guard: true,
  fall: true,
  ambient: true,
  music: false,
};

/** Liest die Schalter. Fehlt etwas oder ist es kaputt, gilt der Standard. */
export function parseSoundSettings(raw: string | null): SoundSettings {
  if (raw === null) return DEFAULT_SETTINGS;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return DEFAULT_SETTINGS;
  }
  if (typeof data !== 'object' || data === null) return DEFAULT_SETTINGS;
  const record = data as Record<string, unknown>;
  const result: Partial<Record<SoundKey, boolean>> = {};
  for (const key of SOUND_KEYS) {
    const value = record[key];
    result[key] = typeof value === 'boolean' ? value : DEFAULT_SETTINGS[key];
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
  if (!storage) return DEFAULT_SETTINGS;
  try {
    return parseSoundSettings(storage.getItem(STORAGE_KEY));
  } catch {
    return DEFAULT_SETTINGS;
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
