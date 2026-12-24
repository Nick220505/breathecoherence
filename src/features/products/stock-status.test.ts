import { describe, expect, test } from 'vitest';

import { getStockStatus } from './stock-status';

describe('getStockStatus', () => {
  test.each([
    [0, 5, 'OUT_OF_STOCK'],
    [0, 0, 'OUT_OF_STOCK'],
    [1, 5, 'LOW_STOCK'],
    [5, 5, 'LOW_STOCK'],
    [6, 5, 'IN_STOCK'],
    [1, 0, 'IN_STOCK'],
    [20, 40, 'LOW_STOCK'],
  ])('with %i units and a minimum of %i is %s', (stock, minStock, status) => {
    expect(getStockStatus({ stock, minStock })).toBe(status);
  });
});
