import { use } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator } from 'next-intl';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import type { LocalizedProduct } from '@/features/products/types';
import en from '@/messages/en.json';

import { ProductDetails } from './product-details';

const { stockQuery } = vi.hoisted(() => ({
  stockQuery: { current: Promise.resolve() },
}));

vi.mock('next-intl/server', () => ({
  getTranslations: (namespace: 'ProductDetails') =>
    Promise.resolve(
      createTranslator({ locale: 'en', messages: en, namespace }),
    ),
}));
vi.mock('next/image', () => ({
  default: ({ alt }: { alt: string }) => <p>photo of {alt}</p>,
}));
vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock('./live-price', () => ({
  LivePrice: ({ productId }: { productId: string }) => {
    use(stockQuery.current);
    return <p>price of {productId}</p>;
  },
}));
vi.mock('./live-purchase', () => ({
  LivePurchase: ({ productId }: { productId: string }) => {
    use(stockQuery.current);
    return <button>buy {productId}</button>;
  },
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

const createCategory = (slug: string) => ({
  id: 'category-1',
  name: 'Esencia floral',
  defaultName: 'Flower Essence',
  description: '',
  slug,
  createdAt: new Date('2026-01-01'),
  updatedAt: new Date('2026-01-01'),
});

const countSkeletons = (container: HTMLElement) =>
  container.querySelectorAll('[data-slot="skeleton"]').length;

describe('ProductDetails', () => {
  beforeEach(() => {
    stockQuery.current = new Promise(() => {});
  });

  afterEach(cleanup);

  test('shows the saved product while the price and the stock are loading', async () => {
    const { container } = render(
      await ProductDetails({
        product: { ...product, imageUrl: 'https://photos.example.com/p.webp' },
      }),
    );

    expect(
      screen.getByRole('heading', { level: 1, name: 'Seed of Life' }),
    ).toBeVisible();
    expect(screen.getByText('A resin figure.')).toBeVisible();
    expect(screen.getByText('photo of Seed of Life')).toBeVisible();
    expect(screen.queryByText(en.ProductDetails.illustration)).toBeNull();
    expect(screen.queryByText('$22.00')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(countSkeletons(container)).toBe(2);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  test('explains the drawing and the essences of a product without photo', async () => {
    render(
      await ProductDetails({
        product: { ...product, category: createCategory('flower-essence') },
      }),
    );

    expect(screen.getByText(en.ProductDetails.illustration)).toBeVisible();
    expect(
      screen.getAllByRole('link').map((link) => link.getAttribute('href')),
    ).toEqual(['/store/flower-essences', '/store/custom-blend']);
  });
});
