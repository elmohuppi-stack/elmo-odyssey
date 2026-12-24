import { describe, expect, it } from 'vitest';
import { loadAudio } from '../../src/data/audioData';
import {
  DEFAULT_SETTINGS,
  STORAGE_KEY,
  loadSoundSettings,
  parseSoundSettings,
  saveSoundSettings,
  withSetting,
} from '../../src/audio/AudioSettings';

/** Speicher im Speicher, wie `localStorage` auf Schlüssel und Text. */
function fakeStorage(initial: Record<string, string> = {}): Storage {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
  } as unknown as Storage;
}

describe('Ton-Einstellungen', () => {
  it('sind ohne Eintrag: Klänge an, Musik aus', () => {
    expect(loadSoundSettings(fakeStorage())).toEqual(DEFAULT_SETTINGS);
    expect(parseSoundSettings('kaputt{')).toEqual(DEFAULT_SETTINGS);
    expect(parseSoundSettings('42')).toEqual(DEFAULT_SETTINGS);
  });

  it('übernehmen einzelne Schalter aus dem Speicher, fehlende bleiben an', () => {
    const storage = fakeStorage({ [STORAGE_KEY]: JSON.stringify({ swing: false }) });
    const settings = loadSoundSettings(storage);
    expect(settings.music).toBe(false);
    expect(settings.swing).toBe(false);
    expect(settings.impact).toBe(true);
    expect(parseSoundSettings(JSON.stringify({ music: true })).music).toBe(true);
  });

  it('werden gespeichert und wieder gelesen', () => {
    const storage = fakeStorage();
    const off = withSetting(DEFAULT_SETTINGS, 'guard', false);
    saveSoundSettings(off, storage);
    expect(loadSoundSettings(storage)).toEqual(off);
  });

  it('ohne Speicher gelten sie nur für die Sitzung', () => {
    expect(loadSoundSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(() => {
      saveSoundSettings(DEFAULT_SETTINGS, null);
    }).not.toThrow();
  });
});

describe('Ton-Daten', () => {
  it('laden und jeder Klang gehört zu einer Gruppe, die im Menü steht', () => {
    const audio = loadAudio();
    const groups = new Set(Object.values(audio.cues).map((cue) => cue.group));
    expect([...groups].sort()).toEqual(['dodge', 'fall', 'guard', 'impact', 'swing']);
    expect(audio.music.lead.length).toBe(audio.music.bass.length);
  });
});
