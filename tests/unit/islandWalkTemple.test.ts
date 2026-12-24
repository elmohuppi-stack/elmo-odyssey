import { describe, it } from 'vitest';
import { walkPath } from '../helpers/islandWalker';

describe('Begehung Tempel', () => {
  it.each([4])('Weg %i ist hin und zurück ohne Sprung begehbar', (index) => walkPath(index), 20000);
});
