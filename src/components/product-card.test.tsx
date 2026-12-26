import { render, screen, cleanup } from '@testing-library/react';
import { describe, expect, test, afterEach, vi } from 'vitest';

import { ProductCard } from './product-card';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'en',
}));

vi.mock('@/i18n/navigation', () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: unknown }) => (
    <a href={String(href)}>{children}</a>
  ),
}));

vi.mock('@/lib/utils', () => ({
  cn: (...classes: (string | undefined)[]) => classes.filter(Boolean).join(' '),
}));

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => (
    <div data-testid="mock-image" data-src={src} data-alt={alt} />
  ),
}));

vi.mock('@/components/stock-status-badge', () => ({
  StockStatusBadge: ({ stock }: { stock: number }) => (
    <span data-testid="stock-badge">Stock: {stock}</span>
  ),
}));

afterEach(() => {
  cleanup();
});

describe('ProductCard', () => {
  const mockProduct = {
    id: 'test-id',
    name: 'Test Product',
    description: 'Test description',
    priceCents: 2_999,
    stock: 10,
    minStock: 5,
    isActive: true,
    imageUrl: null,
    categoryId: 'cat-1',
    category: {
      id: 'cat-1',
      name: 'Velas',
      defaultName: 'Candles',
      description: 'Handmade candles',
      slug: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  test('renders product card with product details', () => {
    render(<ProductCard product={mockProduct} />);

    expect(screen.getByText('Test Product')).toBeInTheDocument();
    expect(screen.getByText('Test description')).toBeInTheDocument();
    expect(screen.getByText('$29.99')).toBeInTheDocument();
  });

  test('shows a drawing until the product has a photo', () => {
    const { container } = render(<ProductCard product={mockProduct} />);
    expect(container.querySelector('svg')).toBeInTheDocument();
    cleanup();

    render(
      <ProductCard product={{ ...mockProduct, imageUrl: '/photos/a.webp' }} />,
    );
    expect(screen.getByTestId('mock-image')).toHaveAttribute(
      'data-src',
      '/photos/a.webp',
    );
  });

  test.each([
    { stock: 10, hasLiveStock: true, isShown: false },
    { stock: 3, hasLiveStock: true, isShown: true },
    { stock: 0, hasLiveStock: true, isShown: true },
    { stock: 0, hasLiveStock: false, isShown: false },
  ])(
    'warns about the stock only when it is low and up to date ($stock, $hasLiveStock)',
    ({ stock, hasLiveStock, isShown }) => {
      render(
        <ProductCard
          product={{ ...mockProduct, stock }}
          hasLiveStock={hasLiveStock}
        />,
      );

      expect(screen.queryAllByTestId('stock-badge')).toHaveLength(
        isShown ? 1 : 0,
      );
    },
  );

  test('stays a single link when out of stock', () => {
    render(<ProductCard product={{ ...mockProduct, stock: 0 }} />);

    expect(screen.getByRole('link')).toHaveTextContent('Test Product');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
