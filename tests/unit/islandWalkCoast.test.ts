import { describe, it } from 'vitest';
import { walkPath } from '../helpers/islandWalker';

describe('Begehung Küste', () => {
  it.each([0, 1])(
    'Weg %i ist hin und zurück ohne Sprung begehbar',
    (index) => walkPath(index),
    20000,
  );
});
