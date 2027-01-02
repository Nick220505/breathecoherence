import { describe, expect, test } from 'vitest';

import { getPageRange, pageNumberSchema } from './pagination';

describe('pageNumberSchema', () => {
  test.each([
    ['3', 3],
    [undefined, 1],
    ['0', 1],
    ['-2', 1],
    ['1.5', 1],
    ['last', 1],
    [['2', '3'], 1],
  ])('reads %j as page %i', (value, page) => {
    expect(pageNumberSchema.parse(value)).toBe(page);
  });
});

describe('getPageRange', () => {
  test.each([
    { itemCount: 0, requestedPage: 1, page: 1, pageCount: 1, offset: 0 },
    { itemCount: 50, requestedPage: 1, page: 1, pageCount: 1, offset: 0 },
    { itemCount: 51, requestedPage: 2, page: 2, pageCount: 2, offset: 50 },
    { itemCount: 51, requestedPage: 9, page: 2, pageCount: 2, offset: 50 },
  ])(
    'page $requestedPage of $itemCount items',
    ({ itemCount, requestedPage, ...range }) => {
      expect(getPageRange(itemCount, requestedPage)).toEqual({
        ...range,
        limit: 50,
      });
    },
  );
});
