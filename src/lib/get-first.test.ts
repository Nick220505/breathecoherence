import { expect, test } from 'vitest';

import { getFirst } from './get-first';

test('answers the first item, also when it is empty text or zero', () => {
  expect(getFirst(['a', 'b'])).toBe('a');
  expect(getFirst([0, 1])).toBe(0);
  expect(getFirst(['', 'b'])).toBe('');
});

test('fails when there are no items', () => {
  expect(() => getFirst([])).toThrow('The list has no items');
});
