import { describe, expect, test } from 'vitest';

import { getProductImage } from './product-image';

const buildCategory = (slug: string | null) => ({
  id: 'category-1',
  name: 'Any name',
  description: 'Any description',
  slug,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
});

describe('getProductImage', () => {
  test('uses the photo of the product when it has one', () => {
    expect(
      getProductImage({
        id: 'product-1',
        imageBase64: 'data:image/png;base64,AAAA',
        category: buildCategory('flower-essence'),
      }),
    ).toBe('data:image/png;base64,AAAA');
  });

  test.each([
    ['sacred-geometry', '/products/sacred-geometry.svg#product-1'],
    ['flower-essence', '/products/flower-essence.svg'],
    [null, '/products/default.svg'],
  ])('with the category slug %s uses %s', (slug, expectedImage) => {
    expect(
      getProductImage({
        id: 'product-1',
        imageBase64: '',
        category: buildCategory(slug),
      }),
    ).toBe(expectedImage);
  });
});
