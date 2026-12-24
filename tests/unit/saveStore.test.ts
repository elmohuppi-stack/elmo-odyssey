import { describe, expect, it } from 'vitest';
import { loadSave, writeSave, type SaveGame } from '../../src/save/SaveStore';

function memory(): Storage {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  } as Storage;
}

const SAVE: SaveGame = {
  version: 1,
  savedAt: '2026-12-24T12:00:00.000Z',
  feet: { x: 1, y: 2, z: 3 },
  facing: 0.5,
  known: ['strand'],
  visited: ['strand'],
};

describe('SaveStore', () => {
  it('liest den geschriebenen Stand', () => {
    const storage = memory();
    writeSave(storage, SAVE);
    expect(loadSave(storage)).toEqual(SAVE);
  });

  it('meldet ohne oder mit kaputtem Eintrag keinen Stand', () => {
    const storage = memory();
    expect(loadSave(storage)).toBeNull();
    storage.setItem('pelagos.save', '{kaputt');
    expect(loadSave(storage)).toBeNull();
    storage.setItem('pelagos.save', JSON.stringify({ ...SAVE, version: 2 }));
    expect(loadSave(storage)).toBeNull();
    expect(loadSave(null)).toBeNull();
  });
});
