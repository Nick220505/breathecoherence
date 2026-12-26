import { expect, test } from 'vitest';

import { cn } from './utils';

test('joins classes and leaves out the ones that do not apply', () => {
  expect(cn('flex', false, undefined, ['gap-2', { hidden: false }])).toBe(
    'flex gap-2',
  );
});

test('the last class wins when two of them set the same style', () => {
  expect(cn('px-2 text-sm', 'px-4')).toBe('text-sm px-4');
  expect(cn('size-4 hover:underline', { 'size-6': true })).toBe(
    'hover:underline size-6',
  );
});
