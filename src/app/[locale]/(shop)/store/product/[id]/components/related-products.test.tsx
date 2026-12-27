import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import { productService } from '@/features/products/service';
import type { LocalizedProduct } from '@/features/products/types';

import { RelatedProducts } from './related-products';

vi.mock('next-intl/server', () => ({
  getLocale: () => Promise.resolve('en'),
  getTranslations: () => Promise.resolve((key: string) => key),
}));
vi.mock('@/features/products/service', () => ({
  productService: { getActive: vi.fn() },
}));
vi.mock('@/components/product-card', () => ({
  ProductCard: ({ product }: { product: LocalizedProduct }) => (
    <article>{product.name}</article>
  ),
}));

const buildProduct = (
  name: string,
  values: Partial<LocalizedProduct> = {},
): LocalizedProduct => ({
  id: name,
  name,
  description: name,
  priceCents: 1_000,
  stock: 5,
  minStock: 1,
  isActive: true,
  imageUrl: null,
  categoryId: 'essences',
  category: null,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
  ...values,
});

const aspen = buildProduct('Aspen');

afterEach(cleanup);

test('RelatedProducts suggests four others of the category that can be bought', async () => {
  vi.mocked(productService.getActive).mockResolvedValue([
    aspen,
    buildProduct('Pyramid', { categoryId: 'geometry' }),
    buildProduct('Beech', { stock: 0 }),
    ...['Cherry', 'Elm', 'Gorse', 'Holly', 'Larch'].map((name) =>
      buildProduct(name),
    ),
  ]);
  render(await RelatedProducts({ product: aspen }));

  expect(
    screen.getAllByRole('article').map(({ textContent }) => textContent),
  ).toEqual(['Cherry', 'Elm', 'Gorse', 'Holly']);
});

test('RelatedProducts stays away when there is nothing to suggest', async () => {
  vi.mocked(productService.getActive).mockResolvedValue([aspen]);

  expect(await RelatedProducts({ product: aspen })).toBeNull();
});
