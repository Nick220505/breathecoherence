import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { productService } from '@/features/products/service';
import type { LocalizedProduct } from '@/features/products/types';

import { LivePrice } from './live-price';

const { mockNotFound } = vi.hoisted(() => ({
  mockNotFound: vi.fn(() => {
    throw new Error('not found');
  }),
}));

vi.mock('next/navigation', () => ({ notFound: mockNotFound }));
vi.mock('next-intl/server', () => ({ getLocale: () => Promise.resolve('en') }));
vi.mock('@/features/products/service', () => ({
  productService: { getActive: vi.fn() },
}));
vi.mock('@/components/stock-status-badge', () => ({
  StockStatusBadge: ({ stock, minStock }: Record<string, number>) => (
    <p>{`${stock} left, minimum ${minStock}`}</p>
  ),
}));
vi.mock('./product-structured-data', () => ({
  ProductStructuredData: ({ product }: { product: LocalizedProduct }) => (
    <p>search engines read {product.name}</p>
  ),
}));

const product: LocalizedProduct = {
  id: 'p1',
  name: 'Seed of Life',
  description: 'A resin figure.',
  priceCents: 2200,
  stock: 12,
  minStock: 5,
  isActive: true,
  imageUrl: null,
  categoryId: 'category-1',
  createdAt: new Date('2026-01-01'),
  updatedAt: new Date('2026-01-01'),
  category: null,
};

afterEach(cleanup);

describe('LivePrice', () => {
  test('shows the current price and stock, also to the search engines', async () => {
    vi.mocked(productService.getActive).mockResolvedValue([product]);

    render(await LivePrice({ productId: 'p1' }));

    expect(productService.getActive).toHaveBeenCalledWith('en');
    expect(screen.getByText('$22.00')).toBeVisible();
    expect(screen.getByText('12 left, minimum 5')).toBeVisible();
    expect(screen.getByText('search engines read Seed of Life')).toBeVisible();
  });

  test('shows the not found page when the product was removed', async () => {
    vi.mocked(productService.getActive).mockResolvedValue([]);

    await expect(LivePrice({ productId: 'p1' })).rejects.toThrow('not found');
  });
});
