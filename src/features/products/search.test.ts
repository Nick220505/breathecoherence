import { describe, expect, test } from 'vitest';

import { matchesSearch } from './search';

const product = {
  name: 'Álamo Temblón',
  description: 'For fears without a known cause',
};

describe('matchesSearch', () => {
  test.each(['alamo', 'TEMBLÓN', '  fears ', ''])('finds "%s"', (search) => {
    expect(matchesSearch(product, search)).toBe(true);
  });

  test('leaves out a product without the text', () => {
    expect(matchesSearch(product, 'pyramid')).toBe(false);
  });
});
