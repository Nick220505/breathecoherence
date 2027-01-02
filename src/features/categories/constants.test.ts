import { expect, test } from 'vitest';

import {
  FLOWER_ESSENCE_SLUG,
  SACRED_GEOMETRY_SLUG,
  SLUGS_BY_DEFAULT_NAME,
} from './constants';

test('the two main categories get their own address from their name', () => {
  expect(Object.fromEntries(SLUGS_BY_DEFAULT_NAME)).toEqual({
    'Flower Essence': FLOWER_ESSENCE_SLUG,
    'Sacred Geometry': SACRED_GEOMETRY_SLUG,
  });
});

test.each([...SLUGS_BY_DEFAULT_NAME])(
  'the address of %s needs no special characters',
  (name, slug) => {
    expect(slug).toBe(name.toLowerCase().replaceAll(' ', '-'));
    expect(encodeURIComponent(slug)).toBe(slug);
  },
);
