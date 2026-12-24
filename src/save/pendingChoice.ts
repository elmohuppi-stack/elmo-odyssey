/** Wahl im Menü, die ein Neuladen übersteht: neuer Ort oder Übung. Sie gilt genau einmal. */
export interface Choice {
  readonly kind: 'place' | 'training';
  readonly id: string;
}

const KEY = 'pelagos.choice';

export function storeChoice(storage: Storage | null, choice: Choice): void {
  storage?.setItem(KEY, JSON.stringify(choice));
}

export function takeChoice(storage: Storage | null): Choice | null {
  const text = storage?.getItem(KEY);
  if (!text) return null;
  storage?.removeItem(KEY);
  try {
    const value = JSON.parse(text) as Partial<Choice>;
    const known = value.kind === 'place' || value.kind === 'training';
    return known && typeof value.id === 'string' ? (value as Choice) : null;
  } catch {
    return null;
  }
}
