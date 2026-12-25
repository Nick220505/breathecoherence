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

vi.mock('@/components/ui/stock-status-badge', () => ({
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
    render(<ProductCard product={mockProduct} index={0} />);

    expect(screen.getByText('Test Product')).toBeInTheDocument();
    expect(screen.getByText('Test description')).toBeInTheDocument();
    expect(screen.getByText('$29.99')).toBeInTheDocument();
  });

  test('shows the real category and a neutral image for other categories', () => {
    render(<ProductCard product={mockProduct} index={0} />);

    expect(screen.getByText('Velas')).toBeInTheDocument();
    expect(screen.getByTestId('mock-image')).toHaveAttribute(
      'data-src',
      '/products/default.svg',
    );
  });

  test('uses the image of the main category that has the slug', () => {
    render(
      <ProductCard
        product={{
          ...mockProduct,
          category: { ...mockProduct.category, slug: 'flower-essence' },
        }}
        index={0}
      />,
    );

    expect(screen.getByTestId('mock-image')).toHaveAttribute(
      'data-src',
      '/products/flower-essence.svg',
    );
  });

  test('renders view details button', () => {
    render(<ProductCard product={mockProduct} index={0} />);

    expect(screen.getByText('viewDetails')).toBeInTheDocument();
  });

  test('stays a single link when out of stock', () => {
    const outOfStockProduct = { ...mockProduct, stock: 0 };
    render(<ProductCard product={outOfStockProduct} index={0} />);

    expect(screen.getByRole('link')).toContainElement(
      screen.getByText('viewDetails'),
    );
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
