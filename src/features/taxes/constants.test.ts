import { expect, test } from 'vitest';

import {
  FLORIDA_TAX_BASIS_POINTS,
  STORE_COUNTY_TAX_BASIS_POINTS,
} from './constants';

test('a purchase picked up in the store pays 7.5%', () => {
  expect((FLORIDA_TAX_BASIS_POINTS + STORE_COUNTY_TAX_BASIS_POINTS) / 100).toBe(
    7.5,
  );
});
