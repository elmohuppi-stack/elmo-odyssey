import { describe, it } from 'vitest';
import { walkPath } from '../helpers/islandWalker';

describe('Begehung Hof und Steg', () => {
  it.each([2, 5])(
    'Weg %i ist hin und zurück ohne Sprung begehbar',
    (index) => walkPath(index),
    20000,
  );
});
