import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { productService } from '@/features/products/service';
import type { LocalizedProduct } from '@/features/products/types';
import en from '@/messages/en.json';

import ProductPage, { generateMetadata, generateStaticParams } from './page';

const { mockNotFound } = vi.hoisted(() => ({
  mockNotFound: vi.fn(() => {
    throw new Error('not found');
  }),
}));

vi.mock('next/navigation', () => ({ notFound: mockNotFound }));
vi.mock('next-intl/server', () => ({
  getLocale: async () => 'en',
  getTranslations: async () => (key: string) => key,
}));
vi.mock('@/i18n/navigation', () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
  getPathname: ({ locale }: { locale: string }) => `/${locale}/product`,
}));
vi.mock('@/features/products/service', () => ({
  productService: { getActive: vi.fn(), getActiveCached: vi.fn() },
}));
vi.mock('./components/related-products', () => ({
  RelatedProducts: () => null,
}));
vi.mock('./components/product-details', () => ({
  ProductDetails: ({ product }: { product: LocalizedProduct }) => (
    <h1>{product.name}</h1>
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
  imageUrl: 'https://photos.example.com/seed.webp',
  categoryId: 'category-1',
  createdAt: new Date('2026-01-01'),
  updatedAt: new Date('2026-01-01'),
  category: null,
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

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

describe('ProductPage', () => {
  const openPage = async (id: string) =>
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        {await ProductPage({
          params: Promise.resolve({ locale: 'en', id }),
          searchParams: Promise.resolve({}),
        })}
      </NextIntlClientProvider>,
    );

  test('opens a saved product without waiting for its stock', async () => {
    vi.mocked(productService.getActiveCached).mockResolvedValue([product]);

    await openPage('p1');

    expect(screen.getByRole('heading', { name: 'Seed of Life' })).toBeVisible();
    expect(productService.getActive).not.toHaveBeenCalled();
  });

  test('opens a product that the saved catalog does not have yet', async () => {
    vi.mocked(productService.getActiveCached).mockResolvedValue([]);
    vi.mocked(productService.getActive).mockResolvedValue([product]);

    await openPage('p1');

    expect(screen.getByRole('heading', { name: 'Seed of Life' })).toBeVisible();
  });

  test('shows the not found page for a product that does not exist', async () => {
    vi.mocked(productService.getActiveCached).mockResolvedValue([product]);
    vi.mocked(productService.getActive).mockResolvedValue([product]);

    await expect(openPage('missing')).rejects.toThrow('not found');
  });

  test('is built ahead of time for every active product', async () => {
    vi.mocked(productService.getActiveCached).mockResolvedValue([
      product,
      { ...product, id: 'p2' },
    ]);

    expect(await generateStaticParams()).toEqual([{ id: 'p1' }, { id: 'p2' }]);
    expect(productService.getActiveCached).toHaveBeenCalledWith('en');
  });
});
