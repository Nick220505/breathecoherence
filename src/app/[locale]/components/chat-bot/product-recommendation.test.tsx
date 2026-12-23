import { render, screen, cleanup } from '@testing-library/react';
import { describe, expect, test, afterEach, vi } from 'vitest';

import { ProductRecommendation } from './product-recommendation';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'en',
}));

vi.mock('@/i18n/navigation', () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: unknown }) => (
    <a href={String(href)}>{children}</a>
  ),
}));

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => (
    <div data-testid="mock-image" data-src={src} data-alt={alt} />
  ),
}));

afterEach(() => {
  cleanup();
});

describe('ProductRecommendation', () => {
  test('renders product name', () => {
    const mockProduct = {
      id: '1',
      name: 'Test Product',
      priceCents: 10_000,
      stock: 5,
      category: null,
    };

    render(<ProductRecommendation product={mockProduct} />);

    expect(screen.getByText('Test Product')).toBeInTheDocument();
  });

  test('renders product price', () => {
    const mockProduct = {
      id: '1',
      name: 'Test Product',
      priceCents: 10_000,
      stock: 5,
      category: null,
    };

    render(<ProductRecommendation product={mockProduct} />);

    expect(screen.getByText('$100.00')).toBeInTheDocument();
  });

  test('renders view details button', () => {
    const mockProduct = {
      id: '1',
      name: 'Test Product',
      priceCents: 10_000,
      stock: 5,
      category: null,
    };

    render(<ProductRecommendation product={mockProduct} />);

    expect(screen.getByText('viewDetails')).toBeInTheDocument();
  });

  test('renders product image placeholder', () => {
    const mockProduct = {
      id: '1',
      name: 'Test Product',
      priceCents: 10_000,
      stock: 5,
      category: null,
    };

    render(<ProductRecommendation product={mockProduct} />);

    const image = screen.getByTestId('mock-image');
    expect(image).toBeInTheDocument();
    expect(image).toHaveAttribute('data-alt', 'Test Product');
  });

  test('shows the translated category name and the matching placeholder', () => {
    render(
      <ProductRecommendation
        product={{
          id: '1',
          name: 'Flor de loto',
          priceCents: 10_000,
          stock: 5,
          category: {
            name: 'Geometría Sagrada',
            defaultName: 'Sacred Geometry',
          },
        }}
      />,
    );

    expect(screen.getByText('Geometría Sagrada')).toBeInTheDocument();
    expect(screen.getByTestId('mock-image')).toHaveAttribute(
      'data-src',
      '/products/sacred-geometry.svg',
    );
    expect(screen.queryByText('outOfStock')).not.toBeInTheDocument();
  });

  test('marks a sold-out product', () => {
    render(
      <ProductRecommendation
        product={{
          id: '1',
          name: 'Flor de loto',
          priceCents: 10_000,
          stock: 0,
          category: null,
        }}
      />,
    );

    expect(screen.getByText('outOfStock')).toBeInTheDocument();
  });
});
