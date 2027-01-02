import { getLocale } from 'next-intl/server';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { productService } from '@/features/products/service';
import type { LocalizedProduct } from '@/features/products/types';

import { getLiveProduct } from './live-product';

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NOT_FOUND');
  },
}));
vi.mock('next-intl/server', () => ({ getLocale: vi.fn() }));
vi.mock('@/features/products/service', () => ({
  productService: { getActive: vi.fn() },
}));

const buildProduct = (id: string): LocalizedProduct => ({
  id,
  name: `Product ${id}`,
  description: 'A resin figure',
  priceCents: 1_999,
  stock: 5,
  minStock: 1,
  isActive: true,
  imageUrl: null,
  categoryId: 'category-1',
  category: null,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
});

beforeEach(() => {
  vi.mocked(getLocale).mockResolvedValue('es');
  vi.mocked(productService.getActive).mockResolvedValue([
    buildProduct('cube'),
    buildProduct('sphere'),
  ]);
});

describe('getLiveProduct', () => {
  test('finds the product in the language of the page', async () => {
    expect(await getLiveProduct('sphere')).toEqual(buildProduct('sphere'));
    expect(productService.getActive).toHaveBeenCalledWith('es');
  });

  test('shows the 404 page when the product is not for sale', async () => {
    await expect(getLiveProduct('retired')).rejects.toThrow('NOT_FOUND');
  });
});
