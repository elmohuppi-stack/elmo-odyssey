import { describe, expect, it } from 'vitest';
import { storeChoice, takeChoice } from '../../src/save/pendingChoice';

function memory(): Storage {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  } as Storage;
}

describe('pendingChoice', () => {
  it('liefert die Wahl genau einmal', () => {
    const storage = memory();
    storeChoice(storage, { kind: 'place', id: 'dock' });
    expect(takeChoice(storage)).toEqual({ kind: 'place', id: 'dock' });
    expect(takeChoice(storage)).toBeNull();
  });

  it('verwirft Unlesbares', () => {
    const storage = memory();
    storage.setItem('pelagos.choice', '{kaputt');
    expect(takeChoice(storage)).toBeNull();
    expect(takeChoice(null)).toBeNull();
  });
});
