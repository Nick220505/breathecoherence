import { describe, expect, test } from 'vitest';

import {
  findRequestedCategory,
  getCategoryHref,
  getCategoryKey,
} from './category-link';
import type { LocalizedCategory } from './types';

const buildCategory = (
  overrides: Partial<LocalizedCategory> = {},
): LocalizedCategory => ({
  id: 'category-1',
  name: 'Geometría Sagrada',
  defaultName: 'Sacred Geometry',
  description: 'Figuras de resina.',
  slug: 'sacred-geometry',
  createdAt: new Date('2026-01-01'),
  updatedAt: new Date('2026-01-01'),
  ...overrides,
});

describe('category links', () => {
  test('uses the search parameter of each language', () => {
    expect(getCategoryHref('en', 'sacred-geometry').query).toEqual({
      category: 'sacred-geometry',
    });
    expect(getCategoryHref('es', 'sacred-geometry').query).toEqual({
      categoria: 'sacred-geometry',
    });
  });

  test('uses the original name when the category has no slug', () => {
    expect(getCategoryKey(buildCategory())).toBe('sacred-geometry');
    expect(getCategoryKey(buildCategory({ slug: null }))).toBe(
      'Sacred Geometry',
    );
  });

  test.each([
    { category: 'sacred-geometry' },
    { categoria: 'geometría sagrada' },
    { category: 'Sacred Geometry' },
    { category: ['sacred-geometry', 'flower-essence'] },
  ])('finds the category asked for with %o', (searchParams) => {
    const category = buildCategory();

    expect(findRequestedCategory([category], searchParams)).toBe(category);
  });

  test.each([{}, { category: 'unknown' }, { category: [] }])(
    'finds nothing with %o',
    (searchParams) => {
      expect(
        findRequestedCategory([buildCategory({ slug: null })], searchParams),
      ).toBeUndefined();
    },
  );
});
