import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import type { LocalizedCategory } from '@/features/categories/types';
import type { LocalizedProduct } from '@/features/products/types';

import { StoreCatalog } from './store-catalog';

const { categories, products } = vi.hoisted(() => {
  const dates = { createdAt: new Date(), updatedAt: new Date() };
  const categories: LocalizedCategory[] = [
    {
      id: 'category-1',
      name: 'Esencias de la casa',
      defaultName: 'House Essences',
      description: '',
      slug: 'flower-essence',
      ...dates,
    },
    {
      id: 'category-2',
      name: 'Velas',
      defaultName: 'Candles',
      description: '',
      slug: null,
      ...dates,
    },
  ];
  const products = categories.map((category, index): LocalizedProduct => ({
    id: `product-${index + 1}`,
    name: `Product ${index + 1}`,
    description: '',
    priceCents: 1_000,
    stock: 10,
    minStock: 5,
    isActive: true,
    imageUrl: null,
    categoryId: category.id,
    category,
    ...dates,
  }));
  return { categories, products };
});

vi.mock('next-intl/server', () => ({ getLocale: async () => 'es' }));
vi.mock('@/features/categories/service', () => ({
  categoryService: { getAllCached: async () => categories },
}));
vi.mock('@/features/products/service', () => ({
  productService: { getActive: async () => products },
}));
vi.mock('./store-header', () => ({ StoreHeader: () => null }));
vi.mock('./store-content', () => ({
  StoreContent: ({ products }: { products: LocalizedProduct[] }) => (
    <p>{products.map(({ name }) => name).join(',')}</p>
  ),
}));

afterEach(() => {
  cleanup();
});

describe('StoreCatalog', () => {
  test.each([
    ['flower-essence', 'Product 1'],
    ['Velas', 'Product 2'],
    ['Candles', 'Product 2'],
    [undefined, 'Product 1,Product 2'],
  ])('with the category %s shows %s', async (category, expectedProducts) => {
    render(await StoreCatalog({ searchParams: Promise.resolve({ category }) }));

    expect(screen.getByText(expectedProducts)).toBeInTheDocument();
  });
});
