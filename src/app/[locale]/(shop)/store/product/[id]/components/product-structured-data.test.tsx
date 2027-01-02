import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import type { LocalizedProduct } from '@/features/products/types';

import { ProductStructuredData } from './product-structured-data';

vi.mock('@/i18n/navigation', () => ({
  getPathname: ({ locale }: { locale: string }) => `/${locale}/product/p1`,
}));

const product: LocalizedProduct = {
  id: 'p1',
  name: 'Seed of Life',
  description: 'A resin figure.',
  priceCents: 2205,
  stock: 12,
  minStock: 5,
  isActive: true,
  imageUrl: null,
  categoryId: 'category-1',
  createdAt: new Date('2026-01-01'),
  updatedAt: new Date('2026-01-01'),
  category: null,
};

const renderScript = (overrides: Partial<LocalizedProduct> = {}) => {
  const { container } = render(
    <ProductStructuredData
      product={{ ...product, ...overrides }}
      locale="en"
    />,
  );
  return container.querySelector('script')?.innerHTML ?? '';
};

describe('ProductStructuredData', () => {
  afterEach(cleanup);

  test('describes the price and availability', () => {
    expect(JSON.parse(renderScript())).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: 'Seed of Life',
      description: 'A resin figure.',
      sku: 'p1',
      offers: {
        '@type': 'Offer',
        url: 'https://www.breathecoherence.com/en/product/p1',
        price: '22.05',
        priceCurrency: 'USD',
        availability: 'https://schema.org/InStock',
      },
    });
  });

  test('says when the product is out of stock', () => {
    expect(JSON.parse(renderScript({ stock: 0 })).offers.availability).toBe(
      'https://schema.org/OutOfStock',
    );
  });

  test('cannot be closed from the product text', () => {
    const script = renderScript({ description: '</script><b>x</b>' });

    expect(script).not.toContain('<');
    expect(JSON.parse(script).description).toBe('</script><b>x</b>');
  });
});
