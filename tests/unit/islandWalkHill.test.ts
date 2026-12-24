import { describe, it } from 'vitest';
import { walkPath } from '../helpers/islandWalker';

describe('Begehung Aussichtshügel', () => {
  it.each([3])('Weg %i ist hin und zurück ohne Sprung begehbar', (index) => walkPath(index), 20000);
});
