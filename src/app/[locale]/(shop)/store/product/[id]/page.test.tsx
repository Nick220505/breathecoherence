import { beforeEach, describe, expect, test, vi } from 'vitest';

import { productService } from '@/features/products/service';
import type { LocalizedProduct } from '@/features/products/types';

import { generateMetadata } from './page';

vi.mock('next-intl/server', () => ({ getLocale: async () => 'en' }));
vi.mock('@/i18n/navigation', () => ({
  getPathname: ({ locale }: { locale: string }) => `/${locale}/product`,
}));
vi.mock('@/features/products/service', () => ({
  productService: { getActive: vi.fn(), getActiveCached: vi.fn() },
}));
vi.mock('./components/product-details', () => ({ ProductDetails: () => null }));

const product: LocalizedProduct = {
  id: 'p1',
  name: 'Seed of Life',
  description: 'A resin figure.',
  priceCents: 2200,
  stock: 12,
  minStock: 5,
  isActive: true,
  imageUrl: 'https://photos.example.com/seed.webp',
  categoryId: 'category-1',
  createdAt: new Date('2026-01-01'),
  updatedAt: new Date('2026-01-01'),
  category: null,
};

describe('product page metadata', () => {
  beforeEach(() => {
    vi.mocked(productService.getActiveCached).mockResolvedValue([product]);
  });

  test('uses the name, text and photo of the product', async () => {
    const metadata = await generateMetadata({
      params: Promise.resolve({ locale: 'en', id: 'p1' }),
      searchParams: Promise.resolve({}),
    });

    expect(metadata).toMatchObject({
      title: 'Seed of Life',
      description: 'A resin figure.',
      alternates: {
        canonical: 'https://www.breathecoherence.com/en/product',
      },
      openGraph: { images: ['https://photos.example.com/seed.webp'] },
    });
    expect(productService.getActive).not.toHaveBeenCalled();
  });

  test('finds a product that the saved catalog does not have yet', async () => {
    vi.mocked(productService.getActiveCached).mockResolvedValue([]);
    vi.mocked(productService.getActive).mockResolvedValue([product]);

    const metadata = await generateMetadata({
      params: Promise.resolve({ locale: 'en', id: 'p1' }),
      searchParams: Promise.resolve({}),
    });

    expect(metadata.title).toBe('Seed of Life');
  });

  test('adds nothing for a product that does not exist', async () => {
    vi.mocked(productService.getActive).mockResolvedValue([product]);

    const metadata = await generateMetadata({
      params: Promise.resolve({ locale: 'en', id: 'missing' }),
      searchParams: Promise.resolve({}),
    });

    expect(metadata).toEqual({});
  });
});
