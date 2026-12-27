import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import { productService } from '@/features/products/service';
import type { LocalizedProduct } from '@/features/products/types';

import { FeaturedProducts } from './featured-products';

vi.mock('next-intl/server', () => ({
  getLocale: () => Promise.resolve('en'),
  getTranslations: () => Promise.resolve((key: string) => key),
}));
vi.mock('@/i18n/navigation', () => ({
  Link: ({ children, ...props }: React.ComponentProps<'a'>) => (
    <a {...props}>{children}</a>
  ),
}));
vi.mock('@/features/products/service', () => ({
  productService: { getActiveCached: vi.fn() },
}));
vi.mock('@/components/product-card', () => ({
  ProductCard: ({
    product,
    hasLiveStock,
  }: {
    product: LocalizedProduct;
    hasLiveStock: boolean;
  }) => <article>{`${product.name}, live stock: ${hasLiveStock}`}</article>,
}));

const dates = {
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
};

const buildProduct = (name: string, slug: string | null): LocalizedProduct => ({
  ...dates,
  id: name,
  name,
  description: name,
  priceCents: 1_000,
  stock: 5,
  minStock: 1,
  isActive: true,
  imageUrl: null,
  categoryId: 'category',
  category: {
    ...dates,
    id: 'category',
    name: 'Category',
    defaultName: 'Category',
    description: '',
    slug,
  },
});

afterEach(cleanup);

test('FeaturedProducts shows two products of each main category', async () => {
  vi.mocked(productService.getActiveCached).mockResolvedValue([
    buildProduct('Aspen', 'flower-essence'),
    buildProduct('Candle', null),
    buildProduct('Pyramid', 'sacred-geometry'),
    buildProduct('Beech', 'flower-essence'),
    buildProduct('Elm', 'flower-essence'),
  ]);
  render(await FeaturedProducts());

  expect(
    screen.getAllByRole('article').map(({ textContent }) => textContent),
  ).toEqual([
    'Pyramid, live stock: false',
    'Aspen, live stock: false',
    'Beech, live stock: false',
  ]);
  expect(screen.getByRole('link', { name: 'viewAll' })).toHaveAttribute(
    'href',
    '/store',
  );
});

test('FeaturedProducts stays away while the store is empty', async () => {
  vi.mocked(productService.getActiveCached).mockResolvedValue([]);

  expect(await FeaturedProducts()).toBeNull();
});
